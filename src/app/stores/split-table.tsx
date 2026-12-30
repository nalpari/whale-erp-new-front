import type { ReactNode } from "react";
import { DetailTable, type DetailRow } from "@/components/common";

const HEAD = "flex h-[42px] items-center gap-[12px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]";
/** 두 단의 라벨 칸 — 점포 기본정보와 같다 */
const LABEL_WIDTH = "w-[140px]";

/**
 * 한 상자 안에 두 단으로 나눈 상세 표 — 제목 줄 하나 아래 왼쪽 | 오른쪽(가운데 세로선). 점포 상세 「픽업오더 매장정보」 · 「픽업오더 정산정보」(2026-12-30 사용자 지정).
 * 바깥 선은 상자가 긋고 표의 바깥 선은 두지 않는다 — 짧은 단 아래에 선이 겹치지 않게.
 * foldNote 를 주면 접힌 채로 시작하고 제목 줄 전체가 [펼치기] · [접기]다(note 는 제목 줄 오른쪽 회색 글자)
 */
export function SplitTable({ title, foldNote, left, right }: { title: string; foldNote?: string; left: DetailRow[]; right: DetailRow[] }) {
  const half = (rows: DetailRow[], line: string): ReactNode => (
    <div className={`min-w-0 ${line} [&_dd]:border-r-0 [&_dl>div:last-child>*]:border-b-0 [&_dt]:border-l-0`}>
      <DetailTable attached labelWidth={LABEL_WIDTH} rows={rows} />
    </div>
  );
  const heading = <h3 className="shrink-0 text-[15px] font-semibold text-erp-ink">{title}</h3>;
  const body = (
    <div className="grid grid-cols-2 rounded-b-[2px] border-x border-b border-erp-thead-line bg-white">
      {half(left, "")}
      {half(right, "border-l border-erp-thead-line")}
    </div>
  );
  if (foldNote === undefined)
    return (
      <section>
        <div className={HEAD}>{heading}</div>
        {body}
      </section>
    );
  return (
    <details className="group/fold">
      <summary className={`${HEAD} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {heading}
        <span className="ml-auto text-[14px] text-erp-label">{foldNote}</span>
        <span className="flex shrink-0 items-center gap-[4px] text-[13px] font-medium text-erp-label">
          <span className="group-open/fold:hidden">펼치기</span>
          <span className="hidden group-open/fold:inline">접기</span>
          <svg aria-hidden viewBox="0 0 12 12" className="size-[12px] transition-transform duration-150 group-open/fold:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </summary>
      {body}
    </details>
  );
}
