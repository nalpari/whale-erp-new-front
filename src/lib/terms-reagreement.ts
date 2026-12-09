// 관리자 약관 재동의(POST /auth/admin/me/terms-reagreements) — 띄울지 · 보낼 값 · 결과 판정. next/* 를 import 하지 않는다(node --test 가 직접 읽는다).
import type { ActionFailure } from "./action-failure.ts";
import type { LoginInfoAccount, ReagreementTerm } from "./session.ts";

/**
 * 팝업에 보일 다시 동의할 약관. 비밀번호 강제 변경 · 첫 로그인 약관 동의가 먼저다 — front 가 정한 순서이고, api 는 강제 변경 중에도
 * 재동의 경로를 열어 두어 어느 순서로 떠도 막지 않는다. 그동안은 []. 칸이 없는 옛 저장값 · 모양이 어긋난 줄은 빼고 읽는다.
 */
export function reagreementTermsOf(account: LoginInfoAccount): ReagreementTerm[] {
  if (account.isPasswordChangeRequired || account.isTermsAgreementRequired) return [];
  const terms = account.reagreementTerms;
  if (!Array.isArray(terms)) return [];
  return terms.filter(
    (t) => Number.isInteger(t?.termsVersionId) && typeof t.termsTypeCode === "string" && typeof t.title === "string" && typeof t.version === "string",
  );
}

/** 같은 약관 묶음인지 가르는 키 — 묶음이 바뀌면(TERMS_CHANGED 뒤 다시 받음) 팝업의 체크를 처음부터 다시 받는다 */
export const reagreementKeyOf = (terms: readonly ReagreementTerm[]): string => terms.map((t) => t.termsVersionId).join(",");

/** 보낼 약관 버전 id 가 맞는 모양인가 — 서버 액션은 공개 엔드포인트라 다시 본다. 비지 않은 int4 양의 정수 목록만(api DTO 는 둘까지 — 관리자 약관은 둘뿐) */
export function validReagreementIds(ids: unknown): ids is number[] {
  return Array.isArray(ids) && ids.length > 0 && ids.every((id) => Number.isInteger(id) && id >= 1 && id <= 2_147_483_647);
}

export const REAGREEMENT_RETRY_MESSAGE = "약관 동의를 처리하지 못했습니다. 잠시 뒤 [동의하고 계속하기]를 다시 눌러 주세요.";

/**
 * 재동의 실패를 팝업에 보일 결과로. api 가 알린 실패(4xx — 409 code · 403 문구)는 그대로 둔다 — code 가 빠지면 아래 판정이 「error」로 떨어져
 * 닫을 수 없는 팝업에서 빠져나오지 못한다. 결과를 모르는 실패(5xx · 끊김, status 없음)만 문구를 바꾼다 — 기본 문구 「목록이나 상세에서 다시 확인」은
 * 닫을 수 없는 팝업에서 할 수 없는 일이다. 다시 보내도 안전하다(이미 저장됐으면 409 TERMS_ALREADY_AGREED 로 닫힌다).
 */
export function reagreementFailureOf(failure: ActionFailure): ActionFailure {
  if (failure.status !== undefined) return failure;
  return { ...failure, message: REAGREEMENT_RETRY_MESSAGE, messages: [REAGREEMENT_RETRY_MESSAGE] };
}

/**
 * 동의 결과에 따라 할 일. 문구를 보일 경우(changed · error)만 문구를 싣는다.
 * - done: 204 — 팝업을 닫는다.
 * - closed: 409 TERMS_ALREADY_AGREED — 다시 보낸 요청이거나 다른 탭에서 먼저 동의했다. 다시 동의할 것이 없어 팝업만 닫는다
 *   (api 는 이 검사를 TERMS_CHANGED 보다 먼저 한다).
 * - changed: 409 TERMS_CHANGED — api 문구를 보이고 login-info 를 다시 받아 팝업을 다시 그린다.
 *   409 TERMS_AGREEMENT_REQUIRED(첫 로그인 약관 동의를 먼저)도 같다 — 저장한 로그인 정보가 옛 값이다. 다시 받은 login-info 가 첫 로그인
 *   동의 대상이면 reagreementTerms 가 비어 팝업이 내려가고 첫 로그인 동의(강제 비밀번호 변경 팝업)로 넘어간다.
 * - signout: 403 — 사용할 수 없는 계정(사용중지 · 탈퇴). 이 경로는 비밀번호 강제 변경 중에도 열려 있어 403 은 이것뿐이다.
 * - expired: 로그인 만료 — 방어용. useAction 은 만료면 끝나지 않는 Promise 를 돌려줘 실제로는 닿지 않는다(「로그인 만료」 팝업이 뜬다).
 * - error: 그 밖 — 문구를 팝업 안에 보이고 다시 누를 수 있게 둔다.
 */
export type ReagreementOutcome = { kind: "done" | "closed" | "signout" | "expired" } | { kind: "changed" | "error"; message: string };

export function reagreementOutcomeOf(result: { ok: true } | Pick<ActionFailure, "ok" | "status" | "code" | "expired" | "message">): ReagreementOutcome {
  if (result.ok) return { kind: "done" };
  if (result.expired) return { kind: "expired" };
  if (result.status === 409 && result.code === "TERMS_ALREADY_AGREED") return { kind: "closed" };
  if (result.status === 409 && (result.code === "TERMS_CHANGED" || result.code === "TERMS_AGREEMENT_REQUIRED")) return { kind: "changed", message: result.message };
  if (result.status === 403) return { kind: "signout" };
  return { kind: "error", message: result.message };
}
