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

/** 적용에 건 상품 리스트 — 기본 먼저, 다음 기간 시작일순, 같은 리스트는 한 번(그 리스트가 처음 나온 줄의 글자) */
export function appliedLists(apply: { base: Row; periods: Row[] }, today: string): { productListId: number; label: string }[] {
  const periods = [...apply.periods].sort((a, b) => (a.startDate ?? "").localeCompare(b.startDate ?? ""));
  const seen = new Set<number>();
  const out: { productListId: number; label: string }[] = [];
  for (const [i, row] of [apply.base, ...periods].entries()) {
    if (seen.has(row.productListId)) continue;
    seen.add(row.productListId);
    const label = i === 0 ? `${row.productListName} — 기본` : `${row.productListName} — 기간 ${shortDate(row.startDate)} ~ ${shortDate(row.endDate)} · ${periodState(row, today)}`;
    out.push({ productListId: row.productListId, label });
  }
  return out;
}
