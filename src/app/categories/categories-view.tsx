"use client";

import { Button } from "@/components/common";
import { useDialog } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import type { CategoryTree } from "@/lib/categories";
import { CategoryEditor } from "./category-editor";
import { CategoryFrame } from "./category-parts";
import { CategoryListDialog } from "./lists/category-list-dialog";

/**
 * 「표준 카테고리」 탭 - BP 마다 하나이고 이름 · 사용 여부 · 삭제가 없다(PL-23).
 * [표준 카테고리 복사]는 카테고리 리스트 복사와 같은 팝업으로 새 카테고리 리스트를 만든다(2026-12-30 api 요청). 분류가 없으면 복사할 것이 없어 버튼을 두지 않는다 - 빈 리스트는 [카테고리 리스트 등록]으로 만든다. listNames 는 쓰고 있는 리스트명
 */
export function StandardCategoriesView({ tree, listCount, listNames }: { tree: CategoryTree; listCount: number; listNames: string[] }) {
  const can = usePagePermission();
  const dialog = useDialog<{ source: CategoryTree }>();
  const copy = can.create && tree.categories.length > 0 && (
    <Button variant="soft" onClick={() => dialog.show({ source: tree })}>
      표준 카테고리 복사
    </Button>
  );
  return (
    <>
      <CategoryFrame tab="standard" listCount={listCount} actions={copy}>
        <CategoryEditor key={tree.categoryListId} tree={tree} />
      </CategoryFrame>
      {dialog.target && <CategoryListDialog key={dialog.key} source={dialog.target.source} standard taken={listNames} open={dialog.open} onClose={dialog.hide} />}
    </>
  );
}
