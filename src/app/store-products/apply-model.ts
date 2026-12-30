// 점포 적용 초안(달력 · 편집 칸이 고치는 값)과 그 규칙. node --test 가 직접 읽는다.
// 저장 규칙의 최종 판정은 api(schedule-rules.ts)다. 화면은 데모처럼 기간 오류를 미리 칠하고 저장을 막는다(D2, 2026-12-18).
import { splitByPastBase } from "./apply-cal.ts";
import { periodState, shortDate } from "./apply-labels.ts";

export type DraftRow = { productListId: number | null; startDate: string | null; endDate: string | null; generalPriceListId: number | null; promotionPriceListId: number | null };
/** 달력에 놓는 조합 — 날짜 없는 줄 */
export type Combo = Pick<DraftRow, "productListId" | "generalPriceListId" | "promotionPriceListId">;
export type Draft = { base: DraftRow; periods: DraftRow[] };

/** 일반 가격 리스트를 걸지 않았을 때의 이름 — 상품 정보의 표준가격으로 판다 */
export const STANDARD_PRICE = "표준가";

type SavedRow = { productListId: number; startDate: string | null; endDate: string | null; generalPriceListId: number | null; promotionPriceListId: number | null };

const rowOf = (r: SavedRow): DraftRow => ({ productListId: r.productListId, startDate: r.startDate, endDate: r.endDate, generalPriceListId: r.generalPriceListId, promotionPriceListId: r.promotionPriceListId });

export const draftOf = (apply: { base: SavedRow; periods: SavedRow[] }): Draft => ({ base: rowOf(apply.base), periods: apply.periods.map(rowOf) });

/** 저장한 것과 다른가를 가르는 키 */
export const draftKey = (d: Draft) => JSON.stringify([d.base, d.periods].flat().map(rowKey));
const rowKey = (r: DraftRow) => JSON.stringify([r.productListId, r.startDate, r.endDate, r.generalPriceListId, r.promotionPriceListId]);

/** 기간 오류 — 종료일이 앞선 줄(rev)은 겹침을 따지지 않는다. 앞 종료일 = 뒤 시작일도 겹침 */
export function periodErrors(periods: DraftRow[], names: Map<number, string>): { bad: Record<number, "overlap" | "rev">; messages: string[] } {
  const bad: Record<number, "overlap" | "rev"> = {};
  const ok = (r: DraftRow) => !!r.startDate && !!r.endDate && r.startDate <= r.endDate;
  periods.forEach((a, i) =>
    periods.forEach((b, j) => {
      if (i < j && ok(a) && ok(b) && a.startDate! <= b.endDate! && b.startDate! <= a.endDate!) bad[i] = bad[j] = "overlap";
    }),
  );
  const messages: string[] = [];
  periods.forEach((r, i) => {
    const name = `${(r.productListId !== null && names.get(r.productListId)) || "상품 리스트 선택 전"}(${shortDate(r.startDate)} ~ ${shortDate(r.endDate)})`;
    if (r.startDate && r.endDate && r.endDate < r.startDate) {
      bad[i] = "rev";
      messages.push(`${name}: 종료일은 시작일 이후로 선택해 주세요.`);
    } else if (bad[i]) messages.push(`${name}: 다른 기간 상품 리스트와 기간이 겹칩니다.`);
  });
  return { bad, messages };
}

/** PUT /store-products/:storeId 요청 — 리스트 · 날짜를 다 고르지 않은 기간 줄은 뺀다(기본 줄은 리스트를 늘 고른 채로 둔다) */
export function toSaveInput(d: Draft, updatedAt: string | null) {
  return {
    base: { productListId: d.base.productListId!, generalPriceListId: d.base.generalPriceListId, promotionPriceListId: d.base.promotionPriceListId },
    periods: d.periods
      .filter((r) => r.productListId !== null && r.startDate && r.endDate)
      .map((r) => ({ productListId: r.productListId!, startDate: r.startDate!, endDate: r.endDate!, generalPriceListId: r.generalPriceListId, promotionPriceListId: r.promotionPriceListId })),
    updatedAt,
  };
}

/** 'YYYY-MM-DD' 에 n 일 — UTC 자정으로 셈해 시간대에 흔들리지 않는다 */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type YearRow = { key: "base" | number; kind: "기본" | "기간"; from: string; to: string; days: number; productListName: string; general: string; promotion: string; state: string; original?: { from: string; to: string } };
type Described = { productListName: string; general: string; promotion: string };
type PastBaseRow = { productListName: string; startDate: string | null; endDate: string; generalPriceListName: string | null; promotionPriceListName: string | null };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;

/** 연도별 표 — 그 해 1/1 ~ 12/31 을 기간 줄과 그 사이의 기본 줄로 빈틈없이. 해를 넘는 기간은 그 해 안만 + original, 겹친 날은 두 기간 줄에 모두 */
export function yearRows(d: Draft, year: number, describe: (row: DraftRow) => Described, today: string, pastBases: PastBaseRow[] = []): YearRow[] {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const periods = d.periods
    .map((row, key) => ({ row, key }))
    .filter(({ row }) => row.startDate && row.endDate && row.startDate <= row.endDate && row.startDate <= last && row.endDate >= first)
    .sort((a, b) => a.row.startDate!.localeCompare(b.row.startDate!));
  const rows: YearRow[] = [];
  // 지난 기본이 있던 날은 그 값으로(PL-3)
  const base = (from: string, to: string) =>
    splitByPastBase([{ from, to }], pastBases).forEach((seg) => {
      const past = seg.past === undefined ? null : pastBases[seg.past];
      const described = past ? { productListName: past.productListName, general: past.generalPriceListName ?? STANDARD_PRICE, promotion: past.promotionPriceListName ?? "-" } : describe(d.base);
      rows.push({ key: "base", kind: "기본", from: seg.from, to: seg.to, days: daysBetween(seg.from, seg.to), ...described, state: periodState({ startDate: seg.from, endDate: seg.to }, today) });
    });
  let cursor = first;
  for (const { row, key } of periods) {
    const from = row.startDate! < first ? first : row.startDate!;
    const to = row.endDate! > last ? last : row.endDate!;
    if (from > cursor) base(cursor, addDays(from, -1));
    const cut = from !== row.startDate || to !== row.endDate;
    rows.push({ key, kind: "기간", from, to, days: daysBetween(from, to), ...describe(row), state: periodState(row, today), ...(cut ? { original: { from: row.startDate!, to: row.endDate! } } : {}) });
    if (to >= cursor) cursor = addDays(to, 1);
  }
  if (cursor <= last && cursor.startsWith(String(year))) base(cursor, last);
  return rows;
}

/** 지난 날짜 규칙의 문구 — api schedule-rules PAST_MESSAGES 와 같다 */
export const PAST_MESSAGES = {
  ended: "종료된 기간은 변경하거나 삭제할 수 없습니다.",
  running: "진행 중인 기간은 시작일 · 상품 리스트 · 가격을 변경하거나 삭제할 수 없습니다.",
  runningEnd: "진행 중인 기간의 종료일은 오늘 이후로 선택해 주세요.",
  start: "지난 날짜에는 기간을 등록하거나 옮길 수 없습니다. 시작일은 오늘 이후로 선택해 주세요.",
} as const;

const sameStart = (row: DraftRow, s: DraftRow) =>
  row.productListId === s.productListId && row.startDate === s.startDate && row.generalPriceListId === s.generalPriceListId && row.promotionPriceListId === s.promotionPriceListId;

/** 저장된 지난 기간이면 그 상태 — ended 는 보기만, running 은 종료일만 오늘 이후로 바꾼다(2026-12-23 사용자 결정) */
export function lockOf(row: DraftRow, saved: DraftRow[], today: string): "ended" | "running" | null {
  if (!row.startDate || row.startDate >= today) return null;
  const s = saved.find((s) => sameStart(row, s) && !!s.endDate && (s.endDate >= today || s.endDate === row.endDate));
  return !s ? null : s.endDate! < today ? "ended" : "running";
}

/** 지난 날짜 오류 — api pastError 와 같은 규칙. bad 는 칠할 줄, 삭제처럼 줄이 없는 오류는 messages 에만 */
export function pastErrors(periods: DraftRow[], saved: DraftRow[], today: string): { bad: number[]; messages: string[] } {
  const messages = new Set<string>();
  const bad: number[] = [];
  for (const s of saved) {
    if (!s.startDate || !s.endDate || s.startDate >= today) continue;
    const kept = periods.filter((row) => sameStart(row, s));
    if (s.endDate < today) {
      if (!kept.some((row) => row.endDate === s.endDate)) messages.add(PAST_MESSAGES.ended);
    } else if (!kept.length) messages.add(PAST_MESSAGES.running);
    else if (!kept.some((row) => !!row.endDate && row.endDate >= today)) messages.add(PAST_MESSAGES.runningEnd);
  }
  periods.forEach((row, i) => {
    const lock = lockOf(row, saved, today);
    if (row.startDate && row.startDate < today && !lock) {
      bad.push(i);
      messages.add(PAST_MESSAGES.start);
    } else if (lock === "running" && (!row.endDate || row.endDate < today)) bad.push(i);
  });
  return { bad, messages: [...messages] };
}

/**
 * 서버 액션 호출 자체가 거절됐을 때(응답을 못 받음 — 끊김 · 배포 어긋남). 처리됐을 수도 있어 화면을 새로 받고 확인을 권한다(bp-admins unknownResult 와 같다).
 * status 가 없으면 이 실패다
 */
export const unknownResult =
  (what: string) =>
  (error: unknown): { ok: false; status: undefined; message: string } => {
    console.error(`점포 상품 관리 ${what} 호출 실패`, error);
    return { ok: false, status: undefined, message: `${what} 결과를 확인하지 못했습니다. 화면을 새로 받았으니 처리됐는지 확인한 뒤 다시 시도해 주세요.` };
  };

/** [상품 보기] — 저장된 줄이면 그 일정 줄 ID(기본 줄이 없는 옛 데이터는 null), 볼 수 없으면 이유. api 는 저장된 줄만 셈한다 */
export function productsViewOf(
  row: DraftRow,
  savedRows: (SavedRow & { productListScheduleId: number | null; isProductListDeleted: boolean })[],
): { scheduleId: number | null; reason?: undefined } | { reason: string } {
  const key = rowKey(row);
  const saved = savedRows.find((s) => rowKey(s) === key);
  if (!saved) return { reason: "저장하지 않은 일정입니다. 저장한 뒤 확인해 주세요." };
  if (saved.isProductListDeleted) return { reason: "삭제된 상품 리스트라 상품을 조회할 수 없습니다." };
  return { scheduleId: saved.productListScheduleId };
}

/**
 * 다시 받은 일정(latest)으로 초안을 바꿀지 — 다른 화면처럼 화면이 다시 읽혀도 고친 일정은 유지한다.
 * 바꾸는 경우: 내 저장 · 409 뒤(reloadNext), 고친 것이 없을 때, 받은 일정이 지금 초안과 같을 때(결과 모름 뒤 실제로 저장된 경우)
 */
export function shouldAdopt(draft: Draft, base: { base: SavedRow; periods: SavedRow[] }, latest: { base: SavedRow; periods: SavedRow[] }, reloadNext: boolean): boolean {
  if (latest === base) return false;
  const key = draftKey(draft);
  return reloadNext || key === draftKey(draftOf(base)) || key === draftKey(draftOf(latest));
}
