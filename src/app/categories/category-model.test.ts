import assert from "node:assert/strict";
import { test } from "node:test";
import type { CategoryListItem, CategoryTree } from "../../lib/categories.ts";
import {
  allCategoryIds,
  assignedProductIds,
  categoryNamesByProduct,
  copyCheckOf,
  copyNameOf,
  droppedCount,
  inRegisteredOrder,
  isGroup,
  isMissingList,
  keepCopyChecks,
  moveNextTo,
  moveStep,
  NAME_MAX,
  nodesOf,
  pickedCategoryTree,
  pickedList,
  productCountOf,
  selectedNode,
  settleForm,
  siblingIdsOf,
  toggleCopyCategory,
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
  inUseStores: [],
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
  // 미사용 2단계에만 있거나, 상위 1단계가 미사용이면 2단계가 사용이어도 미배정이다
  const only = (parentActive: boolean, childActive: boolean) => tree({ products: [product(1)], categories: [{ ...child(10, [], parentActive), children: [child(11, [], childActive)] }] });
  assert.deepEqual([[true, true], [true, false], [false, true]].map(([p, c]) => missing(withProducts(only(p, c), 11, [1]))), [[], [1], [1]]);
});

test("등록순은 api 가 준 상품 차례다", () => {
  assert.deepEqual(inRegisteredOrder(tree(), [1, 2, 3]), [3, 1, 2]);
});

test("받은 트리 · 배열은 바꾸지 않는다 - 저장에 실패하면 그 값으로 되돌아간다", () => {
  const before = tree();
  const ids = [1, 2, 3];
  withCategoryOrder(before, null, [20, 10]);
  withCategoryOrder(before, 10, [12, 11]);
  withProducts(before, 11, []);
  inRegisteredOrder(before, ids);
  assert.deepEqual([before, ids], [tree(), [1, 2, 3]]);
});

test("상품마다 배정된 분류 이름을 모두 모은다", () => {
  const names = categoryNamesByProduct(tree());
  assert.deepEqual([names.get(2), names.get(4), names.has(9)], [["분류11", "분류12"], ["분류20"], false]);
});

test("이름 · 상태를 쓰는 중에 새 값을 받으면 - 그대로면 지키고, 남이 바꿨으면 새 값으로, 내 저장이면 더 고친 것을 남긴다", () => {
  const base = { name: "티", isActive: true };
  const mine = { name: "차", isActive: true };
  const settle = (value: typeof base, sent: typeof base | null, saved: typeof base) => settleForm({ base, value, sent }, saved);
  assert.equal(settle({ ...base, name: "쓰는 중" }, null, { ...base }), "same");
  assert.equal(settle({ ...base, name: "쓰는 중" }, null, mine), "reset");
  assert.equal(settle({ ...base, name: "쓰는 중" }, { ...base, name: "다른 값" }, mine), "reset");
  assert.equal(settle({ ...base, name: "차 음료" }, mine, mine), "keep");
  assert.equal(settle({ name: "차", isActive: false }, mine, mine), "keep");
  assert.equal(settle({ ...base, name: " 차 " }, mine, mine), "reset");
  assert.equal(settle(base, null, { ...base, isActive: false }), "reset");
});

test("미배정 문구 - 미사용 분류에만 있는 상품이 섞이면 함께 말한다", () => {
  assert.match(unassignedText(tree()).after, /표준 상품 리스트를 건 점포/);
  const productList = { productListId: 5, name: "여름 메뉴" };
  assert.match(unassignedText(tree({ productList })).after, /이 리스트를 쓰는 점포/);
  assert.equal(unassignedText(tree({ productList, products: [product(1), product(9, true)] })).before, "카테고리에 배정되지 않은 상품");
  assert.equal(unassignedText(tree({ productList, products: [product(1, true)] })).before, "카테고리에 배정되지 않았거나 미사용 분류에만 있는 상품");
});

test("주소의 리스트가 없거나 지워졌으면 맨 위 리스트를 고른다", () => {
  const items = [{ categoryListId: 7 }, { categoryListId: 3 }] as CategoryListItem[];
  assert.deepEqual([pickedList(items, "3"), pickedList(items, "99"), pickedList(items, undefined), pickedList(items, "x")].map((l) => l?.categoryListId), [3, 7, 7, 7]);
  assert.equal(pickedList([], "3"), null);
  assert.deepEqual(["3", "99", "x", "", undefined].map((raw) => isMissingList(items, raw)), [false, true, true, false, false]);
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
  // 두 분류에 있는 상품 2도 한 번만 센다
  assert.deepEqual([droppedCount(tree(), []), assignedProductIds(tree()).size], [4, 4]);
});

test("복사할 카테고리 - 처음엔 모두 체크, 1단계를 끄면 2단계도 꺼지고 다시 켜면 함께 켜진다", () => {
  const all = allCategoryIds(tree());
  assert.deepEqual(all, [10, 11, 12, 20]);
  assert.deepEqual(toggleCopyCategory(tree(), all, 10, false), [20]);
  assert.deepEqual(toggleCopyCategory(tree(), [20], 10, true), [10, 11, 12, 20]);
  // 2단계가 없는 1단계는 저 혼자
  assert.deepEqual(toggleCopyCategory(tree(), all, 20, false), [10, 11, 12]);
});

test("복사할 카테고리 - 2단계 일부만 체크하면 1단계는 일부 선택이고 상위 id 를 함께 보낸다. 2단계를 모두 끄면 1단계도 빠진다", () => {
  const some = toggleCopyCategory(tree(), allCategoryIds(tree()), 11, false);
  assert.deepEqual(some, [10, 12, 20]);
  assert.deepEqual(copyCheckOf(tree(), some, 10), { checked: false, indeterminate: true });
  assert.deepEqual(copyCheckOf(tree(), some, 12), { checked: true, indeterminate: false });
  const none = toggleCopyCategory(tree(), some, 12, false);
  assert.deepEqual(none, [20]);
  assert.deepEqual(copyCheckOf(tree(), none, 10), { checked: false, indeterminate: false });
  // 2단계 하나만 다시 켜면 상위 1단계가 함께 들어간다
  assert.deepEqual(toggleCopyCategory(tree(), none, 12, true), [10, 12, 20]);
  assert.deepEqual(copyCheckOf(tree(), allCategoryIds(tree()), 10), { checked: true, indeterminate: false });
});

test("복사할 카테고리 - 체크한 분류만 세고, 빠진 분류의 배정은 빠지는 상품으로 세지 않는다", () => {
  const picked = pickedCategoryTree(tree(), [10, 12]);
  assert.deepEqual(nodesOf(picked).map((n) => n.categoryId), [10, 12]);
  // 분류 12 의 상품 2 · 3 만 따라간다 - 새 상품 리스트에 2 만 있으면 3 하나가 빠진다
  assert.equal(droppedCount(picked, [2]), 1);
});

test("복사할 카테고리 - 트리를 다시 받으면 삭제된 분류의 체크는 해제되고, 2단계가 모두 삭제된 1단계는 2단계 체크를 따른다", () => {
  const next = tree({ categories: [{ ...child(10, []), children: [child(12, [2, 3])] }, { ...child(30, []), children: [] }] });
  // 11 · 20 은 삭제됐고 30 은 새로 생겼다 - 새 분류는 체크하지 않는다
  assert.deepEqual(keepCopyChecks(next, [10, 11, 20]), []);
  assert.deepEqual(keepCopyChecks(next, [10, 11, 12, 20]), [10, 12]);
});

test("복사할 카테고리 - 2단계가 모두 삭제된 1단계는 체크가 유지되고, 2단계가 새로 생긴 1단계는 체크가 해제된다", () => {
  // 10 의 2단계가 모두 삭제돼 10 이 단독 분류가 됐다 - 하위를 하나라도 체크했으면 10 이 체크돼 있었다
  const leaf = tree({ categories: [{ ...child(10, []), children: [] }, { ...child(20, [4]), children: [] }] });
  assert.deepEqual(keepCopyChecks(leaf, [10, 12, 20]), [10, 20]);
  assert.deepEqual(keepCopyChecks(leaf, [20]), [20]);
  // 단독이던 20 아래에 21 이 생겼다 - 새 분류는 체크하지 않으니 20 도 해제된다
  const grown = tree({ categories: [tree().categories[0], { ...child(20, []), children: [child(21, [])] }] });
  assert.deepEqual(keepCopyChecks(grown, [10, 11, 12, 20]), [10, 11, 12]);
});

test("복사할 카테고리 - 어떤 순서로 켜고 꺼도 보내는 id 는 트리 차례이고, 2단계가 있는 1단계는 하위가 체크됐을 때만 들어간다", () => {
  const t = tree();
  const ids = allCategoryIds(t);
  const walk = (checked: number[], depth: number) => {
    assert.deepEqual(checked, ids.filter((id) => checked.includes(id)));
    for (const top of t.categories) {
      if (top.children.length) assert.equal(checked.includes(top.categoryId), top.children.some((c) => checked.includes(c.categoryId)));
    }
    for (const id of ids) {
      const s = copyCheckOf(t, checked, id);
      assert.ok(!(s.checked && s.indeterminate));
    }
    assert.deepEqual(keepCopyChecks(t, checked), checked);
    if (!depth) return;
    for (const id of ids) walk(toggleCopyCategory(t, checked, id, !checked.includes(id)), depth - 1);
  };
  walk(ids, 4);
  walk([], 4);
  // 트리에 없는 id 는 무시한다
  assert.deepEqual(toggleCopyCategory(t, [20], 99, true), [20]);
});
