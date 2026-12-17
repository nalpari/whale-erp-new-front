import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import type { RawSearch } from "@/lib/base-info-list";
import { getPriceChoices, getPriceLists } from "@/lib/prices";
import { TITLE } from "./price-parts";
import { PriceListsView } from "./price-lists-view";
import { isListsEmptied, lastPageOf, listsApiSearch, listsHref, parseListsQuery, type PriceListType } from "./prices-query";

const SUBJECT: Record<PriceListType, string> = { GENERAL: "일반 가격 리스트", PROMOTION: "프로모션 가격 리스트" };

/** 일반 · 프로모션 탭이 같이 쓰는 서버 화면. 정책서 PL-30 ~ 37. 상태 체크를 모두 끄면 api 에 「아무것도」 조건이 없어(빼면 전체가 나온다) 상태 조건 없이 첫 쪽(지금 쪽 크기)을 받아 탭 건수(counts)만 쓰고 줄은 비운다 */
export async function PriceListsPage({ type, searchParams }: { type: PriceListType; searchParams: Promise<RawSearch> }) {
  const query = parseListsQuery(await searchParams);
  const emptied = isListsEmptied(type, query);
  const loaded = await Promise.all([getPriceLists(listsApiSearch(type, emptied ? { ...query, statuses: undefined, page: 1 } : query)), getPriceChoices()]).catch((e: unknown) => {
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
  const [list, choices] = loaded;
  const items = emptied ? [] : list.items;
  const total = emptied ? 0 : list.total;
  const page = lastPageOf(query, items.length, total);
  if (page !== null) redirect(await bpHref(listsHref(type, { ...query, page })));
  const statuses = await getEnum("PromotionStatus");
  const count = type === "PROMOTION" ? list.counts.promotion : list.counts.general;
  return (
    <PriceListsView
      type={type}
      query={query}
      items={items}
      total={total}
      counts={list.counts}
      productLists={choices.productLists}
      statuses={statuses}
      empty={count === 0 ? `등록된 ${SUBJECT[type]}가 없습니다.` : `조건에 맞는 ${SUBJECT[type]}가 없습니다.`}
    />
  );
}
