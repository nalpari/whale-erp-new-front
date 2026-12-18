"use client";

import { useState } from "react";
import { Button } from "@/components/common";
import { periodState } from "./apply-labels";
import { addDays, type Draft, type DraftRow } from "./apply-model";

export type Selected = "base" | number;

const DAYS = 28;
const WEEK = "일월화수목금토";
const dayIndex = (from: string, date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
const weekday = (date: string) => WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()];
/** 오늘이 든 주의 일요일 — 시작 화면은 오늘이 들어간 4주 */
const weekStart = (date: string) => addDays(date, -new Date(`${date}T00:00:00Z`).getUTCDay());

const STATE_STYLE: Record<string, string> = {
  "진행 중": "border-erp-brand bg-erp-brand text-white",
  예정: "border-erp-brand bg-white text-erp-ink",
  종료: "border-erp-thead-line bg-erp-thead-bg text-erp-label",
  "-": "border-dashed border-erp-brand-soft bg-white text-erp-label",
};

// 점포 적용 가로 달력(데모 spCal 의 판, 끌어 놓기 · 미니맵 빼고) — 4주 보기, ‹ › 4주씩. 「기본」 줄은 막대 하나, 「기간」 줄은 기간 막대를 날짜 칸에 맞춰 그린다.
// 막대를 누르면 편집 칸이 그 줄을 연다. 오류 줄은 빨간 테두리.
export function ApplyCalendar({
  draft,
  labelOf,
  today,
  selected,
  bad,
  readonly,
  onSelect,
  onAdd,
}: {
  draft: Draft;
  /** 막대 글자 — 「리스트 · 일반 … · 프로모션 …」 */
  labelOf: (row: DraftRow) => string;
  today: string;
  selected: Selected;
  bad: Record<number, "overlap" | "rev">;
  readonly: boolean;
  onSelect: (selected: Selected) => void;
  onAdd: () => void;
}) {
  const [from, setFrom] = useState(() => weekStart(today));
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(from, i));
  const to = dates[DAYS - 1];
  const grid = { gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` };
  const bar = (selectedKey: Selected, text: string, style: string, place: { gridColumn: string }, title: string) => (
    <button
      key={String(selectedKey)}
      type="button"
      title={title}
      aria-pressed={selected === selectedKey}
      onClick={() => onSelect(selectedKey)}
      style={place}
      className={`h-[30px] min-w-0 truncate rounded-[2px] border px-[8px] text-left text-[13px] font-medium transition-shadow duration-150 ease-out aria-pressed:shadow-[0_0_0_2px_var(--color-erp-ink)] ${style}`}
    >
      {text}
    </button>
  );

  return (
    <div className="flex flex-col gap-[8px]">
      <div className="flex items-center gap-[6px]">
        <Button variant="outline" aria-label="이전 4주" onClick={() => setFrom(addDays(from, -DAYS))}>
          ‹
        </Button>
        <span className="min-w-[190px] text-center text-[14px] font-semibold">
          {from.replaceAll("-", ".")} ~ {to.slice(5).replace("-", ".")}
        </span>
        <Button variant="outline" aria-label="다음 4주" onClick={() => setFrom(addDays(from, DAYS))}>
          ›
        </Button>
        <Button variant="outline" onClick={() => setFrom(weekStart(today))}>
          오늘
        </Button>
        {!readonly && (
          <span className="ml-auto">
            <Button variant="soft" onClick={onAdd}>
              기간 추가
            </Button>
          </span>
        )}
      </div>
      <div className="grid grid-cols-[56px_minmax(0,1fr)] overflow-x-auto rounded-[2px] border border-erp-thead-line text-[12px]">
        <div className="border-b border-erp-thead-line bg-erp-thead-bg" />
        <div className="grid border-b border-erp-thead-line bg-erp-thead-bg" style={grid}>
          {dates.map((d) => (
            <div key={d} className={`flex h-[42px] flex-col items-center justify-center border-l border-erp-thead-line leading-[1.3] ${d === today ? "font-semibold text-erp-brand" : "text-erp-sub"}`}>
              <span>{d.slice(8) === "01" || d === from ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}` : Number(d.slice(8))}</span>
              <span>{d === today ? "오늘" : weekday(d)}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center border-b border-erp-thead-line text-[13px] font-medium text-erp-label">기본</div>
        <div className="grid items-center border-b border-erp-thead-line px-[2px] py-[8px]" style={grid}>
          {bar("base", labelOf(draft.base), "border-erp-brand-soft bg-erp-subtle text-erp-ink", { gridColumn: `1 / ${DAYS + 1}` }, "기간 상품 리스트의 기간 밖에는 이 리스트가 보입니다.")}
        </div>
        <div className="flex items-center justify-center text-[13px] font-medium text-erp-label">기간</div>
        <div className="grid min-h-[46px] content-center gap-y-[6px] px-[2px] py-[8px]" style={grid}>
          {draft.periods.map((row, i) => {
            if (!row.startDate || !row.endDate) return bar(i, `${labelOf(row)} · 날짜 선택 전`, STATE_STYLE["-"], { gridColumn: `1 / ${DAYS + 1}` }, "날짜를 골라 주세요.");
            const start = row.startDate <= row.endDate ? row.startDate : row.endDate;
            const end = row.startDate <= row.endDate ? row.endDate : row.startDate;
            if (end < from || start > to) return null;
            const a = Math.max(0, dayIndex(from, start));
            const b = Math.min(DAYS - 1, dayIndex(from, end));
            const state = periodState(row, today);
            const style = bad[i] ? "border-erp-off bg-erp-off-bg text-erp-off" : STATE_STYLE[state];
            return bar(i, labelOf(row), style, { gridColumn: `${a + 1} / ${b + 2}` }, `${row.startDate} ~ ${row.endDate} · ${state}`);
          })}
          {draft.periods.length === 0 && <span className="col-span-full px-[8px] text-[13px] text-erp-muted">기간 상품 리스트가 없습니다.</span>}
        </div>
      </div>
    </div>
  );
}
