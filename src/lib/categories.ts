// 카테고리 정보 데이터 접근(/categories). 근거 okf/master.md 「카테고리」 · 정책서 PL-20 ~ 27. 탭 BP 는 다른 기초정보 화면과 같다.
// 표준 카테고리와 카테고리 리스트는 같은 모양(CategoryTree)이고, 트리의 모든 저장은 updatedAt 을 보내고 삭제가 아니면 새 값을 돌려받는다 - 늘 마지막으로 받은 값을 보낸다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type CategoryTree = Schemas["CategoryTreeResponseDto"];
export type CategoryListItem = Schemas["CategoryListItemDto"];
export type CategoryListChoices = Schemas["CategoryListChoicesResponseDto"];
export type CategoryPoolProduct = Schemas["CategoryPoolProductDto"];
export type SavedTree = Schemas["SaveCategoryResponseDto"];

export async function getStandardCategories(): Promise<CategoryTree> {
  return request("/categories/lists/standard", { headers: await authHeaders() });
}

/** GET /categories/lists - 최근 등록이 위. 쪽을 나누지 않고 표준 카테고리는 나오지 않는다 */
export async function getCategoryLists(): Promise<Schemas["CategoryListsResponseDto"]> {
  return request("/categories/lists", { headers: await authHeaders() });
}

export async function getCategoryList(id: number): Promise<CategoryTree> {
  return request(`/categories/lists/${id}`, { headers: await authHeaders() });
}

export async function createCategoryList(input: Schemas["CreateCategoryListDto"]): Promise<Schemas["CreateCategoryListResponseDto"]> {
  return send("/categories/lists", "POST", input);
}

/**
 * POST /categories/lists/:id/copies · /categories/lists/standard/copies - 분류 구조 · 순서 · 사용 여부를 옮기고, 새 상품 리스트에 없는 상품의 배정은 빠진다.
 * categoryIds 를 보내면 그 분류만 옮긴다(2단계를 보내면 상위 1단계도 함께). 보내지 않으면 모두 옮긴다
 */
export async function copyCategoryList(id: number | "standard", input: Schemas["CopyCategoryListDto"]): Promise<Schemas["CreateCategoryListResponseDto"]> {
  return send(`/categories/lists/${id}/copies`, "POST", input);
}

export async function updateCategoryList(id: number, input: Schemas["UpdateCategoryListDto"]): Promise<SavedTree> {
  return send(`/categories/lists/${id}`, "PUT", input);
}

export async function deleteCategoryList(id: number, updatedAt: string): Promise<void> {
  await send(`/categories/lists/${id}?${new URLSearchParams({ updatedAt })}`, "DELETE");
}

export async function createCategory(input: Schemas["CreateCategoryDto"]): Promise<Schemas["CreateCategoryResponseDto"]> {
  return send("/categories", "POST", input);
}

export async function reorderCategories(input: Schemas["ReorderCategoriesDto"]): Promise<SavedTree> {
  return send("/categories/order", "PUT", input);
}

export async function updateCategory(id: number, input: Schemas["UpdateCategoryDto"]): Promise<SavedTree> {
  return send(`/categories/${id}`, "PUT", input);
}

/** PUT /categories/:id/products - 남길 상품 전부를 노출 순서로 보낸다. 배정 · 빼기 · 순서 바꾸기가 모두 이것이다 */
export async function updateCategoryProducts(id: number, input: Schemas["UpdateCategoryProductsDto"]): Promise<SavedTree> {
  return send(`/categories/${id}/products`, "PUT", input);
}

/** DELETE /categories/:id - 2단계 분류와 배정도 함께 지운다(상품은 남는다) */
export async function deleteCategory(id: number, updatedAt: string): Promise<void> {
  await send(`/categories/${id}?${new URLSearchParams({ updatedAt })}`, "DELETE");
}
