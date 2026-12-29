import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import type { RawSearch } from "@/lib/base-info-list";
import { kstToday } from "@/lib/staff-members";
import { getStoreApply, getStoreCategories, getStoreProductRows, getStoreProductStores } from "@/lib/store-products";
import { appliedLists } from "./apply-labels";
import { parseStoreProductsQuery, storeProductsHref } from "./store-products-query";
import { NoStoreProductsStores, TITLE } from "./store-products-frame";
import { StoreProductsView } from "./store-products-view";

// 기초정보관리 「점포 상품 관리」. 데모 docs/demo/src/pages/master/store-products.mjs, 정책서 PL-38 ~ 43.
// 점포 · 탭 · 상품 리스트는 주소(?store=&tab=&list=&date=)에 두고, 이 서버 화면이 그 조합의 자료를 받는다 — 바꾸면 주소를 옮겨 다시 받는다.
export default async function StoreProductsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseStoreProductsQuery(await searchParams);
  const loaded = await getStoreProductStores().catch((e: unknown) => {
    const notice = deniedMessageOf(e);
    if (notice === null) throw e;
    return { notice };
  });
  if ("notice" in loaded)
    return (
      <>
        <PageBar title={TITLE} />
        <div className="p-[24px]">
          <NoticeBand title={loaded.notice} />
        </div>
      </>
    );
  const stores = loaded.items;
  if (stores.length === 0) return <NoStoreProductsStores />;
  if (query.store === null || !stores.some((s) => s.storeId === query.store)) redirect(await bpHref(storeProductsHref({ ...query, store: stores[0].storeId, list: null, date: null })));

  const today = kstToday();
  const apply = await getStoreApply(query.store);
  const lists = appliedLists(apply, today);
  const picked = lists.find((l) => l.productListId === query.list) ?? lists[0];
  const list = picked.productListId;
  // 주소의 리스트가 더는 걸려 있지 않아 처음 리스트로 바뀌면 기준일도 새로 맞춘다. 오늘 판매 중인 리스트의 기준일은 오늘이다(PL-6)
  const date = (query.list === null || list === query.list ? query.date : null) ?? (picked.selling ? today : null);
  const [rows, categories, services, reasons, promotionStatuses, listRoles] = await Promise.all([
    // 삭제된 리스트는 api 가 상품 · 분류를 주지 않는다(400) — 부르지 않고 화면이 안내한다
    query.tab === "products" && !picked.deleted ? getStoreProductRows(query.store, list, date) : null,
    query.tab === "categories" && !picked.deleted ? getStoreCategories(query.store, list) : null,
    getEnum("SalesService"),
    getEnum("StoreProductHiddenReason"),
    getEnum("PromotionStatus"),
    getEnum("ProductListRole"),
  ]);
  return (
    <StoreProductsView
      key={query.store}
      query={{ ...query, list, date }}
      stores={stores}
      apply={apply}
      lists={lists}
      rows={rows}
      categories={categories}
      services={services}
      reasons={reasons}
      promotionStatuses={promotionStatuses}
      listRoles={listRoles}
      today={today}
    />
  );
}
