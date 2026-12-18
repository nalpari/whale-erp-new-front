"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button, type ButtonVariant } from "./button";

const WIDTH = { base: "w-[420px]", wide: "w-[480px]", large: "w-[600px]" };

// 확인창. 네이티브 <dialog> 를 showModal 로 띄워 최상위 레이어 · 포커스 가두기 · Esc 닫기를 브라우저에 맡긴다.
// 떠 있는 것이라 그림자는 팝업 하나의 값만 쓴다(DESIGN.md Elevation). 닫히면 포커스는 브라우저가 연 요소로 돌려준다.
// 여닫음은 부모가 open 으로 쥔다 — Esc · 취소는 onCancel 로 알린다.
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "확인",
  confirmVariant,
  cancelLabel = "취소",
  busy,
  confirmDisabled,
  wide,
  leading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  /** 확인 버튼 색. 기본은 primary, 되돌리기 어려운 동작(퇴직 처리)은 danger(1팀 동의 2026-10-27). */
  confirmVariant?: ButtonVariant;
  /** null 이면 취소 버튼 없이 확인 하나만 둔다 — 알리기만 하는 결과 창. Esc 는 그대로 onCancel 이다. */
  cancelLabel?: string | null;
  /** 확인 동작이 도는 동안 두 버튼을 막는다. */
  busy?: boolean;
  /** 확인 버튼만 막는다 — 조건을 못 채운 동작(예: 폐점 조건 미충족). 취소는 그대로 누를 수 있다. */
  confirmDisabled?: boolean;
  /** 안내가 긴 창은 480 으로 넓힌다(기본 420). "large" 는 표를 담는 창 600(BP 휴일 겹침 확인, 2026-10-30 사용자 지정) */
  wide?: boolean | "large";
  /** 버튼 줄 왼쪽 끝에 두는 동작 — 점포 공지 팝업의 [삭제](2026-12-16) */
  leading?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 한 화면에 확인창이 여럿 있어도(그룹 BP 적용 · 이동 확인 등) 제목 id 가 겹치지 않게 한다.
  const titleId = useId();

  const openRef = useRef(open);
  // 닫힘(close) 처리가 부모의 최신 open 을 보게 그린 직후 바로 맞춘다
  useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Esc 는 브라우저가 바로 닫지 않게 막고 부모에게 맡긴다 — open 과 실제 상태가 어긋나지 않게.
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      // 사용자 동작 없이 뜬 창은 크롬이 Esc 막기를 무시하고 바로 닫는다(close watcher, Chrome 120~). 부모가 아직 열어 두면 다시 연다 —
      // 닫힌 줄 모르면 다시 열지 못한다(「로그인 만료」 팝업이 그러면 화면이 멈춘 채 남는다). 부모가 닫는 중이면 다음 그리기에서 open 이 false 다
      onClose={() =>
        setTimeout(() => {
          if (openRef.current && ref.current && !ref.current.open) ref.current.showModal();
        })
      }
      // #ebebeb 팝업 테두리는 Figma 에 한 번만 나오는 색이라 토큰이 없다(DESIGN.md Popups).
      className={`m-auto max-w-[calc(100vw-32px)] rounded-[2px] border border-[#ebebeb] bg-white p-[23px] text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] backdrop:bg-erp-nav/40 ${
        wide === "large" ? WIDTH.large : wide ? WIDTH.wide : WIDTH.base
      }`}
    >
      <h2 id={titleId} className="text-[18px] font-semibold">
        {title}
      </h2>
      <div className="mt-[12px] text-[14px] leading-[1.6] break-keep">{children}</div>
      <div className="mt-[24px] flex justify-end gap-[6px]">
        {leading && <div className="mr-auto">{leading}</div>}
        {cancelLabel !== null && (
          <Button variant="off" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        )}
        <Button variant={confirmVariant} onClick={onConfirm} disabled={busy || confirmDisabled}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
