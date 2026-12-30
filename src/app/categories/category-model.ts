// 카테고리 트리의 순수 계산 - 고른 분류 · 상품 수 · 순서 · 미배정 문구. node --test 가 직접 읽으므로 import 는 타입이거나 상대 경로 + .ts 로 쓴다.
import type { CategoryListItem, CategoryPoolProduct, CategoryTree } from "../../lib/categories.ts";
import { firstOf, isValidId } from "../../lib/base-info-list.ts";

export const TITLE = "카테고리 정보 관리";
export const PATH = "/categories";
export const LISTS_PATH = "/categories/lists";
export const listHref = (categoryListId: number) => `${LISTS_PATH}?list=${categoryListId}`;
/** 리스트명 · 분류명 글자 수 - api 한도와 같다 */
export const NAME_MAX = 30;
export const NAME_TAKEN = "이미 있는 리스트명입니다.";

/** 화면이 다루는 분류 하나 - 1단계와 2단계를 같은 모양으로 본다 */
export interface CategoryNode {
  categoryId: number;
  categoryCode: string;
  name: string;
  isActive: boolean;
  productIds: number[];
  level: 1 | 2;
  parent: { categoryId: number; name: string; isActive: boolean } | null;
  children: CategoryTree["categories"][number]["children"];
}

/** 모든 분류 - 보이는 차례(1단계, 그 2단계, 다음 1단계 …) */
export const nodesOf = (tree: CategoryTree): CategoryNode[] =>
  tree.categories.flatMap((c) => [{ ...c, level: 1 as const, parent: null }, ...c.children.map((x) => ({ ...x, level: 2 as const, parent: c, children: [] }))]);

/** 고른 분류. 없거나 지워졌으면 첫 번째 1단계 */
export function selectedNode(tree: CategoryTree, categoryId: number | null): CategoryNode | null {
  const nodes = nodesOf(tree);
  return nodes.find((n) => n.categoryId === categoryId) ?? nodes[0] ?? null;
}

/** 상품을 배정할 수 없는 분류 - 2단계가 있는 1단계 */
export const isGroup = (node: CategoryNode) => node.children.length > 0;

/** 그 분류와 2단계에 배정된 상품 수 - 2단계 여러 곳에 있는 상품은 한 번만 센다 */
export const productCountOf = (node: Pick<CategoryNode, "productIds" | "children">) => new Set([...node.productIds, ...node.children.flatMap((c) => c.productIds)]).size;

export const assignedProductIds = (tree: CategoryTree) => new Set(nodesOf(tree).flatMap((n) => n.productIds));

/** 상품마다 배정된 분류 이름 - 상품 찾기의 「배정됨 · 에스프레소」 */
export function categoryNamesByProduct(tree: CategoryTree): Map<number, string[]> {
  const names = new Map<number, string[]>();
  for (const node of nodesOf(tree)) for (const id of node.productIds) names.set(id, [...(names.get(id) ?? []), node.name]);
  return names;
}

// ---------- 순서 ----------
/** id 를 target 의 앞(after 면 뒤)으로. 자리가 그대로면 받은 배열을 돌려준다 */
export function moveNextTo(ids: number[], id: number, target: number, after: boolean): number[] {
  if (id === target || !ids.includes(id) || !ids.includes(target)) return ids;
  const next = ids.filter((x) => x !== id);
  next.splice(next.indexOf(target) + (after ? 1 : 0), 0, id);
  return next.every((x, i) => x === ids[i]) ? ids : next;
}

/** 한 칸 위(-1) · 아래(1)로. 끝이면 받은 배열을 돌려준다 */
export function moveStep(ids: number[], id: number, step: -1 | 1): number[] {
  const target = ids[ids.indexOf(id) + step];
  return ids.includes(id) && target !== undefined ? moveNextTo(ids, id, target, step === 1) : ids;
}

/** 같은 묶음(1단계끼리, 같은 1단계의 2단계끼리)의 분류 차례 */
export const siblingIdsOf = (tree: CategoryTree, parentCategoryId: number | null): number[] =>
  (parentCategoryId === null ? tree.categories : (tree.categories.find((c) => c.categoryId === parentCategoryId)?.children ?? [])).map((c) => c.categoryId);

const inOrder = <T extends { categoryId: number }>(items: T[], ids: number[]) => [...items].sort((a, b) => ids.indexOf(a.categoryId) - ids.indexOf(b.categoryId));

/** 저장을 기다리는 동안 먼저 보일 트리 - 분류 순서를 바꾼 모습 */
export const withCategoryOrder = (tree: CategoryTree, parentCategoryId: number | null, ids: number[]): CategoryTree => ({
  ...tree,
  categories:
    parentCategoryId === null
      ? inOrder(tree.categories, ids)
      : tree.categories.map((c) => (c.categoryId === parentCategoryId ? { ...c, children: inOrder(c.children, ids) } : c)),
});

/** 저장을 기다리는 동안 먼저 보일 트리 - 분류 하나의 배정 상품을 바꾼 모습. 미배정도 api 처럼 다시 센다(자신과 상위가 모두 사용인 분류에 없으면 미배정) */
export function withProducts(tree: CategoryTree, categoryId: number, productIds: number[]): CategoryTree {
  const categories = tree.categories.map((c) =>
    c.categoryId === categoryId ? { ...c, productIds } : { ...c, children: c.children.map((x) => (x.categoryId === categoryId ? { ...x, productIds } : x)) },
  );
  const shown = new Set(categories.filter((c) => c.isActive).flatMap((c) => [c, ...c.children.filter((x) => x.isActive)].flatMap((x) => x.productIds)));
  return { ...tree, categories, products: tree.products.map((p) => ({ ...p, isUnassigned: !shown.has(p.productId) })) };
}

/** 배정 상품을 상품 등록순으로 - api 가 상품을 등록순으로 준다 */
export function inRegisteredOrder(tree: CategoryTree, productIds: number[]): number[] {
  const at = new Map(tree.products.map((p, i) => [p.productId, i]));
  return [...productIds].sort((a, b) => (at.get(a) ?? Infinity) - (at.get(b) ?? Infinity));
}

// ---------- 미배정 ----------
export const unassignedOf = (tree: CategoryTree): CategoryPoolProduct[] => tree.products.filter((p) => p.isUnassigned);

/** 미배정 띠의 문구(앞 · 뒤). 미사용 분류에만 있는 상품도 미배정이라(api) 그런 상품이 있으면 함께 말한다 */
export function unassignedText(tree: CategoryTree): { before: string; after: string } {
  const assigned = assignedProductIds(tree);
  const onlyUnused = unassignedOf(tree).some((p) => assigned.has(p.productId));
  return {
    before: onlyUnused ? "카테고리에 배정되지 않았거나 미사용 분류에만 있는 상품" : "카테고리에 배정되지 않은 상품",
    after: tree.productList ? "는 이 리스트를 쓰는 점포에 보이지 않습니다." : "는 표준 상품 리스트를 건 점포에 보이지 않습니다.",
  };
}

// ---------- 이름 · 사용 여부 ----------
export interface NameAndUse {
  name: string;
  isActive: boolean;
}
const isSame = (a: NameAndUse, b: NameAndUse) => a.name === b.name && a.isActive === b.isActive;

/**
 * 저장된 값(saved)을 새로 받았을 때 쓰던 값을 어떻게 할지. 이름 · 상태가 그대로면(순서 · 배정만 바뀜) same - 쓰던 값을 지킨다.
 * 바뀌었으면 reset - 새 값으로 다시 시작한다. 내가 보낸 값이 저장된 것이고 그 사이 더 고쳤으면 keep - 쓰던 값을 남긴다.
 */
export function settleForm({ base, value, sent }: { base: NameAndUse; value: NameAndUse; sent: NameAndUse | null }, saved: NameAndUse): "same" | "keep" | "reset" {
  if (isSame(base, saved)) return "same";
  const isMine = !!sent && isSame(sent, saved);
  return isMine && !isSame({ ...value, name: value.name.trim() }, saved) ? "keep" : "reset";
}

// ---------- 카테고리 리스트 ----------
/** 주소의 ?list= 가 목록에 없는 리스트를 가리키는가 - 다른 리스트를 대신 보인다고 알린다 */
export const isMissingList = (items: CategoryListItem[], raw: string | string[] | undefined) => !!firstOf(raw) && !items.some((l) => l.categoryListId === Number(firstOf(raw)));

/** 주소의 ?list= 로 고른 리스트. 없거나 지워졌으면 맨 위(최근 등록) */
export function pickedList(items: CategoryListItem[], raw: string | string[] | undefined): CategoryListItem | null {
  const id = Number(firstOf(raw));
  return (isValidId(id) && items.find((l) => l.categoryListId === id)) || items[0] || null;
}

/** 복사할 때 채워 둘 이름 - 「여름 카테고리 복사본」, 있으면 「복사본 2」 …. 30자를 넘으면 원래 이름을 줄인다 */
export function copyNameOf(name: string, taken: string[]): string {
  for (let i = 1; ; i++) {
    const suffix = i === 1 ? " 복사본" : ` 복사본 ${i}`;
    const next = name.slice(0, NAME_MAX - suffix.length).trimEnd() + suffix;
    if (!taken.includes(next)) return next;
  }
}

/** 복사하면 배정에서 빠지는 상품 수 - 새 상품 리스트에 없는 상품 */
export const droppedCount = (tree: CategoryTree, productIds: number[]) => {
  const kept = new Set(productIds);
  return [...assignedProductIds(tree)].filter((id) => !kept.has(id)).length;
};

// 복사 창의 「복사할 카테고리」 체크 트리. checked 는 체크한 분류 id 이고, 2단계가 있는 1단계는 2단계가 하나라도 체크돼 있을 때만 들어 있다 -
// api 는 2단계를 받으면 상위 1단계를 함께 복사하지만 1단계를 받아도 하위를 넣지 않으므로, 화면이 하위 id 까지 직접 보낸다.
export const COPY_NONE = "복사할 분류를 선택해 주세요.";
/** 원본에 분류가 없다 - 복사 버튼을 두지 않지만, 창을 연 뒤 다시 받은 트리가 비었을 때 [복사]를 막는다 */
export const COPY_EMPTY = "복사할 분류가 없습니다. 빈 카테고리 리스트는 [카테고리 리스트 등록]으로 만들어 주세요.";
/** api 400(CATEGORY_NOT_IN_SOURCE) 문구 - 그 사이 원본 분류가 삭제됐다. 이 문구를 받으면 복사 창이 원본 트리를 다시 받는다 */
export const COPY_GONE = "복사할 리스트에 없는 분류가 있습니다. 화면을 새로 고친 뒤 다시 선택해 주세요.";

/** 처음에는 모두 체크한 채 연다 */
export const allCategoryIds = (tree: CategoryTree) => nodesOf(tree).map((n) => n.categoryId);

/** 분류 하나를 켜고 끈다 - 1단계는 2단계도 함께, 2단계는 상위 1단계를 2단계 체크 여부에 맞춘다. 트리 차례로 돌려준다 */
export function toggleCopyCategory(tree: CategoryTree, checked: number[], categoryId: number, on: boolean): number[] {
  const next = new Set(checked);
  const set = (id: number) => (on ? next.add(id) : next.delete(id));
  for (const top of tree.categories) {
    if (top.categoryId === categoryId) {
      set(top.categoryId);
      top.children.forEach((c) => set(c.categoryId));
    } else if (top.children.some((c) => c.categoryId === categoryId)) {
      set(categoryId);
      if (top.children.some((c) => next.has(c.categoryId))) next.add(top.categoryId);
      else next.delete(top.categoryId);
    }
  }
  return allCategoryIds(tree).filter((id) => next.has(id));
}

/** 체크 상자 모양 - 2단계가 있는 1단계는 2단계가 모두 체크면 체크, 일부면 「일부 선택」 */
export function copyCheckOf(tree: CategoryTree, checked: number[], categoryId: number): { checked: boolean; indeterminate: boolean } {
  const has = new Set(checked);
  const top = tree.categories.find((c) => c.categoryId === categoryId);
  if (!top?.children.length) return { checked: has.has(categoryId), indeterminate: false };
  const on = top.children.filter((c) => has.has(c.categoryId)).length;
  return { checked: on === top.children.length, indeterminate: on > 0 && on < top.children.length };
}

/** 체크한 분류만 남긴 트리 - 복사할 분류 수 · 배정에서 빠지는 상품 수를 셀 때 쓴다 */
export function pickedCategoryTree(tree: CategoryTree, checked: number[]): CategoryTree {
  const has = new Set(checked);
  return { ...tree, categories: tree.categories.filter((c) => has.has(c.categoryId)).map((c) => ({ ...c, children: c.children.filter((x) => has.has(x.categoryId)) })) };
}

/**
 * 트리를 다시 받은 뒤 - 남아 있는 분류의 체크를 유지하되, 2단계가 있는 1단계는 2단계 체크에 맞춘다.
 * 새로 생긴 분류는 체크하지 않으므로, 2단계가 없던 1단계에 2단계가 새로 생기면 그 1단계 체크도 해제된다(화면은 새 분류 수를 안내한다)
 */
export function keepCopyChecks(tree: CategoryTree, checked: number[]): number[] {
  const has = new Set(checked);
  const next = new Set<number>();
  for (const top of tree.categories) {
    const kids = top.children.filter((x) => has.has(x.categoryId)).map((x) => x.categoryId);
    kids.forEach((id) => next.add(id));
    if (top.children.length ? kids.length > 0 : has.has(top.categoryId)) next.add(top.categoryId);
  }
  return allCategoryIds(tree).filter((id) => next.has(id));
}
