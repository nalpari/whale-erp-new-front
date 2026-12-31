"use server";

import { revalidatePath } from "next/cache";
import type { ActionFailure, ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
import { addProductsToList, changeProductListActive, copyProductList, createProductList, deleteProductList, renameProductList, setProductInList, updateProductListStores } from "@/lib/product-lists";
import { BULK_MAX } from "./product-list-limits";

// 상품 리스트 등록 · 복사 · 이름 · 상태 · 담은 상품 · 적용 점포 · 삭제. 메뉴 권한과 값 검사는 api 가 한다 - server action 은 공개 엔드포인트라 id 범위만 다시 본다.

const FEATURE = { feature: "상품 리스트" };
const NOT_FOUND: ActionFailure = { ok: false, status: 404, message: "상품 리스트를 찾을 수 없습니다.", messages: ["상품 리스트를 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/products", "layout");
  } catch (error) {
    console.error("상품 리스트 화면 갱신 실패", error);
  }
}

async function save(id: number, what: string, work: () => Promise<void>): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await work();
    refresh();
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, what, { ...FEATURE, productListId: id });
  }
}

/** 상세에서 바로 하는 저장 - 실패하면 지금 값을 다시 받는다 */
async function saveInPlace(id: number, what: string, work: () => Promise<void>): Promise<ActionResult> {
  const result = await save(id, what, work);
  return result.ok ? result : failAndRefresh(result, what, refresh);
}

export async function createProductListAction(name: string): Promise<ActionResult<{ productListId: number }>> {
  try {
    const productListId = await createProductList(name);
    refresh();
    return { ok: true, productListId };
  } catch (error) {
    return baseInfoFailure(error, "등록", FEATURE);
  }
}

/** 복사 - 새 리스트를 만들고 목록을 새로 받는다. 원본은 변경되지 않는다 */
export async function copyProductListAction(id: number, name: string, includeStores: boolean): Promise<ActionResult<{ productListId: number }>> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    const productListId = await copyProductList(id, { name, includeStores });
    refresh();
    return { ok: true, productListId };
  } catch (error) {
    return baseInfoFailure(error, "복사", { ...FEATURE, productListId: id });
  }
}

export async function renameProductListAction(id: number, name: string, updatedAt: string): Promise<ActionResult> {
  return save(id, "리스트명 저장", () => renameProductList(id, { name, updatedAt }));
}

export async function changeProductListActiveAction(id: number, isActive: boolean): Promise<ActionResult> {
  return saveInPlace(id, "상태 변경", () => changeProductListActive(id, isActive));
}

export async function setProductInListAction(id: number, productId: number, isIncluded: boolean, updatedAt: string): Promise<ActionResult> {
  if (!isValidId(productId)) return { ok: false, status: 404, message: "상품을 찾을 수 없습니다.", messages: ["상품을 찾을 수 없습니다."] };
  return saveInPlace(id, isIncluded ? "상품 넣기" : "상품 빼기", () => setProductInList(id, productId, isIncluded, updatedAt));
}

/**
 * 상품 일괄 추가(상품 일괄 검색 팝업) - POST /products/lists/:id/products 한 번. 이미 포함된 상품은 api 가 건너뛰고 그 수를 준다.
 * 없거나 다른 BP 의 상품이 섞였거나 리스트가 없어졌으면(404) · 그 사이 다른 관리자가 고쳤으면(409) 하나도 넣지 않는다 - 화면을 다시 받는다.
 */
export async function addProductsToListAction(id: number, productIds: number[], updatedAt: string): Promise<ActionResult<{ added: number; skipped: number }>> {
  if (!isValidId(id)) return NOT_FOUND;
  const ids = [...new Set(productIds)].filter(isValidId);
  if (!ids.length || ids.length > BULK_MAX) {
    const message = ids.length ? `한 번에 ${BULK_MAX}개까지 추가할 수 있습니다.` : "추가할 상품을 선택해 주세요.";
    return { ok: false, status: 400, message, messages: [message] };
  }
  try {
    const result = await addProductsToList(id, { productIds: ids, updatedAt });
    refresh();
    return { ok: true, added: result.addedCount, skipped: result.skippedCount };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "상품 추가", { ...FEATURE, productListId: id, count: ids.length }), "상품 추가", refresh);
  }
}

export async function updateProductListStoresAction(id: number, storeIds: number[], updatedAt: string): Promise<ActionResult> {
  return saveInPlace(id, "적용 점포 저장", () => updateProductListStores(id, { storeIds, updatedAt }));
}

/** 삭제 - 화면은 새로 받지 않는다. 지운 상세가 다시 그려지면 찾을 수 없음이 되므로 부르는 쪽이 목록으로 옮긴다 */
export async function deleteProductListAction(id: number): Promise<ActionResult> {
  if (!isValidId(id)) return NOT_FOUND;
  try {
    await deleteProductList(id);
    return { ok: true };
  } catch (error) {
    return baseInfoFailure(error, "삭제", { ...FEATURE, productListId: id });
  }
}
