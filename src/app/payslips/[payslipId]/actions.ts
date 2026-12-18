"use server";

import { ApiError, authHeaders, expiredFailureOf, request } from "@/lib/api";
import type { PayslipAdditionalItem, PayslipBonusTypes, PayslipDetail, PayslipPrevious, SavePayslipBody, SplitPayslipDeductionsBody, SplitPayslipDeductionsResponse } from "@/lib/payslips";

// 급여명세서 검토 화면의 임시저장 · 지난 명세서 불러오기 · 추가 공제 항목(WHALEERP-228), 확정 · 확정 취소(WHALEERP-230), 발송 · 재발송(WHALEERP-231 · 237), 상여 종류 조회(WHALEERP-796).
// 메뉴 권한(급여명세서 관리 수정) · 관리 범위 · 가림 · 상태 · 동시 저장(updatedAt)은 api 가 본다. server action 은 공개
// 엔드포인트라 id 모양만 다시 본다. 성공하면 화면이 router.refresh() 로 상세를 다시 받는다.

export type EditFailure = {
  ok: false;
  message: string;
  /** 확정 422 DEDUCTION_MISSING 의 비어 있는 공제 · 종류 있는 상여 줄 이름 */
  missing?: string[];
  /** 결과 모름(code 없는 5xx · 연결 실패 · action 호출 끊김) — 화면이 상세를 다시 받는다 */
  unknown?: true;
  /** api 가 붙인 오류 코드(409 PAYSLIP_STALE 등) — 화면이 경우에 맞는 안내를 고른다(WHALEERP-829) */
  code?: string;
};
type Result<T = object> = ({ ok: true } & T) | EditFailure;

const validId = (id: unknown): id is number => typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= 2_147_483_647;
const NOT_FOUND: EditFailure = { ok: false, message: "급여명세서를 찾을 수 없습니다." };

/** api 의 4xx 문장과 api 가 code 를 붙인 5xx(메일 · 직원 앱 주소 설정 없음 503 · 메일 실패 502 — 원인이 정해진 실패) 문장은 그대로 보인다. 401 은 할 일을 알 수 있게, 그 밖의 5xx · 연결 실패는 결과 모름으로 바꾼다. */
function failureOf(error: unknown, what: string): EditFailure {
  const expired = expiredFailureOf(error);
  if (expired) return expired;
  if (error instanceof ApiError) {
    if (error.status < 500 || typeof (error.body as { code?: unknown } | null)?.code === "string") {
      const items = (error.body as { items?: unknown } | null)?.items;
      const missing = Array.isArray(items)
        ? items.map((i) => (i as { itemName?: unknown }).itemName).filter((n): n is string => typeof n === "string")
        : undefined;
      const code = (error.body as { code?: unknown } | null)?.code;
      return { ok: false, message: error.message, ...(missing && { missing }), ...(typeof code === "string" && { code }) };
    }
  }
  console.error(`급여명세서 ${what} 결과 모름`, error);
  return { ok: false, unknown: true, message: `${what} 결과를 확인하지 못했습니다. 화면을 새로고침해 확인해 주세요.` };
}

const send = async (method: "GET" | "PUT" | "POST", body?: object): Promise<RequestInit> => ({
  method,
  headers: { ...(await authHeaders()), ...(body && { "Content-Type": "application/json" }) },
  ...(body && { body: JSON.stringify(body) }),
});

/** 임시저장 — 금액 · 가산 · 3.3% · 붙인 추가 공제. */
export async function savePayslip(payslipId: number, body: SavePayslipBody): Promise<Result> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    await request(`/payslips/${payslipId}`, await send("PUT", body));
    return { ok: true };
  } catch (error) {
    return failureOf(error, "임시저장");
  }
}

/** 출퇴근으로 다시 계산 — 기본급 · 주휴수당 · 연장근로수당을 지금 출퇴근 기록으로 다시 채우고 고친 값은 버린다(WHALEERP-227). */
export async function recalculatePayslip(payslipId: number, updatedAt: string): Promise<Result<{ siblingCount: number }>> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    // 응답은 다시 계산한 상세 — 같은 달 장 수로 나눴는지 가른다(WHALEERP-821, 나누지 않은 장은 0)
    const detail = await request<PayslipDetail>(`/payslips/${payslipId}/recalculate`, await send("POST", { updatedAt }));
    return { ok: true, siblingCount: detail?.siblings?.length ?? 0 };
  } catch (error) {
    return failureOf(error, "다시 계산");
  }
}

/** 확정 — 비어 있는 공제 · 종류 있는 상여 줄이 있으면 422(missing 에 이름). */
export async function confirmPayslip(payslipId: number, updatedAt: string): Promise<Result> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    await request(`/payslips/${payslipId}/confirm`, await send("POST", { updatedAt }));
    return { ok: true };
  } catch (error) {
    return failureOf(error, "확정");
  }
}

/** 확정 취소 — 검토 중으로 돌아간다(발송한 뒤에도). */
export async function cancelPayslipConfirmation(payslipId: number, updatedAt: string): Promise<Result> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    await request(`/payslips/${payslipId}/cancel-confirmation`, await send("POST", { updatedAt }));
    return { ok: true };
  } catch (error) {
    return failureOf(error, "확정 취소");
  }
}

/** 발송 — 확정만. 메일이 실패하면 확정 그대로(502 문장). */
export async function sendPayslip(payslipId: number, updatedAt: string): Promise<Result> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    await request(`/payslips/${payslipId}/send`, await send("POST", { updatedAt }));
    return { ok: true };
  } catch (error) {
    return failureOf(error, "발송");
  }
}

/** 재발송 — 발송 완료만. 재발송 템플릿(EMAIL · PUSH_PAYSLIP_RESENT)으로 다시 보낸다(쟁점 NOTI-6 · #605). */
export async function resendPayslip(payslipId: number, updatedAt: string): Promise<Result> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    await request(`/payslips/${payslipId}/resend`, await send("POST", { updatedAt }));
    return { ok: true };
  } catch (error) {
    return failureOf(error, "재발송");
  }
}

/** 같은 직원의 지난 명세서 값. 없으면 previous: null. */
export async function getPreviousValues(payslipId: number): Promise<Result<{ previous: PayslipPrevious | null }>> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    const { previous } = await request<{ previous: PayslipPrevious | null }>(`/payslips/${payslipId}/previous-values`, await send("GET"));
    return { ok: true, previous };
  } catch (error) {
    return failureOf(error, "지난 명세서 불러오기");
  }
}

/** 「항목 추가」로 붙일 수 있는 추가 공제. */
export async function getAdditionalItems(): Promise<Result<{ items: PayslipAdditionalItem[] }>> {
  try {
    const { items } = await request<{ items: PayslipAdditionalItem[] }>("/payslips/additional-items", await send("GET"));
    return { ok: true, items };
  } catch (error) {
    return failureOf(error, "항목 목록 조회");
  }
}

/** 「상여 추가」로 붙일 수 있는 상여 종류 — 명세서 BP 의 사용 중인 BONUS_TYPE 과 상여 급여 항목 id(WHALEERP-796). 불러오기도 같은 목록으로 가른다. */
export async function getBonusTypes(payslipId: number): Promise<Result<{ bonusTypes: PayslipBonusTypes }>> {
  if (!validId(payslipId)) return NOT_FOUND;
  try {
    const bonusTypes = await request<PayslipBonusTypes>(`/payslips/${payslipId}/bonus-types`, await send("GET"));
    return { ok: true, bonusTypes };
  } catch (error) {
    return failureOf(error, "상여 종류 조회");
  }
}

/**
 * [합계로 나눠 넣기](WHALEERP-821) — 같은 달 나눈 장들의 공제를 그달 합계로 과세 지급액 비율에 맞춰 나눈다. dryRun 이면 저장하지 않고 나눈 결과만
 * (창의 미리 보기), 아니면 모든 장을 한 번에 저장한다. 나누기 셈은 api 만 한다. 실패에는 api `code` 를 실어, 같은 달 장이 그사이 바뀐 409(동시 저장 ·
 * 목록 바뀜)는 창이 [다시 불러오기] 안내로 바꾸고, 그 밖의 실패(409 확정 장 있음 · 422 등)는 문장을 그대로 보인다(WHALEERP-829).
 */
export async function splitPayslipDeductions(
  payslipId: number,
  body: SplitPayslipDeductionsBody,
): Promise<Result<{ result: SplitPayslipDeductionsResponse }>> {
  if (!validId(payslipId)) return NOT_FOUND;
  const what = body.dryRun ? "나눠 넣기 미리 보기" : "나눠 넣기";
  try {
    const result = await request<SplitPayslipDeductionsResponse>(`/payslips/${payslipId}/split-deductions`, await send("POST", body));
    return { ok: true, result };
  } catch (error) {
    return failureOf(error, what);
  }
}
