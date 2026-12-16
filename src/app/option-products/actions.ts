"use server";

import { revalidatePath } from "next/cache";
import { actionFailure, ApiError, type ActionFailure, type ActionResult } from "@/lib/api";
import { isValidId, unsureMessage } from "@/lib/base-info-list";
import {
  changeOptionProductActive,
  createOptionProduct,
  deleteOptionProduct,
  reorderFavoriteOptionProducts,
  setFavoriteOptionProduct,
  updateOptionProduct,
  type CreateOptionProductInput,
  type CreateOptionProductResult,
  type OptionProductDuplicate,
  type UpdateOptionProductInput,
} from "@/lib/option-products";
import { NAME_DUPLICATED } from "./option-products-query";

// 옵션 상품 등록 · 수정 · 삭제 · 상태 · 즐겨찾기. 메뉴 권한과 값 검사는 api 가 한다 - server action 은 공개 엔드포인트라 id 범위만 다시 본다.
// 비활성 · 삭제하면 api 가 즐겨찾기에서도 빼므로, 쓰기가 끝나면 목록 · 숫자 카드 · 즐겨찾기를 모두 새로 받는다.

const FEATURE = { feature: "옵션 상품" };
const NOT_FOUND = { ok: false as const, status: 404, message: "옵션 상품을 찾을 수 없습니다.", messages: ["옵션 상품을 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/option-products", "layout");
  } catch (error) {
    console.error("옵션 상품 화면 갱신 실패", error);
  }
}

/** 화면에서 바로 저장하는 동작(상태 · 즐겨찾기)의 실패 - api 가 거절했으면 다른 관리자가 먼저 바꾼 것일 수 있어 지금 값을 다시 받는다 */
function failAndRefresh(failure: ActionFailure, what: string): ActionFailure {
  if (failure.expired) return failure;
  // status 가 없으면 api 가 불안정하다(5xx · 끊김) - 그때 다시 그리면 화면이 오류 화면으로 바뀌어 열린 팝업의 입력을 잃는다
  if (failure.status === undefined) return { ...failure, message: unsureMessage(what) };
  refresh();
  return failure;
}

/** 등록 - 이름이 겹치면 겹친 옵션(duplicate)을 함께 돌려준다 */
export async function createOptionProductAction(
  input: CreateOptionProductInput,
): Promise<({ ok: true } & CreateOptionProductResult) | (ActionFailure & { duplicate?: OptionProductDuplicate })> {
  try {
    const created = await createOptionProduct(input);
    refresh();
    return { ok: true, ...created };
  } catch (error) {
    const failure = actionFailure(error, "등록", FEATURE);
    // 즐겨찾기가 그새 다 찼다(409) - 팝업을 연 채 오른쪽 칸과 「n / 10」을 맞춘다
    if (failure.status === 409 && failure.code !== NAME_DUPLICATED) refresh();
    if (failure.code !== NAME_DUPLICATED || !(error instanceof ApiError)) return failure;
    return { ...failure, duplicate: (error.body as { duplicate?: OptionProductDuplicate }).duplicate };
  }
}

/** 수정 - 이름이 겹친 409 는 code 가 NAME_DUPLICATED 다. 다른 409 는 다른 관리자가 먼저 고친 것이다 */
export async function updateOptionProductAction(id: number, input: UpdateOptionProductInput): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await updateOptionProduct(id, input);
    refresh();
    return { ok: true };
  } catch (error) {
    return actionFailure(error, "저장", { ...FEATURE, optionProductId: id });
  }
}

export async function changeOptionProductActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await changeOptionProductActive(id, isActive);
    refresh();
    return { ok: true };
  } catch (error) {
    return failAndRefresh(actionFailure(error, "상태 변경", { ...FEATURE, optionProductId: id }), "상태 변경");
  }
}

export async function deleteOptionProductAction(id: number): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deleteOptionProduct(id);
    refresh();
    return { ok: true };
  } catch (error) {
    return actionFailure(error, "삭제", { ...FEATURE, optionProductId: id });
  }
}

/** 즐겨찾기 넣기 · 빼기. order 는 바뀐 즐겨찾기에서 이 옵션이 몇 번째인지다(이미 있던 것은 api 가 자리를 그대로 둔다). 빼면 0 */
export async function setFavoriteAction(id: number, isFavorite: boolean): Promise<ActionResult<{ order: number }>> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    const favorites = await setFavoriteOptionProduct(id, isFavorite);
    refresh();
    return { ok: true, order: favorites.findIndex((f) => f.optionProductId === id) + 1 };
  } catch (error) {
    return failAndRefresh(actionFailure(error, "즐겨찾기 저장", { ...FEATURE, optionProductId: id }), "즐겨찾기 저장");
  }
}

/** 즐겨찾기 순서 - 지금 즐겨찾기 전부의 ID. 그 사이 구성이 바뀌었으면 409 */
export async function reorderFavoritesAction(optionProductIds: number[]): Promise<ActionResult> {
  if (!Array.isArray(optionProductIds) || !optionProductIds.every(isValidId)) return NOT_FOUND;
  try {
    await reorderFavoriteOptionProducts(optionProductIds);
    refresh();
    return { ok: true };
  } catch (error) {
    return failAndRefresh(actionFailure(error, "순서 저장", FEATURE), "순서 저장");
  }
}
