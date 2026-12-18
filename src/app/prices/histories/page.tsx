import { redirect, unstable_rethrow } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import type { RawSearch } from "@/lib/base-info-list";
import { getPriceChoices, getPriceHistories, getPriceLists } from "@/lib/prices";
import { TITLE } from "../price-parts";
import { DEFAULT_HISTORIES_QUERY, DEFAULT_LISTS_QUERY, historiesApiSearch, historiesHref, isHistoriesFiltered, isHistoriesSkipped, lastPageOf, listsApiSearch, parseHistoriesQuery } from "../prices-query";
import { PriceHistoriesView } from "./price-histories-view";

// 가격 정보 관리 「가격 변경 이력」 탭. 데모 docs/demo/src/pages/master/prices-histories.mjs.
// 가격 종류를 모두 끄거나 기간이 거꾸로면 부르지 않고 0건이다(앞은 조건이 빠져 전체가 나오고, 뒤는 api 가 400). 탭 건수는 목록 api 의 counts 를 빌린다.
// 조건을 걸어 0건이면 조건 없이 한 번 더 물어 「등록된 · 조건에 맞는」 빈 문구를 가른다(DESIGN.md 「빈 문구」 - 묻지 못하면 「조건에 맞는」).
export default async function PriceHistoriesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseHistoriesQuery(await searchParams);
  const skipped = isHistoriesSkipped(query);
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
  const filtered = isHistoriesFiltered(query);
  // 조건이 걸렸을 때만 「조건에 맞는」 - 조건 없이 0건이면 「등록된」이다
  const hasAny =
    filtered &&
    (histories.total > 0 ||
      (await getPriceHistories(historiesApiSearch(DEFAULT_HISTORIES_QUERY)).then(
      (all) => all.total > 0,
      (error: unknown) => {
        unstable_rethrow(error); // 로그인 만료 이동(request())은 삼키지 않는다
        console.error("가격 변경 이력 빈 문구 확인 실패", error);
        return true;
      },
    )));
  return (
    <PriceHistoriesView
      query={query}
      items={histories.items}
      total={histories.total}
      counts={lists.counts}
      priceLists={choices.priceLists}
      enums={{ priceKinds, services }}
      empty={hasAny ? "조건에 맞는 가격 변경 이력이 없습니다." : "등록된 가격 변경 이력이 없습니다."}
    />
  );
}
