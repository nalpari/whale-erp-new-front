"use client";

import { ListError } from "@/components/base-info/list-error";

// 점포 상품 관리 화면이 받지 못한 오류. api 의 거절(권한 · BP 없음)은 화면이 문구로 보인다.
export default function StoreProductsError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title="점포 상품 관리" subject="점포 상품" what="점포 상품 정보를" {...props} />;
}
