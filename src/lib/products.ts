// 단위 상품 데이터 접근(/products). 근거 okf/master.md 「단위 상품」 · 정책서 PL-10 ~ 15 · 44 ~ 48. 탭 BP 는 옵션 상품(option-products.ts)과 같다.
// 카테고리 · 가격 리스트 API 는 아직 없다 - 그때까지 choices.categories · categoryLists · priceLists 는 비고 모든 상품이 미배정으로 온다.
import { unstable_rethrow } from "next/navigation";
import type { components } from "./api-types.generated";
import { authHeaders, getEnum, request, send } from "./api";
import { storeImageTypesOf } from "./store-image";
import type { StoreImageFileType } from "./store-types";

type Schemas = components["schemas"];
export type ProductType = Schemas["ProductType"];
export type ProductTaxType = Schemas["ProductTaxType"];
export type ProductItem = Schemas["ProductItemDto"];
export type ProductPage = Schemas["ProductPageResponseDto"];
export type ProductTabCounts = Schemas["ProductTabCountsDto"];
export type ProductChoices = Schemas["ProductChoicesResponseDto"];
export type ProductDetail = Schemas["ProductDetailResponseDto"];
export type ProductCategory = Schemas["ProductCategoryDto"];
export type ProductOptionSet = Schemas["ProductOptionSetDto"];
export type ProductStore = Schemas["ProductStoreDto"];
export type SaveProductInput = Schemas["CreateProductDto"];
export type UpdateProductInput = Schemas["UpdateProductDto"];
export type UpdateProductStoresInput = Schemas["UpdateProductStoresDto"];
export type CreateProductResult = Schemas["CreateProductResponseDto"];

/** GET /products - 쿼리는 products-query.ts 가 만든다. counts 는 조건과 무관한 탭 건수 */
export async function getProducts(search: string): Promise<ProductPage> {
  return request(`/products?${search}`, { headers: await authHeaders() });
}

/** GET /products/choices - 등록 · 수정에서 고를 카테고리 · 뱃지 · 옵션 · 점포 */
export async function getProductChoices(): Promise<ProductChoices> {
  return request("/products/choices", { headers: await authHeaders() });
}

export async function getProduct(id: number): Promise<ProductDetail> {
  return request(`/products/${id}`, { headers: await authHeaders() });
}

/** POST /products - 늘 비활성으로 만든다. 이미지는 만든 뒤 putProductImage 로 올린다 */
export async function createProduct(input: SaveProductInput): Promise<CreateProductResult> {
  return send("/products", "POST", input);
}

/** PUT /products/:id - 화면 전체를 보낸다(빠진 묶음 · 옵션 · 연결 상품은 지워진다). 상세의 updatedAt 과 다르면 409. 저장한 새 updatedAt 을 돌려준다 */
export async function updateProduct(id: number, input: UpdateProductInput): Promise<Schemas["UpdateProductResponseDto"]> {
  return send(`/products/${id}`, "PUT", input);
}

export async function changeProductActive(id: number, isActive: boolean): Promise<void> {
  await send(`/products/${id}/active`, "PATCH", { isActive });
}

export async function updateProductStores(id: number, input: UpdateProductStoresInput): Promise<void> {
  await send(`/products/${id}/stores`, "PUT", input);
}

/** PUT /products/:id/image - 목록 이미지 한 장(`file`, JPG · PNG 5MB). 있던 이미지는 바뀐다. updatedAt 뒤에 다른 관리자가 고쳤으면 409 */
export async function putProductImage(id: number, file: File, updatedAt: string): Promise<void> {
  const body = new FormData();
  body.append("file", file, file.name);
  await request(`/products/${id}/image?${new URLSearchParams({ updatedAt })}`, { method: "PUT", headers: await authHeaders(), body });
}

export async function deleteProductImage(id: number, updatedAt: string): Promise<void> {
  await send(`/products/${id}/image?${new URLSearchParams({ updatedAt })}`, "DELETE");
}

/** DELETE /products/:id - 활성화한 적이 있거나 세트에 들어 있으면 409 */
export async function deleteProduct(id: number): Promise<void> {
  await send(`/products/${id}`, "DELETE");
}

/** 목록 이미지로 올릴 수 있는 형식(enum ProductImageFileType - JPG · PNG). 받지 못하면 빈 목록이고, 폼은 이미지 칸만 막는다 */
export async function getProductImageTypes(): Promise<StoreImageFileType[]> {
  try {
    const values = (await getEnum("ProductImageFileType")).map((e) => e.value);
    const types = storeImageTypesOf(values);
    if (!types.length) console.error("목록 이미지 형식이 비어 있습니다 - GET /enums/ProductImageFileType 응답 값:", values);
    return types;
  } catch (error) {
    unstable_rethrow(error);
    console.error("목록 이미지 형식 조회 실패", error);
    return [];
  }
}
