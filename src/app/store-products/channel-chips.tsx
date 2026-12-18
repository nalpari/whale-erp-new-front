"use client";

import type { EnumValue } from "@/lib/enums";
import { labelOf } from "@/lib/enums";

// 판매 채널 칩(데모 chip) — 26px · 13px. 켜짐은 흰 바탕 · 회청 테두리 · 500, 꺼짐은 표 머리 바탕 · 줄 긋기 · 회색. 누르면 그 채널 판매를 켜고 끈다.
export function ChannelChips({
  name,
  codes,
  services,
  offCodes,
  disabled,
  onToggle,
}: {
  /** 화면 읽기용 이름(상품 · 옵션) */
  name: string;
  codes: string[];
  services: EnumValue[];
  offCodes: string[];
  disabled: boolean;
  onToggle: (serviceCode: string, isOnSale: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap gap-[4px]">
      {codes.map((code) => {
        const on = !offCodes.includes(code);
        const label = labelOf(services, code);
        return (
          <button
            key={code}
            type="button"
            aria-pressed={on}
            aria-label={`${name} ${label} 판매`}
            disabled={disabled}
            onClick={() => onToggle(code, !on)}
            className={`inline-flex h-[26px] items-center rounded-[2px] border px-[8px] text-[13px] whitespace-nowrap transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-60 ${
              on ? "border-erp-brand bg-white font-medium text-erp-ink hover:bg-erp-subtle" : "border-erp-thead-line bg-erp-thead-bg text-erp-label line-through hover:text-erp-ink"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
