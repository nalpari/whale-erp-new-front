import { notFound } from "next/navigation";
import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { getProduct, getProductChoices, getProductImageTypes } from "@/lib/products";
import { productDenied } from "../../product-denied";
import { ProductFormView } from "../../product-form";
import { ProductFrame, ProductPermission } from "../../product-parts";
import { backHrefOf, idOf, PATH } from "../../products-query";

// 단위 상품 수정 - 등록과 같은 폼을 상세 값으로 연다. 저장은 화면 전체를 보낸다.
export default async function EditProductPage({ params, searchParams }: PageProps<"/products/[productId]/edit">) {
  const [{ productId: raw }, search] = await Promise.all([params, searchParams]);
  const id = idOf(raw);
  if (id === null) notFound();
  const loaded = await Promise.all([getProduct(id), getProductChoices()]).catch(productDenied);
  if ("denied" in loaded)
    return (
      <ProductFrame>
        <NoticeBand title={loaded.denied} />
      </ProductFrame>
    );
  const [product, choices] = loaded;
  const [types, taxTypes, imageTypes] = await Promise.all([getEnum("ProductType"), getEnum("ProductTaxType"), getProductImageTypes()]);
  return (
    <ProductFrame>
      <ProductPermission action="update">
        <ProductFormView product={product} choices={choices} enums={{ types, taxTypes }} imageTypes={imageTypes} backHref={backHrefOf(search.back, PATH)} />
      </ProductPermission>
    </ProductFrame>
  );
}
