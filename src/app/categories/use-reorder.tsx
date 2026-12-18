"use client";

import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";

// 손잡이(⋮⋮)를 잡아 줄을 끌어 옮긴다 - 분류 트리와 배정 상품 표가 같이 쓴다(데모 master/categories). 놓을 자리는 줄 위쪽 반이면 그 앞, 아래쪽 반이면 그 뒤이고
// 2px 선으로 보인다. 표(DataTable)는 줄 모양을 받지 않아 선은 감싼 상자 위에 겹쳐 그린다. 키보드는 줄 안에서 Alt+↑ · ↓.

export function useReorder({
  enabled,
  canDrop = () => true,
  onMove,
  onStep,
}: {
  enabled: boolean;
  /** 이 자리에 놓을 수 있는가(같은 묶음인가) */
  canDrop?: (id: number, target: number) => boolean;
  onMove: (id: number, target: number, after: boolean) => void;
  /** 한 칸 옮기기. 옮겼으면 화면 낭독기에 알릴 말, 끝이라 못 옮겼으면 null */
  onStep: (id: number, step: -1 | 1) => string | null;
}) {
  // 손잡이를 눌렀을 때만 줄이 끌린다 - 줄을 늘 끌 수 있게 두면 글자를 고르거나 링크를 누를 때 끌린다
  const [armed, setArmed] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const end = () => {
    setArmed(null);
    setDragging(null);
    setLine(null);
  };
  const isAfter = (e: DragEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientY >= rect.top + rect.height / 2;
  };
  const isTarget = (id: number) => dragging !== null && dragging !== id && canDrop(dragging, id);

  const rowProps = (id: number) =>
    enabled
      ? {
          draggable: armed === id,
          onDragStart: (e: DragEvent<HTMLElement>) => {
            setDragging(id);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(id));
          },
          onDragOver: (e: DragEvent<HTMLElement>) => {
            if (!isTarget(id)) return setLine(null);
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            const box = e.currentTarget.closest("[data-reorder]")?.getBoundingClientRect();
            const rect = e.currentTarget.getBoundingClientRect();
            if (box) setLine((isAfter(e) ? rect.bottom : rect.top) - box.top);
          },
          onDrop: (e: DragEvent<HTMLElement>) => {
            if (!isTarget(id) || dragging === null) return;
            e.preventDefault();
            onMove(dragging, id, isAfter(e));
            end();
          },
          onDragEnd: end,
          onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
            if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
            e.preventDefault();
            const message = onStep(id, e.key === "ArrowUp" ? -1 : 1);
            if (message) setSaid(message);
          },
        }
      : {};

  const grip = (id: number, name: string) =>
    enabled ? (
      <button
        type="button"
        title="끌어서 순서를 바꿉니다 (Alt + ↑ ↓)"
        aria-label={`${name} 순서 옮기기 - Alt 와 위 · 아래 화살표`}
        onPointerDown={() => setArmed(id)}
        onPointerUp={() => setArmed(null)}
        className="grid h-[24px] w-[16px] shrink-0 cursor-grab! place-items-center text-erp-muted transition-colors duration-150 ease-out hover:text-erp-brand active:cursor-grabbing!"
      >
        <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true" fill="currentColor">
          {[2, 6, 10].flatMap((y) => [2, 6].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1" />))}
        </svg>
      </button>
    ) : null;

  const wrap = (children: ReactNode) => (
    <div data-reorder className="relative">
      {children}
      {line !== null && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-[1] h-[2px] bg-erp-brand" style={{ top: line - 1 }} />}
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </div>
  );

  return { rowProps, grip, wrap, dragging };
}
