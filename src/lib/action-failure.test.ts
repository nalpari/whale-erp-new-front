// node --test src/lib/action-failure.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "./api-error.ts";
import { expiredFailureOf, failureOf, SESSION_EXPIRED } from "./action-failure.ts";

test("4xx 는 api 문구와 상태 · 문장 목록 · 업무 code 를 그대로 싣는다", () => {
  const e = new ApiError(409, "이미 있습니다", ["이미 있습니다"], { code: "DUP" });
  assert.deepEqual(failureOf(e, "저장"), { ok: false, status: 409, message: "이미 있습니다", messages: ["이미 있습니다"], code: "DUP" });
  const v = new ApiError(400, "a, b", ["a", "b"], { message: ["a", "b"] });
  const r = failureOf(v, "저장");
  assert.equal(r.status, 400);
  assert.deepEqual(r.messages, ["a", "b"]);
  assert.equal("code" in r, false);
});

test("409 LIST_IN_USE_BY_STORES 는 쓰는 점포를 싣고, 모양이 맞지 않는 줄은 뺀다", () => {
  const store = { storeId: 3, storeCode: "ST000003", name: "강남점", storeTypeCode: "DIRECT", storeStatusCode: "OPERATING" };
  const e = new ApiError(409, "점포 1곳이 쓰는 상품 리스트라 삭제할 수 없습니다.", ["점포 1곳이 쓰는 상품 리스트라 삭제할 수 없습니다."], { code: "LIST_IN_USE_BY_STORES", stores: [store, { storeId: "x" }, null] });
  const r = failureOf(e, "삭제");
  assert.equal(r.code, "LIST_IN_USE_BY_STORES");
  assert.deepEqual(r.stores, [store]);
  // 다른 code · code 없는 409(동시 수정 · 이름 중복)는 stores 를 싣지 않는다
  assert.equal("stores" in failureOf(new ApiError(409, "그 사이 고쳤습니다", ["그 사이 고쳤습니다"], { stores: [store] }), "삭제"), false);
  // stores 가 배열이 아니면 빈 목록(팝업은 문구만)
  assert.deepEqual(failureOf(new ApiError(409, "막힘", ["막힘"], { code: "LIST_IN_USE_BY_STORES", stores: { storeId: 3 } }), "삭제").stores, []);
});

test("401 은 고정 문구다", () => {
  const r = failureOf(new ApiError(401, "Unauthorized"), "저장");
  assert.equal(r.status, 401);
  assert.equal(r.message, SESSION_EXPIRED);
  // 만료 표시가 없는 401(만료가 아닌 경로)은 팝업 대상이 아니다
  assert.equal(r.expired, undefined);
});

test("만료 표시가 있는 401 — expiredFailureOf 와 failureOf 모두 expired 를 싣는다", () => {
  const e = new ApiError(401, "Unauthorized");
  e.expired = true;
  const expected = { ok: false, status: 401, message: SESSION_EXPIRED, messages: [SESSION_EXPIRED], expired: true };
  assert.deepEqual(expiredFailureOf(e), expected);
  assert.deepEqual(failureOf(e, "저장"), expected);
  // 만료가 아니면 null — 화면별 실패 규칙으로 넘어간다
  for (const other of [new ApiError(401, "비밀번호가 일치하지 않습니다."), new ApiError(409, "x"), new TypeError("fetch failed"), null])
    assert.equal(expiredFailureOf(other), null);
});

test("5xx · 연결 실패 · ApiError 가 아닌 오류는 로그를 남기고 일반 문구이며 status 가 없다", () => {
  const original = console.error;
  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => void logged.push(args);
  try {
    for (const e of [new ApiError(500, "boom"), new ApiError(502, "x"), new TypeError("fetch failed")]) {
      const r = failureOf(e, "삭제", { feature: "근로계약", contractId: 3 });
      assert.equal(r.ok, false);
      assert.equal(r.status, undefined);
      assert.match(r.message, /^삭제 결과를 확인하지 못했습니다\. 목록이나 상세에서 다시 확인해 주세요\.$/);
    }
  } finally {
    console.error = original;
  }
  assert.equal(logged.length, 3);
  assert.equal(logged[0][0], "근로계약 삭제 결과 모름");
  assert.deepEqual(logged[0][1], { contractId: 3 });
});

test("definite 는 ApiError 5xx 만 확정 실패 문구로 바꾸고 로그는 남긴다", () => {
  const original = console.error;
  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => void logged.push(args);
  try {
    const r = failureOf(new ApiError(500, "boom"), "저장", { feature: "근로계약" }, { definite: true });
    assert.deepEqual(r, { ok: false, message: "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.", messages: ["저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요."] });
    // 연결 실패는 definite 여도 결과 모름이다
    assert.match(failureOf(new TypeError("fetch failed"), "저장", {}, { definite: true }).message, /결과를 확인하지 못했습니다/);
    // 4xx · 401 은 그대로다
    assert.equal(failureOf(new ApiError(409, "중복"), "저장", {}, { definite: true }).message, "중복");
  } finally {
    console.error = original;
  }
  assert.equal(logged.length, 2);
  assert.equal(logged[0][0], "근로계약 저장 실패");
});
