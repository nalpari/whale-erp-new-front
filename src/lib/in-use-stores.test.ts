// 쓰는 점포 막기 판정 · 문구 - api 409 문구와 같아야 한다
import assert from "node:assert/strict";
import { test } from "node:test";
import { inUseBlockOf, inUseConflictOf, inUseMessage, inUseOffBlockOf, inUseStoresLabel, inUseTitle, restoreBlocked } from "./in-use-stores.ts";

const store = { storeId: 1, storeCode: "ST000001", name: "강남점", storeTypeCode: "DIRECT", storeStatusCode: "OPERATING" };

test("문구는 api 409 메시지 목록과 같다", () => {
  assert.equal(inUseMessage("product", "off", 2), "점포 2곳이 쓰는 상품 리스트라 비활성으로 바꿀 수 없습니다. 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
  assert.equal(inUseMessage("product", "delete", 2), "점포 2곳이 쓰는 상품 리스트라 삭제할 수 없습니다. 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
  assert.equal(inUseMessage("category", "off", 3), "점포 3곳이 쓰는 카테고리 리스트라 미사용으로 바꿀 수 없습니다. 연결된 상품 리스트의 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
  assert.equal(inUseMessage("category", "delete", 3), "점포 3곳이 쓰는 카테고리 리스트라 삭제할 수 없습니다. 연결된 상품 리스트의 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
  assert.equal(inUseMessage("price", "delete", 1), "점포 1곳이 쓰는 가격 리스트라 삭제할 수 없습니다. 점포의 가격 리스트 선택을 먼저 바꿔 주세요.");
});

test("제목은 확인창 제목에 「불가」", () => {
  assert.deepEqual([inUseTitle("product", "off"), inUseTitle("category", "off"), inUseTitle("price", "delete")], ["상품 리스트 비활성 변경 불가", "카테고리 리스트 미사용 변경 불가", "가격 리스트 삭제 불가"]);
});

test("미리 막기 - 쓰는 점포가 없거나 칸이 없는 옛 응답이면 막지 않는다", () => {
  assert.equal(inUseBlockOf("product", "delete", []), null);
  assert.equal(inUseBlockOf("price", "delete", undefined), null);
  assert.deepEqual(inUseBlockOf("product", "delete", [store])?.stores, [store]);
});

test("409 판정 - code 가 LIST_IN_USE_BY_STORES 일 때만, 문구는 api 그대로", () => {
  const failure = { ok: false as const, status: 409, message: "api 문구", messages: ["api 문구"] };
  assert.equal(inUseConflictOf("product", "delete", { ok: true }), null);
  assert.equal(inUseConflictOf("product", "delete", failure), null);
  const block = inUseConflictOf("category", "off", { ...failure, code: "LIST_IN_USE_BY_STORES", stores: [store] });
  assert.deepEqual(block, { subject: "category", action: "off", message: "api 문구", stores: [store] });
  assert.deepEqual(inUseConflictOf("price", "delete", { ...failure, code: "LIST_IN_USE_BY_STORES" })?.stores, []);
});

test("끄기 막기는 켜져 있던 리스트를 끌 때만", () => {
  assert.equal(inUseOffBlockOf("category", true, false, [store])?.message, "점포 1곳이 쓰는 카테고리 리스트라 미사용으로 바꿀 수 없습니다. 연결된 상품 리스트의 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
  assert.equal(inUseOffBlockOf("category", false, false, [store]), null); // 꺼진 채 이름만 저장
  assert.equal(inUseOffBlockOf("category", true, true, [store]), null); // 켜진 채 이름만 저장
  assert.equal(inUseOffBlockOf("product", false, true, [store]), null); // 켜기
  assert.equal(inUseOffBlockOf("product", true, false, []), null);
});

test("점포 수를 모르면 건수 없이 말하고, api 문구가 비면 화면 문구로 대신한다", () => {
  assert.equal(inUseMessage("price", "delete", 0), "점포가 쓰는 가격 리스트라 삭제할 수 없습니다. 점포의 가격 리스트 선택을 먼저 바꿔 주세요.");
  const r = inUseConflictOf("product", "delete", { ok: false, status: 409, message: "", messages: [], code: "LIST_IN_USE_BY_STORES", stores: [store] });
  assert.equal(r?.message, "점포 1곳이 쓰는 상품 리스트라 삭제할 수 없습니다. 적용 점포를 먼저 빼 주세요. 판매 중인 점포는 점포의 상품 리스트 선택부터 바꿔 주세요.");
});

test("적용 점포 빼기 - api 409 와 같은 문구 · 제목 · 표 이름", () => {
  assert.equal(inUseMessage("product", "remove", 2), "점포 2곳이 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.");
  assert.equal(inUseMessage("product", "remove", 0), "점포가 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.");
  assert.equal(inUseTitle("product", "remove"), "적용 점포 빼기 불가");
  assert.deepEqual([inUseStoresLabel("remove", 2), inUseStoresLabel("delete", 1200)], ["판매 중인 점포 2곳", "쓰는 점포 1,200곳"]);
  const failure = { ok: false as const, status: 409, message: "그 사이 다른 관리자가 수정했습니다.", messages: [] };
  assert.equal(inUseConflictOf("product", "remove", failure), null); // code 없는 409 는 동시 수정
  assert.deepEqual(inUseConflictOf("product", "remove", { ...failure, message: "api 문구", code: "LIST_IN_USE_BY_STORES", stores: [store] }), { subject: "product", action: "remove", message: "api 문구", stores: [store] });
});

test("막힌 점포 다시 체크 - 저장 전 순서로, 새로 선택한 점포는 앞에 유지", () => {
  const [a, b, c, n] = [1, 2, 3, 9].map((storeId) => ({ storeId }));
  const saved = [a, b, c];
  assert.deepEqual(restoreBlocked([c], saved, [a, b]), [a, b, c]); // 모두 막힘 - 저장 전과 같다
  assert.deepEqual(restoreBlocked([b], saved, [a]), [a, b]); // c 는 뺄 수 있어 빠진 채
  assert.deepEqual(restoreBlocked([n, c], saved, [b]), [n, b, c]); // 새로 선택한 n 은 앞에 유지
  const cur = [a, b, c];
  assert.equal(restoreBlocked(cur, saved, [a]), cur); // 이미 체크돼 있으면 그대로
  assert.deepEqual(restoreBlocked([a], saved, [{ storeId: 7 }]), [a]); // 저장 전에 없던 막힌 점포는 넣지 않는다
});

test("막힌 점포 다시 체크 - 저장 전 객체를 넣고, 막힌 점포만 되살린다", () => {
  const [a, b, c, n] = [1, 2, 3, 9].map((storeId) => ({ storeId, name: "저장 전" }));
  const fromApi = [{ storeId: 1, name: "api" }];
  const r = restoreBlocked([b], [a, b, c], fromApi);
  assert.equal(r[0], a); // api 응답이 아니라 저장 전 객체
  assert.deepEqual(restoreBlocked([n], [a, b, c], [a]), [n, a]); // b · c 는 뺀 채, n 은 앞에
  assert.deepEqual(restoreBlocked([c, b], [a, b, c], [a]), [a, b, c]); // 다시 넣으면 저장 전 순서로
  assert.deepEqual(restoreBlocked([n, b], [a, b, c], [a, b, c]), [n, a, b, c]); // 막힌 점포를 모르면 saved 전체로 되돌린다(화면이 saved 를 넘긴다)
});

test("적용 점포 빼기 409 - stores 가 없어도 막기로 보고, 문구가 비면 화면 문구로", () => {
  const r = inUseConflictOf("product", "remove", { ok: false, status: 409, message: "", messages: [], code: "LIST_IN_USE_BY_STORES" });
  assert.deepEqual(r, { subject: "product", action: "remove", message: "점포가 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.", stores: [] });
  assert.equal(inUseStoresLabel("off", 3), "쓰는 점포 3곳");
});
