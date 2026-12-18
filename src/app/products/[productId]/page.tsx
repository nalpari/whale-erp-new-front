import { notFound } from "next/navigation";
import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { getProduct } from "@/lib/products";
import { productDenied } from "../product-denied";
import { imageFailureText } from "../product-form-model";
import { ProductFrame } from "../product-parts";
import { backHrefOf, idOf, PATH } from "../products-query";
import { ProductDetailView } from "./product-detail-view";

// 상품 상세. 데모 docs/demo/src/pages/master/products-detail.mjs. 정책서 PL-10 ~ 15 · 44 ~ 48. 값은 수정 화면에서 고치고, 여기서는 상태 · 대상 점포 · 삭제만 한다.
export default async function ProductDetailPage({ params, searchParams }: PageProps<"/products/[productId]">) {
  const [{ productId: raw }, search] = await Promise.all([params, searchParams]);
  const id = idOf(raw);
  if (id === null) notFound();
  const product = await getProduct(id).catch(productDenied);
  if ("denied" in product)
    return (
      <ProductFrame>
        <NoticeBand title={product.denied} />
      </ProductFrame>
    );
  const [types, taxTypes, priceListTypes, promotionStatuses] = await Promise.all([getEnum("ProductType"), getEnum("ProductTaxType"), getEnum("PriceListType"), getEnum("PromotionStatus")]);
  return <ProductDetailView product={product} enums={{ types, taxTypes, priceListTypes, promotionStatuses }} backHref={backHrefOf(search.back, PATH)} imageFailed={imageFailureText(search.imageFailed)} />;
}
