import { notFound } from "next/navigation";
import { NoticeBand } from "@/components/common";
import { getEnum } from "@/lib/api";
import { getPriceList } from "@/lib/prices";
import { priceDenied } from "../price-denied";
import { PriceFrame } from "../price-parts";
import { backHrefOf, idOf } from "../prices-query";
import { PriceDetailView } from "./price-detail-view";

// 가격 리스트 상세. 데모 docs/demo/src/pages/master/prices-detail.mjs. 정책서 PL-30 ~ 37. 없거나 지운 것은 404.
export default async function PriceDetailPage({ params, searchParams }: PageProps<"/prices/[priceListId]">) {
  const [{ priceListId: raw }, search] = await Promise.all([params, searchParams]);
  const id = idOf(raw);
  if (id === null) notFound();
  const detail = await getPriceList(id).catch(priceDenied);
  if ("denied" in detail)
    return (
      <PriceFrame>
        <NoticeBand title={detail.denied} />
      </PriceFrame>
    );
  const [types, statuses, services] = await Promise.all([getEnum("PriceListType"), getEnum("PromotionStatus"), getEnum("SalesService")]);
  return <PriceDetailView key={detail.priceListId} detail={detail} enums={{ types, statuses, services }} backHref={backHrefOf(search.back, detail.priceListType)} />;
}
