// 상품 탭 줄 거르기 · 건수 · 빈 문구 · 안 보이는 이유의 이동 링크(데모 productsPanel). node --test 가 직접 읽는다.

export type RowFilter = "all" | "show" | "hide" | "sold";
export type HiddenReason = "PRODUCT_INACTIVE" | "LIST_INACTIVE" | "NOT_TARGET_STORE" | "UNCATEGORIZED" | "CATEGORY_OFF_AT_STORE";
type Row = { productCode: string; name: string; visibility: "VISIBLE" | "PARTIAL" | "HIDDEN"; isSoldOut: boolean };

const matches: Record<RowFilter, (r: Row) => boolean> = {
  all: () => true,
  show: (r) => r.visibility === "VISIBLE",
  hide: (r) => r.visibility !== "VISIBLE",
  sold: (r) => r.isSoldOut,
};

export function filterRows<T extends Row>(rows: T[], filter: RowFilter, keyword: string): T[] {
  const k = keyword.trim().toLowerCase();
  return rows.filter((r) => matches[filter](r) && (!k || r.name.toLowerCase().includes(k) || r.productCode.toLowerCase().includes(k)));
}

export const countRows = (rows: Row[]) => ({ all: rows.length, show: rows.filter(matches.show).length, hide: rows.filter(matches.hide).length, sold: rows.filter(matches.sold).length });

export const emptyText = (filter: RowFilter) => (filter === "hide" ? "안 보이는 상품이 없습니다." : filter === "sold" ? "품절인 상품이 없습니다." : "조건에 맞는 상품이 없습니다.");

export function reasonLink(reason: HiddenReason, productId: number): { label: string; href: string } {
  if (reason === "PRODUCT_INACTIVE") return { label: "상품 상세 ›", href: `/products/${productId}` };
  if (reason === "LIST_INACTIVE" || reason === "NOT_TARGET_STORE") return { label: "상품 리스트 ›", href: "/products/lists" };
  return { label: "카테고리 ›", href: "/categories" };
}
