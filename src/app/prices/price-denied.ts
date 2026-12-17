import { notFound } from "next/navigation";
import { ApiError, deniedMessageOf } from "@/lib/api";
import { isGoneMessage } from "./prices-query";

/** 상세 · 등록 화면의 거절 - 없는 가격 리스트(404)는 찾을 수 없음 화면, 그 밖의 거절(권한 · BP)은 문구, 나머지는 오류 화면 */
export function priceDenied(error: unknown): { denied: string } {
  if (error instanceof ApiError && error.status === 404 && isGoneMessage(error.message)) notFound();
  const denied = deniedMessageOf(error);
  if (denied === null) throw error;
  return { denied };
}
