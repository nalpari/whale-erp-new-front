"use client";

import { useState, type PointerEvent } from "react";
import { clipSpan, dayDiff, monthFirst, packRows, type Span } from "./apply-cal";
import { addDays } from "./apply-model";
import s from "./apply.module.css";

export type MiniBar = { key: number; span: Span; tone: "now" | "soon" | "end" | "bad"; text: string };

// 전체 흐름 띠(데모 gm) — 늘 12달. 기간을 작은 막대로, 아래 달력이 보이는 구간을 회청 상자로 그린다. 띠를 누르거나 상자를 끌면 달력이 그 자리로 간다.
// 달력이 띠 밖으로 가면 띠가 따라 옮겨진다(끄는 동안은 옮기지 않는다).
export function ApplyMinimap({
  bars,
  baseName,
  view,
  selected,
  today,
  onGo,
  onPick,
}: {
  bars: MiniBar[];
  baseName: string;
  /** 아래 달력이 보이는 구간 */
  view: Span;
  selected: number | null;
  today: string;
  /** 달력의 왼쪽 끝을 이 날로 */
  onGo: (first: string) => void;
  onPick: (key: number) => void;
}) {
  const [first, setFirst] = useState(() => monthFirst(today, -3));
  const [drag, setDrag] = useState<{ x: number; from: string; width: number } | null>(null);
  const last = addDays(monthFirst(first, 12), -1);
  const total = dayDiff(first, last) + 1;
  if (!drag && view.from < first) setFirst(monthFirst(view.from, 0));
  else if (!drag && view.to > last) setFirst(monthFirst(view.to, -11));

  const pct = (date: string) => (dayDiff(first, date) / total) * 100;
  const place = (span: Span) => ({ left: `${pct(span.from)}%`, width: `${pct(addDays(span.to, 1)) - pct(span.from)}%` });
  const { rows, count } = packRows(bars.map((b) => b.span));
  const before = bars.filter((b) => b.span.to < first).sort((a, b) => b.span.to.localeCompare(a.span.to));
  const after = bars.filter((b) => b.span.from > last).sort((a, b) => a.span.from.localeCompare(b.span.from));
  const shownView = clipSpan(view, first, last);

  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as Element).closest("button")) return;
    const box = e.currentTarget.firstElementChild!.getBoundingClientRect();
    const date = addDays(first, Math.min(total - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * total))));
    // 상자 안을 누르면 그대로 끌고, 밖을 누르면 그 날을 가운데로 옮긴 뒤 이어서 끈다
    const from = view.from <= date && date <= view.to ? view.from : addDays(date, -Math.floor((dayDiff(view.from, view.to) + 1) / 2));
    if (from !== view.from) onGo(from);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: e.clientX, from, width: box.width });
  };
  const more = (list: MiniBar[], label: string, text: string) =>
    list.length > 0 && (
      <button type="button" aria-label={`${label}에 기간 ${list.length}개`} title={`${label}에 기간 ${list.length}개 - 누르면 가장 가까운 기간으로`} onClick={() => onGo(addDays(list[0].span.from, -7))}>
        {text}
      </button>
    );

  return (
    <div className={`${s.gm} ${drag ? s["is-drag"] : ""}`}>
      <div className={s.gm__lbl}>
        전체
        <small>
          {first.slice(2, 7).replace("-", ".")} ~ {last.slice(2, 7).replace("-", ".")}
        </small>
        {before.length + after.length > 0 && (
          <span className={s.gm__more}>
            {more(before, "앞", `‹ ${before.length}`)}
            {more(after, "뒤", `${after.length} ›`)}
          </span>
        )}
      </div>
      <div
        className={s.gm__track}
        tabIndex={0}
        role="group"
        aria-label={`전체 흐름 ${first.slice(0, 7)} ~ ${last.slice(0, 7)} - 기간 상품 리스트 ${bars.length}개. 왼쪽 오른쪽 화살표로 한 주씩 옮깁니다`}
        onPointerDown={start}
        onPointerMove={(e) => drag && onGo(addDays(drag.from, Math.round(((e.clientX - drag.x) / drag.width) * total)))}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          onGo(addDays(view.from, e.key === "ArrowRight" ? 7 : -7));
        }}
      >
        <div className={s.gm__in}>
          <div className={s.gm__mons}>
            {Array.from({ length: 12 }, (_, i) => monthFirst(first, i)).map((m) => {
              const isJanuary = m.slice(5, 7) === "01";
              return (
                <span key={m} className={`${s.gm__mon} ${isJanuary ? s["gm__mon--y"] : ""}`} style={place({ from: m, to: addDays(monthFirst(m, 1), -1) })}>
                  {isJanuary ? m.slice(0, 4) : `${Number(m.slice(5, 7))}월`}
                </span>
              );
            })}
          </div>
          <div className={`${s.gm__lane} ${s["has-base"]}`} style={{ height: Math.max(1, count) * 12 - 2 }} title={`바탕 - 기본 ${baseName}`}>
            {bars.map((b, i) => {
              const span = clipSpan(b.span, first, last);
              if (!span) return null;
              const { left, width } = place(span);
              return (
                <button
                  key={b.key}
                  type="button"
                  tabIndex={-1}
                  className={`${s.gm__bar} ${s[`gm__bar--${b.tone}`]} ${selected === b.key ? s["is-sel"] : ""}`}
                  style={{ left, width: `max(4px, ${width})`, top: rows[i] * 12 }}
                  title={`${b.text} - 누르면 그 기간으로`}
                  aria-label={b.text}
                  onClick={() => onPick(b.key)}
                />
              );
            })}
          </div>
          <div className={s.gm__now} style={{ left: `${pct(today)}%` }} title={`오늘 ${today.slice(5)}`} />
          {shownView && <div className={s.gm__view} style={place(shownView)} />}
        </div>
      </div>
    </div>
  );
}
