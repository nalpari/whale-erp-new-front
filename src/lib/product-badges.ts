// 상품 뱃지 관리 데이터 접근(/product-badges). 근거 okf/master.md 「상품 뱃지」. 탭 BP 는 옵션 상품(option-products.ts)과 같다.
// 단위 상품 API 가 생기기 전까지 isDeletable 은 늘 true 다.
// 분류(badgeClass)는 2026-12-16 사용자 지정으로 없앴다. 생성한 타입에는 api 가 바뀌기 전 값이 남아 있어 여기서 뺀다 - api 반영 뒤 타입을 다시 만들면 Omit 을 지운다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type ProductBadgeItem = Omit<Schemas["ProductBadgeItemDto"], "badgeClass">;
export type ProductBadgeList = Omit<Schemas["ProductBadgeListResponseDto"], "items"> & { items: ProductBadgeItem[] };
export type ProductBadgeDetail = Omit<Schemas["ProductBadgeDetailResponseDto"], "badgeClass">;
export type CreateProductBadgeInput = Omit<Schemas["CreateProductBadgeDto"], "badgeClass">;
export type UpdateProductBadgeInput = Omit<Schemas["UpdateProductBadgeDto"], "badgeClass">;

/** GET /product-badges - 쿼리는 product-badges-query.ts 가 만든다. 최근 등록이 위 */
export async function getProductBadges(search: string): Promise<ProductBadgeList> {
  return request(`/product-badges?${search}`, { headers: await authHeaders() });
}

export async function createProductBadge(input: CreateProductBadgeInput): Promise<void> {
  await send("/product-badges", "POST", input);
}

/** PUT /product-badges/:id - 상세의 updatedAt 을 그대로 보낸다. 그 사이 다른 사람이 고쳤으면 409 */
export async function updateProductBadge(id: number, input: UpdateProductBadgeInput): Promise<void> {
  await send(`/product-badges/${id}`, "PUT", input);
}

export async function changeProductBadgeActive(id: number, isActive: boolean): Promise<void> {
  await send(`/product-badges/${id}/active`, "PATCH", { isActive });
}

export async function deleteProductBadge(id: number): Promise<void> {
  await send(`/product-badges/${id}`, "DELETE");
}
