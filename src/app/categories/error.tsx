"use client";

import { ListError } from "@/components/base-info/list-error";
import { TITLE } from "./category-model";

// 카테고리 화면이 받지 못한 오류. api 의 거절(400 · 403 · BP 없음 404)은 각 화면이 문구로 보인다.
export default function CategoriesError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ListError title={TITLE} subject="카테고리" what="카테고리를" {...props} />;
}
