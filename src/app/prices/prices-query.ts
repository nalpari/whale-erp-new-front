// 가격 정보 관리 세 탭(일반 · 프로모션 · 가격 변경 이력)의 URL 쿼리 ↔ api 쿼리. node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
// 화면 상태는 URL 에만 둔다. 기본값은 URL 에서 빼고, 이상한 값은 오류 없이 그 칸만 기본값으로 돌린다(base-info-list.ts 와 같은 규칙).
import { BASE_INFO_PAGE_SIZES, DEFAULT_BASE_INFO_QUERY, firstOf, isValidId, keywordOf, type BaseInfoPageSize, type RawSearch } from "../../lib/base-info-list.ts";

export const PATH = "/prices";
export const PROMOTIONS_PATH = "/prices/promotions";
export const HISTORIES_PATH = "/prices/histories";

export const PROMOTION_STATUSES = ["SCHEDULED", "ONGOING", "ENDED"] as const;
export type PromotionStatusValue = (typeof PROMOTION_STATUSES)[number];
export const PRICE_KINDS = ["STANDARD", "GENERAL", "PROMOTION"] as const;
export type PriceKindValue = (typeof PRICE_KINDS)[number];

/** 없는 가격 리스트라는 api 404 문장인가 - 가드의 「없는 BP」 404 · 배포가 어긋난 「Cannot PUT …」 과 가른다 */
export const isGoneMessage = (message: string) => message.startsWith("가격 리스트를 찾을 수 없습니다");

/**
 * 셋 이상인 체크박스 묶음의 조건. undefined 는 모두 켬(조건 없음 - 주소에서 뺀다), [] 은 모두 끔 - api 에 「아무것도」 조건이 없어(빼면 전체가 나온다)
 * 결과를 0건으로 둔다(목록 필터 체크박스 공통 정책 - 이력 탭은 부르지 않고, 목록 탭은 탭 건수 때문에 상태 조건 없이 부른 뒤 줄을 비운다).
 * api 쿼리 함수는 [] 을 받으면 멈춘다(거르기를 잊으면 0건 대신 전체가 보인다). 그 밖에는 켠 값만, 늘 values 순서로 둔다.
 */
export type MultiCheck<T extends string> = T[] | undefined;

export function multiCheckOf<T extends string>(values: readonly T[], raw: string | string[] | undefined): MultiCheck<T> {
  const v = firstOf(raw);
  if (v === "NONE") return [];
  if (!v) return undefined;
  const picked = values.filter((x) => v.split(",").includes(x));
  return picked.length === 0 || picked.length === values.length ? undefined : picked;
}

export const isOn = <T extends string>(filter: MultiCheck<T>, value: T) => filter === undefined || filter.includes(value);

export function withOn<T extends string>(values: readonly T[], filter: MultiCheck<T>, value: T, checked: boolean): MultiCheck<T> {
  const on = values.filter((v) => (v === value ? checked : isOn(filter, v)));
  return on.length === values.length ? undefined : on;
}

const multiCheckParam = <T extends string>(filter: MultiCheck<T>) => (filter === undefined ? undefined : filter.length ? filter.join(",") : "NONE");

interface PageQuery {
  page: number;
  pageSize: BaseInfoPageSize;
}

const MAX_PAGE = 1_000_000;
function pageOf(raw: RawSearch): PageQuery {
  const page = Number(firstOf(raw.page));
  const pageSize = Number(firstOf(raw.pageSize));
  return {
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    pageSize: BASE_INFO_PAGE_SIZES.find((s) => s === pageSize) ?? DEFAULT_BASE_INFO_QUERY.pageSize,
  };
}

const idParam = (raw: string | string[] | undefined) => {
  const id = Number(firstOf(raw));
  return isValidId(id) ? id : undefined;
};

function hrefOf(path: string, q: PageQuery, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  if (q.page !== 1) search.set("page", String(q.page));
  if (q.pageSize !== DEFAULT_BASE_INFO_QUERY.pageSize) search.set("pageSize", String(q.pageSize));
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

/** 일반 · 프로모션 탭. statuses 는 프로모션 탭만 쓴다 */
export interface PriceListsQuery extends PageQuery {
  keyword: string;
  productListId: number | undefined;
  statuses: MultiCheck<PromotionStatusValue>;
}

export const DEFAULT_LISTS_QUERY: PriceListsQuery = { keyword: "", productListId: undefined, statuses: undefined, page: 1, pageSize: 50 };

export const parseListsQuery = (raw: RawSearch): PriceListsQuery => ({
  ...pageOf(raw),
  keyword: keywordOf(firstOf(raw.keyword) ?? ""),
  productListId: idParam(raw.productList),
  statuses: multiCheckOf(PROMOTION_STATUSES, raw.status),
});

export type PriceListType = "GENERAL" | "PROMOTION";
export const listPathOf = (type: PriceListType) => (type === "PROMOTION" ? PROMOTIONS_PATH : PATH);

export const listsHref = (type: PriceListType, q: PriceListsQuery) =>
  hrefOf(listPathOf(type), q, { keyword: q.keyword, productList: q.productListId?.toString(), status: type === "PROMOTION" ? multiCheckParam(q.statuses) : undefined });

/** 상태 체크를 모두 껐는가 - 줄은 0건으로 비운다. 탭 건수(counts)를 받으려고 상태 조건 없이 첫 쪽(지금 쪽 크기)은 부른다 */
export const isListsEmptied = (type: PriceListType, q: PriceListsQuery) => type === "PROMOTION" && q.statuses?.length === 0;

/** GET /prices 쿼리 - 여러 값은 ?a=1&a=2 로 보낸다 */
export function listsApiSearch(type: PriceListType, q: PriceListsQuery): string {
  const params = new URLSearchParams({ priceListType: type });
  if (q.keyword) params.set("keyword", q.keyword);
  if (q.productListId !== undefined) params.set("productListId", String(q.productListId));
  // 모두 끈 상태([])는 조건이 빠져 전체가 나오므로 부르기 전에 걸러야 한다(isListsEmptied) - 잊으면 0건 대신 전체가 보이니 여기서 멈춘다
  if (type === "PROMOTION" && q.statuses?.length === 0) throw new Error("프로모션 상태를 모두 끈 조건으로 목록을 부를 수 없습니다(isListsEmptied 로 거른다)");
  if (type === "PROMOTION") for (const s of q.statuses ?? []) params.append("promotionStatuses", s);
  params.set("page", String(q.page));
  params.set("pageSize", String(q.pageSize));
  return params.toString();
}

/** 가격 변경 이력 탭. 기간은 YYYY-MM-DD(한국 날짜, 양끝 포함) */
export interface HistoriesQuery extends PageQuery {
  from: string;
  to: string;
  keyword: string;
  priceKinds: MultiCheck<PriceKindValue>;
  priceListId: number | undefined;
}

export const DEFAULT_HISTORIES_QUERY: HistoriesQuery = { from: "", to: "", keyword: "", priceKinds: undefined, priceListId: undefined, page: 1, pageSize: 50 };

/** 실제로 있는 날짜인가(2월 30일은 아니다) - api 와 같은 검사 */
export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const dateParam = (raw: string | string[] | undefined) => {
  const v = firstOf(raw) ?? "";
  return isDate(v) ? v : "";
};

export const parseHistoriesQuery = (raw: RawSearch): HistoriesQuery => ({
  ...pageOf(raw),
  from: dateParam(raw.from),
  to: dateParam(raw.to),
  keyword: keywordOf(firstOf(raw.keyword) ?? ""),
  priceKinds: multiCheckOf(PRICE_KINDS, raw.kind),
  priceListId: idParam(raw.priceList),
});

export const historiesHref = (q: HistoriesQuery) =>
  hrefOf(HISTORIES_PATH, q, { from: q.from, to: q.to, keyword: q.keyword, kind: multiCheckParam(q.priceKinds), priceList: q.priceListId?.toString() });

/** 기간이 거꾸로면 api 가 400 이라 부르지 않고 이 문구를 필터에 보인다 */
export const PERIOD_REVERSED = "변경일 끝은 시작일 이후로 선택해 주세요.";
export const isPeriodReversed = (q: Pick<HistoriesQuery, "from" | "to">) => !!q.from && !!q.to && q.from > q.to;

/** 이력을 부르지 않고 0건으로 둘 조건 - 가격 종류를 모두 껐거나(조건이 빠져 전체가 나온다) 기간이 거꾸로다(api 가 400) */
export const isHistoriesSkipped = (q: HistoriesQuery) => q.priceKinds?.length === 0 || isPeriodReversed(q);

/** 처음과 다른 조건이 걸렸는가 - 쪽 · 쪽 크기는 조건이 아니다 */
export const isHistoriesFiltered = (q: HistoriesQuery) => !!(q.from || q.to || q.keyword) || q.priceKinds !== undefined || q.priceListId !== undefined;

export function historiesApiSearch(q: HistoriesQuery): string {
  const params = new URLSearchParams();
  if (q.from) params.set("from", q.from);
  if (q.to) params.set("to", q.to);
  if (q.keyword) params.set("keyword", q.keyword);
  if (q.priceKinds?.length === 0) throw new Error("가격 종류를 모두 끈 조건으로 이력을 부를 수 없습니다(isHistoriesSkipped 로 거른다)");
  for (const k of q.priceKinds ?? []) params.append("priceKinds", k);
  if (q.priceListId !== undefined) params.set("priceListId", String(q.priceListId));
  params.set("page", String(q.page));
  params.set("pageSize", String(q.pageSize));
  return params.toString();
}

/** 옮겨 갈 쪽 - 1쪽이 아닌데 줄이 없으면 남은 마지막 쪽, 옮길 필요가 없으면 null */
export const lastPageOf = (q: PageQuery, rowCount: number, total: number): number | null => (rowCount > 0 || q.page === 1 ? null : Math.max(1, Math.ceil(total / q.pageSize)));

/** 상세 · 등록으로 갈 때 지금 목록 주소를 ?back= 으로 넘긴다 - [목록] · [취소]가 같은 조건 · 쪽으로 돌아온다 */
export function withBack(path: string, backHref: string): string {
  if (backHref === PATH || backHref === PROMOTIONS_PATH) return path;
  return `${path}${path.includes("?") ? "&" : "?"}back=${encodeURIComponent(backHref)}`;
}

/** 돌아갈 목록 주소 - 그 유형 목록이나 가격 변경 이력(이력에서 연 상세). 그 밖의 주소(다른 곳으로 보내려는 값)면 그 유형 목록으로 */
export function backHrefOf(raw: string | string[] | undefined, type: PriceListType): string {
  const path = listPathOf(type);
  const value = firstOf(raw) ?? "";
  if (value.includes("#")) return path;
  if (value === HISTORIES_PATH || value.startsWith(`${HISTORIES_PATH}?`)) return value;
  return value.startsWith(`${path}?`) ? value : path;
}

/** 주소의 id 조각. 숫자가 아니거나 범위를 벗어나면 null */
export function idOf(raw: string | string[] | undefined): number | null {
  const v = firstOf(raw) ?? "";
  const id = /^\d{1,10}$/.test(v) ? Number(v) : 0;
  return isValidId(id) ? id : null;
}
