// 점포가 쓰는 기초정보 리스트(상품 · 카테고리 · 가격)의 끄기 · 삭제와 상품 리스트 적용 점포 빼기(2026-12-24) 막기 판정과 문구(2026-12-22 사용자 지정). next/* · react 를 import 하지 않는다 — node --test 가 이 파일을 직접 읽는다.
// 상세 응답의 inUseStores 가 있으면 확인창 대신 「쓰는 점포」 팝업(components/base-info/in-use-stores.tsx)을 띄우고, 화면을 연 뒤 점포가 붙은 것은 api 가 409 LIST_IN_USE_BY_STORES(stores)로 다시 막는다.
// 적용 점포 빼기는 상세 응답에 막힐 점포가 없어 저장할 때 409 로만 막는다.
import { LIST_IN_USE_BY_STORES, type ActionResult, type InUseStore } from "./action-failure.ts";

/** 막힌 리스트 - 상품 리스트 · 카테고리 리스트 · 가격 리스트 */
export type InUseSubject = "product" | "category" | "price";
/** 리스트마다 막는 동작 - 끄기(상품 리스트 비활성 · 카테고리 리스트 미사용) · 삭제 · 적용 점포 빼기(상품 리스트만, 2026-12-24). 가격 리스트는 끄기가 없다 */
export type InUseActions = { product: "off" | "delete" | "remove"; category: "off" | "delete"; price: "delete" };
export type InUseAction = InUseActions[InUseSubject];

/** 팝업에 그릴 것 - 문구와 막은 점포(쓰는 점포 · 판매 중인 점포). note 는 문구 아래 덧붙이는 한 줄(막힌 점포를 알 수 없어 선택을 되돌렸을 때) */
export type InUseBlock = { action: InUseAction; subject: InUseSubject; message: string; stores: InUseStore[]; note?: string };

export const SUBJECT_NAME: Record<InUseSubject, string> = { product: "상품 리스트", category: "카테고리 리스트", price: "가격 리스트" };
/** 점포가 어떻게 쓰는 리스트인지 - api 409 문구와 같다. 상품 · 카테고리 리스트는 점포 상품 관리의 끝나지 않은 기본 · 기간 줄이 고른 것만 센다(2026-12-30) */
const USED_AS: Record<InUseSubject, string> = {
  product: "점포 상품 관리에서 쓰는 상품 리스트",
  category: "점포 상품 관리에서 쓰는 상품 리스트의 카테고리 리스트",
  price: "쓰는 가격 리스트",
};
/** 무엇을 먼저 해야 풀리는지 - api 409 문구와 같다 */
const NEXT_STEP: Record<InUseSubject, string> = {
  product: "점포 상품 관리에서 그 점포의 상품 리스트 선택을 먼저 바꿔 주세요.",
  category: "점포 상품 관리에서 그 점포의 상품 리스트 선택을 먼저 바꿔 주세요.",
  price: "점포의 가격 리스트 선택을 먼저 바꿔 주세요.",
};
/** 끄기의 이름 - 상품 리스트는 비활성, 카테고리 리스트는 미사용 */
const offWord = (subject: InUseSubject) => (subject === "category" ? "미사용" : "비활성");

/** 팝업 제목 - 확인창 제목(「상품 리스트 비활성 변경」)과 같은 모양에 「불가」. 적용 점포 빼기는 「적용 점포 빼기 불가」 */
export function inUseTitle<S extends InUseSubject>(subject: S, action: InUseActions[S]): string {
  if (action === "remove") return "적용 점포 빼기 불가";
  return `${SUBJECT_NAME[subject]} ${action === "delete" ? "삭제" : `${offWord(subject)} 변경`} 불가`;
}

/** api 409 와 같은 문구 - 「점포 N곳이 점포 상품 관리에서 쓰는 상품 리스트라 삭제할 수 없습니다. 점포 상품 관리에서 그 점포의 상품 리스트 선택을 먼저 바꿔 주세요.」. 점포 수를 모르면(0) 「점포가 쓰는 …」. 적용 점포 빼기는 「점포 N곳이 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. …」 */
export function inUseMessage<S extends InUseSubject>(subject: S, action: InUseActions[S], count: number): string {
  if (action === "remove") return `${count > 0 ? `점포 ${count}곳이` : "점포가"} 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.`;
  const verb = action === "delete" ? "삭제할 수 없습니다" : `${offWord(subject)}으로 바꿀 수 없습니다`;
  return `${count > 0 ? `점포 ${count}곳이` : "점포가"} ${USED_AS[subject]}라 ${verb}. ${NEXT_STEP[subject]}`;
}

/** 팝업 점포 표 위 이름 - 적용 점포 빼기는 막힌 점포가 이 리스트로 판매 중인 점포다 */
export function inUseStoresLabel(action: InUseAction, count: number): string {
  return `${action === "remove" ? "판매 중인 점포" : "쓰는 점포"} ${count.toLocaleString("ko-KR")}곳`;
}

/**
 * 적용 점포 빼기가 막힌 뒤 선택 - 막힌 점포 중 저장 전(saved)에 있고 지금 선택(current)에 없는 것을 다시 넣는다.
 * 순서는 저장 전 순서를 따르고, 저장 전에 없던 점포(이번에 새로 선택한 점포 - 저장하려던 것과 저장을 기다리는 동안 선택한 것)는 그 앞에 유지한다. 다시 넣을 것이 없으면 current 를 그대로 돌려준다
 */
export function restoreBlocked<T extends { storeId: number }>(current: T[], saved: T[], blocked: { storeId: number }[]): T[] {
  const has = (list: { storeId: number }[], id: number) => list.some((s) => s.storeId === id);
  if (!saved.some((s) => has(blocked, s.storeId) && !has(current, s.storeId))) return current;
  const added = current.filter((s) => !has(saved, s.storeId));
  return [...added, ...saved.filter((s) => has(current, s.storeId) || has(blocked, s.storeId))];
}

/** 상세 응답의 쓰는 점포로 미리 막는다 - 없으면 null(막지 않는다). 칸이 없는 옛 api 응답도 막지 않고 서버 판정에 맡긴다 */
export function inUseBlockOf<S extends InUseSubject>(subject: S, action: InUseActions[S], stores: InUseStore[] | undefined): InUseBlock | null {
  return stores?.length ? { subject, action, message: inUseMessage(subject, action, stores.length), stores } : null;
}

/** 저장 전 끄기 막기 - 켜져 있던 리스트를 끌 때만 막는다. 켜기 · 꺼진 채 저장 · 켜진 채 이름만 바꾸기는 막지 않는다 */
export function inUseOffBlockOf(subject: "product" | "category", wasActive: boolean, willBeActive: boolean, stores: InUseStore[] | undefined): InUseBlock | null {
  return wasActive && !willBeActive ? inUseBlockOf(subject, "off", stores) : null;
}

/** 저장 결과가 쓰는 점포 409 인가 - 그렇다면 api 문구와 점포로 팝업을 그린다. code 없는 409(동시 수정 · 이름 중복)는 null */
export function inUseConflictOf<S extends InUseSubject>(subject: S, action: InUseActions[S], result: ActionResult<object>): InUseBlock | null {
  if (result.ok || result.code !== LIST_IN_USE_BY_STORES) return null;
  const stores = result.stores ?? [];
  return { subject, action, message: result.message || inUseMessage(subject, action, stores.length), stores };
}
