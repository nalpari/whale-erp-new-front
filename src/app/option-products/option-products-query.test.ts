import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_QUERY, formatPriceInput, moveFavorite, optionProductsApiSearch, optionProductsHref, parseOptionProductsQuery, priceOf, statOf, usagesMatching, withStat } from "./option-products-query.ts";

test("주소와 조건이 서로 오간다", () => {
  const q = { ...DEFAULT_QUERY, keyword: "샷", unusedOnly: true, favoriteOnly: true, page: 2 };
  const url = new URL(optionProductsHref(q), "http://a");
  assert.deepEqual(parseOptionProductsQuery(Object.fromEntries(url.searchParams)), q);
  assert.equal(optionProductsApiSearch(DEFAULT_QUERY), "page=1&pageSize=50");
  assert.match(optionProductsApiSearch(q), /unusedOnly=true&favoriteOnly=true/);
});

test("숫자 카드는 상태 체크와 같이 움직이고 검색어는 그대로 둔다", () => {
  const q = { ...DEFAULT_QUERY, keyword: "샷", favoriteOnly: true, page: 3 };
  for (const key of ["all", "active", "inactive", "unused"] as const) {
    const next = withStat(q, key);
    assert.equal(statOf(next), key);
    assert.equal(next.keyword, "샷");
    assert.equal(next.favoriteOnly, true);
    assert.equal(next.page, 1);
  }
  assert.equal(withStat(withStat(q, "active"), "unused").status, undefined);
  assert.equal(statOf({ ...q, status: "NONE" }), null);
  assert.equal(statOf({ ...q, status: "ACTIVE", unusedOnly: true }), "unused");
  // 모두 꺼도 숫자 카드 때문에 조회한다 - 상태 조건은 싣지 않는다
  assert.equal(optionProductsApiSearch({ ...DEFAULT_QUERY, status: "NONE" }), "page=1&pageSize=50");
});

test("추가 가격 - 숫자만 쉼표로, 비우면 0원, 9자리까지", () => {
  assert.equal(formatPriceInput("1200원"), "1,200");
  assert.equal(formatPriceInput(""), "");
  assert.equal(priceOf(""), 0);
  assert.equal(priceOf(formatPriceInput("9999999999")), 999_999_999);
});

test("즐겨찾기 순서 - 빼서 그 자리에 넣고, 옮길 수 없으면 그대로", () => {
  const list = [1, 2, 3].map((optionProductId) => ({ optionProductId }));
  const ids = (l: typeof list) => l.map((f) => f.optionProductId);
  assert.deepEqual(ids(moveFavorite(list, 0, 2)), [2, 3, 1]);
  assert.deepEqual(ids(moveFavorite(list, 2, 0)), [3, 1, 2]);
  assert.equal(moveFavorite(list, 0, -1), list);
  assert.equal(moveFavorite(list, 2, 3), list);
  // 끄는 동안 그 항목이 사라지면 from 이 -1 이다. 제자리에 놓으면 저장하지 않는다
  assert.equal(moveFavorite(list, -1, 0), list);
  assert.equal(moveFavorite(list, 1, 1), list);
});

test("쓰는 단위 상품은 상품명 · SET 으로 찾는다(공백 · 대소문자 무시)", () => {
  const usages = [
    { productName: "아이스 Latte", optionSetName: "추가" },
    { productName: "모카", optionSetName: "포장" },
  ];
  assert.equal(usagesMatching(usages, "icelatte").length, 0);
  assert.equal(usagesMatching(usages, "스LATTE")[0], usages[0]);
  assert.equal(usagesMatching(usages, "포 장")[0], usages[1]);
  assert.equal(usagesMatching(usages, " "), usages);
});
