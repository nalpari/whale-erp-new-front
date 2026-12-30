"use server";

import { revalidatePath } from "next/cache";
import type { ActionFailure, ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
import {
  copyCategoryList,
  createCategory,
  createCategoryList,
  deleteCategory,
  deleteCategoryList,
  reorderCategories,
  updateCategory,
  updateCategoryList,
  updateCategoryProducts,
} from "@/lib/categories";

// 카테고리 리스트 · 분류 · 상품 배정 저장. 메뉴 권한과 값 검사는 api 가 한다 - server action 은 공개 엔드포인트라 경로에 싣는 id 범위만 다시 본다.
// 트리의 저장은 새 updatedAt 을 돌려준다(삭제는 null) - 화면이 다음 저장에 쓴다(use-tree-save.ts).

const FEATURE = { feature: "카테고리 정보" };
const notFound = (what: string): ActionFailure => ({ ok: false, status: 404, message: `${what}을 찾을 수 없습니다.`, messages: [`${what}을 찾을 수 없습니다.`] });

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/categories", "layout");
  } catch (error) {
    console.error("카테고리 화면 갱신 실패", error);
  }
}

/** 저장하고 화면을 새로 받는다. 실패해도 api 가 거절한 것이면(바쁨 503 · 로그인 만료는 빼고) 지금 값을 다시 받는다 */
async function save<T extends object>(what: string, log: Record<string, unknown>, work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const result = await work();
    refresh();
    return { ok: true, ...result };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, what, { ...FEATURE, ...log }), what, refresh);
  }
}

export async function createCategoryListAction(input: { name: string; productListId: number }): Promise<ActionResult<{ categoryListId: number }>> {
  return save("등록", input, () => createCategoryList({ name: input.name, productListId: input.productListId }));
}

/** 카테고리 리스트 · 표준 카테고리 복사. categoryIds 는 복사 창에서 체크한 분류(원본에 분류가 없으면 보내지 않는다) */
export async function copyCategoryListAction(
  id: number | "standard",
  input: { name: string; productListId: number; categoryIds?: number[] },
): Promise<ActionResult<{ categoryListId: number }>> {
  if (id !== "standard" && !isValidId(id)) return notFound("카테고리 리스트");
  return save("복사", { categoryListId: id }, () => copyCategoryList(id, { name: input.name, productListId: input.productListId, categoryIds: input.categoryIds }));
}

export async function updateCategoryListAction(id: number, input: { name: string; isActive: boolean; updatedAt: string }): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(id)) return notFound("카테고리 리스트");
  return save("저장", { categoryListId: id }, () => updateCategoryList(id, input));
}

/** 지운 리스트를 보던 화면은 남은 리스트로 바뀐다(lists/page.tsx 의 pickedList) */
export async function deleteCategoryListAction(id: number, updatedAt: string): Promise<ActionResult<{ updatedAt: null }>> {
  if (!isValidId(id)) return notFound("카테고리 리스트");
  return save("삭제", { categoryListId: id }, async () => {
    await deleteCategoryList(id, updatedAt);
    return { updatedAt: null };
  });
}

export async function createCategoryAction(input: { categoryListId: number; parentCategoryId: number | null; name: string; updatedAt: string }): Promise<ActionResult<{ categoryId: number; updatedAt: string }>> {
  return save("분류 추가", { categoryListId: input.categoryListId }, () => createCategory(input));
}

export async function reorderCategoriesAction(input: { categoryListId: number; parentCategoryId: number | null; categoryIds: number[]; updatedAt: string }): Promise<ActionResult<{ updatedAt: string }>> {
  return save("순서 저장", { categoryListId: input.categoryListId }, () => reorderCategories(input));
}

export async function updateCategoryAction(id: number, input: { name: string; isActive: boolean; updatedAt: string }): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(id)) return notFound("분류");
  return save("저장", { categoryId: id }, () => updateCategory(id, input));
}

export async function updateCategoryProductsAction(id: number, input: { productIds: number[]; updatedAt: string }): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(id)) return notFound("분류");
  return save("배정 상품 저장", { categoryId: id }, () => updateCategoryProducts(id, input));
}

export async function deleteCategoryAction(id: number, updatedAt: string): Promise<ActionResult<{ updatedAt: null }>> {
  if (!isValidId(id)) return notFound("분류");
  return save("삭제", { categoryId: id }, async () => {
    await deleteCategory(id, updatedAt);
    return { updatedAt: null };
  });
}
