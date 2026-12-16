// 상품 뱃지 목록 URL 쿼리 ↔ api 쿼리. node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { ProductBadgeClass } from "../../lib/product-badges.ts";
import {
  baseInfoApiSearch,
  baseInfoHref,
  checkFilterOf,
  DEFAULT_BASE_INFO_QUERY,
  parseBaseInfoQuery,
  type BaseInfoListQuery,
  type CheckFilter,
  type RawSearch,
} from "../../lib/base-info-list.ts";

export const PATH = "/product-badges";
export const NAME_MAX = 10;

/** 분류 값 - 필터가 「둘 다 체크」를 가르는 데 쓴다. 한글은 GET /enums 의 ProductBadgeClass */
export const BADGE_CLASSES = ["MARKETING", "ATTRIBUTE"] as const satisfies readonly ProductBadgeClass[];

export interface ProductBadgesQuery extends BaseInfoListQuery {
  badgeClass: CheckFilter<ProductBadgeClass>;
}

export const DEFAULT_QUERY: ProductBadgesQuery = { ...DEFAULT_BASE_INFO_QUERY, badgeClass: undefined };

export const parseProductBadgesQuery = (raw: RawSearch): ProductBadgesQuery => ({
  ...parseBaseInfoQuery(raw),
  badgeClass: checkFilterOf(BADGE_CLASSES, raw.badgeClass),
});

export const productBadgesHref = (q: ProductBadgesQuery) => baseInfoHref(PATH, q, { badgeClass: q.badgeClass });

/** 분류 · 상태 중 하나라도 모두 껐으면 null - api 에 그 조건이 없어 부르지 않고 빈 목록으로 둔다 */
export const productBadgesApiSearch = (q: ProductBadgesQuery): string | null =>
  q.status === "NONE" || q.badgeClass === "NONE" ? null : baseInfoApiSearch({ ...q, status: q.status }, { badgeClass: q.badgeClass });

/** 명칭 중복 409 인가 - 「다른 관리자가 먼저 수정」과 같은 409 이고 업무 code 가 없어 api 문구로 가른다 */
export const isNameTaken = (failure: { status?: number; message: string }) => failure.status === 409 && failure.message.startsWith("이미 있는 명칭");

/** 조건이 하나도 없는가 - 0건일 때 「등록된 …」과 「조건에 맞는 …」을 가른다 */
export const isUnfiltered = (q: ProductBadgesQuery) => !q.keyword && !q.status && !q.badgeClass;
