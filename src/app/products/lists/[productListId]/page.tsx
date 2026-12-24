import { notFound } from "next/navigation";
import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { getProductList } from "@/lib/product-lists";
import { productDenied } from "../../product-denied";
import { ProductFrame } from "../../product-parts";
import { backHrefOf, idOf, LISTS_PATH } from "../../products-query";
import { ProductListDetailView } from "./product-list-detail-view";

// 상품 리스트 상세. 데모 docs/demo/src/pages/master/product-lists-detail.mjs. 정책서 PL-16 ~ 19. 없는 것 · 표준 상품 리스트는 404.
export default async function ProductListDetailPage({ params, searchParams }: PageProps<"/products/lists/[productListId]">) {
  const [{ productListId: raw }, search] = await Promise.all([params, searchParams]);
  const id = idOf(raw);
  if (id === null) notFound();
  const list = await getProductList(id).catch(productDenied);
  if ("denied" in list)
    return (
      <ProductFrame>
        <NoticeBand title={list.denied} />
      </ProductFrame>
    );
  const [priceListTypes, promotionStatuses, productTypes] = await Promise.all([getEnum("PriceListType"), getEnum("PromotionStatus"), getEnum("ProductType")]);
  // 담은 상품 전부(products, deprecated)는 화면에 넘기지 않는다 - 수천 개면 화면을 받을 때마다 통째로 실려 간다. 화면은 쪽 조회로 받는다
  const { products, ...view } = list;
  void products;
  return <ProductListDetailView list={view} enums={{ priceListTypes, promotionStatuses, productTypes }} backHref={backHrefOf(search.back, LISTS_PATH)} />;
}
