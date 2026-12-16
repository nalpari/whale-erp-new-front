// 옵션 상품 관리 데이터 접근(/option-products). 근거 okf/master.md · 정책서 PL-12 · PL-44 · PL-45.
// 메뉴 권한 · BP 는 api 가 요청마다 본다. 플랫폼 계정은 X-Bp-Code-Id 가 꼭 있어야 한다(없으면 400) - 화면이 탭 BP 주소(/bp/{id}/option-products)라
// proxy 가 싣고 authHeaders() 가 넘긴다(BP_PATH_SCREENS). 타입은 api 의 openapi.json 에서 만든 것이다.
// 단위 상품 API 가 생기기 전까지 api 는 productCount 0 · usages [] · isDeletable true · counts.unused = all 로 답한다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type OptionProductItem = Schemas["OptionProductItemDto"];
export type OptionProductCounts = Schemas["OptionProductCountsDto"];
export type OptionProductList = Schemas["OptionProductListResponseDto"];
export type OptionProductDetail = Schemas["OptionProductDetailResponseDto"];
export type OptionProductDuplicate = Schemas["OptionProductDuplicateDto"];
export type OptionProductNameAvailability = Schemas["OptionProductNameAvailabilityResponseDto"];
export type FavoriteOptionProduct = Schemas["FavoriteOptionProductDto"];
export type CreateOptionProductInput = Schemas["CreateOptionProductDto"];
export type CreateOptionProductResult = Schemas["CreateOptionProductResponseDto"];
export type UpdateOptionProductInput = Schemas["UpdateOptionProductDto"];

/** GET /option-products - 쿼리는 option-products-query.ts 가 만든다. counts 는 조건과 무관한 BP 전체 값 */
export async function getOptionProducts(search: string): Promise<OptionProductList> {
  return request(`/option-products?${search}`, { headers: await authHeaders() });
}

/** GET /option-products/favorites - BP 공통, 순서대로 10개까지 */
export async function getFavoriteOptionProducts(): Promise<FavoriteOptionProduct[]> {
  return (await request<Schemas["FavoriteOptionProductListResponseDto"]>("/option-products/favorites", { headers: await authHeaders() })).items;
}

export async function createOptionProduct(input: CreateOptionProductInput): Promise<CreateOptionProductResult> {
  return send("/option-products", "POST", input);
}

/** PUT /option-products/:id - 상세의 updatedAt 을 그대로 보낸다. 그 사이 다른 사람이 고쳤으면 409 */
export async function updateOptionProduct(id: number, input: UpdateOptionProductInput): Promise<void> {
  await send(`/option-products/${id}`, "PUT", input);
}

/** PATCH /option-products/:id/active - 목록 줄 스위치. 비활성이면 즐겨찾기에서도 빠진다 */
export async function changeOptionProductActive(id: number, isActive: boolean): Promise<void> {
  await send(`/option-products/${id}/active`, "PATCH", { isActive });
}

export async function deleteOptionProduct(id: number): Promise<void> {
  await send(`/option-products/${id}`, "DELETE");
}

/** PUT · DELETE /option-products/:id/favorite - 즐겨찾기 맨 뒤에 넣기 · 빼기(본문 없음). 바뀐 즐겨찾기 전체를 돌려준다 */
export async function setFavoriteOptionProduct(id: number, isFavorite: boolean): Promise<FavoriteOptionProduct[]> {
  return (await send<Schemas["FavoriteOptionProductListResponseDto"]>(`/option-products/${id}/favorite`, isFavorite ? "PUT" : "DELETE")).items;
}

/** PUT /option-products/favorites - 지금 즐겨찾기 전부의 ID 를 새 순서로. 구성이 다르면 409 */
export async function reorderFavoriteOptionProducts(optionProductIds: number[]): Promise<void> {
  await send("/option-products/favorites", "PUT", { optionProductIds });
}
