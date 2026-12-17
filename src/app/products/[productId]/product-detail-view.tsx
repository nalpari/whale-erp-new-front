"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Badge, Button, DataTable, DetailTable, NoticeBand, SummaryStrip, Tag, useAction, useToast, type Column, type DetailRow } from "@/components/common";
import { useDialog } from "@/components/base-info/parts";
import { useCanOpen, usePagePermission } from "@/components/site/session-gate";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate, formatDateTime, wasUpdated } from "@/lib/format";
import type { ProductDetail, ProductOptionSet } from "@/lib/products";
import { BadgePill } from "../../product-badges/badge-pill";
import { changeProductActiveAction, deleteProductAction } from "../actions";
import { OrderPreview } from "../order-preview";
import { previewOf } from "../order-preview-model";
import { categoryLabel, COMMON, componentLabels, formOf } from "../product-form-model";
import {
  ActiveBadge,
  ActiveControl,
  Chip,
  Chips,
  DeleteControl,
  DetailHead,
  GrayBox,
  Nil,
  ProductFrame,
  ProductPicture,
  PromotionText,
  StoreChip,
  useBpPath,
  won,
} from "../product-parts";
import { withBack } from "../products-query";
import { ProductStoresDialog } from "./product-stores-dialog";

type Enums = Record<"types" | "taxTypes" | "priceListTypes" | "promotionStatuses", EnumValue[]>;
type Option = ProductOptionSet["options"][number];
type PriceList = ProductDetail["priceLists"][number];

const Sub = ({ children }: { children: ReactNode }) => <span className="text-[13px] text-erp-label">{children}</span>;
const Empty = ({ children }: { children: ReactNode }) => <p className="text-[14px] text-erp-muted">{children}</p>;
const when = (at: string, by: string | null) => `${formatDateTime(at)}${by ? ` · ${by}` : ""}`;

/** 지울 수 없는 이유 - 세트에 들어 있거나 활성화한 적이 있다(api 409 와 같은 규칙) */
function blockedReasonOf(d: ProductDetail): string | undefined {
  if (d.isDeletable) return undefined;
  if (d.setProductCount > 0) return `세트 상품 ${d.setProductCount}개에 연결된 상품입니다. 세트에서 먼저 빼 주세요.`;
  return "활성화한 적이 있는 상품은 삭제할 수 없습니다. 비활성으로 바꿔 주세요.";
}

export function ProductDetailView({ product: d, enums, backHref, imageFailed }: { product: ProductDetail; enums: Enums; backHref: string; imageFailed: string | null }) {
  const at = useBpPath();
  const toast = useToast();
  const can = usePagePermission();
  const canOpenOptions = useCanOpen("/option-products");
  const changeActive = useAction(changeProductActiveAction, { overlay: false });
  const remove = useAction(deleteProductAction, { overlay: false });
  const stores = useDialog<true>();
  const isSet = d.productType === "SET";
  // api 는 등록할 때 수정자 · 수정 일시도 채운다 - 등록 뒤 고친 적이 없으면 「-」
  const isEdited = wasUpdated(d.createdAt, d.updatedAt);
  const labels = componentLabels(d.components.map((c) => ({ productId: c.componentProductId, name: c.name })));
  const bundles = [
    ...(isSet && !d.optionSets.length ? [] : [{ key: COMMON, title: "세트 공통", sets: d.optionSets }]),
    ...d.components.map((c, i) => ({ key: String(c.productComponentId), title: labels[i], sets: c.optionSets })),
  ];
  const setCount = bundles.reduce((n, b) => n + b.sets.length, 0);
  const firstCategory = d.categories[0];

  const basic: DetailRow[] = [
    { label: "상품 유형", value: labelOf(enums.types, d.productType) },
    { label: "과세 구분", value: labelOf(enums.taxTypes, d.taxType) },
    {
      label: "상품 뱃지",
      multiline: true,
      value: d.badges.length ? (
        <span className="flex flex-wrap items-center gap-[6px]">
          {d.badges.map((b) => (
            <span key={b.productBadgeId} className="inline-flex items-center gap-[4px]">
              <BadgePill name={b.name} color={b.color} />
              {!b.isActive && <Sub>비활성</Sub>}
            </span>
          ))}
        </span>
      ) : (
        <Nil />
      ),
    },
    { label: "목록 이미지", multiline: true, value: d.image ? <ProductPicture url={d.image.url} alt={`${d.name} 목록 이미지`} size="size-[120px]" /> : <Nil /> },
    { label: "상품소개", multiline: true, value: d.description ? <span className="break-all whitespace-pre-line">{d.description}</span> : <Nil /> },
    ...([["영어 이름", d.nameEn], ["일본어 이름", d.nameJa], ["중국어 간체", d.nameZhHans], ["중국어 번체", d.nameZhHant]] as const).map(([label, value]) => ({
      label,
      value: value ? <span className="truncate">{value}</span> : <Nil />,
    })),
    { label: "등록", value: when(d.createdAt, d.createdByName) },
    { label: "최종수정", value: isEdited ? when(d.updatedAt, d.updatedByName) : <Nil /> },
  ];

  const componentColumns: Column<ProductDetail["components"][number]>[] = [
    { header: "순번", width: "w-[60px]", cell: (c) => d.components.indexOf(c) + 1 },
    {
      header: "상품명",
      align: "left",
      cell: (c) => (
        <Link href={at(`/products/${c.componentProductId}`)} className="block truncate text-erp-link hover:underline">
          {labels[d.components.indexOf(c)]}
        </Link>
      ),
    },
    { header: "상품 코드", width: "w-[120px]", cell: (c) => c.productCode },
    { header: "상태", width: "w-[80px]", cell: (c) => <ActiveBadge isActive={c.isActive} /> },
  ];
  const priceColumns: Column<PriceList>[] = [
    { header: "가격 리스트", align: "left", cell: (p) => p.name },
    { header: "유형", width: "w-[90px]", cell: (p) => <Tag>{labelOf(enums.priceListTypes, p.priceListType)}</Tag> },
    { header: "기간", width: "w-[230px]", cell: (p) => <PromotionText statuses={enums.promotionStatuses} status={p.promotionStatus} startDate={p.startDate} endDate={p.endDate} /> },
    { header: "기본 가격", width: "w-[120px]", align: "right", cell: (p) => (p.basePriceAmount === null ? <Nil /> : won(p.basePriceAmount)) },
  ];

  return (
    <ProductFrame>
      <div className="flex flex-col gap-[12px]">
        <ImageFailedNotice message={imageFailed} />
        <DetailHead
          name={d.name}
          meta={[
            <ActiveControl
              key="active"
              subject="상품"
              isActive={d.isActive}
              disabled={!can.update}
              offNote="비활성 상품은 부가서비스와 점포에 보이지 않습니다."
              onSave={async (next) => {
                const result = await changeActive(d.productId, next);
                if (result.ok) toast(`${next ? "활성" : "비활성"}으로 변경되었습니다.`);
                return result;
              }}
            />,
            d.productCode,
            <Tag key="type">{labelOf(enums.types, d.productType)}</Tag>,
          ]}
        >
          {can.delete && (
            <DeleteControl title="이 상품을 삭제하시겠습니까?" gone="이미 지워진 상품입니다." blockedReason={blockedReasonOf(d)} listHref={backHref} onDelete={() => remove(d.productId)}>
              삭제하면 복구할 수 없습니다.
            </DeleteControl>
          )}
          {can.update && (
            <Button variant="soft" href={at(withBack(`/products/${d.productId}/edit`, backHref))}>
              수정
            </Button>
          )}
          <Button href={at(backHref)}>목록</Button>
        </DetailHead>
        {!d.isActive && <NoticeBand tone="info" title="비활성 상품은 부가서비스와 점포에 보이지 않습니다." />}
        <SummaryStrip
          cells={[
            { label: "표준가격", value: won(d.standardPriceAmount) },
            {
              label: "카테고리",
              value: d.isUnassigned ? (
                <span className="text-erp-off">미배정</span>
              ) : (
                <>
                  {categoryLabel(firstCategory)}
                  {d.categories.length > 1 && <span className="ml-[4px] text-erp-label">외 {d.categories.length - 1}</span>}
                </>
              ),
            },
            ...(isSet ? [{ label: "연결 상품", value: `${d.components.length}개` }] : []),
            { label: "옵션", value: setCount ? `묶음 ${setCount}개` : "없음" },
            { label: "상품 리스트", value: `${d.productLists.length}개` },
            { label: "대상 점포", value: d.isAllStores ? "전체" : `${d.stores.length.toLocaleString("ko-KR")}개점` },
            { label: "최종수정", value: isEdited ? formatDate(d.updatedAt) : <Nil /> },
          ]}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start gap-[24px]">
        <div className="flex min-w-0 flex-col gap-[24px]">
          <DetailTable title="기본 정보" rows={basic} />
          {isSet && (
            <GrayBox title="연결 상품" count={d.components.length} flush>
              <DataTable columns={componentColumns} rows={d.components} rowKey={(c) => c.productComponentId} empty="넣은 상품이 없습니다." headVariant="plain" />
            </GrayBox>
          )}
          <GrayBox
            title="옵션"
            count={setCount}
            action={
              canOpenOptions && (
                <Link href={at("/option-products")} className="text-[14px] text-erp-link hover:underline">
                  옵션 상품 관리 ›
                </Link>
              )
            }
          >
            {setCount ? (
              bundles.map((b) => (
                <div key={b.key} className="flex flex-col gap-[12px]">
                  {isSet && <p className="text-[14px] font-semibold text-erp-ink">{b.title}</p>}
                  {b.sets.length ? b.sets.map((s) => <OptionSetTable key={s.productOptionSetId} set={s} />) : <Empty>옵션이 없습니다.</Empty>}
                </div>
              ))
            ) : (
              <Empty>옵션이 없습니다.</Empty>
            )}
          </GrayBox>
          <GrayBox title="가격 리스트" count={d.priceLists.length} flush>
            <DataTable columns={priceColumns} rows={d.priceLists} rowKey={(p) => p.priceListId} empty="들어간 가격 리스트가 없습니다." headVariant="plain" />
          </GrayBox>
        </div>

        <div className="flex min-w-0 flex-col gap-[24px]">
          <GrayBox title="카테고리" count={d.categories.length}>
            {d.categories.length ? (
              <Chips>
                {d.categories.map((c) => (
                  <Chip key={c.categoryId}>
                    <span className="truncate">{categoryLabel(c)}</span>
                    {!c.isUsed && <Sub>미사용</Sub>}
                  </Chip>
                ))}
              </Chips>
            ) : (
              <Empty>배정한 카테고리가 없습니다.</Empty>
            )}
            {d.categoryLists.map((c) => (
              <div key={`${c.categoryListId}-${c.productListId}`} className="flex flex-wrap items-center gap-[8px] text-[14px]">
                <span className="font-medium text-erp-label">{c.name}</span>
                {c.categories.length ? <span>{c.categories.map(categoryLabel).join(", ")}</span> : <Badge tone="off">미배정</Badge>}
              </div>
            ))}
          </GrayBox>
          <GrayBox title="상품 리스트" count={d.productLists.length}>
            {d.productLists.length ? (
              <Chips>
                {d.productLists.map((l) => (
                  <Chip key={l.productListId}>
                    <Link href={at(`/products/lists/${l.productListId}`)} className="truncate text-erp-link hover:underline">
                      {l.name}
                    </Link>
                    {!l.isActive && <Sub>비활성</Sub>}
                  </Chip>
                ))}
              </Chips>
            ) : (
              <Empty>담긴 상품 리스트가 없습니다.</Empty>
            )}
          </GrayBox>
          <GrayBox
            title="대상 점포"
            count={d.isAllStores ? undefined : d.stores.length}
            action={
              can.update && (
                <Button variant="soft" onClick={() => stores.show(true)}>
                  대상 점포 설정
                </Button>
              )
            }
          >
            {d.isAllStores ? (
              <p className="text-[14px] text-erp-ink">전체 - 표준 상품 리스트를 쓰는 모든 점포에 보입니다.</p>
            ) : (
              <Chips>
                {d.stores.map((s) => (
                  <StoreChip key={s.storeId} store={s} />
                ))}
              </Chips>
            )}
          </GrayBox>
          <OrderPreview product={previewOf(formOf(d), d.badges)} />
        </div>
      </div>
      {stores.target && <ProductStoresDialog key={stores.key} product={d} open={stores.open} onClose={stores.hide} />}
    </ProductFrame>
  );
}

/** 옵션 묶음 하나 - 이름 · 필수/선택 · 다중/단일선택과 옵션 표 */
function OptionSetTable({ set }: { set: ProductOptionSet }) {
  const columns: Column<Option>[] = [
    { header: "옵션 상품명", align: "left", cell: (o) => <span className="truncate">{o.name}</span> },
    { header: "코드", width: "w-[100px]", cell: (o) => o.optionProductCode },
    { header: "추가 가격", width: "w-[110px]", align: "right", cell: (o) => won(o.extraPriceAmount) },
    { header: "수량입력", width: "w-[130px]", cell: (o) => (o.maxQuantity ? `최대 ${o.maxQuantity}${o.defaultQuantity ? ` · 기본 ${o.defaultQuantity}` : ""}` : <Nil />) },
    { header: "기본선택", width: "w-[80px]", cell: (o) => (o.isDefault ? "기본" : <Nil />) },
    // 옵션 상품 자체가 비활성이면 이 상품에서 사용으로 두어도 손님에게 보이지 않는다
    { header: "상태", width: "w-[80px]", cell: (o) => (!o.isOptionProductActive ? <Badge tone="closed">비활성</Badge> : <Badge tone={o.isActive ? "on" : "closed"}>{o.isActive ? "사용" : "미사용"}</Badge>) },
  ];
  return (
    <section className="flex flex-col gap-[8px]">
      <p className="flex flex-wrap items-center gap-[6px] text-[14px] font-medium text-erp-ink">
        <span className="break-all">{set.name}</span>
        <Tag>{set.isRequired ? "필수" : "선택"}</Tag>
        <Tag>{set.isMultiple ? "다중선택" : "단일선택"}</Tag>
        {!set.isActive && <Badge tone="closed">미사용</Badge>}
      </p>
      <DataTable columns={columns} rows={set.options} rowKey={(o) => o.productOptionId} empty="옵션이 없습니다." headVariant="plain" />
    </section>
  );
}

/** 저장 직후 목록 이미지만 실패했을 때의 띠 - 주소의 ?imageFailed= 는 한 번 알리고 지운다(점포 상세와 같은 방식) */
function ImageFailedNotice({ message }: { message: string | null }) {
  const [shown] = useState(message);
  useEffect(() => {
    if (!message) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("imageFailed");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [message]);
  return shown ? <NoticeBand title="목록 이미지를 확인해 주세요." detail={shown} /> : null;
}
