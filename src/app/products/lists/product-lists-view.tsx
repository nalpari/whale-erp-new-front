"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, DataTable, FilterPanel, FilterSection, PageBar, SearchField, type Column } from "@/components/common";
import { ListBody, StatusSection, useDialog, useListNavigation } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import { DEFAULT_BASE_INFO_QUERY, KEYWORD_MAX, keywordOf, type BaseInfoListQuery } from "@/lib/base-info-list";
import { formatDate } from "@/lib/format";
import type { ProductListItem } from "@/lib/product-lists";
import type { ProductTabCounts } from "@/lib/products";
import { ActiveBadge, Nil, ProductTabs, TITLE, useBpPath } from "../product-parts";
import { productListsHref, withBack } from "../products-query";
import { ListNameDialog } from "./list-name-dialog";

const priceListText = (item: ProductListItem) =>
  [item.generalPriceListCount && `일반 ${item.generalPriceListCount}`, item.promotionPriceListCount && `프로모션 ${item.promotionPriceListCount}`].filter(Boolean).join(" · ");

/** 상품 리스트 목록. 등록은 이름만 받아 비활성으로 만들고 그 상세로 간다 */
export function ProductListsView({ query, items, total, counts, empty }: { query: BaseInfoListQuery; items: ProductListItem[]; total: number; counts: ProductTabCounts; empty: string }) {
  const can = usePagePermission();
  const at = useBpPath();
  const dialog = useDialog<true>();
  const { current, navigate } = useListNavigation(query, productListsHref);
  const [resets, setResets] = useState(0);
  const filter = (next: Partial<BaseInfoListQuery>) => navigate({ ...current, ...next, page: 1 });
  const here = productListsHref(query);

  const columns: Column<ProductListItem>[] = [
    { header: "순번", width: "w-[60px]", cell: (item) => total - (query.page - 1) * query.pageSize - items.indexOf(item) },
    {
      header: "리스트명",
      width: "w-[230px]",
      align: "left",
      cell: (item) => (
        <Link href={at(withBack(`/products/lists/${item.productListId}`, here))} className="block truncate text-erp-link hover:underline">
          {item.name}
        </Link>
      ),
    },
    { header: "상태", width: "w-[80px]", cell: (item) => <ActiveBadge isActive={item.isActive} /> },
    { header: "상품 수", width: "w-[80px]", cell: (item) => item.productCount.toLocaleString("ko-KR") },
    { header: "카테고리 리스트", width: "w-[150px]", cell: (item) => item.categoryList?.name ?? <Nil /> },
    { header: "가격 리스트", width: "w-[160px]", cell: (item) => priceListText(item) || <Nil /> },
    { header: "적용 점포 수", width: "w-[100px]", cell: (item) => item.storeCount.toLocaleString("ko-KR") },
    { header: "최종수정", width: "w-[190px]", cell: (item) => `${formatDate(item.updatedAt)}${item.updatedByName ? ` · ${item.updatedByName}` : ""}` },
  ];

  return (
    <>
      <PageBar title={TITLE}>{can.create && <Button onClick={() => dialog.show(true)}>상품 리스트 등록</Button>}</PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <FilterPanel
          applied={productListsHref({ ...current, page: 1 }) !== productListsHref({ ...DEFAULT_BASE_INFO_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_BASE_INFO_QUERY, pageSize: current.pageSize });
          }}
        >
          <FilterSection label="리스트명" tight>
            <SearchField
              key={`${current.keyword}-${resets}`}
              defaultValue={current.keyword}
              placeholder="리스트명으로 찾기"
              aria-label="리스트명"
              maxLength={KEYWORD_MAX}
              onSearch={(value) => filter({ keyword: keywordOf(value) })}
              onClear={() => filter({ keyword: "" })}
            />
          </FilterSection>
          <StatusSection status={current.status} onChange={(status) => filter({ status })} last />
        </FilterPanel>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
          <ProductTabs active="productLists" counts={counts} />
          <ListBody query={current} total={total} navigate={navigate}>
            <DataTable columns={columns} rows={items} rowKey={(item) => item.productListId} empty={empty} scroll fillEmpty minWidth="min-w-[1050px]" />
          </ListBody>
        </main>
      </div>
      {dialog.target && <ListNameDialog key={dialog.key} open={dialog.open} onClose={dialog.hide} />}
    </>
  );
}
