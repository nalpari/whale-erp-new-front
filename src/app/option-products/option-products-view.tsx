"use client";

import { useState } from "react";
import { Button, Checkbox, DataTable, FilterPanel, FilterSection, PageBar, RowButton, SearchField, useAction, useToast, type Column } from "@/components/common";
import { ListBody, RowActive, StatusSection, unknownResult, useDialog, useListNavigation } from "@/components/base-info/parts";
import { usePagePermission } from "@/components/site/session-gate";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { formatDate } from "@/lib/format";
import type { FavoriteOptionProduct, OptionProductCounts, OptionProductItem } from "@/lib/option-products";
import { changeOptionProductActiveAction } from "./actions";
import { FavoritesPanel, StarButton, useFavorites } from "./favorites";
import { OptionProductAddDialog } from "./option-product-add-dialog";
import { OptionProductEditDialog } from "./option-product-edit-dialog";
import { DEFAULT_QUERY, optionProductsHref, statOf, withStat, type OptionProductsQuery, type StatKey } from "./option-products-query";

const STATS: { key: StatKey; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "active", label: "활성" },
  { key: "inactive", label: "비활성" },
  { key: "unused", label: "어느 상품에도 안 쓰는 옵션" },
];

/**
 * 왼쪽 필터 · 숫자 카드와 표 · 오른쪽 즐겨찾기. 등록 · 수정은 팝업이고 옵션 이름이나 「N개 상품」을 누르면 수정 팝업이 열린다.
 * 버튼은 이 메뉴의 권한대로 보인다 - 즐겨찾기 · 상태 스위치는 「수정」. 막는 것은 api 다.
 */
export function OptionProductsView({
  query,
  items,
  total,
  counts,
  favorites: serverFavorites,
  empty,
}: {
  query: OptionProductsQuery;
  items: OptionProductItem[];
  total: number;
  counts: OptionProductCounts;
  favorites: FavoriteOptionProduct[];
  empty: string;
}) {
  const can = usePagePermission();
  const toast = useToast();
  const { current, navigate } = useListNavigation(query, optionProductsHref);
  const [resets, setResets] = useState(0);
  const add = useDialog<true>();
  // refreshOnClose - 등록 팝업의 [열기 ›]로 연 옵션은 이 목록에 아직 없을 수 있다
  const edit = useDialog<{ optionProductId: number; refreshOnClose?: boolean }>();
  const changeActive = useAction(changeOptionProductActiveAction, { overlay: false });
  const { favorites, saving, whileLocked, toggle, reorder } = useFavorites(serverFavorites);

  const filter = (next: Partial<OptionProductsQuery>) => navigate({ ...current, ...next, page: 1 });
  const stat = statOf(current);

  const saveActive = async (item: OptionProductItem, isActive: boolean) => {
    const result = await whileLocked(() => changeActive(item.optionProductId, isActive).catch(unknownResult("상태 변경")));
    if (!result.ok) return toast(result.message);
    toast(
      `「${item.name}」을 ${isActive ? "활성으로" : "비활성으로"} 바꿨습니다.${!isActive && item.productCount ? ` 단위 상품 ${item.productCount}개의 부가서비스에서 보이지 않습니다.` : ""}`,
    );
  };

  const columns: Column<OptionProductItem>[] = [
    {
      header: "★",
      srHeader: "즐겨찾기",
      width: "w-[64px]",
      cell: (item) => (
        <StarButton
          name={item.name}
          favorite={favorites.some((f) => f.optionProductId === item.optionProductId)}
          isActive={item.isActive}
          readOnly={!can.update}
          onToggle={(next) => toggle(item, next).then((failed) => failed && toast(failed))}
        />
      ),
    },
    {
      header: "옵션 상품명",
      align: "left",
      cell: (item) => (
        <span className="flex min-w-0 flex-col gap-[2px] leading-[1.3]">
          <button type="button" onClick={() => edit.show({ optionProductId: item.optionProductId })} className="w-fit max-w-full truncate text-left text-erp-link hover:underline">
            {item.name}
          </button>
          <span className="truncate text-[12px] text-erp-label">{item.optionProductCode}</span>
        </span>
      ),
    },
    { header: "추가 가격", width: "w-[130px]", align: "right", cell: (item) => `${item.extraPriceAmount.toLocaleString("ko-KR")}원` },
    {
      header: "상태",
      width: "w-[140px]",
      cell: (item) => <RowActive name={item.name} isActive={item.isActive} disabled={!can.update} onSave={(next) => saveActive(item, next)} />,
    },
    {
      header: "쓰는 단위 상품",
      width: "w-[130px]",
      cell: (item) =>
        item.productCount ? (
          <RowButton onClick={() => edit.show({ optionProductId: item.optionProductId })}>{item.productCount.toLocaleString("ko-KR")}개 상품</RowButton>
        ) : (
          <span className="text-erp-muted">안 씀</span>
        ),
    },
    { header: "최종수정", width: "w-[110px]", cell: (item) => formatDate(item.updatedAt) },
  ];

  return (
    <>
      <PageBar title="옵션 상품 관리">{can.create && <Button onClick={() => add.show(true)}>등록</Button>}</PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <FilterPanel
          applied={optionProductsHref({ ...current, page: 1 }) !== optionProductsHref({ ...DEFAULT_QUERY, pageSize: current.pageSize })}
          onReset={() => {
            setResets((n) => n + 1);
            navigate({ ...DEFAULT_QUERY, pageSize: current.pageSize });
          }}
        >
          <FilterSection label="옵션 상품명" tight>
            <SearchField
              key={`${current.keyword}-${resets}`}
              defaultValue={current.keyword}
              placeholder="이름 · 코드로 찾기"
              aria-label="옵션 상품명"
              maxLength={KEYWORD_MAX}
              onSearch={(value) => filter({ keyword: keywordOf(value) })}
              onClear={() => filter({ keyword: "" })}
            />
          </FilterSection>
          <StatusSection status={current.status} onChange={(status) => filter({ status })} />
          <FilterSection label="즐겨찾기" last>
            <Checkbox label="즐겨찾기만 보기" checked={current.favoriteOnly} onChange={(e) => filter({ favoriteOnly: e.target.checked })} />
          </FilterSection>
        </FilterPanel>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
          <div role="group" aria-label="빠른 거르기" className="grid grid-cols-[1fr_1fr_1fr_minmax(max-content,1fr)] gap-[12px]">
            {STATS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={stat === key}
                onClick={() => navigate(withStat(current, key))}
                className="flex h-[72px] min-w-0 flex-col items-start justify-center gap-[6px] rounded-[4px] border border-erp-panel-line bg-white px-[18px] text-left transition-colors duration-150 ease-out hover:border-erp-brand aria-pressed:border-erp-brand aria-pressed:bg-erp-thead-bg"
              >
                <span title={label} className="max-w-full truncate text-[14px] font-medium text-erp-label">
                  {label}
                </span>
                <span className="text-[14px] text-erp-label">
                  <b className="text-[20px] font-medium text-erp-ink">{counts[key].toLocaleString("ko-KR")}</b> 개
                </span>
              </button>
            ))}
          </div>
          <ListBody query={current} total={total} navigate={navigate}>
            <DataTable columns={columns} rows={items} rowKey={(item) => item.optionProductId} empty={empty} scroll fillEmpty minWidth="min-w-[720px]" />
          </ListBody>
        </main>

        <FavoritesPanel favorites={favorites} readOnly={!can.update} locked={saving} onReorder={reorder} onRemove={(item) => toggle(item, false).then((failed) => failed && toast(failed))} />
      </div>

      {add.target && (
        <OptionProductAddDialog
          key={`add-${add.key}`}
          open={add.open}
          favoriteCount={favorites.length}
          // 즐겨찾기는 「수정」 권한이다 - 없으면 칸을 두지 않는다
          canFavorite={can.update}
          onClose={add.hide}
          onOpenExisting={(id) => {
            add.hide();
            edit.show({ optionProductId: id, refreshOnClose: true });
          }}
        />
      )}
      {edit.target !== null && (
        <OptionProductEditDialog
          key={`edit-${edit.key}`}
          open={edit.open}
          optionProductId={edit.target.optionProductId}
          refreshOnClose={edit.target.refreshOnClose}
          favoriteOrder={favorites.findIndex((f) => f.optionProductId === edit.target?.optionProductId) + 1}
          canUpdate={can.update}
          canDelete={can.delete}
          onToggleFavorite={toggle}
          onClose={edit.hide}
        />
      )}
    </>
  );
}
