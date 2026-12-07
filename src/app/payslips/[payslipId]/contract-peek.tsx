"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { RoundButton } from "@/components/common";
import { FloatingCard } from "@/components/site/floating-card";

/**
 * 급여명세서의 [근로계약 보기] — 근로계약 상세로 옮기지 않고, 시작 가이드 미니 카드처럼 화면 위에 떠 있는 카드(FloatingCard)에 이 명세서를 계산한
 * 근로계약의 값만 보인다. 끌어 옮기고 접을 수 있어 명세서 금액을 고치면서 옆에 띄워 둔다(2026-12-07 사용자 지정 — 처음엔 넓은 팝업이었다).
 * 옮기면 임시저장 전에 고친 금액을 잃을 수 있었다. 내용(children)은 서버가 그려 넘긴다. 전체 계약(조항 · 서명 이력)은 「근로계약 상세로 이동」으로 본다.
 */
export function ContractPeek({ href, children }: { href: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <RoundButton onClick={() => setOpen(true)} aria-expanded={open}>
        근로계약 보기
      </RoundButton>
      <FloatingCard
        open={open}
        title="근로계약"
        pillLabel="근로계약 크게 보기"
        foldLabel="작게 보기"
        onClose={close}
        footer={
          <Link href={href} className="text-[14px] font-medium text-erp-brand hover:underline">
            근로계약 상세로 이동 ›
          </Link>
        }
      >
        {children}
      </FloatingCard>
    </>
  );
}
