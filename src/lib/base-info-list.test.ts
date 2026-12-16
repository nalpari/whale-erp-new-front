import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVE_STATES, baseInfoApiSearch, baseInfoHref, DEFAULT_BASE_INFO_QUERY, isChecked, isValidId, lastPageOf, parseBaseInfoQuery, withChecked } from "./base-info-list.ts";

test("이상한 값은 그 칸만 기본값으로 돌린다", () => {
  assert.deepEqual(parseBaseInfoQuery({ keyword: "  샷 ", status: "X", page: "-1", pageSize: "20" }), { ...DEFAULT_BASE_INFO_QUERY, keyword: "샷" });
  assert.equal(parseBaseInfoQuery({ keyword: "가".repeat(60) }).keyword.length, 50);
  assert.equal(parseBaseInfoQuery({ keyword: ["a", "b"] }).keyword, "a");
  for (const page of ["1.5", "1000001", "abc"]) assert.equal(parseBaseInfoQuery({ page }).page, 1);
  assert.equal(parseBaseInfoQuery({ status: "NONE" }).status, "NONE");
});

test("주소는 기본값을 빼고, 다시 읽으면 같은 조건이다", () => {
  assert.equal(baseInfoHref("/x", DEFAULT_BASE_INFO_QUERY), "/x");
  const q = { keyword: "a b", status: "INACTIVE", page: 2, pageSize: 100 } as const;
  const href = baseInfoHref("/x", q);
  assert.deepEqual(parseBaseInfoQuery(Object.fromEntries(new URL(href, "http://a").searchParams)), q);
});

test("api 쿼리에 검색어 · 상태 · 화면별 조건 · 쪽 · 한 쪽 건수를 모두 싣는다", () => {
  assert.equal(
    baseInfoApiSearch({ keyword: "샷", status: "INACTIVE", page: 2, pageSize: 100 }, { favoriteOnly: "true", unusedOnly: undefined }),
    "keyword=%EC%83%B7&isActive=false&favoriteOnly=true&page=2&pageSize=100",
  );
});

test("서버 액션의 id 는 int4 양의 정수만", () => {
  for (const id of [1, 2_147_483_647]) assert.equal(isValidId(id), true);
  for (const id of [0, -1, 1.5, NaN, 2_147_483_648]) assert.equal(isValidId(id), false);
});

test("상태 체크 - 하나만이면 isActive, 둘 다면 싣지 않고, 모두 끄면 NONE", () => {
  const isActive = (status: Parameters<typeof baseInfoApiSearch>[0]["status"]) => new URLSearchParams(baseInfoApiSearch({ ...DEFAULT_BASE_INFO_QUERY, status })).get("isActive");
  assert.deepEqual([isActive("ACTIVE"), isActive("INACTIVE"), isActive(undefined)], ["true", "false", null]);
  const off = withChecked(ACTIVE_STATES, undefined, "ACTIVE", false);
  assert.equal(off, "INACTIVE");
  const none = withChecked(ACTIVE_STATES, off, "INACTIVE", false);
  assert.equal(none, "NONE");
  assert.equal(isChecked(none, "ACTIVE"), false);
  assert.equal(withChecked(ACTIVE_STATES, withChecked(ACTIVE_STATES, none, "ACTIVE", true), "INACTIVE", true), undefined);
});

test("쪽이 비었으면 남은 마지막 쪽으로, 1쪽은 그대로 둔다", () => {
  const q = { ...DEFAULT_BASE_INFO_QUERY, page: 3 };
  assert.equal(lastPageOf(q, 0, 100), 2);
  assert.equal(lastPageOf(q, 0, 0), 1);
  assert.equal(lastPageOf(q, 1, 101), null);
  assert.equal(lastPageOf({ ...q, page: 1 }, 0, 0), null);
});
