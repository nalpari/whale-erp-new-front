import { actionFailure, ApiError, type ActionFailure } from "@/lib/api";
import { isApiSendRefusal } from "@/lib/api-error";
import { unsureMessage } from "@/lib/base-info-list";

// 기초정보관리(상품 · 상품 리스트 · 카테고리 · 옵션 상품 · 상품 뱃지) 서버 액션의 실패 결과

/**
 * 공통 actionFailure 는 5xx 를 모두 「결과 모름」으로 바꾸는데, 기초정보 api 가 직접 답한 503 은 저장하지 않은 것이 확실하다(저장이 몰려
 * 되돌렸거나 이미지 저장소를 쓰지 못함) - 상태와 api 문구를 그대로 돌려준다. 프록시 · 로드밸런서의 503 은 api 에 닿았는지 몰라 결과 모름이다.
 */
export function baseInfoFailure(error: unknown, what: string, log: Parameters<typeof actionFailure>[2]): ActionFailure {
  const refused = error instanceof ApiError && isApiSendRefusal(error.status, error.body);
  const failure = actionFailure(error, what, log, { definite: refused });
  return refused ? { ...failure, status: 503, message: error.message, messages: error.messages } : failure;
}

/** 화면에서 바로 저장하는 동작(상태 · 즐겨찾기 · 담은 상품 · 적용 점포)의 실패 - api 가 거절했으면 다른 관리자가 먼저 바꾼 것일 수 있어 지금 값을 다시 받는다 */
export function failAndRefresh(failure: ActionFailure, what: string, refresh: () => void): ActionFailure {
  if (failure.expired) return failure;
  // status 가 없으면 api 가 불안정하고(5xx · 끊김) 503 이면 바쁘다 - 그때 다시 그리면 화면이 오류 화면으로 바뀌어 열린 팝업의 입력을 잃는다
  if (failure.status === undefined) return { ...failure, message: unsureMessage(what) };
  if (failure.status !== 503) refresh();
  return failure;
}
