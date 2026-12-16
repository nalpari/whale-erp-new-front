// 옵션 상품 목록 URL 쿼리 ↔ api 쿼리 ↔ 숫자 카드. node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import {
  baseInfoApiSearch,
  baseInfoHref,
  DEFAULT_BASE_INFO_QUERY,
  firstOf,
  parseBaseInfoQuery,
  type BaseInfoListQuery,
  type RawSearch,
} from "../../lib/base-info-list.ts";

export const PATH = "/option-products";
export const NAME_MAX = 30;
/** 이름이 겹친 409 의 업무 code - 다른 409(먼저 수정 · 즐겨찾기 10개 초과)에는 없다 */
export const NAME_DUPLICATED = "OPTION_PRODUCT_NAME_DUPLICATED";
/** 즐겨찾기 한도 - api 가 10개까지 받는다 */
export const FAVORITE_MAX = 10;

export interface OptionProductsQuery extends BaseInfoListQuery {
  unusedOnly: boolean;
  favoriteOnly: boolean;
}

export const DEFAULT_QUERY: OptionProductsQuery = { ...DEFAULT_BASE_INFO_QUERY, unusedOnly: false, favoriteOnly: false };

export const parseOptionProductsQuery = (raw: RawSearch): OptionProductsQuery => ({
  ...parseBaseInfoQuery(raw),
  unusedOnly: firstOf(raw.unused) === "1",
  favoriteOnly: firstOf(raw.favorite) === "1",
});

export const optionProductsHref = (q: OptionProductsQuery) =>
  baseInfoHref(PATH, q, { unused: q.unusedOnly ? "1" : undefined, favorite: q.favoriteOnly ? "1" : undefined });

export const optionProductsApiSearch = (q: OptionProductsQuery) =>
  // 상태를 모두 꺼도 숫자 카드 때문에 조회한다 - 줄은 page.tsx 가 비운다
  baseInfoApiSearch({ ...q, status: q.status === "NONE" ? undefined : q.status }, { unusedOnly: q.unusedOnly ? "true" : undefined, favoriteOnly: q.favoriteOnly ? "true" : undefined });

/** 숫자 카드 - 누르면 그 조건으로 거른다. 활성 · 비활성은 왼쪽 「상태」 체크와 같이 움직인다 */
export type StatKey = "all" | "active" | "inactive" | "unused";

/** 지금 조건에 맞는 카드. 상태를 모두 끄면 맞는 카드가 없다 */
export function statOf(q: Pick<OptionProductsQuery, "status" | "unusedOnly">): StatKey | null {
  if (q.status === "NONE") return null;
  if (q.unusedOnly) return "unused";
  return q.status === "ACTIVE" ? "active" : q.status === "INACTIVE" ? "inactive" : "all";
}

/** 카드를 누른 조건 - 검색어 · 즐겨찾기만은 그대로 두고 쪽은 1로 */
export const withStat = (q: OptionProductsQuery, key: StatKey): OptionProductsQuery => ({
  ...q,
  status: key === "active" ? "ACTIVE" : key === "inactive" ? "INACTIVE" : undefined,
  unusedOnly: key === "unused",
  page: 1,
});

/** 추가 가격 칸 - 숫자만 남겨 최대 9자리(999,999,999)에 쉼표를 단다. 비면 빈 글자 */
export function formatPriceInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 9);
  return digits ? Number(digits).toLocaleString("ko-KR") : "";
}
/** 추가 가격 칸의 값 - 비우면 0원 */
export const priceOf = (value: string) => Number(value.replace(/\D/g, "") || 0);

/** 즐겨찾기 순서를 옮긴다 - from 번째를 빼서 to 번째에 넣는다. 옮길 수 없으면 받은 배열 그대로 */
export function moveFavorite<T extends { optionProductId: number }>(list: T[], from: number, to: number): T[] {
  if (from === to || !list[from] || !list[to]) return list;
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** 쓰는 단위 상품 찾기 - 상품명 · SET 글자로 거른다(공백 · 대소문자 무시) */
export function usagesMatching<T extends { productName: string; optionSetName: string }>(usages: T[], keyword: string): T[] {
  const key = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  const wanted = key(keyword);
  return wanted ? usages.filter((u) => key(u.productName).includes(wanted) || key(u.optionSetName).includes(wanted)) : usages;
}
