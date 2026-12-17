"use client";

import type { CategoryTree } from "@/lib/categories";
import { CategoryEditor } from "./category-editor";
import { CategoryFrame } from "./category-parts";

/** 「표준 카테고리」 탭 - BP 마다 하나이고 이름 · 사용 여부 · 삭제가 없다(PL-23) */
export function StandardCategoriesView({ tree, listCount }: { tree: CategoryTree; listCount: number }) {
  return (
    <CategoryFrame tab="standard" listCount={listCount}>
      <CategoryEditor key={tree.categoryListId} tree={tree} />
    </CategoryFrame>
  );
}
