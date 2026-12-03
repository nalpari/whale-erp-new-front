// node --test src/lib/terms-reagreement.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { LoginInfoAccount } from "./session.ts";
import { reagreementKeyOf, reagreementOutcomeOf, reagreementTermsOf } from "./terms-reagreement.ts";

const TERMS = [
  { termsVersionId: 12, termsTypeCode: "TERMS_SERVICE", version: "v1.1", title: "웨일ERP 서비스 이용약관" },
  { termsVersionId: 15, termsTypeCode: "PRIVACY_COLLECT", version: "v1.2", title: "개인정보 수집·이용 동의" },
];
const account = (extra: Partial<LoginInfoAccount> = {}): LoginInfoAccount => ({
  adminAccountId: 1,
  loginId: "admin01",
  name: "관리자",
  email: null,
  roleTypeCode: "PM",
  bp: { bpCodeId: 1, bpCode: "BP000000", tradeName: "플랫폼", isPlatform: true },
  isPasswordChangeRequired: false,
  temporaryPasswordExpiresAt: null,
  isTermsAgreementRequired: false,
  reagreementTerms: TERMS,
  ...extra,
});

test("reagreementTermsOf — 다시 동의할 약관, 비밀번호 강제 변경 · 첫 로그인 동의가 먼저", () => {
  assert.deepEqual(reagreementTermsOf(account()), TERMS);
  assert.deepEqual(reagreementTermsOf(account({ isPasswordChangeRequired: true })), []);
  assert.deepEqual(reagreementTermsOf(account({ isTermsAgreementRequired: true })), []);
  assert.deepEqual(reagreementTermsOf(account({ reagreementTerms: [] })), []);
});

test("reagreementTermsOf — 칸이 없는 옛 저장값 · 어긋난 줄은 뺀다", () => {
  assert.deepEqual(reagreementTermsOf(account({ reagreementTerms: undefined })), []);
  const broken = [TERMS[0], { termsVersionId: "x" }, null] as unknown as LoginInfoAccount["reagreementTerms"];
  assert.deepEqual(reagreementTermsOf(account({ reagreementTerms: broken })), [TERMS[0]]);
});

test("reagreementKeyOf — 약관 버전 id 묶음", () => {
  assert.equal(reagreementKeyOf(TERMS), "12,15");
  assert.equal(reagreementKeyOf([]), "");
});

test("reagreementOutcomeOf — 결과마다 할 일", () => {
  assert.equal(reagreementOutcomeOf({ ok: true }), "done");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 409, code: "TERMS_ALREADY_AGREED" }), "closed");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 409, code: "TERMS_CHANGED" }), "changed");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 403 }), "signout");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 401, expired: true }), "expired");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 400 }), "error");
  assert.equal(reagreementOutcomeOf({ ok: false, status: 409 }), "error");
  assert.equal(reagreementOutcomeOf({ ok: false }), "error");
});
