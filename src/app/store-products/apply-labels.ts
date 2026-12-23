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

/** 적용에 건 상품 리스트 — 기본 먼저, 다음 기간 시작일순. 같은 리스트를 기간 여럿에 걸어도 이름만 한 번(어느 기간의 가격인지는 가격 기준일로 고른다) */
export function appliedLists(apply: { base: Row; periods: Row[] }): { productListId: number; label: string }[] {
  const periods = [...apply.periods].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
  return [...new Map([apply.base, ...periods].map((row) => [row.productListId, row.productListName]))].map(([productListId, label]) => ({ productListId, label }));
}
