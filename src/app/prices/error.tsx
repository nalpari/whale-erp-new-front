"use client";

import { ListError } from "@/components/base-info/list-error";

// 가격 정보 관리 화면(목록 · 이력 · 등록 · 상세)이 받지 못한 오류. api 의 거절(400 · 403 · BP 없음 404)은 각 화면이 문구로, 없는 가격 리스트는 찾을 수 없음 화면으로 보인다.
export default function PricesError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title="가격 정보 관리" subject="가격 정보" what="가격 정보를" {...props} />;
}
