// node --test "src/app/contracts/[contractId]/send-model.test.ts"
import assert from "node:assert/strict";
import { test } from "node:test";
import { redirect, unstable_rethrow } from "next/navigation.js";
import { ApiError } from "../../../lib/api-error.ts";
import { callSave, deleteFailureOf, END_UNKNOWN, saveFailureOf, SAVE_CALL_LOST, saveOutcomeUnknown, SEND_UNKNOWN, sendFailedTarget, resendDialogCopy, inviteResendCopy, invitationResendCopy, invitationFailureOf, invitationResentToast, paperOutcomeOf, sendFailureOf, sendNoticeOf, signingResendCopy, canShowResend, sendBodyOf, canShowEnd, endDialogCopy, endSeenChanged } from "./send-model.ts";

test("sendFailureOf — 접수 여부 모름은 보내기를 막고 상세를 다시 읽는다", () => {
  assert.deepEqual(sendFailureOf(502, "SEND_UNCONFIRMED", "알림톡이 접수됐는지 알 수 없습니다"), {
    ok: false,
    error: "알림톡이 접수됐는지 알 수 없습니다",
    code: "SEND_UNCONFIRMED",
    recheck: true,
  });
  // 앞단 프록시가 코드 없이 끊음 · 응답 없음 — api 는 보냈을 수 있다
  for (const status of [502, 504, null]) assert.deepEqual(sendFailureOf(status, undefined, "x"), { ok: false, error: SEND_UNKNOWN, recheck: true });
});

test("sendFailureOf — 409 상태 충돌 · 다른 요청이 먼저 고침은 화면이 낡아 다시 읽는다", () => {
  assert.equal(sendFailureOf(409, "CONTRACT_STATUS_CONFLICT", "x").recheck, true);
  assert.equal(sendFailureOf(409, undefined, "다른 요청이 먼저 근로계약을 고쳤습니다").recheck, true);
});

test("sendFailureOf — 나가지 않은 실패는 api 문장 그대로, 다시 보낼 수 있다", () => {
  assert.deepEqual(sendFailureOf(502, "SEND_FAILED", "알림톡을 보내지 못했습니다"), {
    ok: false,
    error: "알림톡을 보내지 못했습니다",
    code: "SEND_FAILED",
    recheck: false,
  });
  for (const [status, code] of [
    [409, "SEND_CHANNEL_NOT_READY"],
    [409, "SEND_PHONE_NOT_MOBILE"],
    [503, undefined],
    [404, undefined],
  ] as const)
    assert.equal(sendFailureOf(status, code, "x").recheck, false);
  // 소속 추가 확인 · 복귀 확인은 계속 409 로 막힌다 — 문장은 api 가 정하므로 그대로 보인다(WHALEERP-611)
  assert.deepEqual(sendFailureOf(409, "SEND_CHANNEL_NOT_READY", "직원이 소속 추가를 확인한 뒤 보낼 수 있습니다"), {
    ok: false,
    error: "직원이 소속 추가를 확인한 뒤 보낼 수 있습니다",
    code: "SEND_CHANNEL_NOT_READY",
    recheck: false,
  });
});

test("sendFailedTarget — 저장 뒤 보내기가 실패한 502 만 그 계약 상세로 옮긴다", () => {
  assert.equal(sendFailedTarget(502, { code: "SEND_FAILED", contractId: 7 }), "/contracts/7?send=failed");
  // 종이 계약 등록은 됐고 가입 초대만 못 보냈다(api 본문 status SIGNED · delivery INVITE, WHALEERP-803)
  assert.equal(sendFailedTarget(502, { code: "SEND_FAILED", contractId: 7, status: "SIGNED", delivery: "INVITE", failure: "REJECTED" }), "/contracts/7?send=failed&delivery=INVITE&failure=REJECTED");
  assert.equal(sendFailedTarget(502, { code: "SEND_UNCONFIRMED", contractId: 7 }), "/contracts/7?send=unconfirmed");
  for (const [status, body] of [
    [409, { code: "SEND_FAILED", contractId: 7 }],
    [502, { code: "OTHER", contractId: 7 }],
    [502, { code: "SEND_FAILED" }],
    [502, { code: "SEND_FAILED", contractId: "7/../../stores" }],
    [502, { code: "SEND_FAILED", contractId: 0 }],
    [502, null],
  ] as const)
    assert.equal(sendFailedTarget(status, body), null, JSON.stringify(body));
});

test("sendNoticeOf — 되돌아간 상태에 따라 다시 저장 · 재발송을 안내하고, 정해진 이름만 받는다", () => {
  assert.match(sendNoticeOf("failed", "DRAFT") ?? "", /작성 중으로 두었습니다/);
  assert.match(sendNoticeOf("failed", "PENDING_SEND") ?? "", /재발송해 주세요/);
  // 종이 계약 등록은 됐고 가입 초대만 나가지 못했다(WHALEERP-803)
  assert.match(sendNoticeOf("failed", "SIGNED", "INVITE") ?? "", /종이 계약은 등록했지만 가입 초대 알림톡을 보내지 못했습니다.*\[가입 초대 재발송\]/);
  assert.match(sendNoticeOf("unconfirmed", "PENDING_SEND") ?? "", /두 번 갈 수 있습니다/);
  assert.match(sendNoticeOf("failed", "SIGNED", "AFFILIATION", "NOT_SENT") ?? "", /^종이 계약은 등록했지만 소속 추가 확인 요청 알림톡을 보내지 못했습니다\. 잠시 뒤/);
  assert.match(sendNoticeOf("unconfirmed", "SIGNED", "INVITE") ?? "", /^종이 계약은 등록했지만 가입 초대 알림톡이 접수됐는지.*\[가입 초대 재발송\]/);
  for (const raw of [undefined, "", "toString", ["failed"]]) assert.equal(sendNoticeOf(raw, "DRAFT"), null);
});

test("sendFailedTarget — 못 보낸 알림톡(delivery) · 까닭(failure)은 정해진 값만 쿼리에 싣는다(WHALEERP-735)", () => {
  assert.equal(
    sendFailedTarget(502, { code: "SEND_FAILED", contractId: 7, delivery: "AFFILIATION", failure: "NOT_SENT" }),
    "/contracts/7?send=failed&delivery=AFFILIATION&failure=NOT_SENT",
  );
  assert.equal(sendFailedTarget(502, { code: "SEND_FAILED", contractId: 7, delivery: "INVITE", failure: "REJECTED" }), "/contracts/7?send=failed&delivery=INVITE&failure=REJECTED");
  // 접수 여부 모름은 까닭이 없다 — 받아도 싣지 않는다
  assert.equal(sendFailedTarget(502, { code: "SEND_UNCONFIRMED", contractId: 7, delivery: "INVITE", failure: "REJECTED" }), "/contracts/7?send=unconfirmed&delivery=INVITE");
  // 모르는 값은 뺀다(옛 api · 다른 값)
  assert.equal(sendFailedTarget(502, { code: "SEND_FAILED", contractId: 7, delivery: "x&back=evil", failure: 1 }), "/contracts/7?send=failed");
});

test("sendNoticeOf — 못 보낸 알림톡 이름을 말하고, 거절일 때만 휴대전화번호를 확인하라고 한다(WHALEERP-735)", () => {
  // 통합테스트 IT-E2E-025 — 소속 추가 확인 요청이 업체 인증(토큰 단계)에서 실패
  const affiliation = sendNoticeOf("failed", "DRAFT", "AFFILIATION", "NOT_SENT") ?? "";
  assert.equal(affiliation, "소속 추가 확인 요청 알림톡을 보내지 못해 작성 중으로 두었습니다. 잠시 뒤 이어 쓰기에서 다시 저장해 주세요.");
  assert.doesNotMatch(affiliation, /가입 초대|휴대전화번호/);
  assert.equal(
    sendNoticeOf("failed", "DRAFT", "INVITE", "REJECTED"),
    "가입 초대 알림톡을 보내지 못해 작성 중으로 두었습니다. 휴대전화번호를 확인하고 이어 쓰기에서 다시 저장해 주세요.",
  );
  assert.match(sendNoticeOf("failed", "CORRECTION_REQUESTED", "AFFILIATION", "NOT_SENT") ?? "", /소속 추가 확인 요청 알림톡을 .* 잠시 뒤 「수정」에서 다시 저장/);
  assert.match(sendNoticeOf("failed", "PENDING_SEND", "INVITE", "NOT_SENT") ?? "", /가입 초대 알림톡을 보내지 못했습니다\. 잠시 뒤 재발송해 주세요/);
  assert.match(sendNoticeOf("unconfirmed", "PENDING_SEND", "AFFILIATION") ?? "", /^저장했지만 소속 추가 확인 요청 알림톡이 접수됐는지/);
  assert.equal(sendNoticeOf("failed", "PENDING_SEND", "AFFILIATION", "REJECTED"), "고친 내용은 저장했지만 소속 추가 확인 요청 알림톡을 보내지 못했습니다. 휴대전화번호를 확인하고 재발송해 주세요.");
  assert.equal(sendNoticeOf("failed", "DRAFT", undefined, "NOT_SENT"), "알림톡을 보내지 못해 작성 중으로 두었습니다. 잠시 뒤 이어 쓰기에서 다시 저장해 주세요.");
  // 모르면(옛 api · 저장 뒤 상태를 읽지 못한 SEND_UNCONFIRMED) 「알림톡」 · 번호 확인
  assert.equal(sendNoticeOf("failed", "DRAFT"), "알림톡을 보내지 못해 작성 중으로 두었습니다. 휴대전화번호를 확인하고 이어 쓰기에서 다시 저장해 주세요.");
  assert.match(sendNoticeOf("unconfirmed", "PENDING_SEND", ["INVITE"]) ?? "", /^저장했지만 알림톡이 접수됐는지/);
});

test("sendNoticeOf — 수정 요청으로 되돌아갔으면 재발송이 아니라 「수정」에서 다시 저장하라고 한다", () => {
  const notice = sendNoticeOf("failed", "CORRECTION_REQUESTED") ?? "";
  assert.match(notice, /「수정」에서 다시 저장/);
  assert.doesNotMatch(notice, /재발송/);
  assert.match(sendNoticeOf("unknown", "PENDING_SEND") ?? "", /결과를 받지 못했습니다/);
});

test("saveOutcomeUnknown — 응답 없음 · 코드 없는 502 · 504 만 결과 모름이다", () => {
  assert.equal(saveOutcomeUnknown(null, undefined), true);
  assert.equal(saveOutcomeUnknown(502, undefined), true);
  assert.equal(saveOutcomeUnknown(504, undefined), true);
  assert.equal(saveOutcomeUnknown(502, "SEND_FAILED"), false);
  assert.equal(saveOutcomeUnknown(503, undefined), false);
  assert.equal(saveOutcomeUnknown(409, undefined), false);
});

test("callSave — 성공 · 발송 실패의 redirect 는 다시 던져 원래 목적지로 가고, 호출이 끊긴 것만 결과 모름이다", async () => {
  const redirected = (path: string) => {
    try {
      redirect(path);
    } catch (e) {
      return e;
    }
  };
  // 저장 성공(목록 · 상세) · 보내기 실패(?send=failed) — redirect 오류 그대로
  for (const path of ["/contracts", "/contracts/7", "/contracts/7?send=failed"]) {
    const error = redirected(path);
    await assert.rejects(callSave(() => Promise.reject(error), unstable_rethrow), (e) => e === error);
  }
  // 호출 자체가 끊김
  assert.equal(await callSave(() => Promise.reject(new TypeError("fetch failed")), unstable_rethrow), SAVE_CALL_LOST);
  // 돌아온 결과(실패 문장)는 그대로
  assert.deepEqual(await callSave(() => Promise.resolve({ error: "x" }), unstable_rethrow), { error: "x" });
});

test("서명 대기 재발송 확인창 — 데모 문구, 이름을 모르면 그 조각만 뺀다(WHALEERP-611)", () => {
  assert.deepEqual(signingResendCopy("권도윤"), {
    title: "근로계약서를 다시 보내시겠습니까?",
    body: ["기존 계약 조건 그대로 권도윤 님에게 근로계약서를 다시 보냅니다.", "서명 기한은 재발송일로부터 30일로 다시 설정됩니다."],
  });
  assert.deepEqual(signingResendCopy(null).body, ["기존 계약 조건 그대로 근로계약서를 다시 보냅니다.", "서명 기한은 재발송일로부터 30일로 다시 설정됩니다."]);
  assert.deepEqual(signingResendCopy("").body, ["기존 계약 조건 그대로 근로계약서를 다시 보냅니다.", "서명 기한은 재발송일로부터 30일로 다시 설정됩니다."]);
});

test("근로계약 상세 재발송 확인창 — 가입한 직원은 데모 문구, 가입 전 직원은 상태와 상관없이 가입 초대 문구(front #136 code-review)", () => {
  assert.deepEqual(resendDialogCopy("PENDING_SIGNATURE", "권도윤", true), {
    title: "근로계약서를 다시 보내시겠습니까?",
    body: ["기존 계약 조건 그대로 권도윤 님에게 근로계약서를 다시 보냅니다.", "서명 기한은 재발송일로부터 30일로 다시 설정됩니다."],
  });
  // 가입 전 직원은 발송 대기 · 서명 대기 모두 보낼 때 api 가 다시 판별한다 — 가입 초대 · 소속 추가 확인 요청을 함께 알린다(WHALEERP-130)
  for (const status of ["PENDING_SEND", "PENDING_SIGNATURE"]) {
    const invite = resendDialogCopy(status, "남도현", false);
    // 제목은 가입한 직원과 같다 — 같은 화면에서 무엇을 다시 보내는지가 같게
    assert.equal(invite.title, "근로계약서를 다시 보내시겠습니까?");
    assert.doesNotMatch(invite.body.join(" "), /앱 알림/);
    assert.equal(invite.body.length, 2);
    assert.match(invite.body.join(" "), /가입 초대 알림톡\(초대 코드\)/);
    assert.match(invite.body.join(" "), /소속 추가 확인 요청/);
    assert.match(invite.body[0], /^남도현 님의 /);
    // 직원 목록 재발송도 같은 문구다
    assert.deepEqual(invite, { title: inviteResendCopy("남도현").title, body: inviteResendCopy("남도현").body });
  }
  // 요청 유효 기간 · 서명 요청 전으로 남는 것 · 서명 기한(용어 통일, 「날인」은 쓰지 않는다 — WHALEERP-659)
  const invite = inviteResendCopy("남도현");
  assert.match(invite.body[1], /30일 동안 유효/);
  assert.match(invite.body[1], /서명 요청 전으로 남습니다/);
  assert.match(invite.body[1], /서명 기한/);
  assert.doesNotMatch(invite.body.join(" "), /날인/);
  assert.match(inviteResendCopy(null).body[0], /^직원 휴대전화번호로/);
  assert.equal(resendDialogCopy("PENDING_SEND", "남도현", true).title, "근로계약서를 다시 보내시겠습니까?");
});

test("재발송 버튼 — 발송 대기 · 서명 대기 · 거부 · 만료 모두 api 가 된다고 할 때만(WHALEERP-153, front #146 재리뷰)", () => {
  // api 가 된다고 할 때만 — 칸이 없으면(옛 응답) 세우지 않는다
  assert.equal(canShowResend("PENDING_SEND", undefined), false);
  assert.equal(canShowResend("PENDING_SEND", true), true);
  assert.equal(canShowResend("PENDING_SIGNATURE", true), true);
  assert.equal(canShowResend("PENDING_SIGNATURE", false), false);
  assert.equal(canShowResend("REJECTED", undefined), false);
  assert.equal(canShowResend("EXPIRED", true), true);
  assert.equal(canShowResend("REJECTED", false), false);
  assert.equal(canShowResend("SIGNED", true), false);
  assert.equal(canShowResend(null, true), false);
});

test("발송 대기 종료도 같은 규칙 — 모를 때 문장만 종료 문장이다", () => {
  assert.deepEqual(sendFailureOf(null, undefined, "", END_UNKNOWN), { ok: false, error: END_UNKNOWN, recheck: true });
  assert.deepEqual(sendFailureOf(504, undefined, "Gateway Timeout", END_UNKNOWN), { ok: false, error: END_UNKNOWN, recheck: true });
  assert.deepEqual(sendFailureOf(409, "CONTRACT_STATUS_CONFLICT", "지금 상태에서는 할 수 없습니다", END_UNKNOWN), {
    ok: false,
    error: "지금 상태에서는 할 수 없습니다",
    code: "CONTRACT_STATUS_CONFLICT",
    recheck: true,
  });
});

test("거부 · 만료 재발송 확인창 — 같은 조건으로 다시 보낸다는 문장을 더한다(WHALEERP-153)", () => {
  // 가입한 직원 — 앱으로(서명 대기 문구)
  const rejected = resendDialogCopy("REJECTED", "남도현", true);
  assert.equal(rejected.title, "근로계약서를 다시 보내시겠습니까?");
  assert.deepEqual(rejected.body, [
    "서명 거절된 근로계약서를 같은 조건으로 다시 보냅니다.",
    "기존 계약 조건 그대로 남도현 님에게 근로계약서를 다시 보냅니다.",
    "서명 기한은 재발송일로부터 30일로 다시 설정됩니다.",
  ]);
  // 가입 전 직원 — 가입 초대 알림톡(발송 대기 문구)
  const expired = resendDialogCopy("EXPIRED", null, false);
  assert.equal(expired.body[0], "서명 기한이 지나 만료된 근로계약서를 같은 조건으로 다시 보냅니다.");
  assert.match(expired.body[1], /가입 초대 알림톡/);
});

test("거부 · 만료 재발송이 막히면(REOPEN_BLOCKED · WORK_TIME_OVERLAP) api 문장을 확인창에 보이고 보내기만 막는다 — 다시 읽지 않는다(front #136 재리뷰)", () => {
  for (const code of ["REOPEN_BLOCKED", "WORK_TIME_OVERLAP"]) {
    assert.deepEqual(sendFailureOf(409, code, "퇴직했거나 퇴직일을 정한 직원에게는 근로계약서를 다시 보낼 수 없습니다"), {
      ok: false,
      error: "퇴직했거나 퇴직일을 정한 직원에게는 근로계약서를 다시 보낼 수 없습니다",
      code,
      recheck: false,
      blocked: true,
    });
  }
  // 그 밖의 409 코드는 막지 않는다
  assert.equal(sendFailureOf(409, "SEND_CHANNEL_NOT_READY", "x").blocked, undefined);
});

test("재발송 본문은 화면이 본 상태를 싣는다 — 모르면 비운다(front #136 재리뷰)", () => {
  assert.deepEqual(sendBodyOf({ status: "REJECTED" }), { expectedStatus: "REJECTED" });
  // 발송 시각도 싣는다 — 상태가 그대로인 재발송을 두 탭에서 두 번 보내지 않게(front #136 셀프 code-review)
  assert.deepEqual(sendBodyOf({ status: "PENDING_SEND", sentAt: "2026-10-10T01:00:00.000Z" }), {
    expectedStatus: "PENDING_SEND",
    expectedSentAt: "2026-10-10T01:00:00.000Z",
  });
  assert.deepEqual(sendBodyOf({ status: null, sentAt: null }), {});
  // 서버 액션을 직접 불러 모양이 다른 값을 넘겨도 터지지 않고 싣지 않는다
  assert.deepEqual(sendBodyOf(null), {});
  assert.deepEqual(sendBodyOf({ status: 7, sentAt: {} } as unknown as Parameters<typeof sendBodyOf>[0]), {});
});

// 로그는 failureOf 가 남긴다 — 테스트 출력을 어지럽히지 않게 막고 센다
function quiet<T>(fn: () => T): T {
  const original = console.error;
  console.error = () => {};
  try {
    return fn();
  } finally {
    console.error = original;
  }
}
const log = { feature: "근로계약", contractId: 1 };

test("saveFailureOf — 저장은 됐고 보내기만 실패(502 + 코드 + 계약 ID)는 그 상세로", () => {
  const e = new ApiError(502, "알림톡 실패", ["알림톡 실패"], { code: "SEND_FAILED", contractId: 7 });
  assert.deepEqual(saveFailureOf(e, log), { kind: "sendFailed", target: "/contracts/7?send=failed" });
});

test("saveFailureOf — 코드 없는 502 · 504 · 500 과 코드 있는 5xx 는 모두 결과 모름(커밋 뒤 발송 단계 실패일 수 있다)", () => {
  for (const e of [
    new ApiError(504, "Gateway Timeout"),
    new ApiError(502, "Bad Gateway"),
    new ApiError(500, "boom"),
    new ApiError(502, "x", ["x"], { code: "OTHER" }),
    // 상세로 보낼 계약 ID 가 없으면 보내기 실패도 결과 모름이다
    new ApiError(502, "x", ["x"], { code: "SEND_FAILED" }),
    new ApiError(502, "x", ["x"], { code: "SEND_UNCONFIRMED", contractId: "7" }),
  ])
    assert.deepEqual(quiet(() => saveFailureOf(e, log)), { kind: "unknown" });
});

test("근무 시간 겹침(409 WORK_TIME_OVERLAP)은 겹친 요일 · 시간이 든 api 문장을 저장 · 재발송 모두 그대로 보인다(WHALEERP-744)", () => {
  const message = "월 14:00~16:00 · 토 10:00~14:00 근무가 다른 점포 근로계약과 겹칩니다.";
  const body = { statusCode: 409, error: "Conflict", code: "WORK_TIME_OVERLAP", message, overlaps: [{ weekday: "MON", startTime: "14:00", endTime: "16:00" }] };
  assert.deepEqual(quiet(() => saveFailureOf(new ApiError(409, message, [message], body), log)), { kind: "error", error: message });
  assert.equal(sendFailureOf(409, "WORK_TIME_OVERLAP", message).error, message);
});

test("saveFailureOf — api 의 503(Nest 본문, 설정 · 템플릿 문제 — 저장 전 실패)은 api 문장 그대로 보이고 잠그지 않는다", () => {
  const message = "가입 초대 알림톡 템플릿이 없거나 꺼져 있어 보낼 수 없습니다";
  const body = { statusCode: 503, message, error: "Service Unavailable" };
  assert.deepEqual(quiet(() => saveFailureOf(new ApiError(503, message, [message], body), log)), { kind: "error", error: message });
});

test("saveFailureOf — 본문 없는 503 · HTML 503 · 문구가 빈 503(프록시 · 로드밸런서)은 결과 모름", () => {
  for (const e of [
    new ApiError(503, "요청이 실패했습니다 (HTTP 503)"),
    new ApiError(503, "요청이 실패했습니다 (HTTP 503)", undefined, null),
    new ApiError(503, "x", ["x"], { statusCode: 503, message: "" }),
    new ApiError(503, "x", ["x"], { message: "Service Unavailable" }),
  ])
    assert.deepEqual(quiet(() => saveFailureOf(e, log)), { kind: "unknown" });
});

test("saveFailureOf — 409 + 진행 중 계약이면 api 문구와 목록, 400 은 api 문구", () => {
  const body = { code: "CONTRACT_IN_PROGRESS", contracts: [{ contractId: 5, status: "SIGNED", name: "남도현" }] };
  const r = saveFailureOf(new ApiError(409, "진행 중인 계약이 있습니다", ["진행 중인 계약이 있습니다"], body), log);
  assert.equal(r.kind, "error");
  assert.equal(r.kind === "error" && r.error, "진행 중인 계약이 있습니다");
  assert.equal(r.kind === "error" && r.inProgress?.[0].contractId, 5);
  assert.deepEqual(saveFailureOf(new ApiError(400, "만 19세 미만입니다"), log), { kind: "error", error: "만 19세 미만입니다" });
});

test("deleteFailureOf — 결과 모름 · 확정 실패 · 4xx", () => {
  assert.match(quiet(() => deleteFailureOf(new ApiError(504, "x"), log)), /^삭제 결과를 확인하지 못했습니다\. 목록이나 상세에서 다시 확인해 주세요\.$/);
  assert.equal(quiet(() => deleteFailureOf(new ApiError(500, "x"), log)), "삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  assert.equal(deleteFailureOf(new ApiError(409, "임시저장이 아닙니다"), log), "임시저장이 아닙니다");
});

test("canShowEnd — 보냈고 체결 전(서명 요청 전 · 직원 서명 대기 · 직원 수정 요청)에만 「종료」를 세운다(WHALEERP-327 · 800)", () => {
  for (const s of ["PENDING_SEND", "PENDING_SIGNATURE", "CORRECTION_REQUESTED"]) assert.equal(canShowEnd(s), true, s);
  for (const s of ["DRAFT", "SIGNED", "REJECTED", "EXPIRED", "ENDED", null, undefined]) assert.equal(canShowEnd(s), false, String(s));
});

test("endDialogCopy — 서명 요청 전 · 가입 전 직원은 가입 초대 · 퇴직 처리 정리, 가입한 직원의 서명 대기 · 수정 요청은 받은 서명 요청 · 내 계약 목록에서 빠짐", () => {
  const invite = [
    "채용을 접을 때 씁니다. 김알바 님에게 보낸 가입 초대(초대 코드 · 링크)나 소속 추가 확인 요청을 쓸 수 없게 되고, 종료한 계약은 다시 열 수 없습니다.",
    "계약은 지우지 않고 상태 변경이력에 남습니다. 남은 직원 정보는 직원정보 관리에서 퇴직 처리로 정리합니다.",
  ];
  assert.deepEqual(endDialogCopy("PENDING_SEND", "김알바", false), invite);
  // 가입 전 직원의 서명 대기 · 수정 요청도 앱이 아니라 초대로 받았다 — 재발송 확인창(resendDialogCopy)과 같은 원칙
  for (const s of ["PENDING_SIGNATURE", "CORRECTION_REQUESTED"]) assert.deepEqual(endDialogCopy(s, "김알바", false), invite, s);
  for (const s of ["PENDING_SIGNATURE", "CORRECTION_REQUESTED"])
    assert.deepEqual(endDialogCopy(s, "김알바", true), [
      "잘못 보냈거나 채용을 접을 때 씁니다. 김알바 님이 받은 서명 요청이 무효가 되어 서명할 수 없고, 종료한 계약은 다시 열 수 없습니다.",
      "계약은 지우지 않고 상태 변경이력에 남습니다. 직원 앱의 내 계약 목록에서는 빠집니다. 새로 채용하던 직원이면 직원정보 관리에서 퇴직 처리로 정리합니다.",
    ]);
  // 이름이 없으면(당사자 행이 없는 옛 계약) 누구에게를 빼고 읽힌다
  assert.equal(endDialogCopy("PENDING_SEND", null, false)[0], "채용을 접을 때 씁니다. 보낸 가입 초대(초대 코드 · 링크)나 소속 추가 확인 요청을 쓸 수 없게 되고, 종료한 계약은 다시 열 수 없습니다.");
  assert.equal(endDialogCopy("PENDING_SIGNATURE", null, true)[0], "잘못 보냈거나 채용을 접을 때 씁니다. 받은 서명 요청이 무효가 되어 서명할 수 없고, 종료한 계약은 다시 열 수 없습니다.");
});

test("endSeenChanged — 확인창을 연 뒤 상태 · 마지막 발송 시각 · 가입 여부가 바뀌면 그 창에서 다시 누르지 못한다(front #365 PR-Agent)", () => {
  const seen = { status: "PENDING_SIGNATURE", sentAt: "2026-12-07T01:00:00Z", staffJoined: true };
  assert.equal(endSeenChanged(null, seen), false);
  assert.equal(endSeenChanged(seen, { ...seen }), false);
  assert.equal(endSeenChanged(seen, { ...seen, sentAt: "2026-12-07T02:00:00Z" }), true);
  assert.equal(endSeenChanged(seen, { ...seen, status: "CORRECTION_REQUESTED" }), true);
  // 가입 여부만 바뀌어도 문구가 달라진다 — 다시 열게 한다
  assert.equal(endSeenChanged(seen, { ...seen, staffJoined: false }), true);
  assert.equal(endSeenChanged({ status: "PENDING_SEND", sentAt: null, staffJoined: false }, { status: "PENDING_SEND", sentAt: null, staffJoined: false }), false);
});

test("invitationResendCopy — 이름이 있으면 그 직원, 없으면 「직원」, 계약은 서명 완료 그대로라고 알린다(WHALEERP-803)", () => {
  assert.match(invitationResendCopy("남도현").body[0], /^남도현 님의 휴대전화번호로/);
  assert.match(invitationResendCopy(null).body[0], /^직원 휴대전화번호로/);
  assert.match(invitationResendCopy(null).body[1], /서명 완료 그대로/);
});

test("paperOutcomeOf — 종이 계약 등록의 502(계약 ID 있음)는 상세로, 그 밖의 5xx 는 결과 모름, 발송 설정 없음 503 · 4xx 는 오류 그대로(WHALEERP-803)", () => {
  assert.deepEqual(paperOutcomeOf(502, { code: "SEND_FAILED", contractId: 7, delivery: "INVITE" }), { kind: "sendFailed", target: "/contracts/7?send=failed&delivery=INVITE" });
  assert.deepEqual(paperOutcomeOf(502, { code: "SEND_UNCONFIRMED", contractId: 7 }), { kind: "sendFailed", target: "/contracts/7?send=unconfirmed" });
  for (const [status, body] of [[502, null], [504, null], [500, { message: "Internal server error" }], [502, { code: "SEND_FAILED" }]] as const)
    assert.deepEqual(paperOutcomeOf(status, body), { kind: "unknown" });
  assert.equal(paperOutcomeOf(503, { statusCode: 503, message: "대체 문자 발신번호(BIZPPURIO_SMS_FROM)가 없어 가입 초대를 보낼 수 없습니다." }), null);
  assert.equal(paperOutcomeOf(409, { code: "SEND_PHONE_NOT_MOBILE", message: "휴대폰 번호가 아니라" }), null);
});

test("invitationFailureOf — 그사이 보낼 수 없게 됐으면 보내기만 막고(blocked) 까닭을 남긴다, 그 밖은 재발송과 같다", () => {
  assert.deepEqual(invitationFailureOf(409, "INVITATION_NOT_RESENDABLE", "직원이 이미 가입했습니다."), { ok: false, error: "직원이 이미 가입했습니다.", code: "INVITATION_NOT_RESENDABLE", recheck: false, blocked: true });
  assert.equal(invitationFailureOf(409, undefined, "다른 요청").recheck, true);
  assert.equal(invitationFailureOf(null, undefined, "").recheck, true);
});

test("invitationResentToast — 실제로 보낸 것으로 알린다", () => {
  assert.equal(invitationResentToast("SIGNUP_INVITE"), "가입 초대를 다시 보냈습니다.");
  assert.equal(invitationResentToast("AFFILIATION_CONFIRM"), "소속 추가 확인 요청을 다시 보냈습니다.");
  assert.equal(invitationResentToast("RETURN_CONFIRM"), "복귀 확인 요청을 다시 보냈습니다.");
  assert.equal(invitationResentToast(null), "가입 초대를 다시 보냈습니다.");
});
