import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStoreProductsQuery, storeProductsHref } from "./store-products-query.ts";

test("주소 읽기 - 점포 · 탭 · 상품 리스트", () => {
  assert.deepEqual(parseStoreProductsQuery({ store: "12", tab: "categories", list: "34", date: "2026-12-05" }), { store: 12, tab: "categories", list: 34, date: "2026-12-05" });
  assert.deepEqual(parseStoreProductsQuery({}), { store: null, tab: "schedule", list: null, date: null });
  assert.equal(parseStoreProductsQuery({ tab: "products" }).tab, "products");
});

test("이상한 값은 그 칸만 기본값 - 숫자 아님 · 0 · 모르는 탭, 배열은 첫 값", () => {
  assert.deepEqual(parseStoreProductsQuery({ store: "abc", tab: "x", list: "0" }), { store: null, tab: "schedule", list: null, date: null });
  assert.deepEqual(parseStoreProductsQuery({ store: ["5", "6"], list: "-1" }), { store: 5, tab: "schedule", list: null, date: null });
});

test("가격 기준일 - 형식이 다르거나 없는 날짜는 빼고 api 기본값을 쓴다", () => {
  for (const date of ["2026-12-5", "2026-02-30", "x", ""]) assert.equal(parseStoreProductsQuery({ date }).date, null);
});

test("주소 만들기 - 기본값은 빼고, 읽기와 왕복한다", () => {
  assert.equal(storeProductsHref({ store: null, tab: "schedule", list: null, date: null }), "/store-products");
  assert.equal(storeProductsHref({ store: 12, tab: "schedule", list: null, date: null }), "/store-products?store=12");
  assert.equal(storeProductsHref({ store: 12, tab: "products", list: null, date: null }), "/store-products?store=12&tab=products");
  const q = { store: 12, tab: "categories" as const, list: 34, date: "2026-12-05" };
  assert.equal(storeProductsHref(q), "/store-products?store=12&tab=categories&list=34&date=2026-12-05");
  assert.deepEqual(parseStoreProductsQuery(Object.fromEntries(new URL(storeProductsHref(q), "http://x").searchParams)), q);
});
