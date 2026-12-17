import type { RawSearch } from "@/lib/base-info-list";
import { PriceListsPage } from "../lists-page";

// 가격 정보 관리 「프로모션 가격 리스트」 탭. 데모 docs/demo/src/pages/master/prices-promotions.mjs
export default function PromotionPricesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  return <PriceListsPage type="PROMOTION" searchParams={searchParams} />;
}
