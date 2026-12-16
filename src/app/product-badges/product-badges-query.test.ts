import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_QUERY, isUnfiltered, parseProductBadgesQuery, productBadgesApiSearch, productBadgesHref } from "./product-badges-query.ts";

test("분류 · 상태 - 하나만이면 싣고, 하나라도 모두 끄면 조회하지 않는다", () => {
  assert.equal(productBadgesApiSearch(DEFAULT_QUERY), "page=1&pageSize=50");
  assert.match(productBadgesApiSearch({ ...DEFAULT_QUERY, badgeClass: "ATTRIBUTE", status: "ACTIVE" }) ?? "", /isActive=true&badgeClass=ATTRIBUTE/);
  assert.equal(productBadgesApiSearch({ ...DEFAULT_QUERY, badgeClass: "NONE" }), null);
  assert.equal(productBadgesApiSearch({ ...DEFAULT_QUERY, status: "NONE" }), null);
});

test("주소와 조건이 서로 오간다", () => {
  const q = { ...DEFAULT_QUERY, keyword: "NEW", badgeClass: "MARKETING" as const, pageSize: 100 as const };
  assert.deepEqual(parseProductBadgesQuery(Object.fromEntries(new URL(productBadgesHref(q), "http://a").searchParams)), q);
  assert.equal(isUnfiltered(q), false);
  assert.equal(isUnfiltered({ ...DEFAULT_QUERY, page: 2, pageSize: 100 }), true);
});
