"use client";

import { ListError } from "@/components/base-info/list-error";

// 상품 화면(목록 · 상세 · 등록 · 수정 · 상품 리스트)이 받지 못한 오류. api 의 거절(400 · 403 · BP 없음 404)은 각 화면이 문구로, 없는 상품 · 리스트는 찾을 수 없음 화면으로 보인다.
export default function ProductsError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title="상품 정보 관리" subject="상품 정보" what="상품 정보를" {...props} />;
}
