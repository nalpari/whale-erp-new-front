"use client";

import { useState } from "react";
import { Button, Checkbox, DataTable, FilterPanel, FilterSection, GuideNote, PageBar, SearchField, useAction, useToast, type Column } from "@/components/common";
import { ListBody, RowActive, StatusSection, unknownResult, useDialog, useListNavigation } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import { isChecked, KEYWORD_MAX, keywordOf, withChecked } from "@/lib/base-info-list";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import type { ProductBadgeItem } from "@/lib/product-badges";
import { changeProductBadgeActiveAction } from "./actions";
import { BadgePill } from "./badge-pill";
import { ProductBadgeDialog } from "./product-badge-dialog";
import { BADGE_CLASSES, DEFAULT_QUERY, productBadgesHref, type ProductBadgesQuery } from "./product-badges-query";

/** 왼쪽 필터 · 표. 등록 · 수정은 같은 팝업이고 명칭(뱃지)을 누르면 수정이 열린다. 버튼은 이 메뉴의 권한대로 보인다 */
export function ProductBadgesView({ query, items, total, badgeClasses, empty }: { query: ProductBadgesQuery; items: ProductBadgeItem[]; total: number; badgeClasses: EnumValue[]; empty: string }) {
  const can = usePagePermission();
  const toast = useToast();
  const { current, navigate } = useListNavigation(query, productBadgesHref);
  const [resets, setResets] = useState(0);
  // 0 이면 등록
  const dialog = useDialog<number>();
  const changeActive = useAction(changeProductBadgeActiveAction, { overlay: false });
  const filter = (next: Partial<ProductBadgesQuery>) => navigate({ ...current, ...next, page: 1 });

  const saveActive = async (item: ProductBadgeItem, isActive: boolean) => {
    const result = await changeActive(item.productBadgeId, isActive).catch(unknownResult("상태 변경"));
    if (!result.ok) return toast(result.message);
    toast(`「${item.name}」 뱃지를 ${isActive ? "활성으로 바꿨습니다." : "비활성으로 바꿨습니다. 상품 등록에서 새로 고를 수 없습니다."}`);
  };

  const columns: Column<ProductBadgeItem>[] = [
    { header: "분류", width: "w-[110px]", cell: (item) => labelOf(badgeClasses, item.badgeClass) },
    {
      header: "명칭",
      align: "left",
      cell: (item) => (
        <button type="button" aria-label={`${item.name} ${can.update ? "수정" : "상세"}`} onClick={() => dialog.show(item.productBadgeId)} className="block max-w-full transition-opacity duration-150 hover:opacity-80">
          <BadgePill name={item.name} color={item.color} />
        </button>
      ),
    },
    {
      header: "색상",
      width: "w-[150px]",
      cell: (item) => (
        <span className="inline-flex items-center gap-[6px]">
          <span aria-hidden="true" className="size-[14px] rounded-[2px] border border-erp-button-line" style={{ background: item.color }} />
          <span className="font-mono text-[13px]">{item.color}</span>
        </span>
      ),
    },
    {
      header: "상태",
      width: "w-[140px]",
      cell: (item) => <RowActive name={item.name} isActive={item.isActive} disabled={!can.update} onSave={(next) => saveActive(item, next)} />,
    },
    { header: "최종수정", width: "w-[130px]", cell: (item) => formatDate(item.updatedAt) },
  ];

  return (
    <>
      <PageBar title="상품 뱃지 관리">{can.create && <Button onClick={() => dialog.show(0)}>등록</Button>}</PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <FilterPanel
          applied={productBadgesHref({ ...current, page: 1 }) !== productBadgesHref({ ...DEFAULT_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_QUERY, pageSize: current.pageSize });
          }}
        >
          <FilterSection label="명칭" tight>
            <SearchField
              key={`${current.keyword}-${resets}`}
              defaultValue={current.keyword}
              placeholder="명칭으로 찾기"
              aria-label="명칭"
              maxLength={KEYWORD_MAX}
              onSearch={(value) => filter({ keyword: keywordOf(value) })}
              onClear={() => filter({ keyword: "" })}
            />
          </FilterSection>
          <FilterSection label="분류">
            {BADGE_CLASSES.map((c) => (
              <Checkbox
                key={c}
                label={labelOf(badgeClasses, c)}
                checked={isChecked(current.badgeClass, c)}
                onChange={(e) => filter({ badgeClass: withChecked(BADGE_CLASSES, current.badgeClass, c, e.target.checked) })}
              />
            ))}
          </FilterSection>
          <StatusSection status={current.status} onChange={(status) => filter({ status })} last />
        </FilterPanel>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
          <GuideNote>등록한 활성 뱃지는 상품 등록 · 수정의 「뱃지 표시」에서 고르고, 고른 색으로 보입니다.</GuideNote>
          <ListBody query={current} total={total} navigate={navigate}>
            <DataTable columns={columns} rows={items} rowKey={(item) => item.productBadgeId} empty={empty} scroll fillEmpty minWidth="min-w-[690px]" />
          </ListBody>
        </main>
      </div>

      {dialog.target !== null && (
        <ProductBadgeDialog
          key={dialog.key}
          open={dialog.open}
          productBadgeId={dialog.target}
          badgeClasses={badgeClasses}
          canUpdate={can.update}
          canDelete={can.delete}
          onClose={dialog.hide}
        />
      )}
    </>
  );
}
