// 픽업오더 회원 목록 조건과 쪽 건수(S-CUSTLS). 클라이언트 컴포넌트도 이 값을 써야 해서 서버 전용(next/headers)을 부르는
// customers.ts 와 떼어 둔다(bp-master-paging.ts 와 같은 이유).
// 값 목록은 api 목록 조회 쿼리의 생성 타입에 맞춰 둔다(satisfies) — api 가 값을 바꾸면 여기서 컴파일이 깨진다.
import type { operations } from "./api-types.generated.ts";

type ApiListQuery = operations["CustomersController_list"]["parameters"]["query"];

export const CUSTOMER_STATUSES = ["ACTIVE", "WITHDRAWN"] as const satisfies readonly NonNullable<ApiListQuery["status"]>[];
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_PAGE_SIZES = [20, 50, 100] as const satisfies readonly ApiListQuery["pageSize"][];
export type CustomerPageSize = (typeof CUSTOMER_PAGE_SIZES)[number];

/** 검색 기준 — 회원코드는 일치, 이름 · 이메일 · 휴대폰번호는 포함(이용중 회원만, api 가 판정) */
export const CUSTOMER_SEARCH_TYPES = [
  { value: "CODE", label: "회원코드" },
  { value: "NAME", label: "이름" },
  { value: "EMAIL", label: "이메일" },
  { value: "PHONE", label: "휴대폰번호" },
] as const satisfies readonly { value: NonNullable<ApiListQuery["searchType"]>; label: string }[];
export type CustomerSearchType = (typeof CUSTOMER_SEARCH_TYPES)[number]["value"];

export type CustomerListQuery = {
  page: number;
  pageSize: CustomerPageSize;
  /** 없으면 전체 */
  status?: CustomerStatus;
  searchType: CustomerSearchType;
  keyword?: string;
  /** 가입일 기간(YYYY-MM-DD) */
  joinedFrom?: string;
  joinedTo?: string;
};

/** 가입일 끝이 시작보다 앞 — api 를 부르지 않고 칸 아래에 알린다(가격 변경 이력 기간과 같다) */
export const isJoinedPeriodReversed = (q: Pick<CustomerListQuery, "joinedFrom" | "joinedTo">) => !!q.joinedFrom && !!q.joinedTo && q.joinedFrom > q.joinedTo;
export const JOINED_PERIOD_REVERSED = "가입일 끝은 시작일 이후로 선택해 주세요.";
