import { redirect } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf } from "@/lib/api";
import { lastPageOf, type RawSearch } from "@/lib/base-info-list";
import { getFavoriteOptionProducts, getOptionProducts } from "@/lib/option-products";
import { optionProductsApiSearch, optionProductsHref, parseOptionProductsQuery } from "./option-products-query";
import { OptionProductsView } from "./option-products-view";

// 옵션 상품 관리(기초정보관리). 데모 docs/demo/src/pages/master/option-products.mjs 를 공통 컴포넌트로 옮겼다. 정책서 PL-12 · PL-44 · PL-45.
// 화면 주소는 탭 BP 주소 /bp/{id}/option-products 다 - proxy 가 그 BP 를 X-Bp-Code-Id 로 싣는다(플랫폼 계정은 없으면 api 400).
export default async function OptionProductsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseOptionProductsQuery(await searchParams);
  // api 의 거절(400 · 403 · 404 - deniedMessageOf)은 오류 화면이 아니라 그 문장으로 보인다
  const loaded = await Promise.all([getOptionProducts(optionProductsApiSearch(query)), getFavoriteOptionProducts()]).catch((e: unknown) => {
    const notice = deniedMessageOf(e);
    if (notice === null) throw e;
    return { notice };
  });
  if ("notice" in loaded)
    return (
      <>
        <PageBar title="옵션 상품 관리" />
        <div className="p-[24px]">
          <NoticeBand title={loaded.notice} />
        </div>
      </>
    );

  const [list, favorites] = loaded;
  // 상태를 모두 끄면 빈 목록이다. 숫자 카드(BP 전체 값)는 있어야 해 조회는 하고 줄만 비운다
  const none = query.status === "NONE";
  const items = none ? [] : list.items;
  const total = none ? 0 : list.total;
  // 지우고 나서 쪽이 비었으면 남은 마지막 쪽으로
  const page = lastPageOf(query, items.length, total);
  if (page !== null) redirect(await bpHref(optionProductsHref({ ...query, page })));

  return (
    <OptionProductsView
      query={query}
      items={items}
      total={total}
      counts={list.counts}
      favorites={favorites}
      empty={list.counts.all === 0 ? "등록된 옵션 상품이 없습니다." : "조건에 맞는 옵션 상품이 없습니다."}
    />
  );
}
