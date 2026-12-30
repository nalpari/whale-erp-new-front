import {
  CUSTOMER_PAGE_SIZES,
  CUSTOMER_SEARCH_TYPES,
  CUSTOMER_STATUSES,
  type CustomerListQuery,
  type CustomerPageSize,
  type CustomerSearchType,
  type CustomerStatus,
} from "../../lib/customer-paging.ts";

// 목록 조건 · 쪽은 주소(?status · searchType · keyword · joinedFrom · joinedTo · page · pageSize)에 둔다 — 새로 고쳐도 같은 화면이다(bp-masters-href.ts 와 같다).
// 연 상세는 주소에 두지 않는다 — 뒤로 가기가 저장해 둔 화면을 다시 보여 열람 기록 없이 상세가 보일 수 있다(S-CUSTDT 「상세를 열 때마다」).

export type CustomersQuery = CustomerListQuery;

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const positiveInt = (v: string | undefined) => {
  const n = v && /^\d{1,9}$/.test(v) ? Number(v) : 0;
  return n >= 1 ? n : undefined;
};
const MAX_PAGE = 10_000_000;
const isSearchType = (v: string | undefined): v is CustomerSearchType => CUSTOMER_SEARCH_TYPES.some((t) => t.value === v);
const isStatus = (v: string | undefined): v is CustomerStatus => (CUSTOMER_STATUSES as readonly (string | undefined)[]).includes(v);
// Date.parse 는 2026-02-30 을 3월 2일로 넘겨 읽는다 — 되돌려 같은 날짜일 때만 받는다
const date = (v: string | undefined) => {
  const time = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(v) : NaN;
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === v ? v : undefined;
};

export function parseCustomersQuery(params: Params): CustomersQuery {
  const searchType = one(params.searchType);
  const status = one(params.status);
  const pageSize = Number(one(params.pageSize));
  const keyword = one(params.keyword)?.trim().slice(0, 50).trim() || undefined;
  const page = positiveInt(one(params.page));
  return {
    page: page !== undefined && page <= MAX_PAGE ? page : 1,
    pageSize: (CUSTOMER_PAGE_SIZES as readonly number[]).includes(pageSize) ? (pageSize as CustomerPageSize) : 20,
    status: isStatus(status) ? status : undefined,
    searchType: isSearchType(searchType) ? searchType : "CODE",
    keyword,
    joinedFrom: date(one(params.joinedFrom)),
    joinedTo: date(one(params.joinedTo)),
  };
}

export function customersHref(query: Partial<CustomersQuery>): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  // 검색 기준은 검색어가 있을 때만 뜻이 있다
  if (query.keyword) {
    if (query.searchType && query.searchType !== "CODE") params.set("searchType", query.searchType);
    params.set("keyword", query.keyword);
  }
  if (query.joinedFrom) params.set("joinedFrom", query.joinedFrom);
  if (query.joinedTo) params.set("joinedTo", query.joinedTo);
  if (query.pageSize && query.pageSize !== 20) params.set("pageSize", String(query.pageSize));
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return `/customers${search ? `?${search}` : ""}`;
}
