import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import { firstOf, type RawSearch } from "@/lib/base-info-list";
import { kstToday } from "@/lib/staff-members";
import { scopeOfParam, withScope } from "@/lib/store-scope";
import { getStoreApply, getStoreCategories, getStoreProductRows, getStoreProductStores } from "@/lib/store-products";
import { appliedLists } from "./apply-labels";
import { openingStore, parseStoreProductsQuery, storeProductsHref } from "./store-products-query";
import { NoStoreProductsStores, TITLE } from "./store-products-frame";
import { StoreProductsView } from "./store-products-view";

// 기초정보관리 「점포 상품 관리」. 데모 docs/demo/src/pages/master/store-products.mjs, 정책서 PL-38 ~ 43.
// 점포 · 탭 · 상품 리스트는 주소(?store=&tab=&list=)에 두고, 이 서버 화면이 그 조합의 자료를 받는다 — 바꾸면 주소를 옮겨 다시 받는다.
// 주소에 점포가 없으면 헤더가 실은 점포 범위(?scope=)의 점포를 연다. scope 는 주소에 그대로 두어 뒤로 가기 때 헤더도 따라온다(admin-header.tsx).
export default async function StoreProductsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const raw = await searchParams;
  const query = parseStoreProductsQuery(raw);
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
  const scope = scopeOfParam(firstOf(raw.scope));
  const store = openingStore(stores, query.store, scope).storeId;
  // 연 점포를 주소에 고정한다 — 저장 뒤 다시 받을 때 「첫 점포」를 새로 계산하면 폐점 · 새 점포 때문에 보던 점포가 바뀐다
  if (query.store !== store) {
    const href = storeProductsHref({ ...query, store, list: null });
    redirect(await bpHref(scope ? withScope(href, scope) : href));
  }

  const today = kstToday();
  const apply = await getStoreApply(store);
  const lists = appliedLists(apply, today);
  const picked = lists.find((l) => l.productListId === query.list) ?? lists[0];
  const list = picked.productListId;
  const [rows, categories, services, reasons] = await Promise.all([
    // 삭제된 리스트는 api 가 상품 · 분류를 주지 않는다(400) — 부르지 않고 화면이 안내한다
    query.tab === "products" && !picked.deleted ? getStoreProductRows(store, list) : null,
    query.tab === "categories" && !picked.deleted ? getStoreCategories(store, list) : null,
    getEnum("SalesService"),
    getEnum("StoreProductHiddenReason"),
  ]);
  return (
    <StoreProductsView
      key={store}
      query={{ ...query, store, list }}
      stores={stores}
      apply={apply}
      lists={lists}
      rows={rows}
      categories={categories}
      services={services}
      reasons={reasons}
      today={today}
    />
  );
}
