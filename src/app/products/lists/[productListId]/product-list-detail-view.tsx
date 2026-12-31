"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ConfirmDialog, DataTable, FailedBand, GuideNote, NoticeBand, Pagination, RoundLink, RowButton, SearchField, SummaryStrip, Tag, useAction, useToast, type Column } from "@/components/common";
import { unknownResult, useDetail, useDialog, useRefreshOnClose } from "@/components/base-info/parts";
import { useCanOpen, useMenuPermission, usePagePermission } from "@/components/site/session-gate";
import { StoreMappingPicker, type MappingStore } from "@/components/site/store-mapping-picker";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import { MENU_CODE } from "@/lib/menus";
import type { ProductInProductList, ProductListProductPage, ProductListView } from "@/lib/product-lists";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { bff, isSessionExpired } from "@/lib/bff";
import type { ProductChoices } from "@/lib/products";
import { listHref, LISTS_PATH as CATEGORY_LISTS_PATH } from "../../../categories/category-model";
import { inUseConflictOf, InUseStoresDialog, type InUseBlock } from "@/components/base-info/in-use-stores";
import { restoreBlocked } from "@/lib/in-use-stores";
import { CLOSED } from "../../product-form-model";
import { ActiveBadge, ActiveControl, CategoryText, Chips, ClosedStores, DeleteControl, DetailHead, GrayBox, NameWithCode, Nil, ProductFrame, PromotionText, StoreChip, useBpPath, won } from "../../product-parts";
import { ProductFinder } from "../../search-combo";
import { addProductsToListAction, changeProductListActiveAction, deleteProductListAction, setProductInListAction, updateProductListStoresAction } from "../actions";
import { ListCopyDialog } from "../list-copy-dialog";
import { ListNameDialog } from "../list-name-dialog";
import { LoadFailed, ProductBulkDialog, type BulkAddOutcome } from "./product-bulk-dialog";

type PriceList = ProductListView["priceLists"][number];

/** 담은 상품 한 쪽 줄 수 - 보는 영역을 10줄 높이로 고정하고 넘기며 본다(2026-12-22 사용자 지정, 데모 product-lists-detail.mjs) */
const ITEMS_PAGE = 10;

/** 받은 한 쪽 - 실패면 줄 · 건수가 없다(실패를 0건으로 보이지 않게) */
type ItemsFound = { search: string } & ({ failed: false; items: ProductInProductList[]; total: number } | { failed: true });

/**
 * 담은 상품 한 쪽 - GET /products/lists/:id/products(찾기 · 미배정만 · 10개씩). 글자를 멈추고 250ms 뒤에 받는다.
 * refreshKey(리스트 updatedAt · 건수)가 바뀌면 같은 조건이어도 다시 받는다 - 넣고 뺀 뒤. retry 는 [다시 불러오기].
 * status 는 받는 중 · 받음 · 실패 하나다. 받는 중에도 앞에서 받은 쪽(rows)을 그대로 표시한다 - 앞이 실패였으면 rows 는 null
 */
function useListProducts(id: number, keyword: string, onlyUnassigned: boolean, page: number, refreshKey: string) {
  const [found, setFound] = useState<ItemsFound | null>(null);
  const [retry, setRetry] = useState(0);
  const search = new URLSearchParams({ page: String(page), pageSize: String(ITEMS_PAGE) });
  const word = keywordOf(keyword);
  if (word) search.set("keyword", word);
  if (onlyUnassigned) search.set("unassignedOnly", "true");
  const query = search.toString();
  const key = `${query}#${refreshKey}#${retry}`;
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      bff<ProductListProductPage>(`/products/lists/${id}/products?${query}`).then(
        (result) => alive && setFound({ search: key, items: result.items, total: result.total, failed: false }),
        (error: unknown) => {
          // 만료는 bff 가 「로그인 만료」 팝업을 띄웠다
          if (!alive || isSessionExpired(error)) return;
          console.error("담은 상품 조회 실패", id, query, error);
          setFound({ search: key, failed: true });
        },
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, key, query]);
  const status: "loading" | "ready" | "failed" = found?.search !== key ? "loading" : found.failed ? "failed" : "ready";
  const got = found && !found.failed ? found : null;
  return { status, rows: got?.items ?? null, total: got?.total ?? 0, reload: () => setRetry((n) => n + 1) };
}

/** 상품 리스트 상세 - 담은 상품 · 적용 점포는 여기서 바로 고친다. 카테고리 리스트는 카테고리 정보 관리에서 고치고, 가격 리스트는 가격 정보 관리에서 고친다 */
export function ProductListDetailView({ list, enums, backHref }: { list: ProductListView; enums: Record<"priceListTypes" | "promotionStatuses" | "productTypes", EnumValue[]>; backHref: string }) {
  const at = useBpPath();
  const toast = useToast();
  const can = usePagePermission();
  const canOpenCategories = useCanOpen("/categories");
  const canOpenPrices = useCanOpen("/prices");
  // [가격 리스트 등록]은 가격 정보 관리의 등록 권한이 있을 때만 - 열 수만 있으면 눌러도 「권한이 없습니다」만 보인다
  const priceMenu = useMenuPermission(MENU_CODE.prices);
  const canCreatePrice = canOpenPrices && priceMenu.create;
  const rename = useDialog<true>();
  const copying = useDialog<true>();
  const removing = useDialog<ProductInProductList>();
  const bulk = useDialog<true>();
  // 결과를 모르는 실패(5xx · 끊김)는 서버 액션이 다시 받지 않는다(팝업 입력을 지키려고) - 팝업을 닫을 때 다시 받는다(다른 기초정보 팝업과 같다)
  const bulkClose = useRefreshOnClose(bulk.hide);
  const addMany = useAction(addProductsToListAction, { overlay: false });
  const [keyword, setKeyword] = useState("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [page, setPage] = useState(1);
  const changeActive = useAction(changeProductListActiveAction, { overlay: false });
  const remove = useAction(deleteProductListAction, { overlay: false });
  const setProduct = useAction(setProductInListAction, { overlay: false });
  const [busy, setBusy] = useState(false);
  const id = list.productListId;

  const handleProduct = async (product: { productId: number; name: string }, isIncluded: boolean) => {
    if (busy) return;
    setBusy(true);
    const result = await setProduct(id, product.productId, isIncluded, list.updatedAt).catch(unknownResult(isIncluded ? "상품 넣기" : "상품 빼기"));
    setBusy(false);
    removing.hide();
    // 실패하면 서버 액션이 최신 내용을 다시 받는다
    if (result.ok && isIncluded) setPage(1);
    toast(result.ok ? `「${product.name}」을(를) ${isIncluded ? "넣었습니다" : "뺐습니다"}.` : result.message);
  };

  /** 상품 일괄 검색 팝업의 [N개 추가] - 성공하면 팝업을 닫고, 실패하면 팝업이 사유를 띠로 보인다(그 사이 다른 관리자가 고쳤으면 화면을 다시 받아 다시 누르면 된다) */
  const handleAddMany = async (productIds: number[]): Promise<BulkAddOutcome> => {
    setBusy(true);
    const result = await addMany(id, productIds, list.updatedAt).catch(unknownResult("상품 추가"));
    setBusy(false);
    if (!result.ok) {
      // 만료는 useAction 이 「로그인 만료」 팝업을 띄웠다
      if (result.expired) return { kind: "ignored" };
      bulkClose.markStale(result);
      return { kind: "failed", message: result.message, status: result.status };
    }
    bulk.hide();
    setPage(1);
    const added = result.added.toLocaleString("ko-KR");
    const skipped = result.skipped.toLocaleString("ko-KR");
    toast(!result.added ? "선택한 상품은 모두 이미 추가되어 있습니다." : result.skipped ? `상품 ${added}개를 추가했습니다. 이미 추가된 ${skipped}개는 제외했습니다.` : `상품 ${added}개를 추가했습니다.`);
    return { kind: "added" };
  };

  const unassigned = list.unassignedCount;
  // 담은 상품 찾기 · 미배정만 · 쪽 이동 - api 가 거르고 나눈다(상품이 수천 개여도 한 쪽만 받는다 - 상세의 담은 상품 전부는 page.tsx 가 빼고 넘긴다)
  const refreshKey = `${list.updatedAt}|${list.productCount}|${list.unassignedCount}`;
  // 카테고리 리스트가 풀리면 전환이 숨으므로 미배정만도 끈다
  const unassignedOnly = onlyUnassigned && !!list.categoryList;
  const items = useListProducts(id, keyword, unassignedOnly, page, refreshKey);
  const totalPages = Math.max(1, Math.ceil(items.total / ITEMS_PAGE));
  // 마지막 쪽의 마지막 상품을 빼면 그 앞 쪽으로
  if (items.status === "ready" && page > totalPages) setPage(totalPages);
  const filtered = !!keywordOf(keyword) || unassignedOnly;
  const columns: Column<ProductInProductList>[] = [
    { header: "상품", align: "left", cell: (p) => <NameWithCode name={p.name} code={p.productCode} href={at(`/products/${p.productId}`)} /> },
    { header: "카테고리 배정", width: "w-[200px]", align: "left", cell: (p) => <CategoryText categories={p.categories} isUnassigned={p.isUnassigned} /> },
    { header: "표준가격", width: "w-[120px]", align: "right", cell: (p) => won(p.standardPriceAmount) },
    { header: "상태", width: "w-[80px]", cell: (p) => <ActiveBadge isActive={p.isActive} /> },
  ];
  if (can.update)
    columns.push({
      header: "빼기",
      width: "w-[80px]",
      cell: (p) => (
        <RowButton aria-label={`${p.name} 빼기`} disabled={busy} onClick={() => removing.show(p)}>
          빼기
        </RowButton>
      ),
    });
  const priceColumns: Column<PriceList>[] = [
    {
      header: "가격 리스트",
      align: "left",
      cell: (p) =>
        canOpenPrices ? (
          <Link href={at(`/prices/${p.priceListId}`)} className="truncate text-erp-link hover:underline">
            {p.name}
          </Link>
        ) : (
          p.name
        ),
    },
    { header: "유형", width: "w-[90px]", cell: (p) => <Tag>{labelOf(enums.priceListTypes, p.priceListType)}</Tag> },
    { header: "기간", width: "w-[230px]", cell: (p) => <PromotionText statuses={enums.promotionStatuses} status={p.promotionStatus} startDate={p.startDate} endDate={p.endDate} /> },
  ];

  return (
    <ProductFrame>
      <div className="flex flex-col gap-[12px]">
        <DetailHead
          name={list.name}
          meta={[
            <ActiveControl
              key="active"
              subject="상품 리스트"
              isActive={list.isActive}
              disabled={!can.update}
              offNote="비활성 상품 리스트의 상품은 부가서비스에 보이지 않습니다."
              inUseStores={list.inUseStores}
              onSave={async (next) => {
                const result = await changeActive(id, next);
                if (result.ok) toast(`${next ? "활성" : "비활성"}으로 변경되었습니다.`);
                return result;
              }}
            />,
            `최종수정 ${formatDate(list.updatedAt)}${list.updatedByName ? ` · ${list.updatedByName}` : ""}`,
          ]}
        >
          {/* [복사]는 상품 정보 관리의 등록 권한이 있을 때만 - 새 리스트를 만드는 일이라 수정 권한과 다르다 */}
          {can.create && (
            <Button variant="soft" disabled={busy} onClick={() => copying.show(true)}>
              복사
            </Button>
          )}
          {can.delete && (
            <DeleteControl
              title="이 상품 리스트를 삭제하시겠습니까?"
              gone="이미 지워진 상품 리스트입니다."
              inUseStores={list.inUseStores}
              listHref={backHref}
              onDelete={() => remove(id)}
            >
              삭제하면 복구할 수 없습니다.
              <br />
              담은 상품은 지워지지 않습니다.
            </DeleteControl>
          )}
          {can.update && (
            <Button variant="soft" onClick={() => rename.show(true)}>
              리스트명 변경
            </Button>
          )}
          <Button href={at(backHref)}>목록</Button>
        </DetailHead>
        {!list.isActive && <NoticeBand tone="info" title="비활성 상품 리스트의 상품은 부가서비스에 보이지 않습니다." />}
        <SummaryStrip
          cells={[
            { label: "담은 상품", value: `${list.productCount.toLocaleString("ko-KR")}개` },
            { label: "카테고리 미배정", value: unassigned ? <span className="text-erp-off">{unassigned.toLocaleString("ko-KR")}개</span> : "0개" },
            { label: "카테고리 리스트", value: list.categoryList?.name ?? <Nil /> },
            { label: "가격 리스트", value: `${list.priceLists.length}개` },
            { label: "적용 점포", value: `${list.stores.length.toLocaleString("ko-KR")}개점` },
          ]}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start gap-[24px]">
        <div className="flex min-w-0 flex-col gap-[24px]">
          <GrayBox
            title="담은 상품"
            count={list.productCount}
            action={
              list.categoryList && (
                <UnassignedSwitch
                  value={unassignedOnly}
                  onChange={(next) => {
                    setOnlyUnassigned(next);
                    setPage(1);
                  }}
                />
              )
            }
          >
            {can.update && (
              <div className="flex w-[480px] max-w-full gap-[6px]">
                <div className="min-w-0 flex-1">
                  <ProductFinder
                    label="리스트에 넣을 상품"
                    placeholder="상품명 또는 상품 코드로 넣기"
                    disabled={busy}
                    productListId={id}
                    refreshKey={refreshKey}
                    isDisabled={(p) => p.isInProductList === true}
                    asideOf={(p) => (p.isInProductList ? "추가됨" : won(p.standardPriceAmount))}
                    onPick={(p) => void handleProduct(p, true)}
                  />
                </div>
                <Button variant="soft" disabled={busy} onClick={() => bulk.show(true)}>
                  전체검색
                </Button>
              </div>
            )}
            <div className={`flex items-center justify-between gap-[12px] ${can.update ? "border-t border-erp-divider pt-[18px]" : ""}`}>
              <div className="w-[300px]">
                <SearchField
                  aria-label="담은 상품 찾기"
                  placeholder="상품명 또는 상품 코드로 찾기"
                  maxLength={KEYWORD_MAX}
                  value={keyword}
                  onValueChange={(v) => {
                    setKeyword(v);
                    setPage(1);
                  }}
                />
              </div>
              <span className="text-[14px] text-erp-label">
                {items.status === "failed"
                  ? "-"
                  : items.status === "loading"
                    ? "불러오는 중"
                    : filtered
                      ? `${list.productCount.toLocaleString("ko-KR")}개 중 ${items.total.toLocaleString("ko-KR")}개`
                      : `총 ${items.total.toLocaleString("ko-KR")}개`}
              </span>
            </div>
            <div className="flex flex-col gap-[12px]">
              {/* 보는 영역 - 열 이름 줄 42 + 10줄(46 × 10) + 위아래 선 */}
              <div className="flex h-[504px] flex-col">
                <DataTable
                  columns={columns}
                  rows={items.status === "failed" ? [] : (items.rows ?? [])}
                  rowKey={(p) => p.productId}
                  scroll
                  fillEmpty
                  headVariant="plain"
                  empty={
                    items.status === "failed" ? (
                      <LoadFailed text="담은 상품을 불러오지 못했습니다." onRetry={items.reload} />
                    ) : items.status === "loading" ? (
                      "불러오는 중입니다."
                    ) : filtered && list.productCount ? (
                      "조건에 맞는 상품이 없습니다."
                    ) : (
                      "담은 상품이 없습니다."
                    )
                  }
                />
              </div>
              <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </GrayBox>
        </div>
        <div className="flex min-w-0 flex-col gap-[24px]">
          <GrayBox title="카테고리 리스트">
            <div className="flex items-center gap-[10px] text-[14px]">
              <p className={`min-w-0 flex-1 truncate ${list.categoryList ? "text-erp-ink" : "text-erp-muted"}`}>{list.categoryList?.name ?? "연결된 카테고리 리스트가 없습니다."}</p>
              {canOpenCategories && (
                <RoundLink href={at(list.categoryList ? listHref(list.categoryList.categoryListId) : CATEGORY_LISTS_PATH)}>{list.categoryList ? "카테고리 리스트 보기" : "카테고리 리스트 등록"}</RoundLink>
              )}
            </div>
          </GrayBox>
          <GrayBox
            title="가격 리스트"
            count={list.priceLists.length}
            flush
            action={canCreatePrice && <RoundLink href={at(`/prices/new?list=${list.productListId}`)}>가격 리스트 등록</RoundLink>}
          >
            <DataTable columns={priceColumns} rows={list.priceLists} rowKey={(p) => p.priceListId} empty="묶인 가격 리스트가 없습니다." headVariant="plain" />
          </GrayBox>
          {/* 적용 점포는 가격 리스트 아래(2026-12-22 사용자 지정 - 전엔 담은 상품 아래). 담은 상품만 바뀌면 고르던 점포를 지키고, 저장된 점포가 바뀌면 새로 시작한다 */}
          <StoreBox key={list.stores.map((s) => s.storeId).join()} list={list} editable={can.update} busy={busy} onBusy={setBusy} />
        </div>
      </div>

      {rename.target && <ListNameDialog key={rename.key} list={list} open={rename.open} onClose={rename.hide} />}
      {copying.target && <ListCopyDialog key={copying.key} list={list} open={copying.open} onClose={copying.hide} />}
      {bulk.target && (
        <ProductBulkDialog
          key={bulk.key}
          open={bulk.open}
          productListId={id}
          refreshKey={refreshKey}
          types={enums.productTypes}
          busy={busy}
          onClose={bulkClose.close}
          onAdd={handleAddMany}
        />
      )}
      <ConfirmDialog
        open={removing.open}
        title={`「${removing.target?.name ?? ""}」을(를) 리스트에서 빼시겠습니까?`}
        confirmLabel="빼기"
        busy={busy}
        onConfirm={() => removing.target && void handleProduct(removing.target, false)}
        onCancel={removing.hide}
      >
        이 리스트의 가격 리스트와 카테고리 배정에서도 빠집니다.
      </ConfirmDialog>
    </ProductFrame>
  );
}

/** 전체 · 미배정만 - 카테고리 리스트가 있을 때만(없으면 api 가 미배정을 세지 않아 미배정만은 늘 빈 목록이다). 데모 담은 상품 머리 오른쪽 */
function UnassignedSwitch({ value, onChange }: { value: boolean; onChange: (onlyUnassigned: boolean) => void }) {
  const item = (label: string, on: boolean, next: boolean) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(next)}
      className="h-[26px] px-[10px] text-[13px] font-medium text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink"
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="담은 상품 보기" className="flex divide-x divide-erp-button-line overflow-hidden rounded-[2px] border border-erp-button-line bg-white">
      {item("전체", !value, false)}
      {item("미배정만", value, true)}
    </div>
  );
}

/**
 * 적용 점포 - 고른 점포 전체를 한 번에 저장한다. 폐점한 점포는 조회만 되고 보내지 않아도 남는다.
 * busy 는 담은 상품과 같이 쓴다 - 상품을 넣는 중에 저장하면 옛 updatedAt 을 보내 혼자 쓰는데도 409 가 난다.
 * 이 리스트로 판매 중인 점포(기본 줄 · 끝나지 않은 기간 줄)를 빼면 api 가 409 LIST_IN_USE_BY_STORES 로 막는다 - 「적용 점포 빼기 불가」 팝업(판매 중인 점포 표)을 띄우고
 * 막힌 점포를 다시 체크한다. 응답에 막힌 점포가 없으면(모양이 맞지 않음) 어느 점포인지 몰라 뺀 점포를 모두 되돌린다. 저장된 것이 없어 리스트의 updatedAt 도 그대로라 다시 저장할 때 같은 값을 보낸다(2026-12-24).
 */
function StoreBox({ list, editable, busy, onBusy }: { list: ProductListView; editable: boolean; busy: boolean; onBusy: (busy: boolean) => void }) {
  const toast = useToast();
  const save = useAction(updateProductListStoresAction, { overlay: false });
  const { detail: choices, failed: choicesFailed } = useDetail<ProductChoices>("/products/choices");
  const closed = list.stores.filter((s) => s.storeStatusCode === CLOSED);
  const saved = list.stores.filter((s) => s.storeStatusCode !== CLOSED);
  const [picked, setPicked] = useState<MappingStore[]>(saved);
  const [failed, setFailed] = useState("");
  const [blocked, setBlocked] = useState<InUseBlock | null>(null);
  const changed = picked.length !== saved.length || picked.some((s) => !saved.some((x) => x.storeId === s.storeId));

  const handleSave = async () => {
    onBusy(true);
    setFailed("");
    const result = await save(list.productListId, picked.map((s) => s.storeId), list.updatedAt).catch(unknownResult("적용 점포 저장"));
    onBusy(false);
    if (result.ok) return toast("saved");
    // code 로 가른다 - code 없는 409 는 다른 관리자가 먼저 고친 것이다
    const block = inUseConflictOf("product", "remove", result);
    if (block) {
      const unknown = block.stores.length === 0;
      setBlocked(unknown ? { ...block, note: "어느 점포인지 확인하지 못해 뺀 점포를 모두 되돌렸습니다." } : block);
      // 막힌 점포를 다시 체크한다 - 저장 전 점포(saved)에 있는 것만, 저장 전 순서로. 저장을 기다리는 동안 바꾼 선택도 유지되게 지금 값(cur)에서 셈한다
      setPicked((cur) => restoreBlocked(cur, saved, unknown ? saved : block.stores));
      return;
    }
    // 다른 관리자가 먼저 고쳤으면 서버 액션이 최신 내용을 받는다 - 점포가 바뀌었으면 이 상자가 새로 그려져 띠가 사라지므로 토스트로도 알린다
    if (result.status === 409 || result.status === 404) toast(result.message);
    setFailed(result.message);
  };

  return (
    <GrayBox title="적용 점포" count={list.stores.length}>
      {editable ? (
        <>
          {failed && <FailedBand message={failed} />}
          {choicesFailed && <FailedBand message={`점포를 불러오지 못했습니다. ${choicesFailed}`} />}
          <StoreMappingPicker
            panelOpen
            short
            options={choices?.stores ?? []}
            picked={picked}
            onChange={(next) => {
              setPicked(next);
              setFailed("");
            }}
            loading={!choices && !choicesFailed}
            failed={!!choicesFailed}
          />
          {closed.length > 0 && <ClosedStores stores={closed} />}
          <div className="flex items-center gap-[12px]">
            <GuideNote>이 리스트로 판매 중인 점포(기본 상품 리스트이거나 적용 기간이 끝나지 않은 점포)는 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.</GuideNote>
            <span className="ml-auto shrink-0">
              <Button disabled={!changed || busy} onClick={() => void handleSave()}>
                저장
              </Button>
            </span>
          </div>
        </>
      ) : list.stores.length ? (
        <Chips>
          {list.stores.map((s) => (
            <StoreChip key={s.storeId} store={s} />
          ))}
        </Chips>
      ) : (
        <p className="text-[14px] text-erp-muted">적용한 점포가 없습니다.</p>
      )}
      <InUseStoresDialog block={blocked} onClose={() => setBlocked(null)} />
    </GrayBox>
  );
}
