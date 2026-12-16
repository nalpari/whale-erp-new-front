import { redirect, unstable_rethrow } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import { lastPageOf, type RawSearch } from "@/lib/base-info-list";
import { getProductBadges } from "@/lib/product-badges";
import { DEFAULT_QUERY, isUnfiltered, parseProductBadgesQuery, productBadgesApiSearch, productBadgesHref } from "./product-badges-query";
import { ProductBadgesView } from "./product-badges-view";

// 상품 뱃지 관리(기초정보관리). 데모 docs/demo/src/pages/master/product-badges.mjs 를 공통 컴포넌트로 옮겼다. okf/master.md 「상품 뱃지」.
// 화면 주소는 탭 BP 주소 /bp/{id}/product-badges 다(옵션 상품 관리와 같다). 뱃지를 쓰는 상품은 보이지 않는다(2026-12-16 사용자 지정).
export default async function ProductBadgesPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseProductBadgesQuery(await searchParams);
  const search = productBadgesApiSearch(query);
  const [listed, badgeClasses] = await Promise.all([
    search === null
      ? { items: [], total: 0 }
      : getProductBadges(search).catch((e: unknown) => {
          // api 의 거절(400 · 403 · 404 - deniedMessageOf)은 오류 화면이 아니라 그 문장으로 보인다
          const notice = deniedMessageOf(e);
          if (notice === null) throw e;
          return { notice };
        }),
    // 분류 이름은 api 가 준다. 받지 못하면 값 그대로 보인다(labelOf)
    getEnum("ProductBadgeClass").catch((error: unknown) => {
      unstable_rethrow(error);
      console.error("상품 뱃지: GET /enums/ProductBadgeClass 를 받지 못했습니다", error);
      return [];
    }),
  ]);
  if ("notice" in listed)
    return (
      <>
        <PageBar title="상품 뱃지 관리" />
        <div className="p-[24px]">
          <NoticeBand title={listed.notice} />
        </div>
      </>
    );

  const { items, total } = listed;
  // 지우고 나서 쪽이 비었으면 남은 마지막 쪽으로
  const page = lastPageOf(query, items.length, total);
  if (page !== null) redirect(await bpHref(productBadgesHref({ ...query, page })));
  // 0건이면 조건 없이 한 번 더 물어 「등록된 …」과 「조건에 맞는 …」을 가른다(다른 목록과 같다). 묻지 못하면 「조건에 맞는 …」
  const noneAtAll =
    search !== null &&
    total === 0 &&
    (isUnfiltered(query) ||
      (await getProductBadges(productBadgesApiSearch(DEFAULT_QUERY) ?? "")
        .then((all) => all.total === 0)
        .catch((error: unknown) => {
          unstable_rethrow(error);
          console.warn("상품 뱃지 전체 건수 확인 실패", error);
          return false;
        })));

  return (
    <ProductBadgesView query={query} items={items} total={total} badgeClasses={badgeClasses} empty={noneAtAll ? "등록된 상품 뱃지가 없습니다." : "조건에 맞는 상품 뱃지가 없습니다."} />
  );
}
