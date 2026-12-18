// 점포 상품 관리 화면의 URL 쿼리(?store=&tab=&list=). node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
// 화면 상태는 URL 에만 둔다. 기본값은 URL 에서 빼고, 이상한 값은 오류 없이 그 칸만 기본값으로 돌린다(base-info-list.ts 와 같은 규칙).
import { firstOf, isValidId, type RawSearch } from "../../lib/base-info-list.ts";

export const PATH = "/store-products";

export type StoreProductsTab = "products" | "categories";
export type StoreProductsQuery = { store: number | null; tab: StoreProductsTab; list: number | null };

const idParam = (raw: string | string[] | undefined) => {
  const v = firstOf(raw) ?? "";
  const id = /^\d{1,10}$/.test(v) ? Number(v) : 0;
  return isValidId(id) ? id : null;
};

export const parseStoreProductsQuery = (raw: RawSearch): StoreProductsQuery => ({
  store: idParam(raw.store),
  tab: firstOf(raw.tab) === "categories" ? "categories" : "products",
  list: idParam(raw.list),
});

export function storeProductsHref(q: StoreProductsQuery): string {
  const search = new URLSearchParams();
  if (q.store !== null) search.set("store", String(q.store));
  if (q.tab !== "products") search.set("tab", q.tab);
  if (q.list !== null) search.set("list", String(q.list));
  const text = search.toString();
  return text ? `${PATH}?${text}` : PATH;
}
