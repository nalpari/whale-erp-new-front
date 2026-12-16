import { actionFailure, ApiError, type ActionFailure } from "@/lib/api";

/**
 * 상품 · 상품 리스트 서버 액션의 실패 결과. 공통 actionFailure 는 5xx 를 모두 「결과 모름」으로 바꾸는데, 이 api 의 503 은 저장하지 않은 것이
 * 확실하다(저장이 몰려 되돌렸거나 이미지 저장소를 쓰지 못함) - 상태와 api 문구를 그대로 돌려준다.
 */
export function saveFailure(error: unknown, what: string, log: Parameters<typeof actionFailure>[2]): ActionFailure {
  const failure = actionFailure(error, what, log);
  return error instanceof ApiError && error.status === 503 ? { ...failure, status: 503, message: error.message, messages: error.messages } : failure;
}
