"use client";

import type { ReactNode } from "react";
import { Select } from "@/components/common";
import type { ApplyChoice } from "@/lib/store-products";
import { isPromotionOut, spanOf } from "./apply-cal";
import { STANDARD_PRICE, type Combo, type DraftRow } from "./apply-model";
import type { StaleNames } from "./apply-section";
import s from "./apply.module.css";

/** 'MM-DD', 올해가 아니면 'YY.MM.DD' */
export const dayText = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? date.slice(5) : date.slice(2).replaceAll("-", "."));
const idOf = (value: string) => (value === "" ? null : Number(value));

/** 이름 + 칸 한 벌(데모 fld). 경고는 칸 아래 */
function Field({ kind, label, warn, children }: { kind: "list" | "normal" | "promo"; label: string; warn?: string; children: ReactNode }) {
  return (
    <div className={`${s["spd-fld"]} ${s[`spd-fld--${kind}`]}`}>
      <span className={s["spd-fld__lbl"]} aria-hidden="true">
        {label}
      </span>
      <div className={s["spd-ctl"]}>{children}</div>
      {warn && (
        <span role="alert" className={s["spd-fld__warn"]}>
          {warn}
        </span>
      )}
    </div>
  );
}

/** 일반 가격 — 맨 앞 표준가가 늘 있고, 표준 상품 리스트는 표준가격 고정이다 */
export function GeneralField({ choice, value, stale, onChange }: { choice: ApplyChoice | undefined; value: number | null; stale?: Map<number, string>; onChange: (id: number | null) => void }) {
  if (choice?.isStandard && value === null)
    return (
      <Field kind="normal" label="일반 가격">
        <span role="note" aria-label="일반 가격 표준가격 고정" className={s["spd-fixed"]}>
          표준가격 고정
        </span>
      </Field>
    );
  const known = choice?.generalPriceLists.some((p) => p.priceListId === value);
  return (
    <Field kind="normal" label="일반 가격">
      <Select aria-label="일반 가격" value={value ?? ""} disabled={!choice && value === null} onChange={(e) => onChange(idOf(e.target.value))}>
        <option value="">{STANDARD_PRICE}</option>
        {value !== null && !known && <option value={value}>(선택할 수 없음) {stale?.get(value) ?? value}</option>}
        {choice?.generalPriceLists.map((p) => (
          <option key={p.priceListId} value={p.priceListId}>
            {p.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** 프로모션 — 「없음」 + 하나. row 를 주면 기간 밖을 막는다(이미 선택한 것은 유지하고 아래에 경고) */
export function PromotionField({
  choice,
  value,
  stale,
  row,
  isBase = false,
  today,
  onChange,
}: {
  choice: ApplyChoice | undefined;
  value: number | null;
  stale?: Map<number, string>;
  row?: DraftRow;
  isBase?: boolean;
  today: string;
  onChange: (id: number | null) => void;
}) {
  const promotions = choice?.promotionPriceLists ?? [];
  const current = promotions.find((p) => p.priceListId === value);
  const outText = isBase ? "종료" : "기간 밖";
  // 선택지에는 끝난 프로모션이 없다. 지난 기간 줄에 걸린 끝난 프로모션은 정상이라 경고하지 않는다
  const isPast = !!row && !isBase && spanOf(row, today).to < today;
  const warn =
    row && current && isPromotionOut(current, row, isBase, today)
      ? isBase
        ? "이미 끝난 프로모션입니다."
        : "프로모션 기간 밖입니다."
      : row && value !== null && !current && !isPast
        ? "끝났거나 선택할 수 없는 프로모션입니다."
        : undefined;
  return (
    <Field kind="promo" label="프로모션" warn={warn}>
      <Select aria-label="프로모션" value={value ?? ""} disabled={promotions.length === 0 && value === null} onChange={(e) => onChange(idOf(e.target.value))}>
        <option value="">없음</option>
        {value !== null && !current && <option value={value}>(선택할 수 없음) {stale?.get(value) ?? value}</option>}
        {promotions.map((p) => {
          const out = !!row && isPromotionOut(p, row, isBase, today);
          return (
            <option key={p.priceListId} value={p.priceListId} disabled={out && p.priceListId !== value}>
              {`${p.name} (${dayText(p.startDate, today)} ~ ${dayText(p.endDate, today)})${out ? ` · ${outText}` : ""}`}
            </option>
          );
        })}
      </Select>
    </Field>
  );
}

// 상품 리스트 · 일반 가격 · 프로모션 세 칸(데모 edFields) — 기본 줄과 막대 정보 줄이 같이 쓴다. 리스트를 바꾸면 가격 둘은 비운다. 보기만이면 같은 자리에 글자로.
export function ApplyFields({
  row,
  isBase = false,
  choices,
  stale,
  describe,
  readonly,
  today,
  onChange,
}: {
  row: DraftRow;
  isBase?: boolean;
  choices: ApplyChoice[];
  stale: StaleNames;
  describe: (row: DraftRow) => { productListName: string; general: string; promotion: string };
  readonly: boolean;
  today: string;
  onChange: (next: DraftRow) => void;
}) {
  const choice = choices.find((c) => c.productListId === row.productListId);
  if (readonly) {
    const { productListName, general, promotion } = describe(row);
    const text = (value: string) => <span className={`${s["spd-fixed"]} ${s["spd-fixed--text"]}`}>{value}</span>;
    return (
      <div className={s["spd-ed"]}>
        <Field kind="list" label="상품 리스트">
          {text(productListName)}
        </Field>
        <Field kind="normal" label="일반 가격">
          {text(choice?.isStandard ? "표준가격 고정" : general)}
        </Field>
        <Field kind="promo" label="프로모션">
          {text(promotion === "-" ? "없음" : promotion)}
        </Field>
      </div>
    );
  }
  const set = (patch: Partial<Combo>) => onChange({ ...row, ...patch });
  return (
    <div className={s["spd-ed"]}>
      <Field kind="list" label="상품 리스트" warn={isBase && row.productListId === null ? "기본 상품 리스트를 선택해 주세요." : undefined}>
        <Select
          aria-label={isBase ? "기본 상품 리스트" : "상품 리스트"}
          value={row.productListId ?? ""}
          onChange={(e) => set({ productListId: idOf(e.target.value), generalPriceListId: null, promotionPriceListId: null })}
        >
          {row.productListId === null && <option value="">선택</option>}
          {row.productListId !== null && !choice && <option value={row.productListId}>(선택할 수 없음) {stale.lists.get(row.productListId) ?? row.productListId}</option>}
          {choices.map((c) => (
            <option key={c.productListId} value={c.productListId}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <GeneralField choice={choice} value={row.generalPriceListId} stale={stale.generals} onChange={(generalPriceListId) => set({ generalPriceListId })} />
      <PromotionField choice={choice} value={row.promotionPriceListId} stale={stale.promotions} row={row} isBase={isBase} today={today} onChange={(promotionPriceListId) => set({ promotionPriceListId })} />
    </div>
  );
}
