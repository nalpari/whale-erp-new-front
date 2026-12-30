"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { POPOVER } from "./date-field";
import { ClockIcon, TimeColumns, usePopoverPlace, useTimeText } from "./time-parts";

const NO_SUBSCRIBE = () => () => {};
const HAS_POPOVER = () => "popover" in HTMLElement.prototype;

// 껍데기(테두리)는 칸 하나이고 안의 두 입력은 테두리가 없다 — 포커스하면 칸 전체 테두리가 바뀐다. 캐럿 · 아웃라인은 FIELD_BOX 와 같이 ! 로 고정한다.
const INPUT = "w-[52px] bg-transparent text-center text-[14px] tabular-nums text-erp-ink outline-none! caret-erp-ink! placeholder:text-erp-label disabled:opacity-40 no-autofill-button";

/**
 * 시작 ~ 종료를 한 칸에서 고르는 시간 칸(2026-12-30 사용자 지정 — 전엔 TimeField 두 칸이라 판을 두 번 열어야 했다).
 * 시계 버튼을 누르면 판 하나에 시작 · 종료의 시 · 분이 나란히 나오고 [확인]으로 닫는다. 고르는 대로 값이 바뀐다. 직접 치는 규칙은 TimeField 와 같다(`useTimeText`).
 */
export function TimeRangeField({
  value,
  onChange,
  minuteStep = 1,
  disabled,
  "aria-label": label,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  value: { start: string; end: string };
  onChange: (value: { start: string; end: string }) => void;
  /** 판의 분 간격 — TimeField 와 같다 */
  minuteStep?: number;
  disabled?: boolean;
  "aria-label": string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const canPopover = useSyncExternalStore(NO_SUBSCRIBE, HAS_POPOVER, () => true);
  const { wrap, pop } = usePopoverPlace(open);
  const trigger = useRef<HTMLButtonElement>(null);
  const popId = useId();

  const start = useTimeText(value.start, "", (next) => onChange({ ...value, start: next }));
  const end = useTimeText(value.end, "", (next) => onChange({ ...value, end: next }));
  const sides = [
    { name: "시작", time: start },
    { name: "종료", time: end },
  ];

  const close = () => {
    pop.current?.hidePopover();
    trigger.current?.focus();
  };
  const handleClear = () => {
    start.setText("");
    end.setText("");
    onChange({ start: "", end: "" });
    close();
  };

  return (
    <div
      ref={wrap}
      role="group"
      aria-label={label}
      className={`relative flex h-[34px] w-[178px] items-center rounded-[2px] border pl-[6px] transition-[border-color] duration-150 ease-out focus-within:border-erp-brand ${open ? "border-erp-brand" : "border-erp-field-line"} ${disabled ? "bg-erp-thead-bg" : "bg-white"}`}
    >
      {sides.map(({ name, time }, i) => (
        <span key={name} className="flex items-center">
          {i > 0 && (
            <span aria-hidden className="px-[4px] text-[14px] text-erp-label">
              ~
            </span>
          )}
          <input
            value={time.text}
            disabled={disabled}
            inputMode="numeric"
            autoComplete="off"
            placeholder="HH:MM"
            aria-label={`${label} ${name}`}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(e) => time.type(e.target.value)}
            onBlur={(e) => time.commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") time.commit(e.currentTarget.value);
            }}
            className={INPUT}
          />
        </span>
      ))}
      {canPopover && (
        <button
          ref={trigger}
          type="button"
          disabled={disabled}
          popoverTarget={popId}
          aria-label={`${label} 시간 선택`}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="ml-auto grid h-full w-[30px] shrink-0 place-items-center text-erp-label disabled:opacity-40"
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
        aria-label={`${label} 시간 선택`}
        onToggle={(e) => {
          const opened = (e.nativeEvent as ToggleEvent).newState === "open";
          setOpen(opened);
          if (!opened && document.activeElement === document.body) trigger.current?.focus();
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && next !== trigger.current && !e.currentTarget.contains(next)) pop.current?.hidePopover();
        }}
        className={`${POPOVER} w-[307px]!`}
      >
        {open && (
          <>
            <div className="flex">
              {sides.map(({ name, time }, i) => (
                <div key={name} role="group" aria-label={name} className={`flex flex-col gap-[8px] ${i > 0 ? "ml-[16px] border-l border-erp-divider pl-[16px]" : ""}`}>
                  <p className="flex justify-center gap-[6px] text-[14px] font-medium">
                    {name}
                    <span className="tabular-nums text-erp-label">{time.current ?? "--:--"}</span>
                  </p>
                  <TimeColumns hourFirst value={time.current} minuteStep={minuteStep} label={name} onPick={time.pick} />
                </div>
              ))}
            </div>
            <div className="mt-[12px] flex justify-between border-t border-erp-divider pt-[12px] text-[13px]">
              <button type="button" onClick={handleClear} className="text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink">
                지우기
              </button>
              <button type="button" onClick={close} className="font-medium text-erp-brand transition-colors duration-150 ease-out hover:text-erp-ink">
                확인
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
