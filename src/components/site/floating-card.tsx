"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// 화면 위에 떠 있는 카드 — 시작 가이드 미니 카드(start-guide/guide-mini-card.tsx)와 같은 모양 · 움직임: 폭 고정 · 흰 바탕 · 회청 1px · 6px 모서리 ·
// 떠 있는 것 그림자, 머리 줄(46px)을 끌어 옮기고 [접기]면 알약 버튼(40px · 100px 모서리)이 되며 알약도 끌어 옮긴다. 바탕을 막지 않아 뒤 화면을
// 그대로 쓸 수 있다. 급여명세서 [근로계약 보기]가 처음 쓴다(2026-12-07 사용자 지정 — 「미니가이드처럼 접고 이동할 수 있게」).

const HEAD_HEIGHT = 46;

export function FloatingCard({
  open,
  title,
  pillLabel,
  foldLabel = "접기",
  width = 640,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: ReactNode;
  /** 접었을 때 알약 버튼 글자 · 제목이 글자가 아닐 때 카드 이름(aria-label) */
  pillLabel: string;
  /** 머리 줄의 접기 버튼 글자 — 시작 가이드는 「접기」, 근로계약 보기는 「작게 보기」(2026-12-07 사용자 지정) */
  foldLabel?: string;
  width?: number;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const [folded, setFolded] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const boxRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const foldRef = useRef<HTMLButtonElement>(null);
  const draggedRef = useRef(false);

  // 닫았다 다시 열면 펼친 채 처음 자리에서
  if (!open && (folded || pos)) {
    setFolded(false);
    setPos(null);
  }

  // 창을 줄여도 머리 줄 · 알약이 화면 안에 남게 붙잡는다(미니 카드와 같다)
  useEffect(() => {
    const clamp = () => {
      const shown = (pillRef.current ?? boxRef.current)?.getBoundingClientRect();
      const w = shown?.width ?? width;
      const h = pillRef.current ? (shown?.height ?? 40) : HEAD_HEIGHT;
      setPos((p) => p && { left: Math.max(0, Math.min(p.left, window.innerWidth - w)), top: Math.max(0, Math.min(p.top, window.innerHeight - h)) });
    };
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [width]);

  // Esc 로 닫는다 — 접힌 알약일 때도
  useEffect(() => {
    if (!open) return;
    // 가장 안쪽만 닫는다 — 확인창(<dialog> showModal) · 다른 팝업(data-dismiss-open)이 열려 있으면 그쪽이 먼저다. 다른 공통 팝업과 같은 조건(리뷰:
    // 확인창을 Esc 로 취소하면 카드도 함께 닫혔다)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[data-dismiss-open], dialog:modal")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggle = (next: boolean) => {
    setFolded(!next);
    requestAnimationFrame(() => {
      (next ? foldRef : pillRef).current?.focus();
      const box = next ? boxRef.current : null;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      setPos((p) => p && { left: Math.max(0, Math.min(p.left, window.innerWidth - rect.width)), top: Math.max(0, Math.min(p.top, window.innerHeight - rect.height)) });
    });
  };

  /** 머리 줄 · 알약을 끌어 옮긴다. 머리 줄의 버튼을 누른 것은 끌기가 아니고, 알약은 4px 넘게 움직였을 때만 끌기다(미니 카드와 같다) */
  const handleDragStart = (e: React.PointerEvent<HTMLElement>, box: HTMLElement | null) => {
    if (e.button !== 0 || !box) return;
    if (box !== e.currentTarget && (e.target as HTMLElement).closest("button, a")) return;
    const rect = box.getBoundingClientRect();
    const dx = e.clientX - rect.left;
    const dy = e.clientY - rect.top;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    draggedRef.current = false;
    const move = (ev: PointerEvent) => {
      if (!draggedRef.current && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
      draggedRef.current = true;
      setPos({ left: Math.min(Math.max(ev.clientX - dx, 0), window.innerWidth - rect.width), top: Math.min(Math.max(ev.clientY - dy, 0), window.innerHeight - rect.height) });
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    e.preventDefault();
  };

  if (!open) return null;
  // 처음 자리는 오른쪽 아래 24px, 옮겼으면 그 자리
  const place = pos ? "" : "right-[24px] bottom-[24px]";
  const placeStyle = pos ? { left: pos.left, top: pos.top } : undefined;

  if (folded)
    return (
      <button
        ref={pillRef}
        type="button"
        aria-expanded={false}
        title="누르면 펼치고, 끌면 옮길 수 있습니다"
        onPointerDown={(e) => handleDragStart(e, e.currentTarget)}
        onClick={(e) => {
          const dragged = draggedRef.current && e.detail !== 0;
          draggedRef.current = false;
          if (!dragged) toggle(true);
        }}
        style={placeStyle}
        className={`fixed ${place} z-40 flex h-[40px] cursor-pointer touch-none items-center gap-[8px] rounded-full border border-erp-brand bg-white px-[16px] text-[14px] font-medium text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] transition-colors duration-150 ease-out select-none hover:bg-erp-subtle`}
      >
        {pillLabel}
      </button>
    );

  return (
    <aside
      ref={boxRef}
      aria-label={typeof title === "string" ? title : pillLabel}
      style={{ width, ...placeStyle }}
      className={`fixed ${place} z-40 flex max-h-[calc(100dvh-48px)] flex-col rounded-[6px] border border-erp-brand bg-white text-left shadow-[0_2px_6px_rgba(40,47,55,0.08)]`}
    >
      {/* 머리 줄을 잡고 끌어 옮긴다(이동 커서) — touch-none 이라 터치로 끌어도 화면이 스크롤되지 않는다 */}
      <header
        onPointerDown={(e) => handleDragStart(e, boxRef.current)}
        title="끌어서 옮길 수 있습니다"
        className="flex h-[46px] shrink-0 cursor-move touch-none items-center gap-[8px] border-b border-erp-panel-line px-[16px] select-none"
      >
        <b className="flex min-w-0 flex-1 items-center truncate text-[15px] font-semibold text-erp-ink">{title}</b>
        <button ref={foldRef} type="button" aria-expanded onClick={() => toggle(false)} className="text-[13px] text-erp-label hover:text-erp-ink">
          {foldLabel}
        </button>
        <button type="button" aria-label="닫기" onClick={onClose} className="text-[16px] leading-none text-erp-label hover:text-erp-ink">
          ×
        </button>
      </header>
      <div className="flex min-h-0 flex-col gap-[12px] overflow-y-auto px-[16px] py-[14px] text-[14px]">{children}</div>
      {footer && <footer className="flex shrink-0 justify-end gap-[6px] border-t border-erp-panel-line px-[16px] py-[10px]">{footer}</footer>}
    </aside>
  );
}
