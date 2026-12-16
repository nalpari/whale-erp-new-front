"use client";

import { ListError } from "@/components/base-info/list-error";

// 목록을 불러오지 못했을 때(api 가 꺼짐 등). api 가 거절한 것(400 · 403 · 404)은 page.tsx 가 문구로 보이고 여기 오지 않는다.
export default function OptionProductsError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title="옵션 상품 관리" subject="옵션 상품" {...props} />;
}
