// 상품 리스트 일정 달력의 날짜 셈(데모 spCal). 화면을 모른다 — node --test 가 직접 읽는다.
import { addDays, type Draft, type DraftRow } from "./apply-model.ts";

export type Span = { from: string; to: string };
type Dates = { startDate: string | null; endDate: string | null };

const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
/** a 에서 b 까지 며칠 뒤인가(같은 날 0, 앞이면 음수) */
export const dayDiff = (a: string, b: string) => Math.round((time(b) - time(a)) / 86400000);
const maxDate = (a: string, b: string) => (a > b ? a : b);
const minDate = (a: string, b: string) => (a < b ? a : b);

/** 그 달에서 n 달 뒤의 1일 */
export function monthFirst(date: string, n: number): string {
  const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

/** 막대로 그릴 구간 — 종료일이 앞서면 바꿔 그리고, 날짜를 비운 줄도 그린다(안 보이면 다시 선택해 채울 수 없다) */
export function spanOf(row: Dates, today: string): Span {
  const from = row.startDate ?? row.endDate ?? today;
  const to = row.endDate ?? from;
  return from <= to ? { from, to } : { from: to, to: from };
}

/** 화면 x 자리의 날짜 칸 번호(왼쪽 밖이면 첫 칸) */
export const dayIndexAt = (x: number, left: number, dayWidth: number) => Math.max(0, Math.floor((x - left) / dayWidth));

export const moveRange = (span: Span, days: number): Span => ({ from: addDays(span.from, days), to: addDays(span.to, days) });

/** 한쪽 끝만 옮긴다 — 하루보다 짧아지지 않는다 */
export function resizeRange(span: Span, edge: "from" | "to", days: number): Span {
  const moved = addDays(span[edge], days);
  return edge === "from" ? { from: minDate(moved, span.to), to: span.to } : { from: span.from, to: maxDate(moved, span.from) };
}

/** 겹치는 막대를 다른 줄로 — spans 와 같은 순서의 줄 번호 */
export function packRows(spans: Span[]): { rows: number[]; count: number } {
  const ends: string[] = [];
  const rows: number[] = [];
  const order = spans.map((_, i) => i).sort((a, b) => spans[a].from.localeCompare(spans[b].from) || spans[a].to.localeCompare(spans[b].to));
  for (const i of order) {
    const free = ends.findIndex((end) => end < spans[i].from);
    const row = free < 0 ? ends.length : free;
    ends[row] = spans[i].to;
    rows[i] = row;
  }
  return { rows, count: ends.length };
}

/** 짝마다 겹친 날짜 구간. 날짜를 비웠거나 종료일이 앞선 줄은 따지지 않는다 */
export function overlapSpans(periods: Dates[]): Span[] {
  const ok = periods.filter((p): p is { startDate: string; endDate: string } => !!p.startDate && !!p.endDate && p.startDate <= p.endDate);
  return ok.flatMap((a, i) =>
    ok.slice(i + 1).flatMap((b) => (a.startDate <= b.endDate && b.startDate <= a.endDate ? [{ from: maxDate(a.startDate, b.startDate), to: minDate(a.endDate, b.endDate) }] : [])),
  );
}

export const clipSpan = (span: Span, start: string, end: string): Span | null => {
  const from = maxDate(span.from, start);
  const to = minDate(span.to, end);
  return from > to ? null : { from, to };
};

/** 일정 줄에서 프로모션 가격이 적용되는 날 — 겹치지 않으면 null, 일정의 일부 날에만 적용되면 isPartial. 기본 줄은 날짜가 비면 오늘부터 끝없이로 본다 */
export function promotionDays(row: Dates, promotion: { startDate: string; endDate: string }, today: string): (Span & { isPartial: boolean }) | null {
  const from = row.startDate ?? today;
  const to = row.endDate ?? "9999-12-31";
  const on = clipSpan({ from: promotion.startDate, to: promotion.endDate }, from, to);
  return on && { ...on, isPartial: on.from !== from || on.to !== to };
}

/** 기본 줄 — 기간이 없는 날(isBase)과 기간으로 덮인 날을 start ~ end 에 빈틈없이 */
export function baseSegments(spans: Span[], start: string, end: string): (Span & { isBase: boolean })[] {
  const cover: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.from.localeCompare(b.from))) {
    const c = clipSpan(span, start, end);
    if (!c) continue;
    const last = cover.at(-1);
    if (last && c.from <= addDays(last.to, 1)) last.to = maxDate(last.to, c.to);
    else cover.push({ ...c });
  }
  const out: (Span & { isBase: boolean })[] = [];
  let cursor = start;
  for (const c of cover) {
    if (c.from > cursor) out.push({ from: cursor, to: addDays(c.from, -1), isBase: true });
    out.push({ ...c, isBase: false });
    cursor = addDays(c.to, 1);
  }
  if (cursor <= end) out.push({ from: cursor, to: end, isBase: true });
  return out;
}

/** 달력 범위 — 오늘 앞 한 달 반 ~ 뒤 다섯 달, 기간이 밖에 있으면 그 달까지(달 단위) */
export function calendarRange(spans: Span[], today: string): Span {
  const from = spans.reduce((a, s) => minDate(a, s.from), addDays(today, -45));
  const to = spans.reduce((a, s) => maxDate(a, s.to), addDays(today, 150));
  return { from: monthFirst(from, 0), to: addDays(monthFirst(to, 1), -1) };
}

/** 오늘 파는 줄과 다음에 바뀌는 줄. next 가 null 이면 잡힌 기간이 없어 늘 기본이다 */
export function todayRows(draft: Draft, today: string): { current: "base" | number; next: { key: "base" | number; from: string } | null } {
  const order = draft.periods
    .map((row, key) => ({ key, from: row.startDate ?? "", to: row.endDate ?? "" }))
    .filter((p) => p.from && p.to && p.from <= p.to)
    .sort((a, b) => a.from.localeCompare(b.from));
  const current = order.find((p) => p.from <= today && today <= p.to);
  if (current) {
    const from = addDays(current.to, 1);
    const next = order.find((p) => p !== current && p.from <= from && from <= p.to);
    return { current: current.key, next: { key: next?.key ?? "base", from } };
  }
  const coming = order.find((p) => p.from > today);
  return { current: "base", next: coming ? { key: coming.key, from: coming.from } : null };
}

/** 키보드로 놓을 때의 시작일 — 마지막 기간 다음 날(없으면 내일) */
export const nextFreeDate = (periods: DraftRow[], today: string) => addDays(periods.reduce((last, p) => maxDate(last, spanOf(p, today).to), today), 1);

/** 기간 줄이면 프로모션이 그 기간과 하루도 겹치지 않는가, 기본 줄이면 오늘 전에 끝났는가 */
export const isPromotionOut = (promotion: { startDate: string; endDate: string }, row: Dates, isBase: boolean, today: string) =>
  isBase ? promotion.endDate < today : !!row.startDate && !!row.endDate && (promotion.endDate < row.startDate || promotion.startDate > row.endDate);

/**
 * 끄는 막대를 지난 날짜에 닿지 않게(2026-12-23 사용자 결정). ended 는 옮기지 않고, running 은 종료일만 오늘 이후로,
 * 그 밖의 막대는 시작일이 오늘 앞이면 오늘로(옮기기는 길이를 지킨다).
 */
export function clampSpan(span: Span, origin: Span, mode: "move" | "from" | "to", lock: "ended" | "running" | null, today: string): Span {
  if (lock === "ended") return origin;
  if (lock === "running") return mode === "to" ? { from: origin.from, to: maxDate(span.to, today) } : origin;
  if (span.from >= today) return span;
  return mode === "move" ? moveRange(span, dayDiff(span.from, today)) : { from: today, to: maxDate(span.to, today) };
}

/** 지난 기본 — 이 날짜 범위에는 이 기본을 썼다(api baseHistories, 종료일순 · 이어 붙음, startDate 가 비면 처음부터) */
export type PastBase = { startDate: string | null; endDate: string };

/** 기본 조각을 지난 기본의 경계에서 나눈다 — 나뉜 조각의 past 는 그 날을 품은 지난 기본의 자리, 없으면 지금 기본 */
export function splitByPastBase<T extends Span>(segments: T[], histories: PastBase[]): (T & { past?: number })[] {
  const out: (T & { past?: number })[] = [];
  for (const seg of segments) {
    let cursor = seg.from;
    histories.forEach((h, past) => {
      const from = maxDate(cursor, h.startDate ?? cursor);
      const to = minDate(seg.to, h.endDate);
      if (from > to) return;
      if (from > cursor) out.push({ ...seg, from: cursor, to: addDays(from, -1) });
      out.push({ ...seg, from, to, past });
      cursor = addDays(to, 1);
    });
    if (cursor <= seg.to) out.push({ ...seg, from: cursor });
  }
  return out;
}
