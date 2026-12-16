"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { RoundButton } from "@/components/common";
import { FloatingCard } from "@/components/site/floating-card";

/**
 * 급여명세서의 [근로계약 보기] · [출퇴근 기록 보기] — 다른 화면으로 옮기지 않고, 시작 가이드 미니 카드처럼 화면 위에 떠 있는 카드(FloatingCard)에
 * 이 명세서를 계산한 근로계약 값 · 산정 기간의 출퇴근 기록을 보인다. 끌어 옮기고 작게 볼 수 있어 명세서 금액을 고치면서 옆에 띄워 둔다
 * (근로계약 2026-12-07 · 출퇴근 기록 2026-12-11 통합테스트 사용자 지정). 같은 버튼이 검토 사유 · 급여 산정 기준 두 곳에 있어, 카드는 Provider 가
 * 한 장만 그리고 버튼이 무엇을 보일지 고른다(리뷰 — 버튼마다 카드를 두면 겹쳤다). 닫으면 포커스를 연 버튼으로 돌려준다(DESIGN.md Slide Panel 과 같은 뜻).
 */
export type PeekCard = {
  title: ReactNode;
  content: ReactNode;
  /** 크게 볼 화면 — 카드 맨 아래 「… 이동 ›」 */
  href: string;
  hrefLabel: string;
  /** 접었을 때 알약 글자 */
  pillLabel: string;
};
export type PeekKind = "contract" | "attendance";

const PeekContext = createContext<((kind: PeekKind, opener: HTMLButtonElement | null) => void) | null>(null);

export function PeekProvider({ cards, children }: { cards: Partial<Record<PeekKind, PeekCard>>; children: ReactNode }) {
  const [kind, setKind] = useState<PeekKind | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const show = useCallback((next: PeekKind, button: HTMLButtonElement | null) => {
    opener.current = button;
    setKind(next);
  }, []);
  const close = useCallback(() => {
    setKind(null);
    requestAnimationFrame(() => opener.current?.focus());
  }, []);
  const card = kind ? cards[kind] : undefined;
  return (
    <PeekContext value={show}>
      {children}
      {/* 카드를 바꾸면 처음 자리 · 펼친 채로 다시 연다(key) */}
      <FloatingCard
        key={kind ?? "none"}
        open={!!card}
        title={card?.title}
        pillLabel={card?.pillLabel ?? ""}
        foldLabel="작게 보기"
        onClose={close}
        footer={
          card && (
            <Link href={card.href} className="text-[14px] font-medium text-erp-brand hover:underline">
              {card.hrefLabel} ›
            </Link>
          )
        }
      >
        {card?.content}
      </FloatingCard>
    </PeekContext>
  );
}

export function PeekButton({ kind, children }: { kind: PeekKind; children: ReactNode }) {
  const show = useContext(PeekContext);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <RoundButton ref={ref} onClick={() => show?.(kind, ref.current)}>
      {children}
    </RoundButton>
  );
}
