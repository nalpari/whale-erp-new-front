import { DataTable, GuideNote } from "@/components/common";
import type { PeriodAttendance } from "@/lib/attendance-records-api";
import { labelOf, type EnumValue } from "@/lib/enums";

type Item = PeriodAttendance["items"][number];
type Row = { date: string; weekday: string; item: Item | null };

// 요일 코드(GET /enums Weekday 값) — 기록이 없는 날의 요일을 날짜로 셈한다
const WEEKDAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const addDays = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** 하루에 출근이 여러 번이면 짝마다 한 줄(출퇴근 현황 보정 목록과 같다) */
const Lines = ({ lines }: { lines: string[] }) =>
  lines.length ? (
    <span className="inline-flex flex-col leading-[1.4]">
      {lines.map((t, i) => (
        <span key={i}>{t}</span>
      ))}
    </span>
  ) : (
    "-"
  );

/**
 * [출퇴근 기록 보기] 카드 안 — 이 명세서가 출퇴근을 읽은 기간(attendanceStartDate ~ attendanceEndDate)의 모든 날짜를 줄로, 근무스케줄 · 출근 · 퇴근 · 상태를
 * 보인다. 일자별 근무 내역과 같은 날짜 글자(「2026-11-01」) · 36px 줄(dense)이다. 고치려면 맨 아래 「출퇴근 현황으로 이동 ›」(2026-12-11 통합테스트 사용자 지정)
 */
export function AttendancePeekContent({
  from,
  to,
  items,
  labels,
}: {
  from: string;
  to: string;
  /** 이 직원의 기간 기록 — 근무스케줄이나 기록이 있는 날만 */
  items: Item[];
  labels: { weekday: EnumValue[]; status: EnumValue[] };
}) {
  const byDate = new Map(items.map((i) => [i.date, i]));
  const rows: Row[] = [];
  for (let date = from; date <= to; date = addDays(date, 1))
    rows.push({ date, weekday: labelOf(labels.weekday, WEEKDAY_CODES[new Date(`${date}T00:00:00Z`).getUTCDay()]), item: byDate.get(date) ?? null });
  return (
    <div className="flex flex-col gap-[8px]">
      {/* 문장마다 줄을 바꾼다(2026-12-11 통합테스트 사용자 지정) */}
      <GuideNote>
        산정 기간({from} ~ {to})의 출퇴근 기록입니다.
        <br />
        출퇴근 현황에서 보정한 뒤 [출퇴근으로 다시 계산]을 누르면 급여명세서에 반영됩니다.
      </GuideNote>
      <DataTable
        dense
        headVariant="subtle"
        columns={[
          { header: "날짜", width: "w-[110px]", cell: (r: Row) => r.date },
          { header: "요일", width: "w-[50px]", divider: true, cell: (r: Row) => r.weekday },
          {
            header: "근무스케줄",
            divider: true,
            cell: (r: Row) => <Lines lines={(r.item?.schedules ?? []).map((s) => `${s.startTime}-${s.endTime}`)} />,
          },
          { header: "출근", width: "w-[70px]", divider: true, cell: (r: Row) => <Lines lines={(r.item?.pairs ?? []).map((p) => p.checkIn?.time ?? "-")} /> },
          { header: "퇴근", width: "w-[70px]", divider: true, cell: (r: Row) => <Lines lines={(r.item?.pairs ?? []).map((p) => p.checkOut?.time ?? "-")} /> },
          {
            header: "상태",
            width: "w-[90px]",
            divider: true,
            // 근무스케줄 시작 전이면 null — 출퇴근 현황과 같은 「예정」
            cell: (r: Row) => (r.item ? (r.item.status ? labelOf(labels.status, r.item.status) : "예정") : ""),
          },
        ]}
        rows={rows}
        rowKey={(r) => r.date}
      />
    </div>
  );
}
