import { Badge } from "@/components/common";
import type { CustomerStatus } from "@/lib/customer-paging";
import type { CustomerTermsType, CustomerWithdrawalReason } from "@/lib/customers";

// 회원 정보 관리 화면들이 같이 쓰는 작은 조각.

export const CUSTOMER_STATUS_LABEL: Record<CustomerStatus, string> = { ACTIVE: "이용중", WITHDRAWN: "탈퇴" };

/** 회원 상태 배지 — 이용중(파랑) · 탈퇴(회색, 더는 다루지 않는 상태). BP 상태 배지와 같은 색 */
export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return <Badge tone={status === "ACTIVE" ? "on" : "closed"}>{CUSTOMER_STATUS_LABEL[status]}</Badge>;
}

export const TERMS_LABEL: Record<CustomerTermsType, string> = {
  PICKUP_SERVICE: "서비스 이용약관",
  PICKUP_PRIVACY: "개인정보 수집·이용",
  PICKUP_THIRD_PARTY: "개인정보 제3자 제공",
};
export const TERMS_ORDER: CustomerTermsType[] = ["PICKUP_SERVICE", "PICKUP_PRIVACY", "PICKUP_THIRD_PARTY"];

export const WITHDRAWAL_REASON_LABEL: Record<CustomerWithdrawalReason, string> = {
  STORE_SHORTAGE: "이용할 수 있는 점포 부족",
  APP_INCONVENIENT: "앱 사용이 불편하거나 어려움",
  OTHER_SERVICE: "유사한 타 서비스 이용",
  REJOIN: "개인정보 변경으로 인한 재가입",
  DIRECT_INPUT: "직접입력",
};

/** 탈퇴 회원에서 삭제된 값 — 이름 · 이메일 · 휴대폰번호 · 수신 동의(BP 마스터와 같은 문구) */
export { WITHDRAWN_TEXT } from "../bp-masters/bp-master-parts";

const DATE_TIME_SECONDS = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** ISO 일시 → `2026-10-13 09:05:07`(한국 시간, S-CUSTLS · S-CUSTDT 는 초까지). 값이 없거나 깨졌으면 빈 문자열. */
export function formatDateTimeSeconds(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DATE_TIME_SECONDS.format(date);
}
