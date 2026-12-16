"use client";

import { TextField } from "@/components/common";
import { formatPriceInput } from "./option-products-query";

/** 추가 가격 칸 - 「+ [  500] 원」. 숫자만 받아 쉼표를 달고, 비우면 0원이다 */
export function PriceInput({ id, value, readOnly, onChange }: { id: string; value: string; readOnly?: boolean; onChange: (next: string) => void }) {
  return (
    <span className="flex items-center gap-[6px] text-[14px] text-erp-ink">
      +
      <span className="w-[140px] [&_input]:pr-[10px] [&_input]:text-right">
        <TextField id={id} inputMode="numeric" placeholder="0" autoComplete="off" value={value} readOnly={readOnly} onChange={(e) => onChange(formatPriceInput(e.target.value))} />
      </span>
      원
    </span>
  );
}
