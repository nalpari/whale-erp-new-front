"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Checkbox, DataTable, FilterPanel, FilterSection, SearchField, Select, type Column } from "@/components/common";
import { ListBody, useListNavigation } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { labelOf, type EnumValue } from "@/lib/enums";
import type { PriceChoices, PriceListItem, PriceTabCounts } from "@/lib/prices";
import { useBpPath } from "../products/product-parts";
import { ListFrame, Nil, PriceTabs, ProductListName, PromotionBadge, updatedText } from "./price-parts";
import { DEFAULT_LISTS_QUERY, isOn, listsHref, PROMOTION_STATUSES, withBack, withOn, type PriceListsQuery, type PriceListType } from "./prices-query";

/** 일반 · 프로모션 가격 리스트 목록. 데모 docs/demo/src/pages/master/prices.mjs · prices-promotions.mjs */
export function PriceListsView({
  type,
  query,
  items,
  total,
  counts,
  productLists,
  statuses,
  empty,
}: {
  type: PriceListType;
  query: PriceListsQuery;
  items: PriceListItem[];
  total: number;
  counts: PriceTabCounts;
  /** 상품 리스트 필터 선택지 - 일반 탭에는 표준 상품 리스트가 없다(일반 가격 리스트를 둘 수 없다) */
  productLists: PriceChoices["productLists"];
  statuses: EnumValue[];
  empty: string;
}) {
  const can = usePagePermission();
  const at = useBpPath();
  const hrefOf = (q: PriceListsQuery) => listsHref(type, q);
  const { current, navigate } = useListNavigation(query, hrefOf);
  const [resets, setResets] = useState(0);
  const filter = (next: Partial<PriceListsQuery>) => navigate({ ...current, ...next, page: 1 });
  const here = hrefOf(query);
  const isPromotion = type === "PROMOTION";
  const choices = isPromotion ? productLists : productLists.filter((l) => !l.isStandard);

  const columns: Column<PriceListItem>[] = [
    { header: "순번", width: "w-[60px]", cell: (item) => total - (query.page - 1) * query.pageSize - items.indexOf(item) },
    ...(isPromotion ? [{ header: "상태", width: "w-[90px]", cell: (item: PriceListItem) => <PromotionBadge statuses={statuses} status={item.promotionStatus} /> } as const] : []),
    {
      header: "리스트명",
      width: "w-[260px]",
      align: "left",
      cell: (item) => (
        <Link href={at(withBack(`/prices/${item.priceListId}`, here))} className="text-erp-link hover:underline">
          {item.name}
        </Link>
      ),
    },
    { header: "상품 리스트", width: isPromotion ? "w-[160px]" : "w-[180px]", align: "left", cell: (item) => <ProductListName productList={item.productList} /> },
    ...(isPromotion
      ? [{ header: "기간", width: "w-[220px]", cell: (item: PriceListItem) => (item.startDate ? `${item.startDate} ~ ${item.endDate}` : <Nil />) } as const]
      : [{ header: "상품 수", width: "w-[100px]", cell: (item: PriceListItem) => item.productCount.toLocaleString("ko-KR") } as const]),
    { header: "선택한 점포 수", width: "w-[110px]", cell: (item) => item.storeCount.toLocaleString("ko-KR") },
    { header: "최종수정", width: "w-[200px]", cell: (item) => updatedText(item.updatedAt, item.updatedByName) ?? <Nil /> },
  ];

  const newHref = at(withBack(isPromotion ? "/prices/new?type=promotion" : "/prices/new", here));

  return (
    <ListFrame
      actions={can.create && <Button href={newHref}>등록</Button>}
      filter={
        <FilterPanel
          applied={hrefOf({ ...current, page: 1 }) !== hrefOf({ ...DEFAULT_LISTS_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_LISTS_QUERY, pageSize: current.pageSize });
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
          {isPromotion && (
            <FilterSection label="상태">
              {PROMOTION_STATUSES.map((status) => (
                <Checkbox
                  key={status}
                  label={labelOf(statuses, status)}
                  checked={isOn(current.statuses, status)}
                  onChange={(e) => filter({ statuses: withOn(PROMOTION_STATUSES, current.statuses, status, e.target.checked) })}
                />
              ))}
            </FilterSection>
          )}
          <FilterSection label="상품 리스트" tight last>
            <Select aria-label="상품 리스트" value={current.productListId ?? ""} onChange={(e) => filter({ productListId: Number(e.target.value) || undefined })}>
              <option value="">전체</option>
              {current.productListId !== undefined && !choices.some((l) => l.productListId === current.productListId) && <option value={current.productListId}>(고를 수 없는 상품 리스트)</option>}
              {choices.map((l) => (
                <option key={l.productListId} value={l.productListId}>
                  {l.name}
                </option>
              ))}
            </Select>
          </FilterSection>
        </FilterPanel>
      }
    >
      <PriceTabs active={isPromotion ? "promotion" : "general"} counts={counts} />
      <ListBody query={current} total={total} navigate={navigate}>
        <DataTable columns={columns} rows={items} rowKey={(item) => item.priceListId} empty={empty} scroll fillEmpty minWidth="min-w-[1000px]" />
      </ListBody>
    </ListFrame>
  );
}
