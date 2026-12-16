import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_QUERY, isNameTaken, isUnfiltered, parseProductBadgesQuery, productBadgesApiSearch, productBadgesHref } from "./product-badges-query.ts";

test("상태 - 하나만이면 싣고, 모두 끄면 조회하지 않는다", () => {
  assert.equal(productBadgesApiSearch(DEFAULT_QUERY), "page=1&pageSize=50");
  assert.match(productBadgesApiSearch({ ...DEFAULT_QUERY, status: "ACTIVE" }) ?? "", /isActive=true/);
  assert.equal(productBadgesApiSearch({ ...DEFAULT_QUERY, status: "NONE" }), null);
});

test("주소와 조건이 서로 오간다", () => {
  const q = { ...DEFAULT_QUERY, keyword: "NEW", status: "INACTIVE" as const, pageSize: 100 as const };
  assert.deepEqual(parseProductBadgesQuery(Object.fromEntries(new URL(productBadgesHref(q), "http://a").searchParams)), q);
  for (const one of [{ keyword: "a" }, { status: "ACTIVE" }] as const) assert.equal(isUnfiltered({ ...DEFAULT_QUERY, ...one }), false);
  // 없앤 분류 조건이 남은 옛 주소는 조건 없음으로 본다
  assert.deepEqual(parseProductBadgesQuery({ badgeClass: "NONE" }), DEFAULT_QUERY);
  assert.equal(isUnfiltered({ ...DEFAULT_QUERY, page: 2, pageSize: 100 }), true);
});

test("명칭 중복 409 만 명칭 칸으로 보낸다", () => {
  // 뒤의 것은 분류가 있던 옛 api 문구 - api 전환이 끝나면 지운다
  for (const message of ["이미 있는 명칭입니다(NEW).", "이미 있는 명칭입니다(마케팅 · NEW)."]) assert.equal(isNameTaken({ status: 409, message }), true);
  assert.equal(isNameTaken({ status: 409, message: "다른 관리자가 먼저 수정했습니다. 최신 정보를 불러온 뒤 다시 저장해 주세요." }), false);
  assert.equal(isNameTaken({ message: "이미 있는 명칭입니다" }), false);
});
