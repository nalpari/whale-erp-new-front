"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Blocked, NoticeBand, Tag, Toggle, useAction, useToast } from "@/components/common";
import type { StoreCategories } from "@/lib/store-products";
import { saveStoreCategoriesAction } from "./actions";
import { ListPick } from "./products-tab";
import { unknownResult } from "./apply-model";

// 카테고리 분류 탭(데모 catsPanel) — 고른 상품 리스트의 분류와 이 점포의 사용 여부. 바꾸면 바로 저장하고 다시 받는다(가맹도 된다, 폐점은 막힘).
export function CategoriesTab({
  storeId,
  canWrite,
  lists,
  categories,
  onPickList,
}: {
  storeId: number;
  canWrite: boolean;
  lists: { productListId: number; label: string }[];
  categories: StoreCategories;
  onPickList: (productListId: number) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  // 삭제된 상품 리스트 · 카테고리 리스트는 지난 일자의 분류를 조회만 한다(저장 400, 2026-12-30 api)
  const readOnly = categories.isProductListDeleted
    ? "삭제된 상품 리스트라 조회만 할 수 있습니다."
    : categories.isCategoryListDeleted
      ? "삭제된 카테고리 리스트라 조회만 할 수 있습니다."
      : undefined;
  const save = useAction(saveStoreCategoriesAction, { overlay: false });
  const [saving, setSaving] = useState(false);
  // 다시 받는 동안에도 막는다 — 같은 값을 한 번 더 보내지 않게
  const [refreshing, startRefresh] = useTransition();
  const busy = saving || refreshing;
  const { items, productListId } = categories;
  const isUsed = categories.isCategoryUsed !== false;

  const submit = async (input: { isCategoryUsed?: boolean; categories?: { categoryId: number; isUsed: boolean }[] }, done: string) => {
    setSaving(true);
    const result = await save(storeId, { productListId, ...input }).catch(unknownResult("저장"));
    setSaving(false);
    if (!result.ok) {
      if (result.status === undefined) startRefresh(() => router.refresh());
      toast(result.message);
      return false;
    }
    toast(done);
    startRefresh(() => router.refresh());
    return true;
  };

  if (items.length === 0)
    return (
      <div className="flex flex-col gap-[12px]">
        <ListPick lists={lists} value={productListId} onPick={onPickList} readOnly={readOnly} />
        <div className="flex min-h-[220px] items-center justify-center rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">이 점포에 적용된 카테고리가 없습니다.</div>
      </div>
    );

  const usedOf = new Map(items.map((c) => [c.categoryId, c.isUsed]));
  return (
    <div className="flex flex-col gap-[12px]">
      <ListPick lists={lists} value={productListId} onPick={onPickList} readOnly={readOnly} />
      <div className="flex min-h-[34px] items-center gap-[10px] text-[14px]">
        <span className="font-medium text-erp-label">카테고리 리스트</span>
        <b className="font-semibold text-erp-ink">{categories.isCategoryListDeleted ? `${categories.categoryListName}(삭제)` : categories.categoryListName}</b>
        {/* 표준 카테고리는 끌 수 없어 스위치를 두지 않는다(isCategoryUsed null) */}
        {categories.isCategoryUsed !== null && (
          <span className="ml-auto">
            <Toggle label="카테고리 사용" checked={isUsed} disabled={!canWrite || busy} onChange={(e) => void submit({ isCategoryUsed: e.target.checked }, "카테고리 사용을 변경했습니다.")} />
          </span>
        )}
      </div>
      {!isUsed && <NoticeBand tone="info" title="카테고리 사용이 해제 상태입니다. 이 상품 리스트의 상품은 분류 없이 보입니다." />}
      <div className={`transition-opacity duration-150 ${isUsed ? "" : "opacity-40"}`}>
        <table className="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]">
          <thead>
            <tr className="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg text-erp-sub">
              <th className="text-center font-medium">분류</th>
              <th className="w-[160px] text-center font-medium">배정 상품</th>
              <th className="w-[160px] text-center font-medium">이 점포에서 사용</th>
            </tr>
          </thead>
          <tbody className="text-erp-ink">
            {items.map((c) => {
              const isChild = c.depth === 2;
              // 상위 분류가 미사용이면 하위 줄에 회색 바탕만 깐다 — 하위 스위치 값 · 동작은 그대로다
              const parentOff = isChild && c.parentCategoryId !== null && usedOf.get(c.parentCategoryId) === false;
              return (
                <tr key={c.categoryId} className={`h-[46px] border-b border-erp-thead-line ${parentOff ? "bg-erp-thead-bg" : ""}`}>
                  <td className="px-[16px] text-left">
                    {isChild ? (
                      <span className="flex items-center gap-[6px] pl-[20px]">
                        <span className="text-erp-label">└</span>
                        {c.name}
                        {!c.isHqActive && <Tag>본사 미사용</Tag>}
                      </span>
                    ) : (
                      <span className="flex items-center gap-[6px] font-semibold">
                        {c.name}
                        {!c.isHqActive && <Tag>본사 미사용</Tag>}
                      </span>
                    )}
                  </td>
                  <td className="text-center">{c.productCount === null ? <span className="text-erp-muted">-</span> : `${c.productCount}개`}</td>
                  <td className="text-center">
                    <Blocked floating reason={c.isHqActive ? undefined : "본사에서 미사용으로 설정한 분류입니다."}>
                      <Toggle
                        label={<span className="sr-only">{c.name} 이 점포에서 사용</span>}
                        checked={c.isUsed}
                        disabled={!canWrite || busy || !c.isHqActive}
                        onChange={(e) => void submit({ categories: [{ categoryId: c.categoryId, isUsed: e.target.checked }] }, "분류 사용을 변경했습니다.")}
                      />
                    </Blocked>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
