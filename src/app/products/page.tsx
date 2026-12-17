import { redirect, unstable_rethrow } from "next/navigation";
import { NoticeBand, PageBar } from "@/components/common";
import { bpHref, deniedMessageOf, getEnum } from "@/lib/api";
import { lastPageOf, type RawSearch } from "@/lib/base-info-list";
import { getProductChoices, getProducts } from "@/lib/products";
import { categoryLabel, categoryOptionsOf } from "./product-form-model";
import { TITLE } from "./product-parts";
import { isEmptied, parseProductsQuery, productsApiSearch, productsHref } from "./products-query";
import { ProductsView } from "./products-view";

// 상품 정보 관리 「단위 상품」 탭(기초정보관리). 데모 docs/demo/src/pages/master/products.mjs. 정책서 PL-10 ~ 15.
// 화면 주소는 탭 BP 주소 /bp/{id}/products 다 - proxy 가 그 BP 를 X-Bp-Code-Id 로 싣는다(플랫폼 계정은 없으면 api 400).
export default async function ProductsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const query = parseProductsQuery(await searchParams);
  // 카테고리 필터의 선택지를 못 받아도 목록은 보인다
  const choices = getProductChoices().catch((error: unknown) => {
    unstable_rethrow(error);
    console.error("상품 목록의 카테고리 선택지 조회 실패", error);
    return null;
  });
  const list = await getProducts(productsApiSearch(query)).catch((e: unknown) => {
    const notice = deniedMessageOf(e);
    if (notice === null) throw e;
    return { notice };
  });
  if ("notice" in list)
    return (
      <>
        <PageBar title={TITLE} />
        <div className="p-[24px]">
          <NoticeBand title={list.notice} />
        </div>
      </>
    );

  // 체크박스를 모두 끄면 빈 목록이다. 탭 건수는 있어야 해 조회는 하고 줄만 비운다
  const emptied = isEmptied(query);
  const items = emptied ? [] : list.items;
  const total = emptied ? 0 : list.total;
  const page = lastPageOf(query, items.length, total);
  if (page !== null) redirect(await bpHref(productsHref({ ...query, page })));

  const [types, loaded] = await Promise.all([getEnum("ProductType"), choices]);
  return (
    <ProductsView
      query={query}
      items={items}
      total={total}
      counts={list.counts}
      types={types}
      categories={categoryOptionsOf(loaded?.categories ?? []).flatMap((c) => [
        { categoryId: c.categoryId, label: c.name },
        ...c.children.map((x) => ({ categoryId: x.categoryId, label: categoryLabel({ parentName: c.name, childName: x.name }) })),
      ])}
      categoriesFailed={loaded === null}
      empty={list.counts.products === 0 ? "등록된 단위 상품이 없습니다." : "조건에 맞는 단위 상품이 없습니다."}
    />
  );
}
