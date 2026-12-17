"use client";

import Link from "next/link";
import { useState } from "react";
import { Checkbox, DataTable, DateField, FieldMessage, FilterPanel, FilterSection, SearchField, Select, type Column } from "@/components/common";
import { ListBody, useListNavigation } from "@/components/base-info/parts";
import { useCanOpen } from "@/components/site/session-gate";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import type { PriceChoices, PriceHistory, PriceTabCounts } from "@/lib/prices";
import { useBpPath } from "../../products/product-parts";
import { amountText } from "../price-model";
import { ListFrame, Nil, PriceTabs } from "../price-parts";
import { DEFAULT_HISTORIES_QUERY, historiesHref, isOn, isPeriodReversed, PERIOD_REVERSED, PRICE_KINDS, withBack, withOn, type HistoriesQuery } from "../prices-query";

/** 가격 변경 이력. 데모 docs/demo/src/pages/master/prices-histories.mjs. 이력은 지우지 않는다(정책서 PL-36) */
export function PriceHistoriesView({
  query,
  items,
  total,
  counts,
  priceLists,
  enums,
  empty,
}: {
  query: HistoriesQuery;
  items: PriceHistory[];
  total: number;
  counts: PriceTabCounts | null;
  priceLists: PriceChoices["priceLists"];
  enums: { priceKinds: EnumValue[]; services: EnumValue[] };
  empty: string;
}) {
  const at = useBpPath();
  const canOpenProducts = useCanOpen("/products");
  const { current, navigate } = useListNavigation(query, historiesHref);
  const [resets, setResets] = useState(0);
  const filter = (next: Partial<HistoriesQuery>) => navigate({ ...current, ...next, page: 1 });
  const here = historiesHref(query);

  const columns: Column<PriceHistory>[] = [
    { header: "변경일시", width: "w-[150px]", cell: (h) => formatDateTime(h.changedAt) },
    {
      header: "상품",
      width: "w-[240px]",
      align: "left",
      cell: (h) => (
        <span className="flex min-w-0 items-baseline gap-[6px]">
          {canOpenProducts ? (
            <Link href={at(`/products/${h.product.productId}`)} className="truncate text-erp-link hover:underline">
              {h.product.name}
            </Link>
          ) : (
            <span className="truncate">{h.product.name}</span>
          )}
          <span className="shrink-0 text-[12px] text-erp-label">{h.product.productCode}</span>
        </span>
      ),
    },
    { header: "가격 종류", width: "w-[170px]", cell: (h) => labelOf(enums.priceKinds, h.priceKind) },
    {
      header: "리스트",
      width: "w-[150px]",
      align: "left",
      cell: (h) =>
        !h.priceList ? (
          <Nil />
        ) : h.priceList.isDeleted ? (
          <span className="truncate text-erp-muted">{h.priceList.name} (삭제)</span>
        ) : (
          <Link href={at(withBack(`/prices/${h.priceList.priceListId}`, here))} className="truncate text-erp-link hover:underline">
            {h.priceList.name}
          </Link>
        ),
    },
    { header: "부가서비스", width: "w-[110px]", cell: (h) => (h.serviceCode ? labelOf(enums.services, h.serviceCode) : "적용 가격") },
    {
      header: "이전 가격 → 바꾼 가격",
      width: "w-[220px]",
      align: "right",
      cell: (h) => (
        <span>
          <Amount value={h.beforeAmount} className="text-erp-label" /> → <Amount value={h.afterAmount} className="font-semibold" />
        </span>
      ),
    },
    { header: "바꾼 사람", width: "w-[100px]", cell: (h) => h.changedByName ?? <Nil /> },
  ];

  const reversed = isPeriodReversed(current);

  return (
    <ListFrame
      filter={
        <FilterPanel
          applied={historiesHref({ ...current, page: 1 }) !== historiesHref({ ...DEFAULT_HISTORIES_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_HISTORIES_QUERY, pageSize: current.pageSize });
          }}
        >
          <FilterSection label="기간" tight>
            <div className="flex flex-col gap-[6px]">
              <DateField key={`from-${current.from}-${resets}`} aria-label="변경일 시작" value={current.from} onChange={(from) => filter({ from })} />
              <DateField key={`to-${current.to}-${resets}`} aria-label="변경일 끝" value={current.to} onChange={(to) => filter({ to })} />
            </div>
            <FieldMessage id="history-period" message={reversed ? PERIOD_REVERSED : undefined} />
          </FilterSection>
          <FilterSection label="상품명" tight>
            <SearchField
              key={`${current.keyword}-${resets}`}
              defaultValue={current.keyword}
              placeholder="상품명으로 찾기"
              aria-label="상품명"
              maxLength={KEYWORD_MAX}
              onSearch={(value) => filter({ keyword: keywordOf(value) })}
              onClear={() => filter({ keyword: "" })}
            />
          </FilterSection>
          <FilterSection label="가격 종류">
            {PRICE_KINDS.map((kind) => (
              <Checkbox
                key={kind}
                label={labelOf(enums.priceKinds, kind)}
                checked={isOn(current.priceKinds, kind)}
                onChange={(e) => filter({ priceKinds: withOn(PRICE_KINDS, current.priceKinds, kind, e.target.checked) })}
              />
            ))}
          </FilterSection>
          <FilterSection label="리스트" tight last>
            <Select aria-label="리스트" value={current.priceListId ?? ""} onChange={(e) => filter({ priceListId: Number(e.target.value) || undefined })}>
              <option value="">전체</option>
              {current.priceListId !== undefined && !priceLists.some((l) => l.priceListId === current.priceListId) && <option value={current.priceListId}>(고를 수 없는 리스트)</option>}
              {priceLists.map((l) => (
                <option key={l.priceListId} value={l.priceListId}>
                  {l.name}
                  {l.isDeleted ? " (삭제)" : ""}
                </option>
              ))}
            </Select>
          </FilterSection>
        </FilterPanel>
      }
    >
      <PriceTabs active="history" counts={counts} />
      <ListBody query={current} total={total} navigate={navigate}>
        <DataTable columns={columns} rows={items} rowKey={(h) => h.priceChangeHistoryId} empty={empty} scroll fillEmpty minWidth="min-w-[1140px]" />
      </ListBody>
    </ListFrame>
  );
}

/** 가격 한 칸 - 빈 칸(다음 순위 가격)은 흐린 「(빈 칸)」 */
function Amount({ value, className }: { value: number | null; className: string }) {
  return value === null ? <span className="text-erp-muted">(빈 칸)</span> : <span className={className}>{amountText(value)}원</span>;
}
