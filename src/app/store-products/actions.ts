"use server";

import { revalidatePath } from "next/cache";
import { getEnum, type ActionFailure, type ActionResult } from "@/lib/api";
import { baseInfoFailure, failAndRefresh } from "@/lib/base-info-failure";
import { isValidId } from "@/lib/base-info-list";
import type { EnumValue } from "@/lib/enums";
import { historyPageSizeOf } from "@/lib/history-paging";
import {
  copyStoreApply,
  getScheduleProducts,
  getStoreScheduleHistories,
  saveStoreApply,
  saveStoreCategories,
  saveStoreProductSettings,
  type CopyStoreApplyInput,
  type CopyStoreApplyResult,
  type SaveStoreApplyInput,
  type SaveStoreCategoriesInput,
  type SaveStoreProductSettingsInput,
  type ScheduleProducts,
  type StoreScheduleHistories,
} from "@/lib/store-products";

// 점포 상품 관리의 조회 · 저장. 권한 · 값 검사는 api 가 한다 — server action 은 공개 엔드포인트라 경로에 싣는 id 범위만 다시 본다.

const FEATURE = { feature: "점포 상품" };
const NOT_FOUND: ActionFailure = { ok: false, status: 404, message: "점포를 찾을 수 없습니다.", messages: ["점포를 찾을 수 없습니다."] };

/** 화면을 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/store-products", "layout");
  } catch (error) {
    console.error("점포 상품 화면 갱신 실패", error);
  }
}

/** 점포 적용 저장 — 성공하면 화면(탭 선택칸 · 상품 줄 가격)을 새로 받는다 */
export async function saveStoreApplyAction(storeId: number, input: SaveStoreApplyInput): Promise<ActionResult<{ updatedAt: string }>> {
  if (!isValidId(storeId)) return NOT_FOUND;
  try {
    const saved = await saveStoreApply(storeId, input);
    refresh();
    return { ok: true, ...saved };
  } catch (error) {
    return baseInfoFailure(error, "상품 리스트 일정 저장", { ...FEATURE, storeId });
  }
}

/** 품절 · 판매 채널 — 화면이 줄을 다시 받는다. api 가 거절하면 지금 값을 다시 받는다 */
export async function saveStoreProductSettingsAction(storeId: number, input: SaveStoreProductSettingsInput): Promise<ActionResult> {
  if (!isValidId(storeId)) return NOT_FOUND;
  try {
    await saveStoreProductSettings(storeId, input);
    return { ok: true };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "판매 설정 저장", { ...FEATURE, storeId }), "판매 설정 저장", refresh);
  }
}

export async function saveStoreCategoriesAction(storeId: number, input: SaveStoreCategoriesInput): Promise<ActionResult> {
  if (!isValidId(storeId)) return NOT_FOUND;
  try {
    await saveStoreCategories(storeId, input);
    return { ok: true };
  } catch (error) {
    return failAndRefresh(baseInfoFailure(error, "분류 사용 저장", { ...FEATURE, storeId }), "분류 사용 저장", refresh);
  }
}

/** 다른 점포에 복사 — 대상 점포의 화면도 바뀌므로 새로 받는다 */
export async function copyStoreApplyAction(storeId: number, input: CopyStoreApplyInput): Promise<ActionResult<CopyStoreApplyResult>> {
  if (!isValidId(storeId)) return NOT_FOUND;
  try {
    const copied = await copyStoreApply(storeId, input);
    refresh();
    return { ok: true, ...copied };
  } catch (error) {
    return baseInfoFailure(error, "복사", { ...FEATURE, storeId });
  }
}

/** [상품 보기] 팝업 — 저장된 일정 줄 하나의 상품과 적용 가격 · 프로모션 가격. scheduleId 가 null 이면 오늘의 기본 줄 */
export async function getScheduleProductsAction(storeId: number, scheduleId: number | null): Promise<ActionResult<ScheduleProducts & { services: EnumValue[]; listRoles: EnumValue[] }>> {
  if (!isValidId(storeId) || (scheduleId !== null && !isValidId(scheduleId))) return NOT_FOUND;
  try {
    const [products, services, listRoles] = await Promise.all([getScheduleProducts(storeId, scheduleId), getEnum("SalesService"), getEnum("ProductListRole")]);
    return { ok: true, ...products, services, listRoles };
  } catch (error) {
    return baseInfoFailure(error, "일정 상품 조회", { ...FEATURE, storeId, scheduleId });
  }
}

/** 일정 변경 이력 팝업 — 열 때 · 리스트 · 쪽을 바꿀 때 받는다 */
export async function getStoreScheduleHistoriesAction(
  storeId: number,
  productListId: number | null,
  page: number,
  pageSize: number,
): Promise<ActionResult<StoreScheduleHistories & { changeTypes: EnumValue[]; listRoles: EnumValue[] }>> {
  if (!isValidId(storeId) || (productListId !== null && !isValidId(productListId))) return NOT_FOUND;
  try {
    // 구분(등록 · 수정 · 삭제) · 일정(기본 · 기간) 한글은 api enum 이 출처다 — 화면에 대응표를 두지 않는다(naming 「화면 문구」)
    const [histories, changeTypes, listRoles] = await Promise.all([
      getStoreScheduleHistories(storeId, productListId, Number.isInteger(page) && page >= 1 ? page : 1, historyPageSizeOf(pageSize)),
      getEnum("ProductListScheduleChangeType"),
      getEnum("ProductListRole"),
    ]);
    return { ok: true, ...histories, changeTypes, listRoles };
  } catch (error) {
    return baseInfoFailure(error, "일정 변경 이력 조회", { ...FEATURE, storeId });
  }
}
