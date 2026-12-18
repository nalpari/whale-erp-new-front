"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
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

export async function createProductBadgeAction(input: CreateProductBadgeInput): Promise<ActionResult> {
  try {
    await createProductBadge(input);
    refresh();
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "등록", FEATURE);
  }
}

export async function updateProductBadgeAction(id: number, input: UpdateProductBadgeInput): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await updateProductBadge(id, input);
    refresh();
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "저장", { ...FEATURE, productBadgeId: id });
  }
}

export async function changeProductBadgeActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await changeProductBadgeActive(id, isActive);
    refresh();
    return { ok: true };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "상태 변경", { ...FEATURE, productBadgeId: id }), "상태 변경", refresh);
  }
}

export async function deleteProductBadgeAction(id: number): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deleteProductBadge(id);
    refresh();
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "삭제", { ...FEATURE, productBadgeId: id });
  }
}
