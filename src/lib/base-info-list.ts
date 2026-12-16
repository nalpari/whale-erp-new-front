// 기초정보관리 목록(옵션 상품 · 상품 뱃지)이 함께 쓰는 URL 쿼리 조각 - 검색어 · 상태 · 쪽 · 한 쪽 건수. 화면 상태는 URL 에만 둔다.
// 기본값은 URL 에서 빼고, 이상한 값은 오류 없이 그 칸만 기본값으로 돌린다(시설물 목록 facility-list-query.ts 와 같은 규칙).
// node --test 가 이 파일을 직접 읽으므로 next/* 를 import 하지 않는다.

/** 한 쪽 건수 - api 가 50 · 100 만 받는다(기본 50) */
export const BASE_INFO_PAGE_SIZES = [50, 100] as const;
export type BaseInfoPageSize = (typeof BASE_INFO_PAGE_SIZES)[number];
/** 검색어 · 이름 확인에 쓰는 api 한도 */
export const KEYWORD_MAX = 50;

export const ACTIVE_STATES = ["ACTIVE", "INACTIVE"] as const;
export type ActiveState = (typeof ACTIVE_STATES)[number];
export const ACTIVE_LABEL: Record<ActiveState, string> = { ACTIVE: "활성", INACTIVE: "비활성" };

/**
 * 체크박스 묶음 하나의 조건. 모두 켜면 두지 않고(전체), 모두 끄면 "NONE" - api 에 그 조건이 없어 화면이 부르지 않고 빈 목록으로 둔다
 * (목록 필터 체크박스 공통 정책).
 */
export type CheckFilter<T extends string> = T | "NONE" | undefined;

export interface BaseInfoListQuery {
  keyword: string;
  status: CheckFilter<ActiveState>;
  page: number;
  pageSize: BaseInfoPageSize;
}

export type RawSearch = Record<string, string | string[] | undefined>;

export const DEFAULT_BASE_INFO_QUERY: BaseInfoListQuery = { keyword: "", status: undefined, page: 1, pageSize: 50 };

const MAX_PAGE = 1_000_000;
export const firstOf = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 주소의 값을 체크박스 조건으로 - 모르는 값은 조건 없음(전체) */
export function checkFilterOf<T extends string>(values: readonly T[], raw: string | string[] | undefined): CheckFilter<T> {
  const v = firstOf(raw);
  return v === "NONE" ? "NONE" : values.find((x) => x === v);
}

/** 이 체크박스가 켜져 있는가 */
export const isChecked = <T extends string>(filter: CheckFilter<T>, value: T) => filter === undefined || filter === value;

/** 체크박스 하나를 켜거나 끈다(둘짜리 묶음) */
export function withChecked<T extends string>(values: readonly [T, T], filter: CheckFilter<T>, value: T, checked: boolean): CheckFilter<T> {
  const on = values.filter((v) => (v === value ? checked : isChecked(filter, v)));
  return on.length === 2 ? undefined : (on[0] ?? "NONE");
}

export function parseBaseInfoQuery(raw: RawSearch): BaseInfoListQuery {
  const page = Number(firstOf(raw.page));
  const pageSize = Number(firstOf(raw.pageSize));
  return {
    keyword: keywordOf(firstOf(raw.keyword) ?? ""),
    status: checkFilterOf(ACTIVE_STATES, raw.status),
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    pageSize: BASE_INFO_PAGE_SIZES.find((s) => s === pageSize) ?? DEFAULT_BASE_INFO_QUERY.pageSize,
  };
}

/** 검색어 정리 - 앞뒤 공백을 떼고 api 한도로 자른다 */
export const keywordOf = (value: string) => value.trim().slice(0, KEYWORD_MAX).trim();

/** 화면 주소에 싣는다 - 기본값은 뺀다. 화면마다 다른 조건(분류 · 즐겨찾기만 등)은 extra 로 */
export function baseInfoHref(path: string, q: BaseInfoListQuery, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams();
  if (q.keyword) params.set("keyword", q.keyword);
  if (q.status) params.set("status", q.status);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  if (q.page !== 1) params.set("page", String(q.page));
  if (q.pageSize !== DEFAULT_BASE_INFO_QUERY.pageSize) params.set("pageSize", String(q.pageSize));
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/** api 쿼리 - 활성만이면 isActive=true, 비활성만이면 false, 둘 다면 싣지 않는다 */
export function baseInfoApiSearch(q: BaseInfoListQuery, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams();
  if (q.keyword) params.set("keyword", q.keyword);
  if (q.status === "ACTIVE" || q.status === "INACTIVE") params.set("isActive", String(q.status === "ACTIVE"));
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  params.set("page", String(q.page));
  params.set("pageSize", String(q.pageSize));
  return params.toString();
}

/** 1쪽이 아닌데 줄이 없으면 남은 마지막 쪽, 그대로 두면 되면 null(지우고 쪽이 빈 경우) */
export const lastPageOf = (q: BaseInfoListQuery, rowCount: number, total: number): number | null =>
  rowCount > 0 || q.page === 1 ? null : Math.max(1, Math.ceil(total / q.pageSize));

/** 서버 액션이 받은 id - 공개 엔드포인트라 int4 양의 정수인지 다시 본다 */
export const isValidId = (id: number) => Number.isInteger(id) && id >= 1 && id <= 2_147_483_647;
