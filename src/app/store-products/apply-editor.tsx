"use client";

import type { ReactNode } from "react";
import { DateField, RowButton, Select } from "@/components/common";
import type { EnumValue } from "@/lib/enums";
import { labelOf } from "@/lib/enums";
import type { ApplyChoice } from "@/lib/store-products";
import { promotionChoices, type DraftRow } from "./apply-model";

const dotted = (date: string) => date.replaceAll("-", ".");

// 고른 줄의 편집 칸(데모 고르기 상자의 칸) — 상품 리스트 · (기간이면 시작일 · 종료일) · 일반 가격 · 프로모션. 리스트를 바꾸면 가격 둘은 비운다.
export function ApplyEditor({
  row,
  isBase,
  choices,
  promotionStatuses,
  readonly,
  onChange,
  onRemove,
}: {
  row: DraftRow;
  isBase: boolean;
  choices: ApplyChoice[];
  promotionStatuses: EnumValue[];
  readonly: boolean;
  onChange: (next: DraftRow) => void;
  onRemove: () => void;
}) {
  const choice = choices.find((c) => c.productListId === row.productListId);
  const promotions = choice ? promotionChoices(choice.promotionPriceLists, row, isBase) : [];
  const promotion = choice?.promotionPriceLists.find((p) => p.priceListId === row.promotionPriceListId);
  const idOf = (value: string) => (value === "" ? null : Number(value));
  const field = (label: string, control: ReactNode, note?: ReactNode) => (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-[8px]">
      <span className="text-[14px] font-medium text-erp-label">{label}</span>
      {control}
      {note}
    </div>
  );

  return (
    <div className="flex flex-col gap-[12px] rounded-[4px] border border-[#c9d1de] px-[16px] py-[14px]">
      <div className="flex items-center gap-[10px]">
        <b className="text-[15px] font-semibold">{isBase ? "기본 상품 리스트" : "기간 상품 리스트"}</b>
        {!isBase && !readonly && (
          <span className="ml-auto">
            <RowButton onClick={onRemove}>기간 삭제</RowButton>
          </span>
        )}
      </div>
      <div className="grid grid-cols-4 gap-[18px]">
        {field(
          "상품 리스트",
          <Select
            aria-label="상품 리스트"
            value={row.productListId ?? ""}
            disabled={readonly}
            onChange={(e) => onChange({ ...row, productListId: idOf(e.target.value), generalPriceListId: null, promotionPriceListId: null })}
          >
            {row.productListId === null && <option value="">선택</option>}
            {choices.map((c) => (
              <option key={c.productListId} value={c.productListId}>
                {c.name}
              </option>
            ))}
          </Select>,
        )}
        {!isBase &&
          field(
            "기간",
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[6px]">
              <DateField aria-label="시작일" value={row.startDate ?? ""} disabled={readonly} onChange={(v) => onChange({ ...row, startDate: v || null })} />
              <span className="text-erp-label">~</span>
              <DateField aria-label="종료일" value={row.endDate ?? ""} disabled={readonly} onChange={(v) => onChange({ ...row, endDate: v || null })} />
            </div>,
          )}
        {field(
          "일반 가격",
          choice?.isStandard ? (
            <Select aria-label="일반 가격" value="" disabled>
              <option value="">표준가격</option>
            </Select>
          ) : (
            <Select aria-label="일반 가격" value={row.generalPriceListId ?? ""} disabled={readonly || !choice} onChange={(e) => onChange({ ...row, generalPriceListId: idOf(e.target.value) })}>
              <option value="">선택 안 함(표준가격)</option>
              {choice?.generalPriceLists.map((p) => (
                <option key={p.priceListId} value={p.priceListId}>
                  {p.name}
                </option>
              ))}
            </Select>
          ),
        )}
        {field(
          "프로모션",
          <Select aria-label="프로모션" value={row.promotionPriceListId ?? ""} disabled={readonly || !choice} onChange={(e) => onChange({ ...row, promotionPriceListId: idOf(e.target.value) })}>
            <option value="">선택 안 함</option>
            {/* 저장된 프로모션이 선택지 밖(기간이 바뀌어 겹치지 않음)이어도 고른 값은 보이게 둔다 */}
            {promotion && !promotions.includes(promotion) && <option value={promotion.priceListId}>{promotion.name}</option>}
            {promotions.map((p) => (
              <option key={p.priceListId} value={p.priceListId}>
                {p.name} — {labelOf(promotionStatuses, p.status)}
              </option>
            ))}
          </Select>,
          promotion && <span className="text-[13px] text-erp-label">{`${dotted(promotion.startDate)} ~ ${dotted(promotion.endDate)}`}</span>,
        )}
      </div>
    </div>
  );
}
