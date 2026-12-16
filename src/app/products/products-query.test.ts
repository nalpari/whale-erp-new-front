import assert from "node:assert/strict";
import { test } from "node:test";
import { backHrefOf, DEFAULT_QUERY, idOf, isEmptied, LISTS_PATH, parseProductsQuery, PATH, productsApiSearch, productsHref, withBack } from "./products-query.ts";

test("단위 상품 조건은 주소와 오간다", () => {
  const q = parseProductsQuery({ keyword: " 라떼 ", status: "ACTIVE", type: "SET", category: "7", unassigned: "1", page: "2", pageSize: "100" });
  assert.deepEqual(q, { keyword: "라떼", status: "ACTIVE", productType: "SET", categoryId: 7, unassignedOnly: true, page: 2, pageSize: 100 });
  assert.deepEqual(parseProductsQuery(Object.fromEntries(new URLSearchParams(productsHref(q).split("?")[1]))), q);
  assert.equal(productsHref(DEFAULT_QUERY), PATH);
  assert.deepEqual(parseProductsQuery({ type: "X", category: "-1", unassigned: "true" }), DEFAULT_QUERY);
});

test("api 쿼리 - 모두 끈 체크박스는 싣지 않는다", () => {
  assert.equal(
    productsApiSearch({ ...DEFAULT_QUERY, productType: "SINGLE", status: "INACTIVE", categoryId: 3, unassignedOnly: true }),
    "isActive=false&productType=SINGLE&categoryId=3&unassignedOnly=true&page=1&pageSize=50",
  );
  assert.equal(productsApiSearch({ ...DEFAULT_QUERY, productType: "NONE", status: "NONE" }), "page=1&pageSize=50");
  assert.equal(isEmptied({ ...DEFAULT_QUERY, productType: "NONE" }), true);
  assert.equal(isEmptied({ status: "NONE" }), true);
  assert.equal(isEmptied(DEFAULT_QUERY), false);
});

test("돌아갈 목록은 그 목록의 주소만 받는다", () => {
  const href = productsHref({ ...DEFAULT_QUERY, keyword: "a&b", page: 3 });
  const back = new URLSearchParams(withBack("/products/3", href).split("?")[1]).get("back") ?? undefined;
  assert.equal(backHrefOf(back, PATH), href);
  assert.equal(withBack("/products/3", PATH), "/products/3");
  assert.equal(withBack("/products/3?imageFailed=503", href), `/products/3?imageFailed=503&back=${encodeURIComponent(href)}`);
  for (const bad of ["//evil.com", "https://evil.com", "/stores", "/products/../stores", undefined]) assert.equal(backHrefOf(bad, PATH), PATH);
  assert.equal(backHrefOf("/products/lists?page=2", LISTS_PATH), "/products/lists?page=2");
  assert.equal(backHrefOf("/products?page=2", LISTS_PATH), LISTS_PATH);
});

test("주소의 id", () => {
  assert.equal(idOf("12"), 12);
  for (const bad of ["0", "abc", "1.5", "2147483648", ""]) assert.equal(idOf(bad), null);
});
