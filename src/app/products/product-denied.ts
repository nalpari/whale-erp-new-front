import { notFound } from "next/navigation";
import { ApiError, deniedMessageOf } from "@/lib/api";
import { isGoneMessage } from "./products-query";

/**
 * 상세 · 수정의 조회 실패. 없거나 볼 수 없는 것은 찾을 수 없음 화면, 그 밖의 api 거절(BP 를 고르지 않음 400 · 403)은 그 문장({ denied }).
 * 나머지는 그대로 던져 error.tsx 가 받는다.
 */
export function productDenied(error: unknown): { denied: string } {
  const denied = deniedMessageOf(error);
  if (denied === null) throw error;
  if (error instanceof ApiError && error.status === 404 && isGoneMessage(denied)) notFound();
  return { denied };
}
