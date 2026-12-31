// 점포 적용을 상품 · 카테고리 분류 탭 선택칸 글자로(데모 periodState · appliedKeys · listLabelOf). node --test 가 직접 읽는다.

type Dated = { startDate: string | null; endDate: string | null };
type Row = Dated & { productListId: number; productListName: string };

/** 날짜는 'YYYY-MM-DD' 문자열끼리 비교한다. today 는 한국 날짜 */
export function periodState(row: Dated, today: string): "종료" | "진행 중" | "예정" | "-" {
  if (!row.startDate || !row.endDate) return "-";
  if (row.endDate < today) return "종료";
  if (row.startDate > today) return "예정";
  return "진행 중";
}

/** 'YYYY-MM-DD' → 'MM.DD' */
export const shortDate = (date: string | null) => (date ? date.slice(5).replace("-", ".") : "");

type Listed = Row & { isProductListDeleted?: boolean };

/** 오늘 판매 중인 줄 — 오늘을 포함하는 기간 → 없으면 기본(PL-3 판매 규칙) */
export function sellingOf<T extends Row>(apply: { base: T; periods: T[] }, today: string): T {
  return apply.periods.find((p) => p.startDate && p.endDate && p.startDate <= today && today <= p.endDate) ?? apply.base;
}

/** 적용에 건 상품 리스트 — 오늘 판매 중인 리스트 먼저(이름 뒤 「 · 오늘 판매 중」, PL-6), 다음 기본 · 기간 시작일순.
 *  예정된 기본(plannedBases)은 기본 뒤. 같은 리스트를 기간 여럿에 걸어도 이름만 한 번. 삭제된 리스트(끝난 기간 · 폐점 점포의 기본)는 이름 뒤 「(삭제)」로 넣는다 —
 *  선택하면 그때의 상품 · 분류를 조회만 한다(2026-12-30 api, 전엔 끝난 기간의 삭제된 리스트를 제외했다). 지난 기본(baseHistories)은 지금 일정 줄이 아니라 넣지 않는다.
 *  폐점 점포는 「 · 오늘 판매 중」을 붙이지 않는다 */
export function appliedLists(
  apply: { base: Listed; periods: Listed[]; plannedBases?: Listed[]; isClosed?: boolean },
  today: string,
): { productListId: number; label: string; deleted: boolean }[] {
  const on = sellingOf(apply, today);
  const periods = [...apply.periods].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
  const rows = [on, apply.base, ...(apply.plannedBases ?? []), ...periods];
  return [...new Map(rows.map((row) => [row.productListId, row]))].map(([productListId, row]) => {
    const selling = productListId === on.productListId;
    const name = row.isProductListDeleted ? `${row.productListName}(삭제)` : row.productListName;
    // 폐점 점포는 판매하지 않아 「 · 오늘 판매 중」을 붙이지 않는다
    return { productListId, label: selling && !apply.isClosed ? `${name} · 오늘 판매 중` : name, deleted: !!row.isProductListDeleted };
  });
}

/**
 * 삭제된 리스트를 조회할 가격 기준일 — 그 리스트를 건 끝난 기간 중 마지막 줄의 종료일(그 줄의 기간 안 날짜). 삭제되지 않은 리스트 · 지금 기본(폐점 점포)이면
 * null 이고 보내지 않는다 — api 가 오늘 기본이면 오늘, 아니면 그 리스트 첫 줄의 시작일을 쓴다
 */
export function viewDateOf(apply: { base: Listed; periods: Listed[] }, productListId: number): string | null {
  // 지금 기본(폐점 점포 — 삭제를 막지 않는다)이면 오늘 기준이 맞다 — api 기본값을 쓴다
  if (apply.base.productListId === productListId) return null;
  const ended = apply.periods.filter((p) => p.productListId === productListId && p.isProductListDeleted && p.endDate);
  return ended.reduce<string | null>((last, p) => (last === null || p.endDate! > last ? p.endDate : last), null);
}
