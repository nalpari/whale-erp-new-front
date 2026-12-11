"use server";

import { ApiError, authHeaders, bpHref, expiredFailureOf, request } from "@/lib/api";
import type { PayslipBulkResult, PayslipCandidates, PayslipCreated, PayslipSendResult } from "@/lib/payslips";
import { getPayslipCandidates } from "@/lib/payslips-api";
import { kstToday } from "@/lib/staff-members";

// 급여명세서 작성 팝업(WHALEERP-226)의 작성 대상 조회 · 초안 작성 · 일괄 작성과 목록의 「확정 N건 발송」(WHALEERP-231 · 237). 메뉴 권한(급여명세서 관리 등록) · 관리 범위 · 본사 제공 동의 · 계약 유효 · 중복은 api 가 본다.
// server action 은 공개 엔드포인트라 id 와 달 모양만 다시 본다 — 화면을 거치지 않은 이상한 값을 api 까지 보내지 않는다.

export type DraftFailure = {
  ok: false;
  message: string;
  /** 이미 있는 명세서(409 PAYSLIP_EXISTS) */
  payslipId?: number;
  /** 결과 모름(code 없는 5xx · 연결 실패 · action 호출 끊김) — 화면이 목록을 다시 받는다 */
  unknown?: true;
};

const validId = (id: unknown): id is number => typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= 2_147_483_647;
const validMonth = (month: unknown): month is string => typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
const BAD_INPUT: DraftFailure = { ok: false, message: "직원 또는 급여 월이 올바르지 않습니다." };

/** api 의 4xx 문장과 api 가 code 를 붙인 5xx(메일 · 직원 앱 주소 설정 없음 503 · 메일 실패 502 — 원인이 정해진 실패) 문장은 그대로 보인다. 401 은 할 일을 알 수 있게, 그 밖의 5xx · 연결 실패는 결과 모름으로 바꾼다. */
function failureOf(error: unknown, what: string): DraftFailure {
  const expired = expiredFailureOf(error);
  if (expired) return expired;
  if (error instanceof ApiError) {
    if (error.status < 500 || typeof (error.body as { code?: unknown } | null)?.code === "string") {
      const payslipId = (error.body as { payslipId?: unknown } | null)?.payslipId;
      return { ok: false, message: error.message, ...(validId(payslipId) && { payslipId }) };
    }
  }
  console.error(`급여명세서 ${what} 결과 모름`, error);
  return { ok: false, unknown: true, message: `${what} 결과를 확인하지 못했습니다. 목록을 새로 불러와 확인해 주세요.` };
}

const post = async (body: object) => ({
  method: "POST",
  headers: { ...(await authHeaders()), "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/**
 * 그 달 작성 대상(팝업을 열 때마다 새로 받는다 — 방금 만든 명세서가 「작성됨」으로 보여야 한다). today 는 서버의 한국 날짜 —
 * 퇴직 꼬리표를 상세(서버에서 그린다)와 같은 시계로 가른다. 브라우저 시계가 어긋나도 퇴직일 당일이 팝업 · 상세에서 다르게 나오지 않는다(WHALEERP-764)
 */
export async function getPayslipCandidatesAction(
  month: string,
): Promise<{ ok: true; data: PayslipCandidates; today: string } | DraftFailure> {
  if (!validMonth(month)) return BAD_INPUT;
  try {
    return { ok: true, data: await getPayslipCandidates(month), today: kstToday() };
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return failureOf(error, "작성 대상 조회");
    console.error("급여명세서 작성 대상 조회 실패", error);
    return { ok: false, message: "작성 대상을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

/**
 * 직원 한 명의 초안. 만들면 그 명세서 검토 화면 주소와 만든 장 수를 돌려준다(화면이 토스트 뒤 옮긴다). 고용 형태가 바뀐 달은 구간마다 한 장을 만들고
 * 기간이 가장 앞선 장(payslipId)으로 간다(WHALEERP-821).
 */
export async function createPayslip(staffMemberId: number, month: string): Promise<{ ok: true; href: string; sheets: number } | DraftFailure> {
  if (!validId(staffMemberId) || !validMonth(month)) return BAD_INPUT;
  let payslipId: number;
  let sheets: number;
  try {
    const created = await request<PayslipCreated>("/payslips", await post({ staffMemberId, month }));
    payslipId = created.payslipId;
    sheets = created.payslipIds?.length || 1;
    // 계약상 payslipIds 는 늘 한 장 이상이다 — 비었으면 api 응답이 어긋난 것이라 남기고 한 장으로 본다
    if (!created.payslipIds?.length) console.error("급여명세서 작성 응답에 payslipIds 가 비었습니다", { staffMemberId, month, payslipId });
  } catch (error) {
    return failureOf(error, "초안 작성");
  }
  // 목록 · 상세는 요청마다 새로 받는다(no-store). 따로 비울 캐시가 없다. 상세 주소에는 이 요청의 탭 BP 를 붙인다(bpHref).
  // redirect 대신 주소를 돌려준다 — 화면이 「작성했습니다」 토스트를 띄운 뒤 옮긴다(WHALEERP-688, 일괄 작성처럼)
  return { ok: true, href: await bpHref(`/payslips/${payslipId}`), sheets };
}

/** 그 달 관리 범위 작성 대상 모두의 초안. 결과(만든 것 · 건너뛴 것)는 화면이 한 줄로 알리고 목록으로 간다. */
export async function bulkCreatePayslips(month: string): Promise<{ ok: true; result: PayslipBulkResult } | DraftFailure> {
  if (!validMonth(month)) return BAD_INPUT;
  try {
    return { ok: true, result: await request<PayslipBulkResult>("/payslips/bulk", await post({ month })) };
  } catch (error) {
    return failureOf(error, "일괄 작성");
  }
}

/** 「확정 N건 발송」 — 그 달 · 점포 조건(고른 점포 또는 직영 · 가맹) · 직원명의 확정 명세서를 보낸다. 일부가 실패해도 보낸 것은 그대로이고 실패 대상을 돌려준다. */
export async function sendPayslips(target: {
  month: string;
  storeIds?: number[];
  storeTypes?: ("DIRECT" | "FRANCHISE")[];
  staffName?: string;
}): Promise<{ ok: true; result: PayslipSendResult } | DraftFailure> {
  if (
    !validMonth(target.month) ||
    (target.storeIds && !target.storeIds.every(validId)) ||
    (target.storeTypes && !target.storeTypes.every((t) => t === "DIRECT" || t === "FRANCHISE"))
  )
    return BAD_INPUT;
  try {
    return { ok: true, result: await request<PayslipSendResult>("/payslips/send", await post(target)) };
  } catch (error) {
    return failureOf(error, "발송");
  }
}
