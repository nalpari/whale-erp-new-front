import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf } from "@/lib/api";
import { lastPageOf, parseBaseInfoQuery, type RawSearch } from "@/lib/base-info-list";
import { getProductLists } from "@/lib/product-lists";
import { TITLE } from "../product-parts";
import { isEmptied, productListsApiSearch, productListsHref } from "../products-query";
import { ProductListsView } from "./product-lists-view";

// 상품 정보 관리 「상품 리스트」 탭. 데모 docs/demo/src/pages/master/product-lists.mjs. 정책서 PL-16 ~ 19. 표준 상품 리스트는 api 가 주지 않는다.
export default async function ProductListsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseBaseInfoQuery(await searchParams);
  const list = await getProductLists(productListsApiSearch(query)).catch((e: unknown) => {
    const notice = deniedMessageOf(e);
    if (notice === null) throw e;
    return { notice };
  });
  if ("notice" in list)
    return (
      <>
        <PageBar title={TITLE} />
        <div className="p-[24px]">
          <NoticeBand title={list.notice} />
        </div>
      </>
    );

  const emptied = isEmptied(query);
  const items = emptied ? [] : list.items;
  const total = emptied ? 0 : list.total;
  const page = lastPageOf(query, items.length, total);
  if (page !== null) redirect(await bpHref(productListsHref({ ...query, page })));
  return (
    <ProductListsView query={query} items={items} total={total} counts={list.counts} empty={list.counts.productLists === 0 ? "등록된 상품 리스트가 없습니다." : "조건에 맞는 상품 리스트가 없습니다."} />
  );
}
