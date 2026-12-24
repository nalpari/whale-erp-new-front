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
 *  예정된 기본(plannedBases)은 기본 뒤. 같은 리스트를 기간 여럿에 걸어도 이름만 한 번(어느 기간의 가격인지는 가격 기준일로 고른다). 삭제된 리스트는 제외한다(지난 기간에만 걸린 것, 2026-12-24 결정) */
export function appliedLists(apply: { base: Listed; periods: Listed[]; plannedBases?: Listed[] }, today: string): { productListId: number; label: string; selling: boolean }[] {
  const on = sellingOf(apply, today);
  const periods = [...apply.periods].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
  const rows = [on, apply.base, ...(apply.plannedBases ?? []), ...periods].filter((row) => !row.isProductListDeleted);
  return [...new Map(rows.map((row) => [row.productListId, row.productListName]))].map(([productListId, name]) => {
    const selling = productListId === on.productListId;
    return { productListId, label: selling ? `${name} · 오늘 판매 중` : name, selling };
  });
}
