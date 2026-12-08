// node --test src/lib/terms-reagreement.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { LoginInfoAccount } from "./session.ts";
import {
  REAGREEMENT_RETRY_MESSAGE,
  reagreementFailureOf,
  reagreementKeyOf,
  reagreementOutcomeOf,
  reagreementTermsOf,
  validReagreementIds,
} from "./terms-reagreement.ts";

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

test("reagreementOutcomeOf — 결과마다 할 일, 문구를 보일 경우만 문구를 싣는다", () => {
  const fail = (extra: { status?: number; code?: string; expired?: true }) => ({ ok: false as const, message: "api 문구", ...extra });
  assert.deepEqual(reagreementOutcomeOf({ ok: true }), { kind: "done" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 409, code: "TERMS_ALREADY_AGREED" })), { kind: "closed" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 409, code: "TERMS_CHANGED" })), { kind: "changed", message: "api 문구" });
  // 첫 로그인 동의가 먼저(저장값이 옛 값) — login-info 를 다시 받아 첫 로그인 동의로 넘긴다
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 409, code: "TERMS_AGREEMENT_REQUIRED" })), { kind: "changed", message: "api 문구" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 403 })), { kind: "signout" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 401, expired: true })), { kind: "expired" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 400 })), { kind: "error", message: "api 문구" });
  assert.deepEqual(reagreementOutcomeOf(fail({ status: 409 })), { kind: "error", message: "api 문구" });
  assert.deepEqual(reagreementOutcomeOf(fail({})), { kind: "error", message: "api 문구" });
});

test("validReagreementIds — 비지 않은 int4 양의 정수 목록만", () => {
  assert.equal(validReagreementIds([12, 15]), true);
  assert.equal(validReagreementIds([2_147_483_647]), true);
  for (const bad of [[], [0], [-1], [1.5], [2_147_483_648], ["12"], "x", null, undefined, [Number.NaN]])
    assert.equal(validReagreementIds(bad), false, JSON.stringify(bad));
});

test("reagreementFailureOf — api 가 알린 실패는 code · 문구 그대로, 결과 모름만 다시 누르라는 문구", () => {
  const changed = { ok: false as const, status: 409, code: "TERMS_CHANGED", message: "그사이 약관이 바뀌었습니다.", messages: ["그사이 약관이 바뀌었습니다."] };
  assert.deepEqual(reagreementFailureOf(changed), changed);
  const unavailable = { ok: false as const, status: 403, message: "사용할 수 없는 계정입니다.", messages: ["사용할 수 없는 계정입니다."] };
  assert.deepEqual(reagreementFailureOf(unavailable), unavailable);
  const unknown = { ok: false as const, message: "약관 동의 결과를 확인하지 못했습니다. 목록이나 상세에서 다시 확인해 주세요.", messages: ["…"] };
  assert.deepEqual(reagreementFailureOf(unknown), { ok: false, message: REAGREEMENT_RETRY_MESSAGE, messages: [REAGREEMENT_RETRY_MESSAGE] });
  // 결과 모름이어도 판정은 error — 다시 누를 수 있게 팝업에 남는다
  assert.equal(reagreementOutcomeOf(reagreementFailureOf(unknown)).kind, "error");
});
