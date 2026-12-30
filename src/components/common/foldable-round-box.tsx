"use client";

import { useState, type ReactNode } from "react";
import { RoundBox } from "./round-box";

/**
 * 접고 펼 수 있는 확인 상자 — 「급여명세서 수정 및 처리내역」처럼 줄이 많아 오른쪽 단을 길게 미는 상자에 쓴다(2026-12-11 통합테스트 사용자 지정). 점포 상세 「변경이력」도 쓴다(2026-12-30 사용자 지정)
 * 처음엔 접힌 채다(2026-12-11 통합테스트 사용자 지정). 제목 줄 오른쪽 끝 [접기 ˄] · [펼치기 ˅] 글자 버튼(처리내역 줄 [더보기]와 같은 13px 500)으로 내용만 숨기고 제목 줄은 남긴다
 */
export function FoldableRoundBox({ title, children }: { title: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <RoundBox
      title={title}
      folded={!open}
      action={
        <button
          type="button"
          aria-expanded={open}
          className="flex shrink-0 cursor-pointer items-center gap-[4px] text-[13px] font-medium text-erp-label transition-colors duration-150 hover:text-erp-ink"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "접기" : "펼치기"}
          <svg
            aria-hidden
            viewBox="0 0 12 12"
            className={`size-[12px] transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      }
    >
      {children}
    </RoundBox>
  );
}
