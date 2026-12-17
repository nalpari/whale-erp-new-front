import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import type { RawSearch } from "@/lib/base-info-list";
import { getPriceChoices, getPriceHistories, getPriceLists } from "@/lib/prices";
import { TITLE } from "../price-parts";
import { DEFAULT_LISTS_QUERY, historiesApiSearch, historiesHref, isPeriodReversed, lastPageOf, listsApiSearch, parseHistoriesQuery } from "../prices-query";
import { PriceHistoriesView } from "./price-histories-view";

// 가격 정보 관리 「가격 변경 이력」 탭. 데모 docs/demo/src/pages/master/prices-histories.mjs.
// 가격 종류를 모두 끄거나 기간이 거꾸로면 부르지 않고 0건이다(앞은 조건이 빠져 전체가 나오고, 뒤는 api 가 400). 탭 건수는 목록 api 의 counts 를 빌린다.
export default async function PriceHistoriesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseHistoriesQuery(await searchParams);
  const skipped = query.priceKinds?.length === 0 || isPeriodReversed(query);
  const loaded = await Promise.all([
    skipped ? Promise.resolve({ items: [], total: 0 }) : getPriceHistories(historiesApiSearch(query)),
    getPriceChoices(),
    getPriceLists(listsApiSearch("GENERAL", DEFAULT_LISTS_QUERY)),
  ]).catch((e: unknown) => {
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
  const [histories, choices, lists] = loaded;
  const page = lastPageOf(query, histories.items.length, histories.total);
  if (page !== null) redirect(await bpHref(historiesHref({ ...query, page })));
  const [priceKinds, services] = await Promise.all([getEnum("PriceKind"), getEnum("SalesService")]);
  const filtered = !!(query.from || query.to || query.keyword) || query.priceKinds !== undefined || query.priceListId !== undefined;
  return (
    <PriceHistoriesView
      query={query}
      items={histories.items}
      total={histories.total}
      counts={lists.counts}
      priceLists={choices.priceLists}
      enums={{ priceKinds, services }}
      empty={filtered ? "조건에 맞는 가격 변경 이력이 없습니다." : "등록된 가격 변경 이력이 없습니다."}
    />
  );
}
