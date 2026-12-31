// 점포 상품 관리 데이터 접근(/store-products). 근거 okf/master.md 「노출 · 점포 운영」 · 정책서 PL-38 ~ 43. 탭 BP 는 다른 기초정보 화면과 같다(플랫폼 계정은 X-Bp-Code-Id).
// 점포 적용 저장 · 복사는 점포의 updatedAt 을 보내고(처음이면 null) 저장은 새 값을 돌려받는다(복사는 점포별 결과만). 품절 · 판매 채널 · 분류 사용은 버전 없이 바로 바뀐다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type StoreProductStore = Schemas["StoreProductStoreDto"];
export type StoreApply = Schemas["StoreApplyResponseDto"];
export type ScheduleRow = Schemas["ScheduleRowDto"];
export type BaseHistory = Schemas["BaseHistoryDto"];
export type ApplyChoice = Schemas["ApplyChoiceDto"];
export type StoreProductRows = Schemas["StoreProductRowsResponseDto"];
export type StoreProductRow = Schemas["StoreProductRowDto"];
export type StoreProductOptionRow = Schemas["StoreProductOptionRowDto"];
export type StoreCategories = Schemas["StoreCategoriesResponseDto"];
export type StoreCategory = Schemas["StoreCategoryDto"];
export type SaveStoreApplyInput = Schemas["SaveStoreApplyDto"];
export type SaveStoreCategoriesInput = Schemas["SaveStoreCategoriesDto"];
export type CopyStoreApplyInput = Schemas["CopyStoreApplyDto"];
export type CopyStoreApplyResult = Schemas["CopyStoreApplyResponseDto"];
export type StoreScheduleHistories = Schemas["StoreScheduleHistoriesResponseDto"];
export type ScheduleHistory = Schemas["ScheduleHistoryDto"];
export type ScheduleProducts = Schemas["StoreScheduleProductsResponseDto"];
export type ScheduleProductRow = Schemas["ScheduleProductRowDto"];
/** 판매 채널 코드는 생성 타입의 다섯 값이 아니라 문자열로 보낸다 — 화면은 GET /enums/SalesService 값을 쓴다(prices.ts 와 같다). 모르는 값이면 api 가 400 */
export type StoreProductSettingInput = Omit<Schemas["StoreProductSettingInputDto"], "services"> & { services?: { serviceCode: string; isOnSale: boolean }[] };
export type SaveStoreProductSettingsInput = { productListId: number; items: StoreProductSettingInput[] };

/** GET /store-products/stores — 관리 범위의 점포(본사 제외 · 폐점 포함), 직영 먼저 · 이름순 */
export async function getStoreProductStores(): Promise<Schemas["StoreProductStoresResponseDto"]> {
  return request("/store-products/stores", { headers: await authHeaders() });
}

/** GET /store-products/:storeId — 점포 적용(기본 · 기간 줄)과 고를 수 있는 상품 · 가격 리스트 */
export async function getStoreApply(storeId: number): Promise<StoreApply> {
  return request(`/store-products/${storeId}`, { headers: await authHeaders() });
}

/** PUT /store-products/:storeId — 점포 적용을 통째로 바꾼다. BP 역할만, 폐점 409, 기간 겹침 400, 버전 충돌 409 */
export async function saveStoreApply(storeId: number, input: SaveStoreApplyInput): Promise<Schemas["SaveStoreApplyResponseDto"]> {
  return send(`/store-products/${storeId}`, "PUT", input);
}

/** GET /store-products/:storeId/products?productListId=&priceDate= — 그 점포에 적용된 상품 리스트의 상품 줄(노출 · 품절 · 채널 · 옵션). 가격 칸도 오지만 화면은 쓰지 않는다.
 *  삭제된 리스트(끝난 줄에만 있다)도 조회만 된다(isProductListDeleted, 저장 400). priceDate 는 가격 기준일 — 빼면 api 가 정한다 */
export async function getStoreProductRows(storeId: number, productListId: number, priceDate: string | null = null): Promise<StoreProductRows> {
  const q = new URLSearchParams({ productListId: String(productListId), ...(priceDate !== null && { priceDate }) });
  return request(`/store-products/${storeId}/products?${q}`, { headers: await authHeaders() });
}

/** GET /store-products/:storeId/schedule-products?productListScheduleId= — 일정 줄 하나의 상품과 적용 가격 · 프로모션 가격(채널별 포함). 빼면 오늘의 기본 줄 */
export async function getScheduleProducts(storeId: number, scheduleId: number | null): Promise<ScheduleProducts> {
  return request(`/store-products/${storeId}/schedule-products?${new URLSearchParams(scheduleId === null ? {} : { productListScheduleId: String(scheduleId) })}`, { headers: await authHeaders() });
}

/** PUT /store-products/:storeId/settings — 보낸 칸만 바뀐다(품절 · 채널을 빼면 그대로). 한 번에 1,000줄까지 */
export async function saveStoreProductSettings(storeId: number, input: SaveStoreProductSettingsInput): Promise<void> {
  await send(`/store-products/${storeId}/settings`, "PUT", input);
}

/** GET /store-products/:storeId/categories?productListId= — 그 상품 리스트의 카테고리 리스트 분류와 이 점포의 사용 여부. 삭제된 상품 · 카테고리 리스트는 조회만 된다(isProductListDeleted · isCategoryListDeleted) */
export async function getStoreCategories(storeId: number, productListId: number): Promise<StoreCategories> {
  return request(`/store-products/${storeId}/categories?${new URLSearchParams({ productListId: String(productListId) })}`, { headers: await authHeaders() });
}

/** PUT /store-products/:storeId/categories — 분류 사용 · 리스트의 「카테고리 사용」(표준은 없음) */
export async function saveStoreCategories(storeId: number, input: SaveStoreCategoriesInput): Promise<void> {
  await send(`/store-products/${storeId}/categories`, "PUT", input);
}

/** POST /store-products/:storeId/copy — 저장된 점포 적용을 다른 점포에. BP 역할만, 폐점 · 범위 밖 대상은 400 */
export async function copyStoreApply(storeId: number, input: CopyStoreApplyInput): Promise<CopyStoreApplyResult> {
  return send(`/store-products/${storeId}/copy`, "POST", input);
}

/** GET /store-products/:storeId/schedule-histories — 일정 변경 이력(등록 · 수정 · 삭제한 뒤의 줄, 바뀐 시각 최근순). productLists 는 거르기와 관계없이 그 점포 이력 전체의 리스트 */
export async function getStoreScheduleHistories(storeId: number, productListId: number | null, page: number, pageSize: number): Promise<StoreScheduleHistories> {
  const q = new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(productListId !== null && { productListId: String(productListId) }) });
  return request(`/store-products/${storeId}/schedule-histories?${q}`, { headers: await authHeaders() });
}
