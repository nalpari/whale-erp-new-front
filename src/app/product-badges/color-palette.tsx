"use client";

import { useRef } from "react";
import { BADGE_PALETTE, paletteStep } from "@/lib/badge-colors";

/**
 * 256색 색판(16칸 × 16줄) - 하나를 고르는 라디오 묶음. 화살표로 옮기면 바로 고른다(가로 1칸 · 세로 16칸), Tab 은 고른 칸(아직 없으면 첫 칸) 하나에만 선다.
 * 같은 색이 겹치는 칸이 있어(검정 · 흰색 등) 값이 아니라 칸 번호로 고른다.
 */
export function ColorPalette({ cell, disabled, describedBy, onPick }: { cell: number; disabled?: boolean; describedBy?: string; onPick: (cell: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="색상"
      aria-required
      aria-describedby={describedBy}
      data-palette
      className="grid w-fit shrink-0 grid-cols-[repeat(16,20px)] gap-[2px] rounded-[2px] border border-erp-field-line bg-white p-[6px]"
    >
      {BADGE_PALETTE.map((color, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={cell === i}
          aria-label={color}
          title={color}
          disabled={disabled}
          tabIndex={i === Math.max(0, cell) ? 0 : -1}
          onClick={() => onPick(i)}
          onKeyDown={(e) => {
            const next = paletteStep(i, e.key);
            if (next === null) return;
            e.preventDefault();
            onPick(next);
            ref.current?.querySelectorAll("button")[next]?.focus();
          }}
          className="size-[20px] rounded-[2px] border border-black/10 outline-offset-1 outline-erp-ink focus-visible:outline-2 aria-checked:outline-2"
          style={{ background: color }}
        />
      ))}
    </div>
  );
}
