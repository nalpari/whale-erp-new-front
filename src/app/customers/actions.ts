"use server";

import { expiredFailureOf, type ExpiredFailure } from "@/lib/api";
import { getCustomer, type CustomerDetail } from "@/lib/customers";

export type CustomerDetailResult = { customer: CustomerDetail } | { failed: string };

const FAILED = "상세를 열지 못했습니다. 다시 시도해 주세요.";

/**
 * 회원 상세를 연다. api 가 부를 때마다 열람 기록을 남기므로(S-CUSTDT 「상세를 열 때마다」) 화면을 그리면서 부르지 않고 회원코드를 눌렀을 때만 부른다.
 * server action 은 공개 엔드포인트라 id 가 양의 정수인지 다시 본다. 권한은 api 가 본다.
 */
export async function openCustomerAction(customerId: number): Promise<CustomerDetailResult | ExpiredFailure> {
  if (!Number.isInteger(customerId) || customerId < 1) return { failed: FAILED };
  try {
    return { customer: await getCustomer(customerId) };
  } catch (error) {
    const expired = expiredFailureOf(error);
    if (expired) return expired;
    console.error("회원 상세 조회 실패", customerId, error);
    return { failed: FAILED };
  }
}
