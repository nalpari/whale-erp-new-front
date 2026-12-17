// 상품 정보 관리 두 목록(단위 상품 · 상품 리스트)의 URL 쿼리 ↔ api 쿼리. node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { ProductType } from "../../lib/products.ts";
import {
  baseInfoApiSearch,
  baseInfoHref,
  checkFilterOf,
  DEFAULT_BASE_INFO_QUERY,
  firstOf,
  isValidId,
  parseBaseInfoQuery,
  type BaseInfoListQuery,
  type CheckFilter,
  type RawSearch,
} from "../../lib/base-info-list.ts";

export const PATH = "/products";
export const LISTS_PATH = "/products/lists";

export const PRODUCT_TYPES = ["SINGLE", "SET"] as const satisfies readonly ProductType[];
export type ProductTypeValue = (typeof PRODUCT_TYPES)[number];

/** 없는 상품 · 상품 리스트라는 api 404 문장인가 - 가드의 「없는 BP」 404 · 배포가 어긋난 「Cannot PUT …」 과 가른다 */
export const isGoneMessage = (message: string) => /^상품(을| 리스트를) 찾을 수 없습니다/.test(message);

export interface ProductsQuery extends BaseInfoListQuery {
  productType: CheckFilter<ProductTypeValue>;
  /** 표준 카테고리의 분류. 없으면 전체 */
  categoryId: number | undefined;
  unassignedOnly: boolean;
}

export const DEFAULT_QUERY: ProductsQuery = { ...DEFAULT_BASE_INFO_QUERY, productType: undefined, categoryId: undefined, unassignedOnly: false };

export const parseProductsQuery = (raw: RawSearch): ProductsQuery => {
  const categoryId = Number(firstOf(raw.category));
  return {
    ...parseBaseInfoQuery(raw),
    productType: checkFilterOf(PRODUCT_TYPES, raw.type),
    categoryId: isValidId(categoryId) ? categoryId : undefined,
    unassignedOnly: firstOf(raw.unassigned) === "1",
  };
};

export const productsHref = (q: ProductsQuery) =>
  baseInfoHref(PATH, q, { type: q.productType, category: q.categoryId?.toString(), unassigned: q.unassignedOnly ? "1" : undefined });

/** 체크박스 묶음 하나를 모두 껐는가 - api 에 그 조건이 없어 화면이 줄을 비운다. 탭 건수 때문에 조회는 한다 */
export const isEmptied = (q: Pick<BaseInfoListQuery, "status"> & { productType?: CheckFilter<ProductTypeValue> }) => q.status === "NONE" || q.productType === "NONE";

const activeOf = (status: BaseInfoListQuery["status"]) => (status === "NONE" ? undefined : status);

export const productsApiSearch = (q: ProductsQuery) =>
  baseInfoApiSearch(
    { ...q, status: activeOf(q.status) },
    { productType: q.productType === "NONE" ? undefined : q.productType, categoryId: q.categoryId?.toString(), unassignedOnly: q.unassignedOnly ? "true" : undefined },
  );

export const productListsHref = (q: BaseInfoListQuery) => baseInfoHref(LISTS_PATH, q);
export const productListsApiSearch = (q: BaseInfoListQuery) => baseInfoApiSearch({ ...q, status: activeOf(q.status) });

/** 상세 · 등록으로 갈 때 지금 목록 주소를 ?back= 으로 넘긴다 - [목록] · [취소]가 같은 조건 · 쪽으로 돌아온다 */
export function withBack(path: string, backHref: string): string {
  if (backHref === PATH || backHref === LISTS_PATH) return path;
  return `${path}${path.includes("?") ? "&" : "?"}back=${encodeURIComponent(backHref)}`;
}

/** 돌아갈 목록 주소. 그 목록의 주소가 아니면(다른 곳으로 보내려는 값) 기본 목록으로 */
export function backHrefOf(raw: string | string[] | undefined, path: typeof PATH | typeof LISTS_PATH): string {
  const value = firstOf(raw) ?? "";
  return value.startsWith(`${path}?`) && !value.includes("#") ? value : path;
}

/** 주소의 id 조각. 숫자가 아니거나 범위를 벗어나면 null */
export function idOf(raw: string): number | null {
  const id = /^\d{1,10}$/.test(raw) ? Number(raw) : 0;
  return isValidId(id) ? id : null;
}
