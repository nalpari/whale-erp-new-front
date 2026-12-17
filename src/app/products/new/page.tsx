import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { getProductChoices, getProductImageTypes } from "@/lib/products";
import { productDenied } from "../product-denied";
import { ProductFormView } from "../product-form";
import { ProductFrame, ProductPermission } from "../product-parts";
import { backHrefOf, PATH } from "../products-query";

// 단위 상품 등록. 데모 docs/demo/src/pages/master/products-new.mjs. 새 상품은 늘 비활성으로 만들어진다(정책서 PL-13).
export default async function NewProductPage({ searchParams }: PageProps<"/products/new">) {
  const search = await searchParams;
  const choices = await getProductChoices().catch(productDenied);
  if ("denied" in choices)
    return (
      <ProductFrame>
        <NoticeBand title={choices.denied} />
      </ProductFrame>
    );
  const [types, taxTypes, imageTypes] = await Promise.all([getEnum("ProductType"), getEnum("ProductTaxType"), getProductImageTypes()]);
  return (
    <ProductFrame>
      <ProductPermission action="create">
        <ProductFormView choices={choices} enums={{ types, taxTypes }} imageTypes={imageTypes} backHref={backHrefOf(search.back, PATH)} />
      </ProductPermission>
    </ProductFrame>
  );
}
