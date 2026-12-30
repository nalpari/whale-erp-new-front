import assert from "node:assert/strict";
import { test } from "node:test";
import { openingStore, parseStoreProductsQuery, storeProductsHref } from "./store-products-query.ts";

test("주소 읽기 - 점포 · 탭 · 상품 리스트", () => {
  assert.deepEqual(parseStoreProductsQuery({ store: "12", tab: "categories", list: "34" }), { store: 12, tab: "categories", list: 34 });
  assert.deepEqual(parseStoreProductsQuery({}), { store: null, tab: "schedule", list: null });
  assert.equal(parseStoreProductsQuery({ tab: "products" }).tab, "products");
});

test("이상한 값은 그 칸만 기본값 - 숫자 아님 · 0 · 모르는 탭, 배열은 첫 값", () => {
  assert.deepEqual(parseStoreProductsQuery({ store: "abc", tab: "x", list: "0" }), { store: null, tab: "schedule", list: null });
  assert.deepEqual(parseStoreProductsQuery({ store: ["5", "6"], list: "-1" }), { store: 5, tab: "schedule", list: null });
});

test("열 점포 - 주소의 점포가 앞서고, 없으면 헤더 범위, 그래도 없으면 폐점이 아닌 첫 점포", () => {
  const store = (storeId: number, storeTypeCode: string, storeStatusCode = "OPEN") => ({ storeId, storeTypeCode, storeStatusCode });
  const stores = [store(1, "DIRECT", "CLOSED"), store(2, "DIRECT"), store(3, "FRANCHISE", "CLOSED"), store(4, "FRANCHISE")];
  const open = (...args: [number | null, Parameters<typeof openingStore>[2]]) => openingStore(stores, ...args).storeId;
  assert.equal(open(4, { type: "STORE", storeId: 2 }), 4);
  assert.equal(open(null, { type: "STORE", storeId: 3 }), 3); // 폐점도 하나씩은 연다
  assert.equal(open(null, { type: "DIRECT" }), 2);
  assert.equal(open(null, { type: "FRANCHISE" }), 4);
  assert.equal(open(null, { type: "ALL" }), 2);
  assert.equal(open(null, null), 2);
  assert.equal(open(99, { type: "STORE", storeId: 98 }), 2);
  assert.equal(openingStore([store(1, "DIRECT", "CLOSED")], null, { type: "ALL" }).storeId, 1);
});

test("주소 만들기 - 기본값은 빼고, 읽기와 왕복한다", () => {
  assert.equal(storeProductsHref({ store: null, tab: "schedule", list: null }), "/store-products");
  assert.equal(storeProductsHref({ store: 12, tab: "schedule", list: null }), "/store-products?store=12");
  assert.equal(storeProductsHref({ store: 12, tab: "products", list: null }), "/store-products?store=12&tab=products");
  const q = { store: 12, tab: "categories" as const, list: 34 };
  assert.equal(storeProductsHref(q), "/store-products?store=12&tab=categories&list=34");
  assert.deepEqual(parseStoreProductsQuery(Object.fromEntries(new URL(storeProductsHref(q), "http://x").searchParams)), q);
});
