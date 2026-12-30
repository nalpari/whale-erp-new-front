import assert from "node:assert/strict";
import { test } from "node:test";
import { countRows, emptyText, filterRows, reasonLink } from "./product-rows-model.ts";

type V = "VISIBLE" | "PARTIAL" | "HIDDEN";
const r = (productCode: string, name: string, visibility: V, isSoldOut = false) => ({ productCode, name, visibility, isSoldOut });
const ROWS = [r("PD000001", "아메리카노", "VISIBLE"), r("PD000002", "Cold Brew", "PARTIAL", true), r("PD000003", "카페라떼", "HIDDEN"), r("PD000004", "바닐라라떼", "VISIBLE", true)];

test("거르기 - 노출 · 안 보임(일부 포함) · 품절, 찾기는 이름 · 코드 대소문자 무시", () => {
  assert.equal(filterRows(ROWS, "all", "").length, 4);
  assert.deepEqual(filterRows(ROWS, "show", "").map((x) => x.productCode), ["PD000001", "PD000004"]);
  assert.deepEqual(filterRows(ROWS, "hide", "").map((x) => x.productCode), ["PD000002", "PD000003"]);
  assert.deepEqual(filterRows(ROWS, "sold", "").map((x) => x.productCode), ["PD000002", "PD000004"]);
  assert.deepEqual(filterRows(ROWS, "all", " cold ").map((x) => x.productCode), ["PD000002"]);
  assert.deepEqual(filterRows(ROWS, "show", "pd000004").map((x) => x.productCode), ["PD000004"]);
});

test("건수", () => {
  assert.deepEqual(countRows(ROWS), { all: 4, show: 2, hide: 2, sold: 2 });
});

test("빈 문구", () => {
  assert.equal(emptyText("hide"), "안 보이는 상품이 없습니다.");
  assert.equal(emptyText("sold"), "품절인 상품이 없습니다.");
  assert.equal(emptyText("all"), "조건에 맞는 상품이 없습니다.");
  assert.equal(emptyText("show"), "조건에 맞는 상품이 없습니다.");
});

test("이유 링크 - 고칠 화면으로", () => {
  assert.deepEqual(reasonLink("PRODUCT_INACTIVE", 7), { label: "상품 상세 ›", href: "/products/7" });
  assert.deepEqual(reasonLink("LIST_INACTIVE", 7), { label: "상품 리스트 ›", href: "/products/lists" });
  assert.deepEqual(reasonLink("NOT_TARGET_STORE", 7), { label: "상품 리스트 ›", href: "/products/lists" });
  assert.deepEqual(reasonLink("UNCATEGORIZED", 7), { label: "카테고리 ›", href: "/categories" });
  assert.deepEqual(reasonLink("CATEGORY_OFF_AT_STORE", 7), { label: "카테고리 ›", href: "/categories" });
});
