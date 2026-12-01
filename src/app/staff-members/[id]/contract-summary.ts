// 직원 상세의 근로계약 칸(WHALEERP-184). 가장 최근 계약 1건(GET /staff-members/:id/summary/contracts, api #183)을
// 목업 docs/mockup/staff/detail.html 의 다섯 줄로 바꾼다.
// 테스트는 pnpm test 로 함께 돈다. 이 파일만: node --test "src/**/contract-summary.test.ts" — 경로의 [id] 를 node 가 glob 으로 읽어 그대로 적으면 찾지 못한다.
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { components } from "../../../lib/api-types.generated.ts";
import type { EnumValue } from "../../../lib/enums.ts";
import { formatDate } from "../../../lib/format.ts";

/** 근로계약 영역의 계약 한 건 */
export type ContractSummaryItem = components["schemas"]["StaffMemberContractSummaryDto"];

/**
 * 계약 유형 · 계약 기간 · 최근 발송일 · 갱신 예정일 칸의 글자. 계약 상태는 배지라 화면이 그린다.
 * employmentTypeLabel 은 고용 형태 한글이다. enum 을 받지 못했으면 null 이고 계약 유형은 「-」다 — 영문 값을 보이지 않는다.
 * 최근 발송일(contracts.sent_at, 발송 · 재발송 때 덮어쓴다)은 한국 날짜로 보인다. 갱신 예정일은 api 가 정한다 — 체결 완료이고 종료일이
 * 오늘 이후일 때 종료일 30일 전이라 목록의 갱신 예정 배지(RENEWAL_NOTICE_DAYS)와 같은 기준이다.
 */
export function contractSummaryTexts(
  c: Pick<ContractSummaryItem, "startDate" | "endDate" | "lastSentAt" | "renewalDate">,
  employmentTypeLabel: string | null,
): { type: string; period: string; lastSent: string; renewal: string } {
  return {
    type: employmentTypeLabel ? `${employmentTypeLabel} 근로계약` : "-",
    // 종료일이 없으면 「기간의 정함 없음」 — 근로계약 상세와 같은 말(2026-11-19 사용자 지정). 폭이 좁은 근로계약 목록 열만 「무기한」으로 둔다
    period: c.startDate ? `${c.startDate} ~ ${c.endDate ?? "기간의 정함 없음"}` : "-",
    lastSent: formatDate(c.lastSentAt) || "-",
    renewal: c.renewalDate ?? "-",
  };
}

/**
 * 「급여 계좌」 줄 글자 — 「은행이름 계좌번호」(예 KB국민은행 123456789012). 번호는 api 가 준 전체 숫자 그대로이고 하이픈을 넣거나 가리지 않는다.
 * 신고 정보가 없으면(null) 「-」.
 */
export function payrollAccountText(account: { bankName: string; accountNumber: string } | null | undefined): string {
  return account ? `${account.bankName} ${account.accountNumber}` : "-";
}

/**
 * 「급여 계좌」 복사 아이콘이 넣을 값 — 계좌번호의 숫자만(은행 이체 칸이 하이픈을 받지 않는 곳이 많다, 2026-11-30 사용자 지정).
 * 은행 · 번호가 다 있을 때만 값이고, 줄 글자가 「-」인 경우(신고 정보 없음 · 빈 칸)는 null 이라 아이콘을 두지 않는다.
 */
export function payrollAccountDigits(account: { bankName: string | null; accountNumber: string | null } | null | undefined): string | null {
  if (!account?.bankName || !account.accountNumber) return null;
  // 하이픈 · 공백만 뺀다. 그 밖의 글자(가림표 * 등)가 섞이면 null — 숫자만 골라 붙이면 다른 계좌번호가 복사된다(pr-agent 제안)
  const digits = account.accountNumber.replace(/[\s-]/g, "");
  return /^[0-9]+$/.test(digits) ? digits : null;
}

/**
 * 신고 정보를 풀 수 없을 때(api 키 없음 · 복호화 실패) 급여 계좌 칸에 보이는 글자. 근로계약 상세(UNAVAILABLE)와 직원 상세
 * 근로계약 칸(payrollAccountUnavailable, WHALEERP-758)이 같이 쓴다 — detail-format 이 이 파일을 읽어 여기 둔다
 */
export const TAX_PROFILE_UNAVAILABLE = "신고 정보를 지금 볼 수 없습니다.";

/**
 * 「급여 계좌」 줄 — 보일 때만 한 줄짜리 배열, 숨길 때는 빈 배열이다. 재영 정책(2026-10-29): 가맹 직원의 급여 계좌는 본사 역할에게 보이지 않고,
 * 이때 줄 자체를 숨긴다(노영주). api 의 canViewPayrollAccount 가 true 일 때만 보인다. 타입은 필수 boolean 이지만 칸이 없는 옛 응답이 와도(런타임 undefined)
 * 정해지지 않아 안전한 쪽인 숨김으로 둔다 — 보이면 안 되는 사람에게 계좌가 나가지 않게.
 * api 가 신고 정보를 풀지 못하면(payrollAccountUnavailable) 줄은 두고 「신고 정보를 지금 볼 수 없습니다.」다 — 화면이 회색으로 그린다(WHALEERP-758).
 */
export function payrollAccountRows(
  data: Pick<
    components["schemas"]["StaffMemberContractSummaryResponseDto"],
    "canViewPayrollAccount" | "payrollAccount" | "payrollAccountUnavailable"
  >,
): { label: string; value: string }[] {
  if (data.canViewPayrollAccount !== true) return [];
  const value = data.payrollAccountUnavailable === true ? TAX_PROFILE_UNAVAILABLE : payrollAccountText(data.payrollAccount);
  return [{ label: "급여 계좌", value }];
}

/**
 * 받은 enum 목록. 비었으면 받지 못한 것과 같이 null 이다 — getEnum 은 응답에 그 enum 이 빠지면 throw 하지 않고 [] 를 주는데,
 * 그대로 쓰면 labelOf 가 영문 값을 돌려준다(PR #47 리뷰).
 */
export function labelsOrNull(values: EnumValue[]): EnumValue[] | null {
  return values.length ? values : null;
}
