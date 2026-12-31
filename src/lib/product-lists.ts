// 상품 리스트 데이터 접근(/products/lists). 근거 okf/master.md 「상품 리스트」 · 정책서 PL-16 ~ 19. 표준 상품 리스트는 목록에 나오지 않는다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type ProductListItem = Schemas["ProductListItemDto"];
export type ProductListPage = Schemas["ProductListPageResponseDto"];
export type ProductListDetail = Schemas["ProductListDetailResponseDto"];
export type ProductInProductList = Schemas["ProductInProductListDto"];
/** 화면에 넘기는 상세 - 담은 상품 전부(products, deprecated)는 빼고 넘긴다. 담은 상품은 쪽 조회(GET /products/lists/:id/products)로 받는다 */
export type ProductListView = Omit<ProductListDetail, "products">;
export type ProductListProductPage = Schemas["ProductListProductPageResponseDto"];
export type AddProductListProducts = Schemas["AddProductListProductsResponseDto"];

/** GET /products/lists - counts 는 조건과 무관한 탭 건수 */
export async function getProductLists(search: string): Promise<ProductListPage> {
  return request(`/products/lists?${search}`, { headers: await authHeaders() });
}

export async function getProductList(id: number): Promise<ProductListDetail> {
  return request(`/products/lists/${id}`, { headers: await authHeaders() });
}

/** POST /products/lists - 늘 비활성으로 만든다 */
export async function createProductList(name: string): Promise<number> {
  return (await send<Schemas["CreateProductListResponseDto"]>("/products/lists", "POST", { name })).productListId;
}

/** POST /products/lists/:id/copies - 포함한 상품을 같은 순서로 새 리스트(늘 비활성)에 복사한다. includeStores 면 적용 점포도(폐점 · 삭제한 점포는 api 가 제외). 카테고리 · 가격 리스트 · 판매 일정은 복사하지 않는다 */
export async function copyProductList(id: number, input: Schemas["CopyProductListDto"]): Promise<number> {
  return (await send<Schemas["CreateProductListResponseDto"]>(`/products/lists/${id}/copies`, "POST", input)).productListId;
}

export async function renameProductList(id: number, input: Schemas["UpdateProductListDto"]): Promise<void> {
  await send(`/products/lists/${id}`, "PUT", input);
}

export async function changeProductListActive(id: number, isActive: boolean): Promise<void> {
  await send(`/products/lists/${id}/active`, "PATCH", { isActive });
}

/** PUT · DELETE /products/lists/:id/products/:productId - 하나씩 넣고 뺀다(본문 없음). 빼면 그 리스트의 가격 · 카테고리 배정도 지워지므로 뺄 때만 updatedAt 을 보내 그 사이 다른 관리자가 고쳤으면 409 */
export async function setProductInList(id: number, productId: number, isIncluded: boolean, updatedAt: string): Promise<void> {
  const path = `/products/lists/${id}/products/${productId}`;
  await (isIncluded ? send(path, "PUT") : send(`${path}?${new URLSearchParams({ updatedAt })}`, "DELETE"));
}

/** POST /products/lists/:id/products - 상품 일괄 추가(1~500개). 이미 포함된 상품은 건너뛴다. 없거나 다른 BP 의 상품이 섞였거나 리스트가 없어졌으면 하나도 넣지 않는다(404). 그 사이 다른 관리자가 고쳤으면 409 */
export async function addProductsToList(id: number, input: Schemas["AddProductListProductsDto"]): Promise<AddProductListProducts> {
  return send<AddProductListProducts>(`/products/lists/${id}/products`, "POST", input);
}

/** PUT /products/lists/:id/stores - 적용 점포 전체. 폐점한 점포의 적용은 보내지 않아도 남는다 */
export async function updateProductListStores(id: number, input: Schemas["UpdateProductListStoresDto"]): Promise<void> {
  await send(`/products/lists/${id}/stores`, "PUT", input);
}

/** DELETE /products/lists/:id - 적용 점포가 있으면(폐점 포함) 409 */
export async function deleteProductList(id: number): Promise<void> {
  await send(`/products/lists/${id}`, "DELETE");
}
