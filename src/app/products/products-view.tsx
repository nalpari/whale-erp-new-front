"use client";

import { useState } from "react";
import { Button, Checkbox, DataTable, FilterPanel, FilterSection, PageBar, SearchField, Select, Tag, type Column } from "@/components/common";
import { ListBody, StatusSection, useListNavigation } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import { isChecked, KEYWORD_MAX, keywordOf, withChecked } from "@/lib/base-info-list";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import type { ProductItem, ProductTabCounts } from "@/lib/products";
import { ActiveBadge, CategoryText, NameWithCode, ProductPicture, ProductTabs, TITLE, useBpPath, won } from "./product-parts";
import { DEFAULT_QUERY, PRODUCT_TYPES, productsHref, withBack, type ProductsQuery } from "./products-query";

/** 단위 상품 목록 - 왼쪽 필터 · 탭 · 표. 이름을 누르면 상세로 간다 */
export function ProductsView({
  query,
  items,
  total,
  counts,
  types,
  categories,
  categoriesFailed,
  empty,
}: {
  query: ProductsQuery;
  items: ProductItem[];
  total: number;
  counts: ProductTabCounts;
  types: EnumValue[];
  categories: { categoryId: number; label: string }[];
  categoriesFailed: boolean;
  empty: string;
}) {
  const can = usePagePermission();
  const at = useBpPath();
  const { current, navigate } = useListNavigation(query, productsHref);
  const [resets, setResets] = useState(0);
  const filter = (next: Partial<ProductsQuery>) => navigate({ ...current, ...next, page: 1 });
  const here = productsHref(query);

  const columns: Column<ProductItem>[] = [
    { header: "순번", width: "w-[60px]", cell: (item) => total - (query.page - 1) * query.pageSize - items.indexOf(item) },
    { header: "이미지", width: "w-[70px]", cell: (item) => <ProductPicture url={item.thumbnailUrl} size="size-[40px]" /> },
    { header: "상품명", width: "w-[220px]", align: "left", cell: (item) => <NameWithCode name={item.name} code={item.productCode} href={at(withBack(`/products/${item.productId}`, here))} /> },
    { header: "상품 유형", width: "w-[100px]", cell: (item) => (item.productType === "SET" ? <Tag>{labelOf(types, item.productType)}</Tag> : labelOf(types, item.productType)) },
    { header: "표준가격", width: "w-[110px]", align: "right", cell: (item) => won(item.standardPriceAmount) },
    { header: "상태", width: "w-[80px]", cell: (item) => <ActiveBadge isActive={item.isActive} /> },
    { header: "카테고리", width: "w-[190px]", align: "left", cell: (item) => <CategoryText categories={item.categories} isUnassigned={item.isUnassigned} /> },
    { header: "상품 리스트 수", width: "w-[110px]", cell: (item) => item.productListCount },
    { header: "등록일", width: "w-[110px]", cell: (item) => formatDate(item.createdAt) },
  ];

  return (
    <>
      <PageBar title={TITLE}>{can.create && <Button href={at(withBack("/products/new", here))}>등록</Button>}</PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <FilterPanel
          applied={productsHref({ ...current, page: 1 }) !== productsHref({ ...DEFAULT_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_QUERY, pageSize: current.pageSize });
          }}
        >
          <FilterSection label="상품명" tight>
            <SearchField
              key={`${current.keyword}-${resets}`}
              defaultValue={current.keyword}
              placeholder="상품명 · 상품 코드로 찾기"
              aria-label="상품명"
              maxLength={KEYWORD_MAX}
              onSearch={(value) => filter({ keyword: keywordOf(value) })}
              onClear={() => filter({ keyword: "" })}
            />
          </FilterSection>
          <FilterSection label="카테고리" tight>
            <Select aria-label="카테고리" value={current.categoryId ?? ""} onChange={(e) => filter({ categoryId: Number(e.target.value) || undefined })}>
              <option value="">전체</option>
              {/* 주소의 분류가 선택지에 없으면(미사용으로 바뀜) 걸린 조건이 보이게 남긴다 */}
              {current.categoryId !== undefined && !categories.some((c) => c.categoryId === current.categoryId) && <option value={current.categoryId}>(고를 수 없는 카테고리)</option>}
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.label}
                </option>
              ))}
            </Select>
            {categoriesFailed && <p className="text-[13px] text-erp-off">카테고리를 불러오지 못했습니다.</p>}
          </FilterSection>
          <StatusSection status={current.status} onChange={(status) => filter({ status })} />
          <FilterSection label="상품 유형">
            {PRODUCT_TYPES.map((type) => (
              <Checkbox
                key={type}
                label={labelOf(types, type)}
                checked={isChecked(current.productType, type)}
                onChange={(e) => filter({ productType: withChecked(PRODUCT_TYPES, current.productType, type, e.target.checked) })}
              />
            ))}
          </FilterSection>
          <FilterSection label="카테고리 배정" last>
            <Checkbox label="미배정만 보기" checked={current.unassignedOnly} onChange={(e) => filter({ unassignedOnly: e.target.checked })} />
          </FilterSection>
        </FilterPanel>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
          <ProductTabs active="products" counts={counts} />
          <ListBody query={current} total={total} navigate={navigate}>
            <DataTable columns={columns} rows={items} rowKey={(item) => item.productId} empty={empty} scroll fillEmpty minWidth="min-w-[1050px]" />
          </ListBody>
        </main>
      </div>
    </>
  );
}
