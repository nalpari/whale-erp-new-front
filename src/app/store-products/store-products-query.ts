// 점포 상품 관리 화면의 URL 쿼리(?store=&tab=&list=). node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
// 화면 상태는 URL 에만 둔다. 기본값은 URL 에서 빼고, 이상한 값은 오류 없이 그 칸만 기본값으로 돌린다(base-info-list.ts 와 같은 규칙).
import { firstOf, isValidId, type RawSearch } from "../../lib/base-info-list.ts";
import type { Scope } from "../../lib/browser-storage.ts";

export const PATH = "/store-products";

// 탭은 C안(위쪽 탭, 2026-12-23 사용자 결정) — 상품 리스트 일정이 처음 탭이라 주소에서 뺀다
export type StoreProductsTab = "schedule" | "products" | "categories";
export type StoreProductsQuery = { store: number | null; tab: StoreProductsTab; list: number | null; };

const idParam = (raw: string | string[] | undefined) => {
  const v = firstOf(raw) ?? "";
  const id = /^\d{1,10}$/.test(v) ? Number(v) : 0;
  return isValidId(id) ? id : null;
};

export const parseStoreProductsQuery = (raw: RawSearch): StoreProductsQuery => ({
  store: idParam(raw.store),
  tab: ((t) => (t === "products" || t === "categories" ? t : "schedule"))(firstOf(raw.tab)),
  list: idParam(raw.list),
});

/**
 * 화면에 열 점포 — 주소의 점포(?store=)가 앞서고, 없으면 헤더 점포 범위(?scope=)를 따른다(2026-12-29 사용자 지정): 점포 하나면 그 점포(폐점도),
 * 직영 · 가맹이면 그 유형의 폐점이 아닌 첫 점포. 전체이거나 맞는 점포가 없으면 폐점이 아닌 첫 점포, 폐점뿐이면 첫 점포다. stores 는 비어 있지 않다.
 */
export function openingStore<T extends { storeId: number; storeTypeCode: string; storeStatusCode: string }>(stores: readonly T[], wanted: number | null, scope: Scope | null): T {
  const open = stores.filter((s) => s.storeStatusCode !== "CLOSED");
  return (
    stores.find((s) => s.storeId === wanted) ??
    (scope?.type === "STORE" ? stores.find((s) => s.storeId === scope.storeId) : open.find((s) => s.storeTypeCode === scope?.type)) ??
    open[0] ??
    stores[0]
  );
}

export function storeProductsHref(q: StoreProductsQuery): string {
  const search = new URLSearchParams();
  if (q.store !== null) search.set("store", String(q.store));
  if (q.tab !== "schedule") search.set("tab", q.tab);
  if (q.list !== null) search.set("list", String(q.list));
  const text = search.toString();
  return text ? `${PATH}?${text}` : PATH;
}
