import type { RawSearch } from "@/lib/base-info-list";
import { PriceListsPage } from "./lists-page";

// 가격 정보 관리 「일반 가격 리스트」 탭. 데모 docs/demo/src/pages/master/prices.mjs
export default function GeneralPricesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  return <PriceListsPage type="GENERAL" searchParams={searchParams} />;
}
