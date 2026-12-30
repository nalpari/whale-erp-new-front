// 가격 정보 데이터 접근(/prices). 근거 okf/master.md 「가격」 · 정책서 PL-30 ~ 37. 탭 BP 는 다른 기초정보 화면과 같다(플랫폼 계정은 X-Bp-Code-Id).
// 가격 저장(items)과 기간 저장(period)은 리스트 하나의 같은 updatedAt 을 보내고 새 값을 돌려받는다 - 늘 마지막으로 받은 값을 보낸다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type PriceListItem = Schemas["PriceListItemDto"];
export type PriceListPage = Schemas["PriceListPageResponseDto"];
export type PriceTabCounts = Schemas["PriceTabCountsDto"];
export type PriceChoices = Schemas["PriceChoicesResponseDto"];
export type PriceTable = Schemas["PriceTableResponseDto"];
export type PriceListDetail = Schemas["PriceListDetailResponseDto"];
export type PriceHistory = Schemas["PriceHistoryDto"];
export type PriceHistoryPage = Schemas["PriceHistoryPageResponseDto"];
/**
 * 가격 한 줄. 부가서비스 코드는 생성 타입의 다섯 값이 아니라 문자열로 받는다 - 화면은 GET /enums/SalesService 의 값을 쓰므로 enum 에 값이 늘어도
 * 타입을 다시 만들기 전에 보낼 수 있다(naming.md 「enum 이 바뀌어도 front 는 따로 작업하지 않는다」). 모르는 값이면 api 가 400 으로 막는다.
 */
export type PriceItemInput = Omit<Schemas["SavePriceItemDto"], "servicePrices"> & { servicePrices?: { serviceCode: string; priceAmount: number }[] };
export type CreatePriceListInput = Omit<Schemas["CreatePriceListDto"], "items"> & { items: PriceItemInput[] };
export type SavePriceItemsInput = Omit<Schemas["SavePriceItemsDto"], "items"> & { items: PriceItemInput[] };
export type SavePricePeriodInput = Schemas["SavePricePeriodDto"];

/** GET /prices - 쿼리는 prices-query.ts 가 만든다. counts 는 조건과 무관한 탭 건수 */
export async function getPriceLists(search: string): Promise<PriceListPage> {
  return request(`/prices?${search}`, { headers: await authHeaders() });
}

/** GET /prices/choices - 상품 리스트(표준이 맨 위, 비활성 포함)와 가격 리스트(지운 것 포함 - 이력 필터용) */
export async function getPriceChoices(): Promise<PriceChoices> {
  return request("/prices/choices", { headers: await authHeaders() });
}

/** GET /prices/choices/:productListId - 등록 화면 가격 표의 상품과 같은 상품 리스트의 일반 가격 리스트(기준가격 선택지) */
export async function getPriceTable(productListId: number): Promise<PriceTable> {
  return request(`/prices/choices/${productListId}`, { headers: await authHeaders() });
}

export async function getPriceList(id: number): Promise<PriceListDetail> {
  return request(`/prices/${id}`, { headers: await authHeaders() });
}

/** POST /prices - 일반에는 기간 · 기준가격 · 부가서비스별 가격을 보내지 않는다(400). 상품은 한 번에 1,000개까지 */
export async function createPriceList(input: CreatePriceListInput): Promise<Schemas["CreatePriceListResponseDto"]> {
  return send("/prices", "POST", input);
}

/** PUT /prices/:id/items - 보낸 상품만 바뀐다. referencePriceListId 를 빼면 기준가격은 그대로, null 이면 표준가격 */
export async function savePriceItems(id: number, input: SavePriceItemsInput): Promise<Schemas["SavePriceListResponseDto"]> {
  return send(`/prices/${id}/items`, "PUT", input);
}

export async function savePricePeriod(id: number, input: SavePricePeriodInput): Promise<Schemas["SavePriceListResponseDto"]> {
  return send(`/prices/${id}/period`, "PUT", input);
}

/** DELETE /prices/:id - 끝난 프로모션도 지울 수 있다. 선택한 점포는 선택이 풀린다 */
export async function deletePriceList(id: number, updatedAt: string): Promise<void> {
  await send(`/prices/${id}?${new URLSearchParams({ updatedAt })}`, "DELETE");
}

/** GET /prices/histories - 탭 건수(counts)는 없다 */
export async function getPriceHistories(search: string): Promise<PriceHistoryPage> {
  return request(`/prices/histories?${search}`, { headers: await authHeaders() });
}
