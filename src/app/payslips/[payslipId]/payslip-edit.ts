// 급여명세서 검토 화면의 고칠 거리(WHALEERP-228): 임시저장 본문 · 추가 공제 붙이기 · 떼기 · 상여 줄 붙이기 · 떼기(WHALEERP-796) · 지난 명세서 불러오기.
// 화면 줄은 상세의 items 그대로이고, 새로 붙인 추가 공제는 저장 전이라 payslipItemId 를 급여 항목 id 의 음수로 둔다. 새 상여 줄은 급여 항목이
// 모두 BONUS 하나라 그 음수를 쓸 수 없어 급여 항목 id 범위(int4) 밖의 음수를 따로 쓴다(BONUS_TEMP_ID_START).
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import {
  BONUS_ITEM_CODE,
  formatAmount,
  isBonusLine,
  parseAmount,
  parseItemAmount,
  type PayslipAdditionalItem,
  type PayslipBonusType,
  type PayslipBonusTypes,
  type PayslipItem,
  type PayslipPrevious,
} from "../../../lib/payslips.ts";
import type { TaxFreeLimits } from "../../contracts/new/contract-form-model.ts";

/**
 * 식대 · 자가운전보조금 금액이 월 비과세 상한을 넘는가 — 넘으면 칸이 받지 않고, 지난 명세서 불러오기도 채우지 않는다(WHALEERP-817).
 * 육아수당 · 그 밖의 항목은 상한이 없고, 상한을 모르면(null) 막지 않는다
 */
export function overTaxFreeLimitAmount(itemCode: string, amount: number | null, limits: TaxFreeLimits | null): boolean {
  const limit = itemCode === "MEAL_ALLOWANCE" ? limits?.mealAllowanceAmount : itemCode === "CAR_ALLOWANCE" ? limits?.carAllowanceAmount : null;
  return limit != null && amount !== null && amount > limit;
}

/**
 * 3.3% 원천징수 금액 — 사업소득세 = 지급액계(비과세 포함) × 3%, 지방소득세 = 사업소득세 × 10%, 둘 다 10원 미만 버림(원천징수 세액 끝수 처리).
 * 화면이 칸을 채우는 처음 값이다 — api 는 아직 계산하지 않는다(2026-12-11 통합테스트 사용자 지정). 0 보다 작은 지급액계는 0
 */
export function withholdingTaxes(gross: number): { income: number; local: number } {
  const income = Math.max(0, Math.floor((gross * 3) / 1000) * 10);
  return { income, local: localTaxOf(income) };
}
export const localTaxOf = (income: number) => Math.max(0, Math.floor(income / 100) * 10);

export const BUSINESS_INCOME_TAX = "BUSINESS_INCOME_TAX";
export const BUSINESS_LOCAL_INCOME_TAX = "BUSINESS_LOCAL_INCOME_TAX";

/**
 * 3.3% 두 칸을 셈한 값으로 채운 금액 글자. 사장님이 직접 고친 칸(manual)은 두고, 지방소득세는 사업소득세 칸이 고쳐졌으면 그 값의 10% 로 셈한다.
 * 읽을 수 없는 사업소득세 글자면 지방소득세도 두지 않는다
 */
export function applyWithholdingTaxes(
  lines: readonly Pick<PayslipItem, "payslipItemId" | "itemCode">[],
  texts: ReadonlyMap<number, string>,
  manual: ReadonlySet<number>,
  gross: number,
): Map<number, string> {
  const next = new Map(texts);
  const { income } = withholdingTaxes(gross);
  const incomeLine = lines.find((l) => l.itemCode === BUSINESS_INCOME_TAX);
  let incomeAmount: number | null = income;
  if (incomeLine) {
    if (manual.has(incomeLine.payslipItemId)) {
      const typed = parseAmount(texts.get(incomeLine.payslipItemId) ?? "");
      incomeAmount = typed === null || Number.isNaN(typed) ? null : typed;
    } else next.set(incomeLine.payslipItemId, formatAmount(income));
  }
  const localLine = lines.find((l) => l.itemCode === BUSINESS_LOCAL_INCOME_TAX);
  if (localLine && !manual.has(localLine.payslipItemId) && incomeAmount !== null) next.set(localLine.payslipItemId, formatAmount(localTaxOf(incomeAmount)));
  return next;
}

/** 금액 옆에 근무시간 칸을 두는 지급 항목 — 야간 · 휴일근로수당(WHALEERP-755, 근로기준법 시행령 제27조의2 5호의 연장 · 야간 · 휴일근로 시간 수) */
export const HOURS_ITEM_CODES: readonly string[] = ["NIGHT_WORK_PAY", "HOLIDAY_WORK_PAY"];
export const hasHours = (item: Pick<PayslipItem, "itemCode">) => HOURS_ITEM_CODES.includes(item.itemCode);

/** 근무시간 칸 글자 — 시간(0.5 단위)으로 보인다. 분이 없으면 빈 칸 — 응답에 칸이 없는 옛 api(undefined)도 「NaN」 대신 빈 칸(최종 게이트) */
export const hoursTextOf = (minutes: number | null | undefined) => (minutes == null ? "" : String(minutes / 60));

/**
 * 근무시간 칸이 받는 글자 — 숫자와 점 하나, 소수는 한 자리까지(0.5시간 단위라 둘째 자리가 필요 없다). 치는 중에 「2.3」은 받아 두고
 * 0.5시간 단위인지는 저장 전에 본다(notHalfHours) — 「3」을 거부하면 「2.」가 남아 2시간으로 저장됐다(PR #336 재검사). 둘째 소수 자리를
 * 받으면 「2.499」가 반올림돼 150분으로 0.5시간 검사를 지나고, 글자 수로 자르면 붙여 넣은 「744.001」이 「744.00」이 됐다(PR #336
 * 재검사) — 이 모양에 안 맞는 입력(붙여넣기 포함)은 칸에 들이지 않는다
 */
export const HOURS_INPUT = /^\d*(\.\d?)?$/;

/** 근무시간 상한(분) — 한 달 31일 × 24시간 = 744시간. api 수정 DTO(PAYSLIP_WORK_MINUTES_MAX)와 같다 */
export const HOURS_MAX_MINUTES = 31 * 24 * 60;

/**
 * 근무시간 칸 → 분. 빈 칸은 null. 숫자 모양이 아니면 NaN — 끝이 점인 「2.」도 잘못된 입력이다(치다 만 값을 2시간으로 받지 않는다,
 * PR #336 재검사). 「.5」 처럼 정수부가 없어도 받는다. 아주 긴 숫자처럼 유한하지 않은 값도 NaN — Infinity 는 JSON 에서 null 이 되어
 * 바뀜 스냅샷이 빈 칸과 같아졌다. 0.5시간 단위가 아닌 값(「2.3」 → 138분)은 분으로 돌려주고 notHalfHours 가 막는다.
 */
export function parseHours(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  if (!/^(\d+(\.\d)?|\.\d)$/.test(t)) return Number.NaN; // 소수 한 자리까지(HOURS_INPUT) — 분이 늘 6의 배수라 반올림이 없다
  const minutes = Math.round(Number(t) * 60);
  return Number.isFinite(minutes) ? minutes : Number.NaN;
}

/**
 * 금액이 있는데 근무시간이 비었거나 0 인 야간 · 휴일근로수당 칸의 이름 — 임시저장 · 확정 전에 화면이 막는다(api 422 WORK_HOURS_MISSING 과 같은 판정, 금액 미입력과 같은
 * 방식). 임시저장은 이 칸을 막지만, 옛 관리자 화면 · 2026-11-24 전 명세서는 시간 없이 저장돼 있을 수 있다(최종 게이트)
 */
export function missingHours(lines: readonly PayslipItem[], texts: ReadonlyMap<number, string>, hours: ReadonlyMap<number, string>): string[] {
  return lines
    .filter((l) => {
      if (!hasHours(l)) return false;
      const amount = parseAmount(texts.get(l.payslipItemId) ?? "");
      // 0 시간도 시간이 없는 것이다 — api 저장 · 확정과 같은 판정(재영 리뷰)
      const minutes = parseHours(hours.get(l.payslipItemId) ?? "");
      return amount !== null && !Number.isNaN(amount) && amount > 0 && (minutes === null || minutes === 0);
    })
    .map((l) => l.itemName);
}

/** 근무시간이 0.5시간(30분) 단위가 아닌 칸의 이름 — 임시저장 전에 화면이 막는다(api 도 400) */
export function notHalfHours(lines: readonly PayslipItem[], hours: ReadonlyMap<number, string>): string[] {
  return lines
    .filter((l) => {
      if (!hasHours(l)) return false;
      const minutes = parseHours(hours.get(l.payslipItemId) ?? "");
      return minutes !== null && !Number.isNaN(minutes) && minutes % 30 !== 0;
    })
    .map((l) => l.itemName);
}

/** 근무시간이 상한(744시간)을 넘는 칸의 이름 — 임시저장 전에 화면이 막는다(api 400 과 같은 범위) */
export function overHours(lines: readonly PayslipItem[], hours: ReadonlyMap<number, string>): string[] {
  return lines
    .filter((l) => {
      if (!hasHours(l)) return false;
      const minutes = parseHours(hours.get(l.payslipItemId) ?? "");
      return minutes !== null && minutes > HOURS_MAX_MINUTES;
    })
    .map((l) => l.itemName);
}

/**
 * 저장하지 않은 바뀜을 가리는 스냅샷 — 저장 본문(saveItems)과 같은 값에 두 스위치를 더한다. 잘못 친 칸(금액 · 근무시간 NaN)은 원문으로 둔다 —
 * JSON 은 NaN 을 null 로 바꿔 빈 칸과 같아지고, 그러면 바뀜이 없는 것으로 보여 저장 · 확정 전 검사를 건너뛴다(PR #336 리뷰).
 */
export function editSnapshot(
  lines: readonly PayslipItem[],
  texts: ReadonlyMap<number, string>,
  hours: ReadonlyMap<number, string>,
  premium: boolean,
  withholding: boolean,
): string {
  const items = saveItems(lines, texts, hours).items.map((item, i) => {
    const id = lines[i].payslipItemId;
    return {
      ...item,
      ...(Number.isNaN(item.amount) && { amount: `invalid:${texts.get(id) ?? ""}` }),
      ...(Number.isNaN(item.workMinutes) && { workMinutes: `invalid:${hours.get(id) ?? ""}` }),
    };
  });
  return JSON.stringify([premium, withholding, items]);
}

/** 지난 명세서에서 야간 · 휴일근로수당 금액을 채웠는가 — 시간은 불러오지 않아(달마다 다르다) 이 달 값을 넣으라고 알린다 */
export const loadedHoursAmount = (previous: PayslipPrevious) => previous.items.some((p) => hasHours(p) && p.amount > 0);

/**
 * PUT /payslips/:id 의 items — 줄마다 급여 항목 id 와 금액(빈 칸 null). 숫자가 아닌 칸은 invalid 에 이름을 모은다.
 * 야간 · 휴일근로수당 줄은 근무시간 칸(hours, 시간 글자)을 분으로 바꿔 workMinutes 로 싣는다 — 금액이 있는데 시간이 비면 api 가 400 으로 막는다(WHALEERP-755).
 * 종류를 골라 붙인 상여 줄은 bonusTypeCode 를 싣는다 — api 가 (급여 항목, 종류)로 줄을 가르고, 보낸 상여 줄이 곧 붙은 상여 줄이다. 종류 없는 옛
 * 「상여」 줄은 bonusTypeCode 없이 보낸다(WHALEERP-796).
 */
export function saveItems(
  lines: readonly PayslipItem[],
  texts: ReadonlyMap<number, string>,
  hours: ReadonlyMap<number, string> = new Map(),
): { items: { payslipItemMasterId: number; amount: number | null; workMinutes?: number | null; bonusTypeCode?: string }[]; invalid: string[] } {
  const invalid: string[] = [];
  const items = lines.map((l) => {
    const amount = parseItemAmount(l, texts.get(l.payslipItemId) ?? "");
    if (Number.isNaN(amount)) invalid.push(l.itemName);
    if (l.bonusTypeCode != null) return { payslipItemMasterId: l.payslipItemMasterId, amount, bonusTypeCode: l.bonusTypeCode };
    if (!hasHours(l)) return { payslipItemMasterId: l.payslipItemMasterId, amount };
    const workMinutes = parseHours(hours.get(l.payslipItemId) ?? "");
    if (Number.isNaN(workMinutes)) invalid.push(`${l.itemName} 시간`);
    return { payslipItemMasterId: l.payslipItemMasterId, amount, workMinutes };
  });
  return { items, invalid };
}

/** 「항목 추가」 — 추가 공제 한 줄을 빈 칸으로 붙인다. 이미 붙은 항목이면 그대로. */
export function addAdditionalLine(lines: readonly PayslipItem[], master: PayslipAdditionalItem): PayslipItem[] {
  if (lines.some((l) => l.payslipItemMasterId === master.payslipItemMasterId)) return [...lines];
  return [
    ...lines,
    {
      payslipItemId: -master.payslipItemMasterId,
      itemCategory: "ADDITIONAL",
      payslipItemMasterId: master.payslipItemMasterId,
      itemCode: master.itemCode,
      itemName: master.name,
      isTaxFree: false,
      calculatedAmount: null,
      adjustedAmount: null,
      isEntered: false,
      workMinutes: null,
      calculationText: null,
      bonusTypeCode: null,
    },
  ];
}

/** 새 상여 줄 임시 id 의 기준 — 첫 id 는 BONUS_TEMP_ID_START - 1 로, 추가 공제 임시 id(-급여 항목 id, int4 라 -2147483647 이상)보다 작은 음수다 */
export const BONUS_TEMP_ID_START = -2_147_483_648;

/**
 * 「상여 추가」 — 고른 상여 종류 한 줄을 빈 칸으로 붙인다(WHALEERP-796). 칸 이름은 지금 종류 이름, 급여 항목은 bonus-types 응답의 상여 항목 id.
 * 같은 종류가 이미 붙어 있으면 lines 그대로 · added null. 임시 id 는 BONUS_TEMP_ID_START 보다 작고 지금 줄의 어느 id 보다도 작다 — 뗀 상여 줄의
 * 임시 id 가 다시 쓰일 수 있어, 새로 붙인 줄(added)을 함께 돌려주고 부르는 쪽이 그 칸을 비우거나 채운다.
 */
export function addBonusLine(
  lines: readonly PayslipItem[],
  payslipItemMasterId: number,
  bonusType: PayslipBonusType,
): { lines: readonly PayslipItem[]; added: PayslipItem | null } {
  if (lines.some((l) => isBonusLine(l) && l.bonusTypeCode === bonusType.bonusTypeCode)) return { lines, added: null };
  const added: PayslipItem = {
    payslipItemId: Math.min(BONUS_TEMP_ID_START, ...lines.map((l) => l.payslipItemId)) - 1,
    itemCategory: "EARNING",
    payslipItemMasterId,
    itemCode: BONUS_ITEM_CODE,
    itemName: bonusType.name,
    isTaxFree: false,
    calculatedAmount: null,
    adjustedAmount: null,
    isEntered: false,
    workMinutes: null,
    calculationText: null,
    bonusTypeCode: bonusType.bonusTypeCode,
  };
  return { lines: [...lines, added], added };
}

export const removeLine = (lines: readonly PayslipItem[], payslipItemId: number) => lines.filter((l) => l.payslipItemId !== payslipItemId);

/**
 * 지난 명세서 값으로 칸을 채운다(저장은 임시저장 때). 같은 급여 항목 줄은 값을 바꾸고, 이 명세서에 없는 추가 공제는 붙인다.
 * 이 명세서에 없는 지급 · 기본 공제 · 원천징수 줄(예: 지난번은 파트타이머였음)은 버린다. filled 는 채운 칸 수.
 * 상여 줄은 종류(bonusTypeCode)로 맞춘다(WHALEERP-796) — 같은 종류 줄이 있으면 사용 여부와 관계없이 덮는다. 없으면 지금 BP 의 사용 중인
 * 종류(bonusTypes)일 때만 지금 이름으로 붙여 채운다(목록이 null 이면 붙이지 않는다). 종류 없는 옛 「상여」 줄은 가져오지 않는다(이 명세서의 옛
 * 「상여」 줄을 종류 줄로 덮지도 않는다). 지난 명세서에 없는 이 명세서의 상여 줄은 그대로 둔다.
 */
export function applyPrevious(
  lines: readonly PayslipItem[],
  texts: ReadonlyMap<number, string>,
  previous: PayslipPrevious,
  bonusTypes: PayslipBonusTypes | null,
): { lines: PayslipItem[]; texts: Map<number, string>; filled: number } {
  let next = [...lines];
  const nextTexts = new Map(texts);
  let filled = 0;
  for (const p of previous.items) {
    if (p.itemCode === BONUS_ITEM_CODE) {
      if (p.bonusTypeCode == null) continue;
      let bonus = next.find((l) => isBonusLine(l) && l.bonusTypeCode === p.bonusTypeCode);
      const current = bonusTypes?.items.find((t) => t.bonusTypeCode === p.bonusTypeCode);
      if (!bonus && bonusTypes && current) {
        const result = addBonusLine(next, bonusTypes.payslipItemMasterId, current);
        next = [...result.lines];
        bonus = result.added ?? undefined;
      }
      if (!bonus) continue;
      nextTexts.set(bonus.payslipItemId, formatAmount(p.amount));
      filled += 1;
      continue;
    }
    let line = next.find((l) => l.payslipItemMasterId === p.payslipItemMasterId);
    if (!line && p.itemCategory === "ADDITIONAL") {
      next = addAdditionalLine(next, { payslipItemMasterId: p.payslipItemMasterId, itemCode: p.itemCode, name: p.itemName });
      line = next[next.length - 1];
    }
    if (!line) continue;
    nextTexts.set(line.payslipItemId, formatAmount(p.amount));
    filled += 1;
  }
  return { lines: next, texts: nextTexts, filled };
}

/**
 * 아직 확정할 수 없으면 확정할 수 있는 첫날(YYYY-MM-DD), 아니면 null(WHALEERP-690). 그날은 api 상세의 `confirmableFrom` — 확정의
 * 422 PERIOD_NOT_ENDED 와 같은 판정이다. 오늘은 한국 날짜로 받는다. 막는 것은 화면 안내일 뿐이고 최종 판정은 api 가 한다.
 */
export function confirmBlockedUntil(confirmableFrom: string | null, today: string): string | null {
  return confirmableFrom !== null && today < confirmableFrom ? confirmableFrom : null;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 지금부터 다음 한국 자정까지 남은 밀리초 — 막힌 [확정]을 날이 바뀌면 다시 판정하려고 쓴다(한국은 서머타임이 없다) */
export function msUntilNextKstDay(now: Date): number {
  return DAY_MS - ((now.getTime() + KST_OFFSET_MS) % DAY_MS);
}

/** 막힌 [확정]을 다시 볼 간격 — 확정 가능일이 되어 새로 받았는데 서버 날짜가 아직 그 전이면(PC 시계가 빠름) 1분에서 두 배씩 늘려 30분까지 */
export const RECHECK_FIRST_MS = 60_000;
export const RECHECK_MAX_MS = 30 * 60_000;

/**
 * 막힌 [확정]을 지금 다시 받을지와 다음에 볼 때까지의 시간. 브라우저의 한국 날짜가 확정 가능일에 닿았으면 새로 받고 `retryMs` 뒤 다시
 * 본다. 아직 그 전이면 받지 않고 다음 한국 자정(+1초)에 본다 — 확정 가능일이 먼 명세서는 그날 전에는 받지 않는다(WHALEERP-690).
 */
export function blockedRecheck(blockedUntil: string, now: Date, retryMs: number): { refresh: boolean; delayMs: number } {
  const today = new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
  return today >= blockedUntil ? { refresh: true, delayMs: retryMs } : { refresh: false, delayMs: msUntilNextKstDay(now) + 1000 };
}

/** 다음 재시도 간격 — 두 배, 30분까지 */
export const nextRecheckMs = (retryMs: number) => Math.min(retryMs * 2, RECHECK_MAX_MS);
