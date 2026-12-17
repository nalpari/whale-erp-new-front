"use server";

import { revalidatePath } from "next/cache";
import type { ActionFailure, ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
import { createPriceList, deletePriceList, savePriceItems, savePricePeriod, type CreatePriceListInput, type SavePriceItemsInput, type SavePricePeriodInput } from "@/lib/prices";

// 가격 리스트 등록 · 가격 저장 · 기간 저장 · 삭제. 메뉴 권한과 값 검사는 api 가 한다 - server action 은 공개 엔드포인트라 경로에 싣는 id 범위만 다시 본다.
// 저장은 새 updatedAt 을 돌려준다 - 화면이 다음 저장(가격 · 기간 · 삭제)에 쓴다.

const FEATURE = { feature: "가격 정보" };
const NOT_FOUND: ActionFailure = { ok: false, status: 404, message: "가격 리스트를 찾을 수 없습니다.", messages: ["가격 리스트를 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/prices", "layout");
  } catch (error) {
    console.error("가격 화면 갱신 실패", error);
  }
}

/** 등록 - 성공하면 목록을 새로 받는다(부르는 쪽이 나머지 묶음을 저장하고 상세로 옮긴다). 실패하면 입력을 잃지 않게 다시 받지 않는다 */
export async function createPriceListAction(input: CreatePriceListInput): Promise<ActionResult<{ priceListId: number; updatedAt: string }>> {
  try {
    const created = await createPriceList(input);
    refresh();
    return { ok: true, ...created };
  } catch (error) {
    return baseInfoFailure(error, "등록", { ...FEATURE, productListId: input.productListId });
  }
}

/**
 * 가격 저장. refresh 가 false 면 화면을 새로 받지 않는다 - 1,000개가 넘어 나눠 보내는 중간 묶음이다(마지막 묶음이 새로 받는다).
 * 실패하면 api 가 거절한 것이면(409 등) 지금 값을 다시 받는다.
 */
export async function savePriceItemsAction(id: number, input: SavePriceItemsInput, isLast = true): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    const saved = await savePriceItems(id, input);
    if (isLast) refresh();
    return { ok: true, ...saved };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "가격 저장", { ...FEATURE, priceListId: id }), "가격 저장", refresh);
  }
}

export async function savePricePeriodAction(id: number, input: SavePricePeriodInput): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    const saved = await savePricePeriod(id, input);
    refresh();
    return { ok: true, ...saved };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "기간 저장", { ...FEATURE, priceListId: id }), "기간 저장", refresh);
  }
}

/** 삭제 - 화면은 새로 받지 않는다. 지운 상세가 다시 그려지면 찾을 수 없음이 되므로 부르는 쪽이 목록으로 옮긴다 */
export async function deletePriceListAction(id: number, updatedAt: string): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deletePriceList(id, updatedAt);
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "삭제", { ...FEATURE, priceListId: id });
  }
}
