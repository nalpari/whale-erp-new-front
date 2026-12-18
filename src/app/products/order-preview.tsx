"use client";

import { useState } from "react";
import { BadgePill } from "../product-badges/badge-pill";
import { changeCount, minCountOf, startCountOf, totalOf, type PreviewCounts, type PreviewProduct, type PreviewSet } from "./order-preview-model";
import { won } from "./product-parts";

const STEP = "grid size-[22px] place-items-center rounded-[2px] border border-erp-button-line bg-white text-[14px] leading-none text-erp-ink disabled:cursor-not-allowed disabled:opacity-40";
const OPTION = "inline-flex h-[30px] items-center gap-[6px] rounded-[2px] border px-[8px] text-[13px] text-erp-ink";

/**
 * 주문 화면 미리보기 - 손님이 고르듯 눌러 금액을 본다. 저장과 상관없다.
 * 옵션이 바뀌면 고른 것을 처음 값으로 되돌린다(안쪽을 새로 그린다).
 */
export function OrderPreview({ product }: { product: PreviewProduct }) {
  return (
    <section aria-label="주문 화면 미리보기" className="flex flex-col gap-[12px] rounded-[8px] border border-[#c9d1de] bg-white px-[20px] py-[16px]">
      <h3 className="border-b border-[#c9d1de] pb-[12px] text-[15px] font-semibold text-erp-ink">주문 화면 미리보기</h3>
      <div className="flex flex-col gap-[4px] rounded-[4px] bg-erp-thead-bg px-[12px] py-[10px]">
        {product.badges.length > 0 && (
          <span className="flex flex-wrap gap-[4px]">
            {product.badges.map((b) => (
              <BadgePill key={b.productBadgeId} name={b.name} color={b.color} />
            ))}
          </span>
        )}
        <b className="text-[15px] font-semibold break-all text-erp-ink">{product.name}</b>
        {product.description && <span className="text-[13px] leading-[1.5] break-all text-erp-label">{product.description}</span>}
        <b className="text-[14px] font-semibold text-erp-ink">{won(product.price)}</b>
      </div>
      <Choices key={JSON.stringify(product.groups)} product={product} />
    </section>
  );
}

function Choices({ product }: { product: PreviewProduct }) {
  const [counts, setCounts] = useState<PreviewCounts>({});
  return (
    <>
      {product.groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-[10px] rounded-[4px] border border-erp-panel-line px-[12px] py-[10px]">
          <b className="truncate text-[14px] font-semibold text-erp-ink">{group.title}</b>
          {group.sets.length ? (
            group.sets.map((set) => <PreviewOptions key={set.key} set={set} counts={counts} onChange={setCounts} />)
          ) : (
            <span className="text-[13px] text-erp-muted">고를 옵션이 없습니다.</span>
          )}
        </div>
      ))}
      <div className="flex items-center border-t border-erp-divider pt-[12px] text-[14px] font-medium text-erp-label">
        결제 금액
        <b aria-live="polite" className="ml-auto text-[18px] font-semibold text-erp-ink">
          {won(totalOf(product, counts))}
        </b>
      </div>
    </>
  );
}

function PreviewOptions({ set, counts, onChange }: { set: PreviewSet; counts: PreviewCounts; onChange: (next: PreviewCounts) => void }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-[6px]">
      <legend className="mb-[6px] flex max-w-full items-center gap-[6px]">
        <span className="truncate text-[13px] font-semibold text-erp-ink">{set.name}</span>
        <span className="shrink-0 rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[4px] text-[12px] font-medium text-erp-sub">{set.isRequired ? "필수" : "선택"}</span>
        {set.isMultiple && <span className="shrink-0 text-[12px] text-erp-label">여러 개</span>}
      </legend>
      <div className="flex flex-wrap gap-[6px]">
        {!set.options.length && <span className="text-[13px] text-erp-muted">옵션 없음</span>}
        {set.options.map((option) => {
          const count = counts[option.key] ?? startCountOf(option);
          const change = (next: number) => onChange(changeCount(counts, set, option, next));
          const price = option.price > 0 && <span className="shrink-0 text-erp-label">+{option.price.toLocaleString("ko-KR")}</span>;
          const tone = `${OPTION} ${count ? "border-erp-brand" : "border-erp-field-line"}`;
          if (option.max)
            return (
              <span key={option.key} className={tone}>
                {option.name}
                {price}
                <button type="button" aria-label={`${option.name} 빼기`} disabled={count <= minCountOf(option)} onClick={() => change(count - 1)} className={STEP}>
                  -
                </button>
                <b className="w-[14px] text-center font-semibold">{count}</b>
                <button type="button" aria-label={`${option.name} 더하기`} disabled={count >= option.max} onClick={() => change(count + 1)} className={STEP}>
                  +
                </button>
                <span className={`text-[12px] ${count >= option.max ? "text-erp-off" : "text-erp-label"}`}>최대 {option.max}개</span>
              </span>
            );
          return (
            <label key={option.key} className={tone}>
              <input type={set.isMultiple ? "checkbox" : "radio"} name={`preview-${set.key}`} checked={count > 0} onChange={(e) => change(e.target.checked ? 1 : 0)} className="accent-erp-brand" />
              {option.name}
              {price}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
