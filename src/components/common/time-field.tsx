"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { POPOVER } from "./date-field";
import { floorTime } from "./date-math";
import { FIELD_BOX } from "./theme";
import { ClockIcon, TimeColumns, usePopoverPlace, useTimeText } from "./time-parts";

const NO_SUBSCRIBE = () => () => {};
const HAS_POPOVER = () => "popover" in HTMLElement.prototype;

const FOOT = "text-[13px] transition-colors duration-150 ease-out";

// 시간 입력칸(2026-11-27 사용자 지정 — 네이티브 <input type="time"> 은 칸 안 시 · 분 조각을 하나씩 눌러 바꿔야 해 다루기 어려웠다).
// DateField 처럼 직접 칠 수도 있고(0930 · 9:30 · 9.30 → 09:30, 덜 친 1~3자리는 시각으로 채우지 않는다), 시계 버튼을 누르면 시 · 분 두 열 판에서 고를 수 있다.
// 판은 DateField 와 같은 popover 모양이다. 시를 고르면 분이 없을 때 00분으로 채우고, 분을 고르면 닫는다(시가 비었으면 시를 고를 때까지 연 채 기다린다).
// 값은 네이티브 시간 칸과 같은 HH:MM(24시간)이다. 치는 중에는 다 친 값만 내보내고, 칸을 벗어날 때 시간으로 읽히면 HH:MM 으로 맞춘다.
// 읽히지 않으면 지우지 않고 친 글자를 그대로 내보낸다 — 쓰는 쪽의 저장 검사(「시 · 분까지 입력해 주세요」)가 잡게.
export function TimeField({
  value: controlled,
  defaultValue = "",
  onChange,
  disabled,
  name,
  minuteStep = 1,
  "aria-label": label,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  /** 있으면 제어 모드 — 고른 값은 onChange 로 받는다. 없으면 defaultValue 로 시작한다(디자인 견본 등) */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  name?: string;
  /**
   * 판의 분 간격(분) — 기본 1. 10 이면 00 · 10 · … · 50 만 고르고 [지금]도 그 간격으로 내린다(2026-12-10 점포 영업시간).
   * 칸에 직접 친 값은 막지 않는다 — 간격 밖 값은 쓰는 쪽의 저장 검사가 잡는다
   */
  minuteStep?: number;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
}) {
  const time = useTimeText(controlled, defaultValue, onChange);
  const [open, setOpen] = useState(false);
  const canPopover = useSyncExternalStore(NO_SUBSCRIBE, HAS_POPOVER, () => true);

  const { wrap, pop } = usePopoverPlace(open);
  const trigger = useRef<HTMLButtonElement>(null);
  const popId = useId();

  const set = (next: string, closeAfter: boolean) => {
    time.pick(next);
    if (closeAfter) {
      pop.current?.hidePopover();
      trigger.current?.focus();
    }
  };

  return (
    <div ref={wrap} className="relative">
      <input
        name={name}
        value={time.text}
        disabled={disabled}
        inputMode="numeric"
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        placeholder="HH:MM"
        // Safari 가 칸 오른쪽(시계 왼쪽)에 연락처 자동 채우기 단추(사람 · 화살표)를 띄웠다 — 자동 완성을 끄고 단추도 감춘다
        // (globals.css .no-autofill-button, 2026-11-27 사용자 지정)
        autoComplete="off"
        onChange={(e) => time.type(e.target.value)}
        // 9:05 · 9.05 · 0905 처럼 쳐도 HH:MM 으로 맞춘다(덜 친 1~3자리는 그대로 넘겨 저장 검사가 막는다)
        onBlur={(e) => time.commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") time.commit(e.currentTarget.value);
        }}
        className={`${FIELD_BOX} h-[34px] ${canPopover ? "pr-[34px]" : "pr-[10px]"} pl-[10px] tabular-nums no-autofill-button`}
      />
      {canPopover && (
        <button
          ref={trigger}
          type="button"
          disabled={disabled}
          popoverTarget={popId}
          aria-label={`${label ?? "시간"} 고르기`}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="absolute top-0 right-0 grid h-[34px] w-[30px] place-items-center text-erp-label disabled:opacity-40"
        >
          <ClockIcon />
        </button>
      )}

      <div
        ref={pop}
        id={popId}
        popover="auto"
        hidden={!canPopover}
        role="dialog"
        aria-label={`${label ?? "시간"} 선택`}
        onToggle={(e) => {
          const opened = (e.nativeEvent as ToggleEvent).newState === "open";
          setOpen(opened);
          if (!opened && document.activeElement === document.body) trigger.current?.focus();
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && next !== trigger.current && !e.currentTarget.contains(next)) pop.current?.hidePopover();
        }}
        className={`${POPOVER} w-[164px]!`}
      >
        {open && (
          <>
            <TimeColumns value={time.current} minuteStep={minuteStep} onPick={set} />
            <div className="mt-[12px] flex justify-between border-t border-erp-divider pt-[12px]">
              <button type="button" onClick={() => set("", true)} className={`${FOOT} text-erp-label hover:text-erp-ink`}>
                지우기
              </button>
              <button
                type="button"
                onClick={() => set(floorTime(new Date(), minuteStep), true)}
                className={`${FOOT} text-erp-brand hover:text-erp-ink`}
              >
                지금
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
