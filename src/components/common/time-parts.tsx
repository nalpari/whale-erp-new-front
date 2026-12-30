"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { colonizeTime, isTime, pad, parseTime, pickerMinutes } from "./date-math";

// TimeField(시각 하나) · TimeRangeField(시작 ~ 끝)가 함께 쓰는 부품 — 직접 치는 값의 규칙 · 시 · 분 두 열 · 판 자리가 두 칸에서 갈라지지 않게 한곳에 둔다.

const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));

const COL = "flex h-[200px] w-[56px] flex-col gap-[2px] overflow-y-auto overscroll-contain pr-[2px] [scrollbar-width:thin]";
const CELL = "grid h-[30px] w-full shrink-0 place-items-center rounded-[2px] text-[14px] tabular-nums transition-colors duration-150 ease-out";

/** 치는 글자와 HH:MM 값 — 치는 중에는 다 친 값만 내보내고, 칸을 벗어날 때(Enter) 시간으로 읽히면 HH:MM 으로 맞춘다 */
export function useTimeText(controlled: string | undefined, defaultValue: string, onChange?: (value: string) => void) {
  const [text, setText] = useState(controlled ?? defaultValue);
  // 부모가 값을 바꾸면 칸도 따라간다(DateField 와 같은 방식).
  const [synced, setSynced] = useState(controlled);
  if (controlled !== undefined && controlled !== synced) {
    setSynced(controlled);
    setText(controlled);
  }

  // 치는 중에는 다 친 HH:MM 과 빈 값만 내보낸다 — 덜 친 값이 부모로 가면 제어 모드가 칸을 덮어쓴다.
  const type = (raw: string) => {
    const next = colonizeTime(raw);
    setText(next);
    if (isTime(next)) onChange?.(next);
    else if (!next) onChange?.("");
  };

  // 친 값을 HH:MM 으로 맞춰 내보낸다 — 칸을 벗어날 때와 Enter 를 누를 때 같다(Enter 로 바로 제출해도 화면에 보이는 값이 넘어가게).
  // 값이 그대로면 내보내지 않는다(쓰는 쪽이 서버 거절 문장을 지우지 않게).
  const commit = (raw: string) => {
    const t = parseTime(raw);
    if (t) {
      setText(t);
      if (t !== controlled) onChange?.(t);
    } else if (raw && raw !== controlled) {
      // 시간으로 안 읽히면 지우지 않고 그대로 넘겨 저장 검사가 알리게 한다 — 조용히 지우면 넣으려던 시각이 사라진다.
      onChange?.(raw);
    }
  };

  /** 판에서 고른 값 */
  const pick = (next: string) => {
    setText(next);
    onChange?.(next);
  };

  return { text, setText, type, commit, pick, current: isTime(text) ? text : parseTime(text) };
}

/** 칸(wrap) · 판(pop) ref — 판을 칸 바로 아래에, 모자라면 위로 둔다(DateField 와 같다). 열 때 고른 시 · 분이 줄 가운데에 오게 맞춘다 */
export function usePopoverPlace(open: boolean) {
  const wrap = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = pop.current;
      const anchor = wrap.current;
      if (!el || !anchor) return;
      const r = anchor.getBoundingClientRect();
      const below = window.innerHeight - r.bottom > el.offsetHeight + 16;
      el.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - el.offsetWidth - 8))}px`;
      el.style.top = `${Math.max(8, below ? r.bottom + 6 : r.top - el.offsetHeight - 6)}px`;
    };
    place();
    pop.current?.querySelectorAll<HTMLElement>('[aria-selected="true"]').forEach((el) => el.scrollIntoView({ block: "center" }));
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [open]);
  return { wrap, pop };
}

/** 시계 — 달력 버튼 자리 · 크기에 맞춘 선 그림(색은 감싸는 버튼의 글자색) */
export const ClockIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-[15px]">
    <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 4.75V8l2.25 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * 시 · 분 두 열. 판이 열려 있는 동안만 그린다 — 닫으면 옮겨 간 칸 · 먼저 고른 분이 함께 비워진다.
 * onPick 의 done: 시 · 분을 모두 정했는지 — TimeField 는 이때 판을 닫는다
 */
export function TimeColumns({ value, minuteStep, label, onPick, hourFirst = false }: {
  /** 시가 비어 있으면 분을 막는다 — [확인]으로 닫는 범위 칸에서 분만 고른 채 닫혀 고른 값이 사라지지 않게 */
  hourFirst?: boolean;
  value: string | null;
  minuteStep: number;
  /** 한 판에 두 묶음이 있을 때 목록 이름 앞에 붙인다(「시작 시」 · 「시작 분」) */
  label?: string;
  onPick: (next: string, done: boolean) => void;
}) {
  // 방향키로 옮겨 간 칸 — Tab 정지점(tabIndex 0)은 이 칸이다. 비면 고른 칸(없으면 첫 칸).
  const [cursor, setCursor] = useState<{ hour: string | null; minute: string | null }>({ hour: null, minute: null });
  // 시가 비어 있을 때 먼저 고른 분 — 시를 09 로 채워 닫지 않고, 시를 고르면 함께 넣는다(PR #341 재영 리뷰).
  const [pendingMinute, setPendingMinute] = useState<string | null>(null);
  const [hour, minute] = value ? value.split(":") : [null, null];

  // 목록마다 Tab 한 번으로 들어가고(고른 칸, 없으면 첫 칸), 안에서는 위 · 아래 · Home · End 로 옮긴다.
  const moveInList = (list: "hour" | "minute") => (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const options = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    const last = options.length - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowDown" ? Math.min(last, at + 1) : Math.max(0, at - 1);
    e.preventDefault();
    const target = options[next];
    if (!target) return;
    target.focus();
    target.scrollIntoView({ block: "nearest" });
    const moved = target.dataset.value ?? null;
    setCursor((c) => ({ ...c, [list]: moved }));
  };

  const hourStop = cursor.hour ?? hour ?? HOURS[0];
  const shownMinute = pendingMinute ?? minute;
  // 판에서 고르는 분 — 기본 1분 단위(00~59, 2026-11-27 사용자 지정 — 전엔 5분 단위). 정책이 10분 단위인 칸(점포 영업시간 · 브레이크)은 minuteStep 으로 줄인다
  const minutes = pickerMinutes(minuteStep);
  // 친 값의 분이 판에 없으면(간격 밖) 첫 칸이 Tab 정지점이다
  const minuteStop = cursor.minute ?? (shownMinute && minutes.includes(shownMinute) ? shownMinute : minutes[0]);

  const column = (kind: "hour" | "minute", name: string, options: string[], selected: string | null, stop: string, onSelect: (v: string) => void) => (
    <div className="flex flex-col gap-[6px]">
      <p className="text-center text-[12px] text-erp-label">{name}</p>
      <div role="listbox" aria-label={label ? `${label} ${name}` : name} className={COL} onKeyDown={moveInList(kind)}>
        {options.map((v) => (
          <button
            key={v}
            type="button"
            role="option"
            data-value={v}
            tabIndex={v === stop ? 0 : -1}
            aria-selected={v === selected}
            disabled={hourFirst && kind === "minute" && hour === null}
            onClick={() => onSelect(v)}
            className={`${CELL} ${v === selected ? "bg-erp-brand text-white" : "text-erp-ink enabled:hover:bg-erp-thead-bg disabled:cursor-not-allowed disabled:opacity-40"}`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex gap-[8px]">
      {column("hour", "시", HOURS, hour, hourStop, (h) => {
        setPendingMinute(null);
        onPick(`${h}:${shownMinute ?? "00"}`, pendingMinute !== null);
      })}
      {column("minute", "분", minutes, shownMinute, minuteStop, (m) => {
        if (hour === null) setPendingMinute(m);
        else onPick(`${hour}:${m}`, true);
      })}
    </div>
  );
}
