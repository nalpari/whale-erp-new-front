"use client";

import { Fragment, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { baseSegments, calendarRange, clampSpan, clipSpan, dayDiff, monthFirst, moveRange, overlapSpans, packRows, resizeRange, spanOf, splitByPastBase, type Span } from "./apply-cal";
import type { BaseHistory } from "@/lib/store-products";
import { periodState } from "./apply-labels";
import { ApplyMinimap, type MiniBar } from "./apply-minimap";
import { addDays, STANDARD_PRICE, type Draft, type DraftRow } from "./apply-model";
import s from "./apply.module.css";

/** 하루 칸 폭. 막대 한 줄 높이(막대 184 + 사이 10) */
export const DAY_WIDTH = 16;
const ROW_HEIGHT = 194;
/** 막대 아래쪽 [상품 보기]가 들어가는 가장 짧은 막대(6일). 더 짧으면 기간은 막대를 눌러 여는 정보 줄, 기본은 위 기본 설정 칸의 버튼을 쓴다 */
const PRODUCTS_BUTTON_MIN = 96;
const TONE = { "진행 중": "now", 예정: "soon", 종료: "end", "-": "bad" } as const;

export type Selected = "base" | number;
export type DropKey = "base" | "new" | number;
type PromotionInfo = { name: string; startDate: string; endDate: string };
export type CalendarHandle = { goTo: (first: string) => void; focusBar: (key: number) => void };

const monthDay = (date: string) => date.slice(5);
const spanText = (span: Span) => `${monthDay(span.from)} ~ ${monthDay(span.to)}`;
const daysOf = (span: Span) => dayDiff(span.from, span.to) + 1;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 끄는 동안 마우스 옆에 뜨는 한 줄 */
export const DragBubble = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <div className={s["spd-bubble"]} aria-hidden="true" style={{ transform: `translate(${x + 16}px, ${y + 18}px)` }}>
    {children}
  </div>
);

const LEGEND = [
  ["base", "기본"],
  ["now", "진행 중"],
  ["soon", "예정"],
  ["end", "종료"],
  ["promo", "프로모션 날"],
  ["bad", "겹침"],
];

// 상품 리스트 일정 가로 달력(데모 spCal 의 판) — 위 기본 줄, 아래 기간 줄. 좌우로 끝없이 넘긴다.
// 막대를 누르면 아래 정보 줄이 열리고, 가운데를 끌면 옮기고 양 끝을 끌면 늘리고 줄인다. 조합 카드를 놓는 자리는 data-drop 으로 알린다(놓는 일은 ApplySection).
export function ApplyCalendar({
  ref,
  draft,
  pastBases,
  plannedFrom = pastBases.length,
  describe,
  promotionOf,
  isPromotionWarned,
  today,
  selected,
  bad,
  locks,
  readonly,
  dropping,
  over,
  onSelect,
  onMove,
  onBaseClick,
  productsButton,
  children,
}: {
  ref: Ref<CalendarHandle>;
  draft: Draft;
  /** 지난 기본(api baseHistories) — 그 날들의 기본 줄은 이 값으로 보이고 바꿀 수 없다(PL-3) */
  pastBases: BaseHistory[];
  /** pastBases 의 이 자리부터는 예정된 기본(api plannedBases) — 「MM-DD부터 · 예정된 기본」으로 보이고 누르지 않는다(PL-3, 2026-12-24 결정) */
  plannedFrom?: number;
  describe: (row: DraftRow) => { productListName: string; general: string; promotion: string };
  promotionOf: (row: DraftRow) => PromotionInfo | undefined;
  /** 프로모션이 그 기간과 맞지 않는가 */
  isPromotionWarned: (row: DraftRow, isBase: boolean) => boolean;
  today: string;
  selected: number | null;
  bad: Record<number, "overlap" | "rev" | "past">;
  /** 저장된 지난 기간 — ended 는 옮기지 않고, running 은 종료일만 오늘 이후로(2026-12-23 사용자 결정) */
  locks: ("ended" | "running" | null)[];
  readonly: boolean;
  /** 카드를 끌거나 집고 있는가 · 지금 가리키는 자리 */
  dropping: boolean;
  over: DropKey | null;
  onSelect: (key: number | null) => void;
  onMove: (key: number, span: Span) => void;
  onBaseClick: () => void;
  /** 기본 · 기간 막대 아래쪽에 놓을 [상품 보기] */
  productsButton: (key: Selected) => ReactNode;
  /** 달력 아래 정보 줄 */
  children: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const lastStart = useRef<string | null>(null);
  const [extra, setExtra] = useState<Span | null>(null);
  const [view, setView] = useState<Span>({ from: addDays(today, -11), to: addDays(today, 45) });
  const [move, setMove] = useState<{ key: number; mode: "move" | "from" | "to"; x: number; y: number; x0: number; origin: Span; span: Span; moved: boolean } | null>(null);

  const spans = draft.periods.map((row) => spanOf(row, today));
  const auto = calendarRange(spans, today);
  const start = extra && extra.from < auto.from ? extra.from : auto.from;
  const end = extra && extra.to > auto.to ? extra.to : auto.to;
  const left = (date: string) => dayDiff(start, date) * DAY_WIDTH;
  const width = (span: Span) => daysOf(span) * DAY_WIDTH;

  const measure = () => {
    const sc = scroll.current;
    if (!sc) return;
    const from = addDays(start, Math.floor(sc.scrollLeft / DAY_WIDTH));
    const to = addDays(start, Math.min(dayDiff(start, end), Math.floor((sc.scrollLeft + sc.clientWidth) / DAY_WIDTH) - 1));
    if (from !== view.from || to !== view.to) setView({ from, to });
  };
  const onResize = useEffectEvent(measure);
  /** 오늘을 보이는 폭의 1/5 자리에 — 오늘 뒤 기간이 더 보이게 */
  const todayLeft = (sc: HTMLElement) => left(today) - Math.min(35 * DAY_WIDTH, Math.round(sc.clientWidth * 0.2));
  // 앞에 달이 붙거나 빠지면 보던 자리가 그대로이게 그만큼 밀어 준다. 처음에는 오늘로
  const keepPlace = useEffectEvent(() => {
    const sc = scroll.current!;
    sc.scrollLeft = lastStart.current === null ? todayLeft(sc) : sc.scrollLeft + dayDiff(start, lastStart.current) * DAY_WIDTH;
    lastStart.current = start;
  });
  useLayoutEffect(() => keepPlace(), [start]);
  useEffect(() => {
    const observer = new ResizeObserver(() => onResize());
    observer.observe(scroll.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => onResize(), [start, end]);

  /** 달력의 왼쪽 끝을 first 로 — 그린 범위 밖이면 그 달까지 붙인 뒤 옮긴다 */
  const goTo = (first: string, smooth = false) => {
    const sc = scroll.current!;
    const last = addDays(first, Math.ceil(sc.clientWidth / DAY_WIDTH) - 1);
    const from = first < start ? monthFirst(first, 0) : start;
    if (first < start || last > end) flushSync(() => setExtra({ from, to: last > end ? addDays(monthFirst(last, 1), -1) : end }));
    sc.scrollTo({ left: dayDiff(from, first) * DAY_WIDTH, behavior: smooth && !reducedMotion() ? "smooth" : "auto" });
  };
  const focusBar = (key: number) => scroll.current?.querySelector<HTMLElement>(`[data-drop="${key}"], [data-bar="${key}"]`)?.focus({ preventScroll: true });
  useImperativeHandle(ref, () => ({ goTo, focusBar }));

  const days = Array.from({ length: dayDiff(start, end) + 1 }, (_, i) => addDays(start, i));
  const months = days.filter((d) => d.endsWith("-01"));
  const mondays = days.filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1);
  const { rows, count } = packRows(spans);
  const laneHeight = count ? count * ROW_HEIGHT + 24 : ROW_HEIGHT + 8;
  const base = describe(draft.base);

  const bars = draft.periods.map((row, key) => {
    const state = periodState(row, today);
    const isRev = bad[key] === "rev" || bad[key] === "past" || state === "-";
    const tone = bad[key] ? "bad" : TONE[state];
    return { key, row, tone, label: isRev ? "날짜 확인" : bad[key] ? "겹침" : state, name: describe(row).productListName, dates: isRev ? `${row.startDate?.slice(5) ?? "시작일 없음"} ~ ${row.endDate?.slice(5) ?? "종료일 없음"}` : spanText(spans[key]), isRev, isEnd: state === "종료", isNow: state === "진행 중", isSoon: state === "예정" };
  });
  const miniBars: MiniBar[] = bars.map((b) => ({ key: b.key, span: spans[b.key], tone: b.tone, text: `${b.name} ${b.dates} · ${b.label}` }));

  const dropClass = (key: DropKey) => (readonly ? "" : `${s.drop} ${dropping ? s["is-ok"] : ""} ${over === key ? s["is-over"] : ""}`);
  const promoBand = (row: DraftRow, span: Span) => {
    const promotion = promotionOf(row);
    const on = promotion && clipSpan({ from: promotion.startDate, to: promotion.endDate }, span.from, span.to);
    return on && <span className={s.ga__promo} style={{ left: dayDiff(span.from, on.from) * DAY_WIDTH, width: width(on) }} title={`프로모션 ${promotion.name} ${spanText(on)}`} />;
  };
  const tags = (row: DraftRow, isBase: boolean) => {
    const { general, promotion } = describe(row);
    const info = promotionOf(row);
    return (
      <span className={s.gb__tags}>
        <span className={s.gb__tag}>
          <b>가격</b>
          <span>{general}</span>
        </span>
        {promotion === "-" ? (
          <span className={s.gb__none}>프로모션 없음</span>
        ) : (
          <span className={`${s.gb__tag} ${s[isPromotionWarned(row, isBase) ? "gb__tag--warn" : "gb__tag--promo"]}`} title={isPromotionWarned(row, isBase) ? `${promotion} - ${isBase ? "종료된 프로모션입니다" : "이 기간과 겹치지 않습니다"}` : promotion}>
            <b>프로모션</b>
            <span>{promotion}</span>
            {info && (
              <em>
                {monthDay(info.startDate)} ~ {monthDay(info.endDate)}
              </em>
            )}
          </span>
        )}
      </span>
    );
  };

  // 고른 막대를 다시 누르면 선택을 해제한다(2026-12-23 사용자 지정)
  const toggle = (key: number) => onSelect(selected === key ? null : key);
  const barDown = (e: PointerEvent<HTMLDivElement>, key: number) => {
    if (e.button !== 0) return;
    if (readonly || locks[key] === "ended") return toggle(key);
    e.currentTarget.setPointerCapture(e.pointerId);
    const mode = ((e.target as HTMLElement).dataset.edge as "from" | "to" | undefined) ?? "move";
    setMove({ key, mode, x: e.clientX, y: e.clientY, x0: e.clientX, origin: spans[key], span: spans[key], moved: false });
  };
  const barMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!move || (!move.moved && Math.abs(e.clientX - move.x0) < 4)) return;
    const delta = Math.round((e.clientX - move.x0) / DAY_WIDTH);
    setMove({ ...move, x: e.clientX, y: e.clientY, moved: true, span: clampSpan(move.mode === "move" ? moveRange(move.origin, delta) : resizeRange(move.origin, move.mode, delta), move.origin, move.mode, locks[move.key], today) });
  };
  const barUp = () => {
    if (!move) return;
    setMove(null);
    if (move.moved && (move.span.from !== move.origin.from || move.span.to !== move.origin.to)) onMove(move.key, move.span);
    else if (!move.moved) toggle(move.key);
  };
  const barKey = (e: KeyboardEvent<HTMLDivElement>, key: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(key);
    } else if (!readonly && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const next = clampSpan(e.shiftKey ? resizeRange(spans[key], "to", delta) : moveRange(spans[key], delta), spans[key], e.shiftKey ? "to" : "move", locks[key], today);
      if (next.from !== spans[key].from || next.to !== spans[key].to) onMove(key, next);
    }
  };

  return (
    <div className={s.ga}>
      <div className={s.ga__tools}>
        <button type="button" className={s.ga__nav} aria-label="이전 4주" onClick={() => goTo(addDays(view.from, -28), true)}>
          ‹
        </button>
        <button type="button" className={s.ga__nav} aria-label="다음 4주" onClick={() => goTo(addDays(view.from, 28), true)}>
          ›
        </button>
        <button type="button" className={s.ga__today} onClick={() => scroll.current!.scrollTo({ left: todayLeft(scroll.current!), behavior: reducedMotion() ? "auto" : "smooth" })}>
          오늘
        </button>
        <span className={s.ga__range}>
          {view.from} ~ {view.to}
        </span>
        <span className={s.ga__legend}>
          {LEGEND.map(([key, label]) => (
            <span key={key}>
              <i className={`${s.ga__lg} ${s[`ga__lg--${key}`]}`} />
              {label}
            </span>
          ))}
        </span>
      </div>
      <ApplyMinimap
        bars={miniBars}
        baseName={base.productListName}
        view={view}
        selected={selected}
        today={today}
        onGo={(first) => goTo(first)}
        onPick={(key) => {
          onSelect(key);
          goTo(addDays(spans[key].from, -7));
          focusBar(key);
        }}
      />
      <div className={s.ga__wrap}>
        <div className={s.ga__labels}>
          <div style={{ height: 53 }}>날짜</div>
          <div className={s.ga__labels__base} style={{ height: 169 }}>기본</div>
          <div className={s.ga__labels__per} style={{ height: laneHeight + 1 }}>
            기간
            {!readonly && <small>날짜 위에 놓기</small>}
          </div>
        </div>
        <div ref={scroll} className={s.ga__scroll} onScroll={measure}>
          <div className={s.ga__canvas} style={{ width: days.length * DAY_WIDTH }}>
            <div className={s.ga__head}>
              {months.map((d) => (
                <div key={d} className={s.ga__month} style={{ left: left(d) }}>
                  {d === start || d.slice(5, 7) === "01" ? `${d.slice(0, 4)}년 ` : ""}
                  {Number(d.slice(5, 7))}월
                </div>
              ))}
              {mondays.map((d) => (
                <div key={d} className={s.ga__wk} style={{ left: left(d) }}>
                  {Number(d.slice(8))}
                </div>
              ))}
            </div>
            {mondays.map((d) => (
              <div key={d} className={s.ga__grid} style={{ left: left(d) }} />
            ))}
            {months.map((d) => (
              <div key={d} className={`${s.ga__grid} ${s["ga__grid--m"]}`} style={{ left: left(d) }} />
            ))}
            <div
              className={`${s.ga__lane} ${s["ga__lane--base"]} ${dropClass("base")}`}
              {...(readonly ? {} : { "data-drop": "base", tabIndex: dropping ? 0 : -1, role: "group", "aria-label": "기본 줄, 놓으면 기본이 바뀝니다" })}
            >
              {splitByPastBase(baseSegments(spans, start, end), pastBases).map((seg) => {
                const w = width(seg);
                const past = seg.past === undefined ? null : pastBases[seg.past];
                if (seg.isBase && past && seg.past! >= plannedFrom)
                  return (
                    <div key={seg.from} className={`${s.ga__seg} ${s["ga__seg--on"]}`} style={{ left: left(seg.from), width: w - 2 }} title={`예정된 기본 ${past.productListName} ${past.startDate?.slice(5)}부터 - 오늘 기본을 바꿔 저장하면 취소됩니다`}>
                      <span>
                        {w > 60 && (
                          <span className={s.ga__seg__in}>
                            <span className={s.gb__name}>{past.productListName}</span>
                            <span className={s.ga__seg__sub}>{past.startDate?.slice(5)}부터 · 예정된 기본</span>
                          </span>
                        )}
                      </span>
                    </div>
                  );
                if (seg.isBase && past)
                  return (
                    <div key={seg.from} className={`${s.ga__seg} ${s["ga__seg--past"]}`} style={{ left: left(seg.from), width: w - 2 }} title={`지난 기본 ${past.productListName} ${spanText(seg)} - 기본을 바꾸기 전 값이라 변경할 수 없습니다`}>
                      <span>
                        {w > 60 && (
                          <span className={s.ga__seg__in}>
                            <span className={s.gb__name}>{past.productListName}</span>
                            <span className={s.ga__seg__sub}>지난 기본 · {[past.generalPriceListName ?? STANDARD_PRICE, past.promotionPriceListName].filter(Boolean).join(" · ")}</span>
                          </span>
                        )}
                      </span>
                    </div>
                  );
                return seg.isBase ? (
                  <Fragment key={seg.from}>
                  <div
                    className={`${s.ga__seg} ${s["ga__seg--on"]} ${s["ga__seg--current"]} ${draft.base.productListId === null ? s["ga__seg--none"] : ""}`}
                    style={{ left: left(seg.from), width: w - 2 }}
                    title={`기본 ${spanText(seg)} - 누르면 위 기본 칸으로`}
                    onClick={onBaseClick}
                  >
                    <span>
                      {w > 60 &&
                        (draft.base.productListId === null ? (
                          "기본 상품 리스트가 없습니다"
                        ) : (
                          <span className={s.ga__seg__in}>
                            <span className={s.gb__name}>{base.productListName}</span>
                            {tags(draft.base, true)}
                          </span>
                        ))}
                    </span>
                    {promoBand(draft.base, seg)}
                  </div>
                  {/* 기간 막대처럼 위에 겹친다. 긴 막대는 달력을 넘겨도 이름처럼 왼쪽에 붙어 보인다 */}
                  {draft.base.productListId !== null && w >= PRODUCTS_BUTTON_MIN && (
                    <div className={s.ga__seg__products} inert={dropping} style={{ left: left(seg.from), width: w - 2 }}>
                      <span>{productsButton("base")}</span>
                    </div>
                  )}
                  </Fragment>
                ) : (
                  <div key={seg.from} className={`${s.ga__seg} ${s["ga__seg--off"]}`} style={{ left: left(seg.from), width: w - 2 }} title="이 기간에는 기간 상품 리스트로 판매합니다">
                    <span>{w > 110 && "기간 리스트로 판매"}</span>
                  </div>
                );
              })}
            </div>
            <div
              className={`${s.ga__lane} ${s["ga__lane--per"]} ${dropClass("new")}`}
              style={{ height: laneHeight }}
              {...(readonly ? {} : { "data-drop": "new", "data-start": start, tabIndex: dropping ? 0 : -1, role: "group", "aria-label": "기간 줄, 놓으면 새 기간을 만듭니다" })}
            >
              {bars.map(({ key, row, tone, label, name, dates, isRev, isEnd, isNow, isSoon }) => {
                const moving = move?.key === key && move.moved ? move.span : null;
                const span = moving ?? spans[key];
                return (
                  <Fragment key={key}>
                  <div
                    role="button"
                    tabIndex={0}
                    {...(readonly ? { "data-bar": key } : { "data-drop": key })}
                    className={`${s.gb} ${isNow ? s["is-now"] : isSoon ? s["is-soon"] : isEnd ? s["is-end"] : ""} ${tone === "bad" ? s["is-bad"] : ""} ${selected === key ? s["is-sel"] : ""} ${readonly || locks[key] === "ended" ? s["is-ro"] : ""} ${moving ? s["is-moving"] : ""} ${dropClass(key)}`}
                    style={{ left: left(span.from), width: width(span) + 1, top: 10 + rows[key] * ROW_HEIGHT }}
                    aria-pressed={selected === key}
                    aria-label={`${name} ${label} ${dates}${readonly ? ", Enter 로 보기" : ", Enter 로 선택, 화살표로 옮기기, Shift+화살표로 종료일 바꾸기"}`}
                    onPointerDown={(e) => barDown(e, key)}
                    onPointerMove={barMove}
                    onPointerUp={barUp}
                    onPointerCancel={() => setMove(null)}
                    onKeyDown={(e) => barKey(e, key)}
                  >
                    {promoBand(row, span)}
                    {!readonly && !locks[key] && <span className={`${s.gb__h} ${s["gb__h--l"]}`} data-edge="from" aria-hidden="true" />}
                    {!readonly && locks[key] !== "ended" && <span className={`${s.gb__h} ${s["gb__h--r"]}`} data-edge="to" aria-hidden="true" />}
                    <span className={s.gb__top}>
                      <span className={s.gb__name}>{name}</span>
                      {width(span) >= 130 && <span className={`${s["spd-badge"]} ${s[`spd-badge--${tone}`]}`}>{label}</span>}
                    </span>
                    <span className={s.gb__date}>{isRev ? dates : `${spanText(span)} · ${daysOf(span)}일`}</span>
                    {tags(row, false)}
                  </div>
                  {/* 막대(role=button) 안에 버튼을 넣지 않고 위에 겹친다. 카드를 놓는 동안에는 마우스 · Tab 모두 막대가 받게 비켜 준다 */}
                  {!moving && width(span) >= PRODUCTS_BUTTON_MIN && (
                    <div className={s.gb__products} inert={dropping} style={{ left: left(span.from) + 11, top: 10 + rows[key] * ROW_HEIGHT }}>
                      {productsButton(key)}
                    </div>
                  )}
                  </Fragment>
                );
              })}
              {overlapSpans(draft.periods).map((o) => (
                <div key={`${o.from}-${o.to}`} className={s.ga__hatch} style={{ left: left(o.from), width: width(o) }} />
              ))}
              {bars.length === 0 && <div className={s.ga__empty}><span>{readonly ? "설정된 기간 상품 리스트가 없습니다." : "카드를 날짜에 끌어 놓으면 그 날부터 7일 동안 판매합니다."}</span></div>}
            </div>
            <div className={s.ga__now} style={{ left: left(today) + DAY_WIDTH / 2 }}>
              <span>오늘 {monthDay(today)}</span>
            </div>
          </div>
        </div>
      </div>
      <div className={s.ga__info}>{children}</div>
      {move?.moved && (
        <DragBubble x={move.x} y={move.y}>
          {spanText(move.span)} · {daysOf(move.span)}일
        </DragBubble>
      )}
    </div>
  );
}
