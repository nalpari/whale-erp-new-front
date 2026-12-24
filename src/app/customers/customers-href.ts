import {
  CUSTOMER_PAGE_SIZES,
  CUSTOMER_SEARCH_TYPES,
  CUSTOMER_STATUSES,
  type CustomerListQuery,
  type CustomerPageSize,
  type CustomerSearchType,
  type CustomerStatus,
} from "../../lib/customer-paging.ts";

// 목록 조건 · 쪽 · 연 상세는 주소(?status · searchType · keyword · joinedFrom · joinedTo · page · pageSize · customer)에 둔다 —
// 새로 고쳐도, 링크를 나눠도 같은 화면이다(bp-masters-href.ts 와 같다). 상세는 따로 경로가 없는 슬라이드 패널이고 ?customer= 로 연다.

export type CustomersQuery = CustomerListQuery & {
  /** 상세를 연 회원(customerId) */
  customer?: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const positiveInt = (v: string | undefined) => {
  const n = v && /^\d{1,9}$/.test(v) ? Number(v) : 0;
  return n >= 1 ? n : undefined;
};
const MAX_PAGE = 10_000_000;
const isSearchType = (v: string | undefined): v is CustomerSearchType => CUSTOMER_SEARCH_TYPES.some((t) => t.value === v);
const isStatus = (v: string | undefined): v is CustomerStatus => (CUSTOMER_STATUSES as readonly (string | undefined)[]).includes(v);
const date = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);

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
    customer: positiveInt(one(params.customer)),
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
  if (query.customer) params.set("customer", String(query.customer));
  const search = params.toString();
  return `/customers${search ? `?${search}` : ""}`;
}
