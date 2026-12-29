"use client";

import { useState } from "react";
import { Button, GuideNote, Select } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";
import type { BaseHistory } from "@/lib/store-products";
import type { Selected } from "./apply-calendar";
import { yearRows, type Draft, type DraftRow } from "./apply-model";

const dotted = (date: string) => date.replaceAll("-", ".");

// [연도별 표로 보기](데모 spCal 연도별 표) — 선택한 해를 기본 · 기간 줄로 빈틈없이. 줄을 누르면 창을 닫고 달력의 그 자리로 간다. 가맹도 연다.
export function YearTableDialog({
  draft,
  pastBases,
  describe,
  today,
  isDirty,
  onClose,
  onPick,
}: {
  draft: Draft;
  /** 지난 기본(api baseHistories) */
  pastBases: BaseHistory[];
  describe: (row: DraftRow) => { productListName: string; general: string; promotion: string };
  today: string;
  isDirty: boolean;
  onClose: () => void;
  /** 누른 줄과 이 해 안에서 시작하는 날 */
  onPick: (key: Selected, from: string) => void;
}) {
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const years = [...new Set([thisYear - 1, thisYear, thisYear + 1, ...draft.periods.flatMap((r) => [r.startDate, r.endDate]).filter((d): d is string => !!d).map((d) => Number(d.slice(0, 4)))])].sort();
  const rows = yearRows(draft, year, describe, today, pastBases);
  return (
    <WideDialog
      open
      title="연도별 상품 리스트 일정"
      onClose={onClose}
      titleAside={
        <div className="w-[120px]">
          <Select aria-label="해" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </Select>
        </div>
      }
      footer={
        <Button variant="off" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="flex flex-col gap-[12px]">
        {isDirty && <GuideNote>저장하지 않은 변경이 반영된 표입니다.</GuideNote>}
        <table className="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]">
          <thead>
            <tr className="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg text-erp-sub">
              {[["순번", "w-[60px]"], ["구분", "w-[70px]"], ["기간", "w-[200px]"], ["일수", "w-[70px]"], ["상품 리스트", ""], ["일반 가격", "w-[150px]"], ["프로모션", "w-[150px]"], ["상태", "w-[80px]"]].map(([h, w]) => (
                <th key={h} className={`text-center font-medium ${w}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-erp-ink">
            {rows.map((r, i) => (
              <tr key={`${r.kind}-${r.from}-${i}`} className="border-b border-erp-thead-line transition-colors duration-150 hover:bg-erp-subtle">
                <td className="h-[46px] text-center">{i + 1}</td>
                <td className="text-center">{r.kind}</td>
                <td className="px-[10px] text-center">
                  <button type="button" className="hover:underline" onClick={() => onPick(r.key, r.from)}>
                    {dotted(r.from)} ~ {dotted(r.to)}
                  </button>
                  {r.original && <span className="block text-[12px] text-erp-label">원래 {dotted(r.original.from)} ~ {dotted(r.original.to)}</span>}
                </td>
                <td className="text-center">{r.days}일</td>
                <td className="truncate px-[10px]">{r.productListName}</td>
                <td className="truncate px-[10px]">{r.general}</td>
                <td className="truncate px-[10px]">{r.promotion}</td>
                <td className="text-center">{r.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WideDialog>
  );
}
