"use client";

import { ListError } from "@/components/base-info/list-error";

// 목록을 불러오지 못했을 때(api 가 꺼짐 · api 에 경로가 아직 없음 404 · 쿼리 검증 400 등). 그 밖의 api 거절(400 · 403 · 404)은 page.tsx 가 문구로 보인다(deniedMessageOf).
export default function OptionProductsError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title="옵션 상품 관리" subject="옵션 상품" {...props} />;
}
