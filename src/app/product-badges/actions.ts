"use server";

import { revalidatePath } from "next/cache";
import { actionFailure, type ActionFailure, type ActionResult } from "@/lib/api";
import { isValidId, unsureMessage } from "@/lib/base-info-list";
import { changeProductBadgeActive, createProductBadge, deleteProductBadge, updateProductBadge, type CreateProductBadgeInput, type UpdateProductBadgeInput } from "@/lib/product-badges";

// 상품 뱃지 등록 · 수정 · 삭제 · 상태. 메뉴 권한과 값 검사(색판 · 명칭 중복)는 api 가 한다 - server action 은 공개 엔드포인트라 id 범위만 다시 본다.

const FEATURE = { feature: "상품 뱃지" };
const NOT_FOUND = { ok: false as const, status: 404, message: "상품 뱃지를 찾을 수 없습니다.", messages: ["상품 뱃지를 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/product-badges", "layout");
  } catch (error) {
    console.error("상품 뱃지 화면 갱신 실패", error);
  }
}

/** 목록에서 바로 저장하는 상태의 실패 - api 가 거절했으면 다른 관리자가 먼저 지운 것일 수 있어 지금 값을 다시 받는다 */
function failAndRefresh(failure: ActionFailure, what: string): ActionFailure {
  if (failure.expired) return failure;
  // status 가 없으면 api 가 불안정하다(5xx · 끊김) - 그때 다시 그리면 화면이 오류 화면으로 바뀌어 열린 팝업의 입력을 잃는다
  if (failure.status === undefined) return { ...failure, message: unsureMessage(what) };
  refresh();
  return failure;
}

export async function createProductBadgeAction(input: CreateProductBadgeInput): Promise<ActionResult> {
  try {
    await createProductBadge(input);
    refresh();
    return { ok: true };
  } catch (error) {
    return actionFailure(error, "등록", FEATURE);
  }
}

export async function updateProductBadgeAction(id: number, input: UpdateProductBadgeInput): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await updateProductBadge(id, input);
    refresh();
    return { ok: true };
  } catch (error) {
    return actionFailure(error, "저장", { ...FEATURE, productBadgeId: id });
  }
}

export async function changeProductBadgeActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await changeProductBadgeActive(id, isActive);
    refresh();
    return { ok: true };
  } catch (error) {
    return failAndRefresh(actionFailure(error, "상태 변경", { ...FEATURE, productBadgeId: id }), "상태 변경");
  }
}

export async function deleteProductBadgeAction(id: number): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deleteProductBadge(id);
    refresh();
    return { ok: true };
  } catch (error) {
    return actionFailure(error, "삭제", { ...FEATURE, productBadgeId: id });
  }
}
