"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, ConfirmDialog, DataTable, FailedBand, GuideNote, NoticeBand, RoundLink, RowButton, SummaryStrip, Tag, useAction, useToast, type Column } from "@/components/common";
import { unknownResult, useDetail, useDialog } from "@/components/base-info/parts";
import { useCanOpen, useMenuPermission, usePagePermission } from "@/components/site/session-gate";
import { StoreMappingPicker, type MappingStore } from "@/components/site/store-mapping-picker";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import { MENU_CODE } from "@/lib/menus";
import type { ProductInProductList, ProductListDetail } from "@/lib/product-lists";
import type { ProductChoices } from "@/lib/products";
import { listHref, LISTS_PATH as CATEGORY_LISTS_PATH } from "../../../categories/category-model";
import { CLOSED, isClosedOnly } from "../../product-form-model";
import { ActiveBadge, ActiveControl, CategoryText, Chips, ClosedStores, DeleteControl, DetailHead, GrayBox, NameWithCode, Nil, ProductFrame, PromotionText, StoreChip, useBpPath, won } from "../../product-parts";
import { ProductFinder } from "../../search-combo";
import { changeProductListActiveAction, deleteProductListAction, setProductInListAction, updateProductListStoresAction } from "../actions";
import { ListNameDialog } from "../list-name-dialog";

type PriceList = ProductListDetail["priceLists"][number];

/** 상품 리스트 상세 - 담은 상품 · 적용 점포는 여기서 바로 고친다. 카테고리 리스트는 카테고리 정보 관리에서 고치고, 가격 리스트는 가격 정보 관리에서 고친다 */
export function ProductListDetailView({ list, enums, backHref }: { list: ProductListDetail; enums: Record<"priceListTypes" | "promotionStatuses", EnumValue[]>; backHref: string }) {
  const at = useBpPath();
  const toast = useToast();
  const can = usePagePermission();
  const canOpenCategories = useCanOpen("/categories");
  const canOpenPrices = useCanOpen("/prices");
  // [가격 리스트 등록]은 가격 정보 관리의 등록 권한이 있을 때만 - 열 수만 있으면 눌러도 「권한이 없습니다」만 보인다
  const priceMenu = useMenuPermission(MENU_CODE.prices);
  const canCreatePrice = canOpenPrices && priceMenu.create;
  const rename = useDialog<true>();
  const removing = useDialog<ProductInProductList>();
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
    toast(result.ok ? `「${product.name}」을(를) ${isIncluded ? "넣었습니다" : "뺐습니다"}.` : result.message);
  };

  const unassigned = list.products.filter((p) => p.isUnassigned).length;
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
              onSave={async (next) => {
                const result = await changeActive(id, next);
                if (result.ok) toast(`${next ? "활성" : "비활성"}으로 변경되었습니다.`);
                return result;
              }}
            />,
            `최종수정 ${formatDate(list.updatedAt)}${list.updatedByName ? ` · ${list.updatedByName}` : ""}`,
          ]}
        >
          {can.delete && (
            <DeleteControl
              title="이 상품 리스트를 삭제하시겠습니까?"
              gone="이미 지워진 상품 리스트입니다."
              blockedReason={blockedReasonOf(list)}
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
            { label: "담은 상품", value: `${list.products.length.toLocaleString("ko-KR")}개` },
            { label: "카테고리 미배정", value: unassigned ? <span className="text-erp-off">{unassigned.toLocaleString("ko-KR")}개</span> : "0개" },
            { label: "카테고리 리스트", value: list.categoryList?.name ?? <Nil /> },
            { label: "가격 리스트", value: `${list.priceLists.length}개` },
            { label: "적용 점포", value: `${list.stores.length.toLocaleString("ko-KR")}개점` },
          ]}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start gap-[24px]">
        <div className="flex min-w-0 flex-col gap-[24px]">
          <section className="flex flex-col gap-[10px]">
            {can.update && (
              <div className="flex w-[480px] max-w-full">
                <ProductFinder
                  label="리스트에 넣을 상품"
                  placeholder="상품명 또는 상품 코드로 넣기"
                  disabled={busy}
                  isDisabled={(p) => list.products.some((x) => x.productId === p.productId)}
                  asideOf={(p) => (list.products.some((x) => x.productId === p.productId) ? "담음" : won(p.standardPriceAmount))}
                  onPick={(p) => void handleProduct(p, true)}
                />
              </div>
            )}
            <GrayBox title="담은 상품" count={list.products.length} flush>
              <DataTable columns={columns} rows={list.products} rowKey={(p) => p.productId} empty="담은 상품이 없습니다." headVariant="plain" />
            </GrayBox>
          </section>
          {/* 담은 상품만 바뀌면 고르던 점포를 지키고, 저장된 점포가 바뀌면 새로 시작한다 */}
          <StoreBox key={list.stores.map((s) => s.storeId).join()} list={list} editable={can.update} busy={busy} onBusy={setBusy} />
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
        </div>
      </div>

      {rename.target && <ListNameDialog key={rename.key} list={list} open={rename.open} onClose={rename.hide} />}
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

/** 지울 수 없는 이유 - 적용한 점포가 있다(api 409 와 같은 문구). 폐점한 점포는 뺄 수 없으니 비활성으로 이끈다 */
function blockedReasonOf({ isDeletable, stores }: ProductListDetail): string | undefined {
  if (isDeletable) return undefined;
  return isClosedOnly(stores)
    ? `폐점한 점포 ${stores.length}개에 적용했던 리스트라 삭제할 수 없습니다. 비활성으로 바꿔 주세요.`
    : `${stores.length}개 점포가 쓰는 리스트입니다. 적용 점포를 먼저 빼 주세요.`;
}

/**
 * 적용 점포 - 고른 점포 전체를 한 번에 저장한다. 폐점한 점포는 조회만 되고 보내지 않아도 남는다.
 * busy 는 담은 상품과 같이 쓴다 - 상품을 넣는 중에 저장하면 옛 updatedAt 을 보내 혼자 쓰는데도 409 가 난다.
 */
function StoreBox({ list, editable, busy, onBusy }: { list: ProductListDetail; editable: boolean; busy: boolean; onBusy: (busy: boolean) => void }) {
  const toast = useToast();
  const save = useAction(updateProductListStoresAction, { overlay: false });
  const { detail: choices, failed: choicesFailed } = useDetail<ProductChoices>("/products/choices");
  const closed = list.stores.filter((s) => s.storeStatusCode === CLOSED);
  const saved = list.stores.filter((s) => s.storeStatusCode !== CLOSED);
  const [picked, setPicked] = useState<MappingStore[]>(saved);
  const [failed, setFailed] = useState("");
  const changed = picked.length !== saved.length || picked.some((s) => !saved.some((x) => x.storeId === s.storeId));

  const handleSave = async () => {
    onBusy(true);
    setFailed("");
    const result = await save(list.productListId, picked.map((s) => s.storeId), list.updatedAt).catch(unknownResult("적용 점포 저장"));
    onBusy(false);
    if (result.ok) return toast("saved");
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
            <GuideNote>점포를 빼면 그 점포의 이 리스트 기간 줄은 빠지고, 이 리스트가 기본이던 점포는 기본 상품 리스트가 표준 상품 리스트로 돌아갑니다.</GuideNote>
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
    </GrayBox>
  );
}
