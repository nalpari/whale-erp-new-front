import assert from "node:assert/strict";
import { test } from "node:test";
import type { CategoryListItem, CategoryTree } from "../../lib/categories.ts";
import {
  copyNameOf,
  droppedCount,
  inRegisteredOrder,
  isGroup,
  moveNextTo,
  moveStep,
  NAME_MAX,
  nodesOf,
  pickedList,
  productCountOf,
  selectedNode,
  siblingIdsOf,
  unassignedText,
  withCategoryOrder,
  withProducts,
} from "./category-model.ts";

const child = (categoryId: number, productIds: number[], isActive = true) => ({ categoryId, categoryCode: `SC${categoryId}`, name: `분류${categoryId}`, isActive, productIds });
const product = (productId: number, isUnassigned = false) => ({ productId, productCode: `PD${productId}`, name: `상품${productId}`, isActive: true, isUnassigned });
const tree = (over: Partial<CategoryTree> = {}): CategoryTree => ({
  categoryListId: 1,
  categoryListCode: "CT000001",
  name: "표준 카테고리",
  isActive: true,
  productList: null,
  categories: [
    { ...child(10, []), children: [child(11, [1, 2]), child(12, [2, 3])] },
    { ...child(20, [4]), children: [] },
  ],
  products: [product(3), product(1), product(2), product(4)],
  updatedAt: "2026-12-17T00:00:00.000Z",
  updatedByName: null,
  ...over,
});

test("분류를 보이는 차례로 펴고, 고른 분류가 지워졌으면 첫 분류를 고른다", () => {
  assert.deepEqual(nodesOf(tree()).map((n) => [n.categoryId, n.level, n.parent?.categoryId ?? null]), [[10, 1, null], [11, 2, 10], [12, 2, 10], [20, 1, null]]);
  assert.equal(selectedNode(tree(), 12)?.categoryId, 12);
  assert.equal(selectedNode(tree(), 99)?.categoryId, 10);
  assert.equal(selectedNode(tree({ categories: [] }), null), null);
  assert.deepEqual(nodesOf(tree()).map(isGroup), [true, false, false, false]);
});

test("2단계 여러 곳에 있는 상품은 한 번만 센다", () => {
  assert.equal(productCountOf(nodesOf(tree())[0]), 3);
});

test("순서 - 끌어 놓기와 한 칸 옮기기. 자리가 그대로면 받은 배열 그대로다", () => {
  const ids = [1, 2, 3, 4];
  assert.deepEqual(moveNextTo(ids, 1, 3, true), [2, 3, 1, 4]);
  assert.deepEqual(moveNextTo(ids, 4, 1, false), [4, 1, 2, 3]);
  for (const [id, target, after] of [[2, 1, true], [2, 3, false], [2, 2, true], [9, 1, true], [1, 9, true]] as const) assert.equal(moveNextTo(ids, id, target, after), ids);
  assert.deepEqual(moveStep(ids, 2, -1), [2, 1, 3, 4]);
  assert.deepEqual(moveStep(ids, 2, 1), [1, 3, 2, 4]);
  for (const [id, step] of [[1, -1], [4, 1], [9, 1]] as const) assert.equal(moveStep(ids, id, step), ids);
});

test("먼저 보일 트리 - 바꾼 묶음 · 분류만 바뀐다", () => {
  assert.deepEqual(siblingIdsOf(withCategoryOrder(tree(), null, [20, 10]), null), [20, 10]);
  const moved = withCategoryOrder(tree(), 10, [12, 11]);
  assert.deepEqual([siblingIdsOf(moved, null), siblingIdsOf(moved, 10), siblingIdsOf(moved, 99)], [[10, 20], [12, 11], []]);
  assert.deepEqual(nodesOf(withProducts(tree(), 12, [3])).map((n) => n.productIds), [[], [1, 2], [3], [4]]);
  assert.deepEqual(nodesOf(withProducts(tree(), 20, [])).map((n) => n.productIds), [[], [1, 2], [2, 3], []]);
});

test("배정을 바꾼 모습 - 사용 중인 분류에 있는 상품만 배정된 것으로 센다", () => {
  const products = [product(1, true), product(2, true)];
  const off = { ...tree({ products }), categories: tree().categories.map((c) => (c.categoryId === 20 ? { ...c, isActive: false } : c)) };
  const missing = (t: CategoryTree) => t.products.filter((p) => p.isUnassigned).map((p) => p.productId);
  const cleared = withProducts(withProducts(tree({ products }), 11, []), 12, []);
  assert.deepEqual(missing(withProducts(cleared, 20, [1])), [2]);
  assert.deepEqual(missing(withProducts(withProducts(withProducts(off, 11, []), 12, []), 20, [1])), [1, 2]);
});

test("등록순은 api 가 준 상품 차례다", () => {
  assert.deepEqual(inRegisteredOrder(tree(), [1, 2, 3]), [3, 1, 2]);
});

test("미배정 문구 - 미사용 분류에만 있는 상품이 섞이면 함께 말한다", () => {
  assert.match(unassignedText(tree()).after, /표준 상품 리스트를 건 점포/);
  const productList = { productListId: 5, name: "여름 메뉴" };
  assert.equal(unassignedText(tree({ productList, products: [product(1), product(9, true)] })).before, "카테고리에 배정되지 않은 상품");
  assert.equal(unassignedText(tree({ productList, products: [product(1, true)] })).before, "카테고리에 배정되지 않았거나 미사용 분류에만 있는 상품");
});

test("주소의 리스트가 없거나 지워졌으면 맨 위 리스트를 고른다", () => {
  const items = [{ categoryListId: 7 }, { categoryListId: 3 }] as CategoryListItem[];
  assert.deepEqual([pickedList(items, "3"), pickedList(items, "99"), pickedList(items, undefined), pickedList(items, "x")].map((l) => l?.categoryListId), [3, 7, 7, 7]);
  assert.equal(pickedList([], "3"), null);
});

test("복사할 이름은 겹치지 않고 30자를 넘지 않는다", () => {
  assert.equal(copyNameOf("여름", []), "여름 복사본");
  assert.equal(copyNameOf("여름", ["여름 복사본", "여름 복사본 2"]), "여름 복사본 3");
  const long = "가".repeat(NAME_MAX);
  const first = copyNameOf(long, []);
  const second = copyNameOf(long, [first]);
  assert.deepEqual([first.length, second.length], [NAME_MAX, NAME_MAX]);
  assert.notEqual(first, second);
});

test("복사하면 새 상품 리스트에 없는 상품만 배정에서 빠진다", () => {
  assert.equal(droppedCount(tree(), [1, 2, 99]), 2);
  assert.equal(droppedCount(tree(), [1, 2, 3, 4]), 0);
});
