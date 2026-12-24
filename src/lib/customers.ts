// 픽업오더 회원 데이터 접근(/customers). api 는 whale-erp-api `/customers` 다(메뉴 MN000202 회원 정보 관리, 플랫폼 계정만).
// 목록은 가린 값(이름 · 이메일 · 휴대폰)만 오고, 상세를 열면 api 가 열람 기록을 남긴 뒤 원래 값을 준다(S-CUSTLS · S-CUSTDT).
import { authHeaders, request } from "./api";
import type { components } from "./api-types.generated";
import type { CustomerListQuery } from "./customer-paging";

// 타입은 손으로 짓지 않고 api 의 openapi.json 에서 만든 것(api-types.generated.ts)을 쓴다(bp-masters.ts 와 같다).
type Schemas = components["schemas"];
export type Customer = Schemas["CustomerSummaryResponseDto"];
/** total — 조건에 맞는 건수, totalCount — 조건 없이 전체 회원 수(0 이면 「가입한 회원이 없습니다.」) */
export type CustomerList = Schemas["CustomerListResponseDto"];
export type CustomerDetail = Schemas["CustomerDetailResponseDto"];
export type CustomerTermsType = Schemas["CustomerTermsType"];
export type CustomerWithdrawalReason = Schemas["CustomerWithdrawalReason"];

const get = async (): Promise<RequestInit> => ({ method: "GET", headers: await authHeaders() });

/** GET /customers — 가입일시 최신순. */
export async function getCustomers(query: CustomerListQuery): Promise<CustomerList> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
  if (query.status) params.set("status", query.status);
  if (query.keyword) {
    params.set("searchType", query.searchType);
    params.set("keyword", query.keyword);
  }
  if (query.joinedFrom) params.set("joinedFrom", query.joinedFrom);
  if (query.joinedTo) params.set("joinedTo", query.joinedTo);
  return request(`/customers?${params}`, await get());
}

/** GET /customers/{customerId} — 열람 기록을 남기지 못하면 상세도 주지 않는다. 없으면 404. */
export async function getCustomer(customerId: number): Promise<CustomerDetail> {
  return request(`/customers/${customerId}`, await get());
}
