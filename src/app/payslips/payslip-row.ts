// 급여명세서 목록 · 상세의 표시 규칙. 문구와 색은 데모(docs/demo/src/staff-sections.mjs · pages/staff/payrolls-detail.mjs)를 따른다.
// 상태 · 사유 한글은 화면이 getEnum 으로 받아 label 로 넘긴다 — 여기는 색과 숫자 모양만 정한다.
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import {
  formatAmount,
  isAmountMissing,
  isBonusLine,
  type PayslipDetail,
  type PayslipItem,
  type PayslipListItem,
  type PayslipReviewReason,
  type PayslipStatus,
} from "../../lib/payslips.ts";
import { mondayOf } from "../attendance-records/attendance-query.ts";
import { sentText } from "../contracts/contract-list.ts";
import type { Cell, CellStyle } from "../staff-members/staff-row.ts";
import { isSettledNow } from "../../lib/retirement.ts";

/**
 * 퇴직 꼬리표(WHALEERP-764) — 퇴직한 달 마지막 급여(퇴직 후 14일 안 청산, 근로기준법 제36조)를 쓰는 직원인지 작성 팝업 · 상세에서 가른다.
 * 글자 · 색은 직원 정보 관리 재직 칸(staff-row statusCells)과 같다 — 지난 퇴직일은 회색 「퇴직 YYYY-MM-DD」, 오늘 · 앞으로면 빨간 꼬리표
 * 「퇴직 예정 YYYY-MM-DD」. 오늘은 아직 일하는 날이라 퇴직 예정이다(퇴직 처리와 같은 isSettledNow). 퇴직일이 없으면 null. today 는 kstToday() 값.
 * short 는 작성 팝업의 좁은 직원 칸(데모 94px)용 — 「퇴직 M/D」 · 「예정 M/D」(앞 0 없이, 2026-11-24 사용자 지정). 가장 넓은 「예정 10/30」도
 * 14px 꼬리표 72.8px 로 칸 안쪽 74px 에 한 줄로 든다. 화면 낭독기에는 전체 표기를 따로 읽힌다(작성 팝업). 상세는 전체 날짜다.
 */
export function retirementCell(retiredDate: string | null, today: string, { short = false } = {}): Cell | null {
  if (!retiredDate) return null;
  const settled = isSettledNow(retiredDate, today);
  if (short) {
    const date = `${Number(retiredDate.slice(5, 7))}/${Number(retiredDate.slice(8, 10))}`;
    return settled ? { text: `퇴직 ${date}`, style: "muted" } : { text: `예정 ${date}`, style: "badge-off" };
  }
  return settled ? { text: `퇴직 ${retiredDate}`, style: "muted" } : { text: `퇴직 예정 ${retiredDate}`, style: "badge-off" };
}

/** 상태 배지 색. 데모 tag — 작성 중 quiet · 검토 중 warn · 발송 완료 ok. 확정은 데모에 없어 발송 완료와 같은 on 으로 둔다. */
export const STATUS_STYLE: Record<PayslipStatus, CellStyle> = {
  DRAFTING: "badge-neutral",
  REVIEWING: "badge-off",
  CONFIRMED: "badge-on",
  SENT: "badge-on",
};

/** 목록 상태 칸의 분류 꼬리표 — 확인하지 않은 검토 사유가 남았거나 공제 · 종류 있는 상여 줄 금액이 빈 명세서(WHALEERP-234 · 796 · 운영 정책 PAY-06, 데모 「검토 대기」) */
export const REVIEW_PENDING_TEXT = "검토 대기";

/** 가린 줄(본사 제공 동의 없는 가맹 점포 직원)의 직원명 칸. 직원 목록과 같은 글자다(ATT-30). */
export const MASKED_TEXT = "본사에 정보제공 미동의";

/** 「급여 기간」 칸 — 2026-09-01 ~ 2026-09-30 */
export const periodText = (item: Pick<PayslipListItem, "periodStartDate" | "periodEndDate">) => `${item.periodStartDate} ~ ${item.periodEndDate}`;

/**
 * 앞 줄과 같은 직원의 같은 달 나눈 장이 이어지는가(WHALEERP-821) — 목록이 두 번째 줄부터 직원명을 회색으로 낮춰 한 묶음으로 보인다. api 가 직원명 →
 * 직원 → 기간 순으로 붙여 주고, 목록 줄에 직원 id 가 없어 같은 이름 · 같은 근무지의 나눈 장이 기간이 바로 이어질 때(앞 장 종료 다음 날 = 이 장
 * 시작)로 가른다. 가린 줄은 묶지 않는다.
 */
export function continuesPrevious(
  previous: Pick<PayslipListItem, "isMasked" | "isSplit" | "staffName" | "storeId" | "periodEndDate"> | undefined,
  item: Pick<PayslipListItem, "isMasked" | "isSplit" | "staffName" | "storeId" | "periodStartDate">,
): boolean {
  if (!previous || previous.isMasked || item.isMasked || !previous.isSplit || !item.isSplit) return false;
  if (previous.staffName !== item.staffName || previous.storeId !== item.storeId) return false;
  const next = new Date(`${previous.periodEndDate}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10) === item.periodStartDate;
}

/**
 * 「출퇴근 확인 여부」 칸. 검토 사유 출퇴근 누락(MISSING_ATTENDANCE)이 없거나 모두 확인했으면 「확인」, 확인 전이면 「누락」.
 * api 에 누락 일수 칸이 없어 일수는 보이지 않는다(사유 상세 글자는 상세 화면에 있다). 누락은 확인한 뒤에도 확정할 수 있어
 * (검토 사유는 경고) 상태와 따로 보인다. 가린 줄은 null(「-」).
 */
export function attendanceCell(item: Pick<PayslipListItem, "isAttendanceConfirmed">): Cell | null {
  if (item.isAttendanceConfirmed === null) return null;
  return item.isAttendanceConfirmed ? { text: "확인", style: "mark-on" } : { text: "누락", style: "mark-off" };
}

/** 「발송일」 칸 — 마지막 발송 MM-DD(근로계약 목록 발송일과 같은 모양), 발송 전이면 「-」. */
export const sentDateText = (item: Pick<PayslipListItem, "lastSentAt">) => sentText(item.lastSentAt);

/**
 * 지급 칸 아래 도움말. 데모 payrolls-detail 의 help 글자와 같다.
 * api 가 만든 한 줄 계산식(calculationText — 「8.0시간 × 10,320원 × 1.5배」 · 고치면 「8.0시간 · 직접 입력」 · 야간 · 휴일은 「2.0시간」)이 있으면
 * 「계산값」 자리에 그 식을 보인다 — 직원 앱 · PDF 와 같은 글자다(WHALEERP-755). 없으면(계산하지 않음 · 2026-11-24 전 명세서) 지금처럼.
 * isPremiumApplied 는 화면의 지금 가산 스위치, savedPremium 은 저장된 값이다. 스위치를 바꾸고 아직 저장하지 않았으면 연장근로수당의 저장된 식
 * (「× 1.5배」)은 맞지 않아 보이지 않고 「계산값」 글자를 쓴다 — 임시저장 때 api 가 새 식을 만든다(PR #336 리뷰).
 * hoursMinutes 는 야간 · 휴일근로수당 근무시간 칸의 지금 값(분, 비면 null, 잘못 쳤으면 NaN)이다 — 저장값과 다르면 저장된 「2.0시간」 대신 지금
 * 입력을 따른다(맞으면 「3.5시간」, 비었거나 잘못되면 식 없음, PR #336 재검사).
 */
export function earningHelp(
  item: Pick<PayslipItem, "itemCode" | "isTaxFree" | "calculatedAmount" | "adjustedAmount" | "calculationText" | "workMinutes">,
  isPremiumApplied: boolean,
  savedPremium: boolean = isPremiumApplied,
  hoursMinutes?: number | null,
): string {
  const text = earningFormula(item, isPremiumApplied, savedPremium, hoursMinutes);
  // 가산을 끄면 연장근로수당을 가산 없이 1배로 계산하고, 관리자가 넣는 야간 · 휴일근로수당은 가산 대상이 아니다(PAY-05, 2026-10-26 재영).
  // 「가산 대상 아님 · 넣어도 가산하지 않는다.」 안내는 뺐다 — 스위치 이름 · 도움말이 같은 말을 한다(2026-12-07 사용자 지정).
  // 관리자 화면은 시간 칸이 바로 옆에 있어 「3.0시간」 식도 두지 않는다(2026-12-07 사용자 지정) — 직원 앱 · PDF 는 api 식을 그대로 보인다
  if (item.itemCode === "NIGHT_WORK_PAY" || item.itemCode === "HOLIDAY_WORK_PAY") return "직접 입력";
  if (item.isTaxFree) return "비과세";
  // 계산값을 고쳤으면 계산값을 함께 보인다(okf/staff.md 급여) — 식은 api 가 「직접 입력」으로 바꿔 준다
  const corrected =
    item.calculatedAmount !== null && item.adjustedAmount !== null && item.adjustedAmount !== item.calculatedAmount
      ? `계산값 ${formatAmount(item.calculatedAmount)} 을 ${formatAmount(item.adjustedAmount)} 으로 고침`
      : null;
  // 식에 시간 · 시급 · 배율(가산을 끄면 「× 1배」)이 다 들어 있어 「가산수당 미적용」 머리말은 붙이지 않는다 — 세 곳이 같은 글자로 보이게
  if (text !== null) return corrected ? `${text} · ${corrected}` : text;
  if (item.calculatedAmount === null) return "직접 입력";
  const calculated = corrected ?? "계산값";
  // 가산을 꺼도 「가산수당 미적용 · 1배로 계산」은 붙이지 않는다 — 스위치 이름이 같은 말을 한다(2026-12-07 사용자 지정)
  return calculated;
}

/**
 * 시간 글자 — api 계산식의 hoursText(src/payslips/pay-calculation.ts)와 같은 규칙: 분이 6의 배수면 「7.8시간」 · 「2.0시간」, 아니면
 * 「7시간 50분」 · 「31분」(재영 리뷰, WHALEERP-755). 저장된 글자는 api 가 만들고, 화면은 저장 전 지금 입력을 보일 때만 이것을 쓴다.
 */
export function hoursLabel(minutes: number): string {
  const m = Math.round(minutes);
  if (m % 6 === 0) return `${(m / 60).toFixed(1)}시간`;
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}시간 ${m % 60}분` : `${m % 60}분`;
}

/**
 * 도움말에 보일 계산식 — 저장된 calculationText 가 화면의 지금 값(가산 스위치 · 근무시간 칸)과 맞을 때만, 근무시간 칸을 바꿨으면 그 값의
 * 「N.N시간」(earningHelp 참고). 화면이 이 글자를 계산식 모양(둥근 꺾은선 · 황토)으로 그린다.
 */
export function earningFormula(
  item: Pick<PayslipItem, "itemCode" | "calculationText" | "workMinutes">,
  isPremiumApplied: boolean,
  savedPremium: boolean = isPremiumApplied,
  hoursMinutes?: number | null,
): string | null {
  if (item.itemCode === "OVERTIME_PAY" && isPremiumApplied !== savedPremium) return null;
  const hours = item.itemCode === "NIGHT_WORK_PAY" || item.itemCode === "HOLIDAY_WORK_PAY";
  if (hours && hoursMinutes !== undefined && hoursMinutes !== item.workMinutes)
    return hoursMinutes === null || Number.isNaN(hoursMinutes) ? null : hoursLabel(hoursMinutes);
  // 응답에 칸이 없는 옛 api(undefined)도 식 없음으로
  return item.calculationText ?? null;
}

/**
 * 출·퇴근 현황 조회를 그 명세서의 점포 · 직원 · 급여 기간으로 연다 — 「출퇴근 기록 확인」 · 「출퇴근 기록 보기」. 기간은 아래 목록의 기간이고, 목록은
 * 그 직원의 기간 기록 전체(`fixAll`)다 — 경고 띠의 날짜(계약 종료 뒤 정상 기록 · 결근 · 휴무 · 첫 주의 지난달 날짜)를 찾을 수 있게(WHALEERP-664).
 * 직원은 레코드 id 로 좁히고(이름이 비슷한 다른 직원이 섞이지 않게), 퇴직자 명세서도 보이게 재직 상태는 전체로 연다.
 */
export function attendanceHref(p: { storeId: number; staffMemberId: number; staffName: string; periodStartDate: string; periodEndDate: string }): string {
  const q = new URLSearchParams({
    storeIds: String(p.storeId),
    staff: p.staffName,
    staffMemberId: String(p.staffMemberId),
    employment: "ALL",
    // 첫 주에 포함된 지난달 날짜도 경고 띠에 나오므로 그 주 월요일부터, 보정 대상이 아닌 기록도 보이게 기간 기록 전체로(WHALEERP-664)
    fixFrom: mondayOf(p.periodStartDate),
    fixTo: p.periodEndDate,
    fixAll: "1",
  });
  return `/attendance-records?${q.toString()}`;
}

// 공제(4대보험 · 세금) 보이는 순서 — 일반 급여명세서처럼 4대보험(국민연금 · 건강보험 · 장기요양보험 · 고용보험)을 먼저 모으고 세금(소득세 · 지방소득세), 3.3% 는 끝
// (2026-11-19 사용자 지정, api 는 고용보험을 장기요양보험 앞에 준다). 공제 칸과 「금액 미입력」 사유 글자가 같이 쓴다
const DEDUCTION_ORDER = [
  "NATIONAL_PENSION",
  "HEALTH_INSURANCE",
  "LONG_TERM_CARE_INSURANCE",
  "EMPLOYMENT_INSURANCE",
  "INCOME_TAX",
  "LOCAL_INCOME_TAX",
  "BUSINESS_INCOME_TAX",
  "BUSINESS_LOCAL_INCOME_TAX",
];

/** 공제 줄을 위 순서로 — 모르는 코드는 받은 순서대로 뒤에 */
export function sortDeductions<T extends Pick<PayslipItem, "itemCode">>(items: readonly T[]): T[] {
  const rank = (code: string) => {
    const i = DEDUCTION_ORDER.indexOf(code);
    return i < 0 ? DEDUCTION_ORDER.length : i;
  };
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item.itemCode) - rank(b.item.itemCode) || a.index - b.index)
    .map((x) => x.item);
}

/**
 * 상세 「검토 사유」 줄 — api 가 준 사유 줄에, 저장된 공제 칸 · 종류 있는 상여 줄이 비었으면 「금액 미입력」 줄을 더한다(운영 정책 PAY-06,
 * 재영 2026-10-28 · WHALEERP-796). 금액 미입력은 사유 줄로 저장되지 않고 칸으로 판정한다 — 목록의 검토 대기 사유와 같은 기준(작성 중 ·
 * 검토 중, 보이는 지급 밖 칸과 종류 있는 상여 줄 가운데 넣지 않은 것 — 옛 「상여」 줄은 세지 않음, isAmountMissing)이다. 저장한 값 기준이라 임시저장 전 고친 칸은 반영되지 않는다(금액 칸 아래
 * 빨간 띠는 입력 중인 값을 따른다). 더한 줄의 id 는 0 이다(api 사유 id 는 1 부터).
 */
export function detailReviewReasons(
  payslip: Pick<PayslipDetail, "status" | "isWithholdingApplied" | "isHealthPensionInsured" | "isEmploymentInjuryInsured" | "reviewReasons" | "items">,
): PayslipReviewReason[] {
  // 금액 미입력은 저장된 사유 줄이 아니라 칸으로만 판정한다 — 예전 데이터에 줄이 남아 있어도 두 번 보이지 않게 뺀다
  const stored = payslip.reviewReasons.filter((r) => r.reviewReason !== "DEDUCTION_MISSING");
  if (payslip.status !== "DRAFTING" && payslip.status !== "REVIEWING") return stored;
  const blank = payslip.items.filter((i) => isAmountMissing(i, payslip.isWithholdingApplied, payslip));
  if (!blank.length) return stored;
  // 공제 줄만 공제 순서로, 상여 줄은 받은 순서대로 그 뒤에(api 는 상여 줄을 추가 공제보다 앞에 준다)
  const ordered = [...sortDeductions(blank.filter((i) => !isBonusLine(i))), ...blank.filter(isBonusLine)];
  return [
    ...stored,
    { payslipReviewReasonId: 0, reviewReason: "DEDUCTION_MISSING", detail: ordered.map((i) => i.itemName).join(", "), acknowledgedAt: null },
  ];
}

/**
 * 검토 사유 상세 글자(api 가 준 문장)를 화면에 맞게 줄을 나눈다 — 경고 띠와 「검토 대상 항목」 표가 같이 쓴다(2026-11-19 사용자 지정).
 * 「확인 필요 기록 포함」 문장(「근무지 반경 밖 퇴근, 위치 조작 감지 등의 사유로 확인이 필요한 출퇴근 기록이 N건 있습니다.」)은 api 가 그대로
 * 주므로 바꾸지 않는다(WHALEERP-757 — 전에는 api 의 옛 문장을 여기서 바꿨다).
 *
 * 날짜 목록이 붙은 문장(출퇴근 누락 「…날이 2일 있습니다(11월 5일 퇴근 미등록, 11월 3일 출근·퇴근 미등록).」 · 계약 만료 후 기록
 * 「…2일 있습니다(11월 21일, 11월 22일).」)은 「…있습니다.」 아래로 유형마다 한 줄 — 「· 출근 · 퇴근 기록 없음: 11월 3일(화), 11월 7일(토)」
 * · 「· 퇴근 기록 없음: 11월 5일(목)」(날짜 순, 요일, 「미등록」은 「기록 없음」, 유형이 없는 계약 만료 후 기록은 「· 11월 21일(토), …」 한 줄,
 * api 의 「외 N일」은 마지막 줄 「· 외 N일」). 요일은 급여 기간 시작일의 연도로 셈하고, 기간 시작 달보다 뒤 달의 날짜는 앞 해다(1월 명세서의
 * 첫 주에 걸친 12월). 날짜로 읽지 못하면 괄호째 다음 줄에 둔다. 이어지는 문장도 줄을 바꾼다 — 화면은 whitespace-pre-line(2026-11-23 사용자 지정).
 */
export function reviewDetailText(text: string, periodStartDate?: string): string {
  return text
    .replace(/^(.*있습니다)\((.*)\)\.$/, (_, head: string, list: string) => `${head}.\n${dayLines(list, periodStartDate) ?? `(${list})`}`)
    .replace(/\. (?=\S)/g, ".\n");
}

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
const DAY_ITEM = /^(\d{1,2})월 (\d{1,2})일(?: (출근·퇴근|퇴근) 미등록)?$/;

/** month 월이 기준(startYear 년 startMonth 월)에서 가장 가까운 해 — 앞뒤 6달 안 */
function nearestYear(startYear: number, startMonth: number, month: number): number {
  const diff = month - (startMonth || month);
  return diff > 6 ? startYear - 1 : diff < -6 ? startYear + 1 : startYear;
}

/** 「11월 5일 퇴근 미등록, 11월 3일 출근·퇴근 미등록 외 2일」 → 유형별 줄 「· 출근 · 퇴근 기록 없음: 11월 3일(화)」. 한 항목이라도 못 읽으면 null */
function dayLines(list: string, periodStartDate?: string): string | null {
  const more = list.match(/ 외 (\d+)일$/);
  const items = (more ? list.slice(0, -more[0].length) : list).split(", ");
  const [startYear, startMonth] = (periodStartDate ?? "").split("-").map(Number);
  const groups = new Map<string, { key: number; text: string }[]>([["출근·퇴근", []], ["퇴근", []], ["", []]]);
  for (const item of items) {
    const m = item.match(DAY_ITEM);
    if (!m) return null;
    const month = Number(m[1]);
    const day = Number(m[2]);
    // 날짜엔 연도가 없다 — 기준일(출퇴근 참조 기간 시작)에 가장 가까운 해로 잡는다(12월 명세서의 1월 날짜 · 첫 주의 지난해 12월 날짜)
    const year = startYear ? nearestYear(startYear, startMonth, month) : null;
    const weekday = year ? `(${WEEKDAY_KO[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]})` : "";
    groups.get(m[3] ?? "")!.push({ key: (year ?? 0) * 10000 + month * 100 + day, text: `${month}월 ${day}일${weekday}` });
  }
  const label: Record<string, string> = { "출근·퇴근": "출근 · 퇴근 기록 없음: ", 퇴근: "퇴근 기록 없음: ", "": "" };
  const lines = [...groups]
    .filter(([, days]) => days.length > 0)
    .map(([kind, days]) => `· ${label[kind]}${days.sort((x, y) => x.key - y.key).map((d) => d.text).join(", ")}`);
  if (more) lines.push(`· 외 ${more[1]}일`);
  return lines.join("\n");
}

/**
 * 위쪽 경고 띠 — 한 줄로 「⚠ 검토가 필요한 사유가 N건 있습니다. 오른쪽 검토 사유를 확인하고, 문제가 없으면 [확정]해 주세요.」. 사유 내용은 오른쪽
 * 「검토 사유」 표에만 둔다 — 띠와 표에 같은 문장이 두 번 나왔다(2026-11-19 사용자 지정). 건수는 표와 같게 금액 미입력까지 센다. 이미 확인한
 * 사유(확정 때 확인됨)는 빼고, 남은 것이 금액 미입력뿐이면 띠를 두지 않는다 — 합계 아래 빨간 띠가 따로 말한다. 띠가 없으면 null.
 */
export function reviewBand(
  reasons: readonly PayslipReviewReason[],
  /** 아직 확정할 수 없으면 확정할 수 있는 첫날(confirmBlockedUntil) — 그때는 [확정]하라고 하지 않고 그날을 알린다(2026-11-23 사용자 지정) */
  blockedUntil: string | null = null,
): { title: string; desc: string; inline: boolean } | null {
  const open = reasons.filter((r) => r.acknowledgedAt === null);
  if (!open.some((r) => r.reviewReason !== "DEDUCTION_MISSING")) return null;
  const desc = blockedUntil
    ? `오른쪽 검토 사유를 확인해 주세요. ${blockedUntil}부터 확정할 수 있습니다.`
    : "오른쪽 검토 사유를 확인하고, 문제가 없으면 [확정]해 주세요.";
  return { title: `검토가 필요한 사유가 ${open.length}건 있습니다.`, desc, inline: true };
}

/**
 * 「금액 미입력」의 [금액 칸으로 이동]이 갈 상자 — 비어 있는 기본 공제(3.3% 포함)가 있으면 「공제 항목(4대보험 · 세금)」, 추가 공제만 비었으면
 * 「공제 항목(추가)」, 빈 칸이 종류 있는 상여 줄뿐이면 「지급 항목」(옛 「상여」 줄은 세지 않음, WHALEERP-796 D9). 늘 기본 공제 상자로 가면 빈 칸이 추가 공제에만 있을 때 다 채운 상자로 갔다(ip-code-review)
 */
export function deductionAnchor(
  payslip: Pick<PayslipDetail, "isWithholdingApplied" | "isHealthPensionInsured" | "isEmploymentInjuryInsured" | "items">,
): "#earnings" | "#deduction-basic" | "#deduction-additional" {
  const blank = payslip.items.filter((i) => isAmountMissing(i, payslip.isWithholdingApplied, payslip));
  const deductions = blank.filter((i) => !isBonusLine(i));
  if (blank.length > 0 && deductions.length === 0) return "#earnings";
  return deductions.length > 0 && deductions.every((i) => i.itemCategory === "ADDITIONAL") ? "#deduction-additional" : "#deduction-basic";
}
