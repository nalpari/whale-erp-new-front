import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { firstOf } from "@/lib/base-info-list";
import { getPriceChoices } from "@/lib/prices";
import { priceDenied } from "../price-denied";
import { PriceFrame } from "../price-parts";
import { PricePermission } from "../price-permission";
import { backHrefOf, idOf, type PriceListType } from "../prices-query";
import { PriceNewForm } from "./price-new-form";

// 가격 리스트 등록. 데모 docs/demo/src/pages/master/prices-new.mjs. ?type=promotion 으로 유형을, ?list={상품 리스트 id} 로 상품 리스트를 미리 고른다(상품 리스트 상세 [가격 리스트 등록]은 list 만 싣는다).
export default async function NewPricePage({ searchParams }: PageProps<"/prices/new">) {
  const search = await searchParams;
  const type: PriceListType = firstOf(search.type) === "promotion" ? "PROMOTION" : "GENERAL";
  const choices = await getPriceChoices().catch(priceDenied);
  if ("denied" in choices)
    return (
      <PriceFrame>
        <NoticeBand title={choices.denied} />
      </PriceFrame>
    );
  const [types, services] = await Promise.all([getEnum("PriceListType"), getEnum("SalesService")]);
  return (
    <PricePermission action="create">
      <PriceNewForm choices={choices.productLists} types={types} services={services} initialType={type} initialListId={idOf(search.list)} backHref={backHrefOf(search.back, type)} />
    </PricePermission>
  );
}
