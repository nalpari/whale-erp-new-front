// 관리자 약관 재동의(POST /auth/admin/me/terms-reagreements) — 띄울지 · 결과 판정. next/* 를 import 하지 않는다(node --test 가 직접 읽는다).
import type { LoginInfoAccount, ReagreementTerm } from "./session.ts";

/**
 * 팝업에 보일 다시 동의할 약관. 비밀번호 강제 변경 · 첫 로그인 약관 동의가 먼저다(「비밀번호 변경 → 재동의」, api 권장) — 그동안은 [].
 * 칸이 없는 옛 저장값 · 모양이 어긋난 줄은 빼고 읽는다.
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

/**
 * 동의 결과에 따라 할 일.
 * - done: 204 — 팝업을 닫는다.
 * - closed: 409 TERMS_ALREADY_AGREED — 두 번 보낸 요청이라 팝업만 닫는다.
 * - changed: 409 TERMS_CHANGED — api 문구를 보이고 login-info 를 다시 받아 팝업을 다시 그린다.
 * - signout: 403 — 사용할 수 없는 계정(사용중지 · 탈퇴). 이 경로는 비밀번호 강제 변경 중에도 열려 있어 403 은 이것뿐이다.
 * - expired: 로그인 만료 — useAction 이 「로그인 만료」 팝업을 띄웠으니 화면은 아무것도 하지 않는다.
 * - error: 그 밖 — 문구를 팝업 안에 보이고 다시 누를 수 있게 둔다.
 */
export type ReagreementOutcome = "done" | "closed" | "changed" | "signout" | "expired" | "error";

export function reagreementOutcomeOf(result: { ok: boolean; status?: number; code?: string; expired?: true }): ReagreementOutcome {
  if (result.ok) return "done";
  if (result.expired) return "expired";
  if (result.status === 409 && result.code === "TERMS_ALREADY_AGREED") return "closed";
  if (result.status === 409 && result.code === "TERMS_CHANGED") return "changed";
  if (result.status === 403) return "signout";
  return "error";
}
