"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { actionFailure, ApiError, bpHref, expiredFailureOf, send } from "@/lib/api";
import type { components } from "@/lib/api-types.generated";
import { listAfterSave, withBack } from "../contract-list";
import { type SaveResult } from "../new/contract-form-model";
import { END_STALE, END_UNKNOWN, canShowEnd, deleteFailureOf, invitationFailureOf, saveFailureOf, sendBodyOf, sendFailureOf, type SeenContract, type SendFailure } from "./send-model";
import type { WorkerBody } from "./worker/worker-model";

// 경로에 넣는 id — 1..2147483647 정수만. 서버 액션은 누구나 직접 부를 수 있어 TS 타입이 막아 주지 않는다.
// "1/../../stores/5" 같은 값이 api 의 다른 경로로 쓰기 요청을 보내지 않게 한다(front #13 리뷰).
// 옮겨 갈 주소는 옛 경로에 이 요청의 탭 BP 를 붙인다(bpHref — 화면 주소 /bp/{id}/contracts…).
const isContractId = (id: unknown): id is number => Number.isInteger(id) && (id as number) >= 1 && (id as number) <= 2_147_483_647;

/**
 * 임시저장 삭제. 성공하면 목록으로 간다 — 점포 조건은 「전체」로 비운다(listAfterSave). back 은 화면이 넘긴 목록 주소다(서버 액션은
 * 누구나 부를 수 있어 backHrefOf 로 다시 거른다). 실패하면 화면에 보일 문장을 돌려준다(임시저장이 아님 409 등)
 */
export async function deleteContract(contractId: number, back?: string): Promise<{ error: string; expired?: true }> {
  if (!isContractId(contractId)) return { error: "근로계약을 찾을 수 없습니다." };
  try {
    await send(`/contracts/${contractId}`, "DELETE");
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return { error: expired.message, expired: true };
    if (e instanceof ApiError) return { error: deleteFailureOf(e, { feature: "근로계약", contractId }) };
    return { error: actionFailure(e, "삭제", { feature: "근로계약", contractId }).message };
  }
  redirect(await bpHref(listAfterSave(back, null)));
}

/** 근로자 정보 수정 성공 — 화면이 토스트를 띄우고 갈 상세 주소(탭 BP 를 붙인 주소) */
export type WorkerSaved = { ok: true; href: string };

/**
 * 날인 전 당사자 정보 수정(WHALEERP-125 · 126). 저장하면 api 가 곧바로 다시 보낸다(2026-10-19 재영). 성공하면 상세 주소를 돌려준다 —
 * 화면이 완료 토스트를 띄우고 그리로 간다(WHALEERP-681, 급여명세서 작성과 같다). 실패하면 화면에 보일 문장을 돌려주고, 새 번호로
 * 같은 점포에 진행 중 계약이 있으면(409 CONTRACT_IN_PROGRESS) 그 목록도 돌려줘 화면이 대체할지 묻는다.
 */
export async function updateWorker(contractId: number, body: WorkerBody, back?: string): Promise<SaveResult | WorkerSaved> {
  if (!isContractId(contractId)) return { error: "근로계약을 찾을 수 없습니다." };
  try {
    await send(`/contracts/${contractId}/worker`, "PATCH", body);
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return { error: expired.message, expired: true };
    if (e instanceof ApiError) {
      const failure = saveFailureOf(e, { feature: "근로계약 당사자 정보", contractId });
      // 고친 내용은 저장했는데 다시 보내기(가입 초대 · 소속 추가 확인 요청 알림톡)가 실패했다 — 상세에서 알린다
      if (failure.kind === "sendFailed") redirect(await bpHref(withBack(failure.target, back)));
      // 결과를 받지 못했다(saveFailureOf 의 unknown — api 의 503 이 아닌 5xx 전부) — 저장 · 다시 보내기가 됐을 수 있어 같은 폼으로 다시 저장하지 않게 상세로(front #50 리뷰)
      if (failure.kind === "unknown") redirect(await bpHref(withBack(`/contracts/${contractId}?send=unknown`, back)));
      // 새 번호로 같은 점포에 진행 중 계약이 있으면(409) 목록도 돌려준다
      return failure.inProgress ? { error: failure.error, inProgress: failure.inProgress } : { error: failure.error };
    }
    console.error("당사자 정보 저장 응답을 받지 못함", contractId, e);
    redirect(await bpHref(withBack(`/contracts/${contractId}?send=unknown`, back)));
  }
  // 따로 무효화하지 않는다 — staleTimes 설정이 없어(동적 화면 0초) 화면이 상세로 이동할 때 새로 받는다
  return { ok: true, href: await bpHref(withBack(`/contracts/${contractId}`, back)) };
}

export type ContractStatus = components["schemas"]["ContractStatus"];

/** 재발송 결과. 실패면 화면에 보일 문장 · api 의 코드 · 다시 읽어야 하는지(send-model.ts) */
export type SendContractResult = { ok: true } | SendFailure;

/**
 * 근로계약 발송 · 재발송(WHALEERP-136). 계정이 없는 직원에게는 가입 초대 알림톡, 가입한 직원에게는 앱 알림(알림함 · 푸시 대기 —
 * 푸시는 #261 · #321 뒤. 받을 계정이 없거나 탈퇴면 알림 없이 기한만 새로, api NTF-25)을 보내고 서명 대기로 둔다
 * (WHALEERP-611). 소속 추가 확인 · 복귀 확인(계정 있음 · 이 점포 미가입)은 api 가 소속 추가 확인 요청을 보내고 발송 대기로 둔다
 * (api #164, WHALEERP-130).
 * 화면이 본 계약 상태 · 발송 시각(expectedStatus · expectedSentAt)을 함께 보낸다 — 그사이 바뀌었으면(거부 · 만료 · 다른 탭에서 먼저 보냄) api 가 409
 * CONTRACT_STATUS_CONFLICT 로 막아 화면이 다시 읽는다(front #136 재리뷰).
 * 보내면 이 응답 안에서 부른 화면을 다시 받는다(refresh). 통합테스트에서 재발송 횟수 · 마지막 일시가 바로 바뀌지 않았다 —
 * 원인은 확인하지 못했고, 화면이 보낸 뒤 따로 다시 읽던 것을 응답 안으로 옮겼다(WHALEERP-671, IT-CONT-006 · IT-STAFF-005).
 */
export async function sendContract(contractId: number, seen: SeenContract): Promise<SendContractResult> {
  if (!isContractId(contractId)) return { ok: false, error: "근로계약을 찾을 수 없습니다.", recheck: false };
  try {
    await send(`/contracts/${contractId}/send`, "POST", sendBodyOf(seen));
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return { ok: false, error: expired.message, recheck: false, expired: true };
    if (e instanceof ApiError) {
      const code = (e.body as { code?: unknown } | null)?.code;
      // 502 · 503 은 api 문장이 한글이라 그대로 둔다(발송 실패 · 접수 여부 모름 · 설정 없음)
      return sendFailureOf(e.status, typeof code === "string" ? code : undefined, e.message);
    }
    // api 와의 연결이 응답 전에 끊겼다 — api 는 이미 쓰고 보냈을 수 있어 오류 화면 대신 다시 읽게 한다
    console.error("근로계약 발송 응답을 받지 못함", contractId, e);
    return sendFailureOf(null, undefined, "");
  }
  refresh();
  return { ok: true };
}

/**
 * 가입 초대 재발송(WHALEERP-803) — 가입 전 직원의 서명 완료 종이 계약에서 직원 근무 앱 가입 초대를 다시 보낸다. api 가 그 번호를 다시
 * 판별해 계정이 없으면 가입 초대 알림톡, 있으면 소속 추가 확인 요청(알림톡 · 메일)이다. 계약은 서명 완료 그대로다. 실패는 재발송과 같은
 * 규칙(sendFailureOf)이고, 그사이 가입했거나 퇴직 처리돼 보낼 수 없게 됐으면(409 INVITATION_NOT_RESENDABLE) 보내기를 막고(blocked) 창을 닫을 때 다시 읽는다.
 */
/** 가입 초대 재발송 결과 — 성공이면 api 가 다시 판별해 실제로 보낸 것(가입 초대 · 소속 추가 확인 · 복귀 확인) */
export type ResendInvitationResult = { ok: true; draftAction: string | null } | SendFailure;

export async function resendInvitation(contractId: number): Promise<ResendInvitationResult> {
  if (!isContractId(contractId)) return { ok: false, error: "근로계약을 찾을 수 없습니다.", recheck: false };
  let sent: components["schemas"]["ResendInvitationResponseDto"] | null;
  try {
    sent = await send<components["schemas"]["ResendInvitationResponseDto"]>(`/contracts/${contractId}/invitation`, "POST");
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return { ok: false, error: expired.message, recheck: false, expired: true };
    if (e instanceof ApiError) {
      const code = (e.body as { code?: unknown } | null)?.code;
      // 그사이 보낼 수 없게 됐으면 보내기만 막고 까닭 문장을 남긴다 — 곧바로 다시 읽으면 버튼 · 확인창이 함께 사라진다(invitationFailureOf)
      return invitationFailureOf(e.status, typeof code === "string" ? code : undefined, e.message);
    }
    console.error("가입 초대 재발송 응답을 받지 못함", contractId, e);
    return sendFailureOf(null, undefined, "");
  }
  refresh();
  return { ok: true, draftAction: sent?.draftAction ?? null };
}

/** 종료 결과. 실패면 화면에 보일 문장 · api 의 코드 · 다시 읽어야 하는지(send-model.ts) */
export type EndContractResult = { ok: true } | SendFailure;

/**
 * 보낸 계약 종료(WHALEERP-327 · 155, 2026-10-21 재영 — 서명 요청 전, WHALEERP-800 — 직원 서명 대기 · 직원 수정 요청). 채용을 접거나
 * 잘못 보냈을 때 계약을 종료로 닫고 나간 초대(코드 · 링크) · 서명 요청을 무효로 한다. 실패는 재발송과 같은 규칙(sendFailureOf)으로
 * 고른다 — 지금 상태가 종료할 수 있는 상태가 아님 · 다른 요청이 먼저 고침(409), 또는
 * 닫혔는지 모름(코드 없는 502 · 504 · 응답 전에 끊김, 문장은 END_UNKNOWN)이면 다시 읽는다. 화면이 본 상태 · 마지막 발송 시각(seen)을
 * 실어 그때와 같을 때만 닫는다 — 종료할 수 있는 상태가 셋이라, 열어 둔 화면이 확인창과 다른 계약(그사이 가입해 서명 대기 · 수정
 * 요청을 고쳐 다시 보냄 · 같은 상태로 다시 보냄)을 모르고 닫지 않게(api expectedStatus · expectedSentAt, 다르면 409 로 다시 읽는다,
 * 재발송 sendBodyOf 와 같은 대조). 본 상태가 없거나 종료할 수 있는 상태가 아니면 api 를 부르지 않고 다시 읽게 한다 — 대조 없이
 * 닫는 길을 남기지 않는다(배포 중 옛 화면이 인자 없이 부르는 경우도, front #365 code-review).
 */
export async function endContract(contractId: number, seen?: SeenContract): Promise<EndContractResult> {
  if (!isContractId(contractId)) return { ok: false, error: "근로계약을 찾을 수 없습니다.", recheck: false };
  // 재발송과 같은 본문 모양이다 — api 종료 본문(EndContractDto)으로 지정해 칸 이름이 바뀌면 tsc 가 잡게 한다(front #365 code-review)
  const body: components["schemas"]["EndContractDto"] = sendBodyOf(seen);
  // 서버 액션은 아무 값으로나 부를 수 있다 — 받은 값은 로그에 싣지 않는다(줄바꿈으로 로그 줄을 꾸밀 수 없게, front #365 PR-Agent)
  // 발송 시각은 아직 보낸 적 없으면 null 이다 — null 은 받고, 칸 자체가 빠진 호출은 대조할 수 없어 거절한다(front #365 PR-Agent)
  const sentAtSeen = seen !== null && typeof seen === "object" && (seen.sentAt === null || typeof seen.sentAt === "string");
  if (!body.expectedStatus || !canShowEnd(body.expectedStatus) || !sentAtSeen) {
    console.error("근로계약 종료 — 화면이 본 상태가 없거나 종료할 수 없는 상태", contractId);
    return { ok: false, error: END_STALE, recheck: true };
  }
  try {
    await send(`/contracts/${contractId}/end`, "POST", body);
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return { ok: false, error: expired.message, recheck: false, expired: true };
    if (e instanceof ApiError) {
      const code = (e.body as { code?: unknown } | null)?.code;
      return sendFailureOf(e.status, typeof code === "string" ? code : undefined, e.message, END_UNKNOWN);
    }
    // api 와의 연결이 응답 전에 끊겼다 — api 는 이미 닫았을 수 있어 오류 화면 대신 다시 읽게 한다
    console.error("근로계약 종료 응답을 받지 못함", contractId, e);
    return sendFailureOf(null, undefined, "", END_UNKNOWN);
  }
  return { ok: true };
}
