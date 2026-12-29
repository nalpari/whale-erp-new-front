"use client";

import { NoticeBand } from "@/components/common";

/** 다른 점포에 복사 뒤 일부 적용 안내 띠(데모 copied) — 닫기 전까지 남는다. 모두 적용이면 띠 없이 토스트만 */
export function CopyBand({ value, onClose }: { value: { title: string; lines: string[] }; onClose: () => void }) {
  return (
    <div className="relative">
      <NoticeBand
        tone="info"
        title={value.title}
        detail={
          <ul className="mt-[4px] list-disc pl-[18px]">
            {value.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        }
      />
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="absolute top-[10px] right-[10px] grid size-[26px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 hover:text-erp-ink"
      >
        <svg viewBox="0 0 8 8" className="size-[10px] stroke-current" aria-hidden="true">
          <path d="M1 1l6 6M7 1L1 7" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      </button>
    </div>
  );
}
