"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { RoundButton } from "@/components/common";
import { FloatingCard } from "@/components/site/floating-card";

/**
 * 급여명세서의 [근로계약 보기] — 근로계약 상세로 옮기지 않고, 시작 가이드 미니 카드처럼 화면 위에 떠 있는 카드(FloatingCard)에 이 명세서를 계산한
 * 근로계약의 값만 보인다. 끌어 옮기고 작게 볼 수 있어 명세서 금액을 고치면서 옆에 띄워 둔다(2026-12-07 사용자 지정 — 처음엔 넓은 팝업이었다).
 * [근로계약 보기]는 검토 사유 「근로계약 변경」 줄과 급여 산정 기준 「근로계약」 줄 두 곳에 있어, 카드는 Provider 가 한 번만 그리고 두 버튼이 같은
 * 카드를 연다(리뷰 — 버튼마다 카드를 두면 두 장이 겹쳤다). 닫으면 포커스를 연 버튼으로 돌려준다(DESIGN.md Slide Panel 과 같은 뜻).
 */
const PeekContext = createContext<((opener: HTMLButtonElement | null) => void) | null>(null);

export function ContractPeekProvider({ href, title, content, children }: { href: string; title: ReactNode; content: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const show = useCallback((button: HTMLButtonElement | null) => {
    opener.current = button;
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }, []);
  return (
    <PeekContext value={show}>
      {children}
      <FloatingCard
        open={open}
        title={title}
        pillLabel="근로계약 크게 보기"
        foldLabel="작게 보기"
        onClose={close}
        footer={
          <Link href={href} className="text-[14px] font-medium text-erp-brand hover:underline">
            근로계약 상세로 이동 ›
          </Link>
        }
      >
        {content}
      </FloatingCard>
    </PeekContext>
  );
}

export function ContractPeekButton() {
  const show = useContext(PeekContext);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <RoundButton ref={ref} onClick={() => show?.(ref.current)}>
      근로계약 보기
    </RoundButton>
  );
}
