"use server";

import { revalidatePath } from "next/cache";
import type { ActionFailure, ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
import {
  changeProductActive,
  createProduct,
  deleteProduct,
  deleteProductImage,
  putProductImage,
  updateProduct,
  updateProductStores,
  type SaveProductInput,
  type UpdateProductInput,
  type UpdateProductStoresInput,
} from "@/lib/products";

// 단위 상품 등록 · 수정 · 삭제 · 상태 · 대상 점포 · 목록 이미지. 메뉴 권한과 값 검사는 api 가 한다 - server action 은 공개 엔드포인트라 id 범위만 다시 본다.

const FEATURE = { feature: "단위 상품" };
const NOT_FOUND: ActionFailure = { ok: false, status: 404, message: "상품을 찾을 수 없습니다.", messages: ["상품을 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/products", "layout");
  } catch (error) {
    console.error("상품 화면 갱신 실패", error);
  }
}

/** 상품 하나에 하는 저장 - 성공하면 화면을 새로 받는다 */
async function save(id: number, what: string, work: () => Promise<unknown>): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await work();
    refresh();
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, what, { ...FEATURE, productId: id });
  }
}

/** 상세에서 바로 하는 저장 - 실패하면 지금 값을 다시 받는다 */
async function saveInPlace(id: number, what: string, work: () => Promise<void>): Promise<ActionResult> {
  const result = await save(id, what, work);
  return result.ok ? result : failAndRefresh(result, what, refresh);
}

export async function createProductAction(input: SaveProductInput): Promise<ActionResult<{ productId: number; updatedAt: string }>> {
  try {
    const { productId, updatedAt } = await createProduct(input);
    refresh();
    return { ok: true, productId, updatedAt };
  } catch (error) {
    return baseInfoFailure(error, "등록", FEATURE);
  }
}

export async function updateProductAction(id: number, input: UpdateProductInput): Promise<ActionResult<{ updatedAt: string }>> {
  // 이어서 이미지를 저장할 때 보낼 새 updatedAt 을 함께 돌려준다
  let updatedAt = input.updatedAt;
  const result = await save(id, "저장", async () => ({ updatedAt } = await updateProduct(id, input)));
  return result.ok ? { ok: true, updatedAt } : result;
}

export async function changeProductActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  return saveInPlace(id, "상태 변경", () => changeProductActive(id, isActive));
}

export async function updateProductStoresAction(id: number, input: UpdateProductStoresInput): Promise<ActionResult> {
  return save(id, "대상 점포 저장", () => updateProductStores(id, input));
}

/** 목록 이미지 올리기 - 브라우저가 FormData(`file`)로 보낸다(5MB 까지, next.config 의 서버 액션 본문 한도 6MB) */
export async function putProductImageAction(id: number, data: FormData, updatedAt: string): Promise<ActionResult> {
  const file = data instanceof FormData ? data.get("file") : null;
  if (!(file instanceof File) || file.size === 0) return { ok: false, status: 400, message: "이미지 파일을 골라 주세요.", messages: ["이미지 파일을 골라 주세요."] };
  return save(id, "목록 이미지 저장", () => putProductImage(id, file, updatedAt));
}

export async function deleteProductImageAction(id: number, updatedAt: string): Promise<ActionResult> {
  return save(id, "목록 이미지 삭제", () => deleteProductImage(id, updatedAt));
}

/** 삭제 - 화면은 새로 받지 않는다. 지운 상세가 다시 그려지면 찾을 수 없음이 되므로 부르는 쪽이 목록으로 옮긴다 */
export async function deleteProductAction(id: number): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deleteProduct(id);
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "삭제", { ...FEATURE, productId: id });
  }
}
