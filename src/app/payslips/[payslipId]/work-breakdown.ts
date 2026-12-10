// 급여명세서 검토의 「일자별 근무 내역」 표 줄(WHALEERP-794, S-DOVWAR 「화면 표시」). 상세의 workBreakdown 을 api 값 그대로 줄로 옮긴다 —
// 소계 · 주휴 시간 · 급여 소계 · 안내 여부는 api 가 셈한 값을 쓰고, 여기서는 분 → 시간 글자 · 원 글자 바꿈만 한다(직원 앱 · PDF 와 같은 차례 · 글자).
// 주마다 맨 앞 주 머리 줄 「11/30 – 12/6」(리뷰 ⑥)의 일요일 날짜만 예외로 셈한다(금액 · 시간이 아닌 날짜 글자).
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import { formatAmount, type PayslipWorkBreakdown } from "../../../lib/payslips.ts";

/** 표 한 줄. 주 머리 줄(week)은 「11/30 – 12/6」 이름 칸만, 날짜 줄(day)은 날짜 · 요일 칸, 그 밖(summary — 앞 달 근무 연장 가산 · 주간 소계 · 주휴 수당 · 주간 소계(주휴 포함) · 급여 소계)은 이름 칸 */
export type WorkBreakdownRow = {
  key: string;
  kind: "week" | "day" | "summary";
  /** 「12/1」 — 날짜 줄만 */
  date: string;
  /** 요일 한 글자(GET /enums Weekday) — 날짜 줄만 */
  weekday: string;
  /** 줄 이름 — 날짜 줄이 아닐 때만(주 머리 줄은 「11/30 – 12/6」) */
  label: string;
  /** 이름 옆 작은 글자 — 주휴를 주지 않은 까닭(GET /enums PayslipWeeklyHolidayStatus) */
  note: string | null;
  hours: string;
  wage: string;
  amount: string;
};

export const WORK_BREAKDOWN_NOTICE = "계산값 기준 내역이며 고친 금액과 다를 수 있습니다";

/** 표 안 시간 글자 — 근로계약 소정근로시간 표(detail-format.ts hoursText)와 같은 「8 h」 · 「6.5 h」 · 「7.83 h」. 지급 항목의 「7시간 50분」과 다르다 */
export const workHoursText = (minutes: number) => `${Number((minutes / 60).toFixed(2))} h`;

// 관리자 화면의 원 표기 「11,000 원」(소정근로시간 표와 같다)
const won = (amount: number) => `${formatAmount(amount)} 원`;

/** 「2026-12-01」 → 「12/1」 */
const dateText = (ymd: string) => {
  const [, m, d] = ymd.split("-").map(Number);
  return `${m}/${d}`;
};

/** 「2026-11-30」 → 「11/30 – 12/6」 — 그 주 월요일 – 일요일(staff weekLabel 과 같은 글자). UTC 로 셈해 시간대와 상관없고, 해를 넘으면 「12/28 – 1/3」 */
const weekLabel = (weekStartDate: string) => {
  const [y, m, d] = weekStartDate.split("-").map(Number);
  const sunday = new Date(Date.UTC(y, m - 1, d + 6));
  return `${dateText(weekStartDate)} – ${sunday.getUTCMonth() + 1}/${sunday.getUTCDate()}`;
};

/** workBreakdown → 표 줄. 주마다 주 머리 줄(날짜 줄 없는 주에도) → 날짜 줄 → (가산분이 있으면) 앞 달 근무 연장 가산 → 주간 소계 → 주휴 수당 → 주간 소계(주휴 포함), 맨 아래 급여 소계. null 이면 줄 없음 */
export function workBreakdownRows(
  b: PayslipWorkBreakdown | null,
  labels: { weekday: (value: string) => string; holidayStatus: (value: string) => string },
): WorkBreakdownRow[] {
  if (!b) return [];
  const summary = (key: string, label: string, hours: string, wage: string, amount: string, note: string | null = null): WorkBreakdownRow => ({
    key,
    kind: "summary",
    date: "",
    weekday: "",
    label,
    note,
    hours,
    wage,
    amount,
  });
  const rows: WorkBreakdownRow[] = [];
  for (const w of b.weeks) {
    const at = (suffix: string) => `${w.weekStartDate}/${suffix}`;
    // 시급은 적지 않는다 — 날짜 줄 · 주휴 줄 시급 칸에 이미 있다
    rows.push({ key: at("week"), kind: "week", date: "", weekday: "", label: weekLabel(w.weekStartDate), note: null, hours: "", wage: "", amount: "" });
    for (const d of w.days)
      rows.push({
        key: at(d.workDate),
        kind: "day",
        date: dateText(d.workDate),
        weekday: labels.weekday(d.weekday),
        label: "",
        note: null,
        hours: workHoursText(d.workedMinutes) + (d.overtimeMinutes > 0 ? ` (연장 ${workHoursText(d.overtimeMinutes)})` : ""),
        wage: won(d.hourlyWage),
        amount: won(d.amount),
      });
    // 가산 끔이면 금액이 0 이라 줄이 없다
    if (w.priorMonthOvertimeAmount > 0)
      rows.push(
        summary(
          at("prior-overtime"),
          "앞 달 근무 연장 가산",
          workHoursText(w.priorMonthOvertimeMinutes),
          w.priorMonthOvertimeHourlyWage === null ? "" : won(w.priorMonthOvertimeHourlyWage),
          won(w.priorMonthOvertimeAmount),
        ),
      );
    // 주간 소계 시간은 이 달 날 근무만(앞 달 연장 가산 분은 넣지 않는다) — api 의 workedMinutes 그대로
    rows.push(summary(at("subtotal"), "주간 소계", workHoursText(w.workedMinutes), "", won(w.amount)));
    rows.push(
      w.weeklyHolidayStatus === "PAID"
        ? summary(
            at("holiday"),
            "주휴 수당",
            workHoursText(w.weeklyHolidayMinutes) + (w.priorMonthWorkedMinutes > 0 ? ` (앞 달 근무 ${workHoursText(w.priorMonthWorkedMinutes)} 포함)` : ""),
            w.weeklyHolidayHourlyWage === null ? "" : won(w.weeklyHolidayHourlyWage),
            won(w.weeklyHolidayAmount),
          )
        : summary(at("holiday"), "주휴 수당", "", "", won(w.weeklyHolidayAmount), labels.holidayStatus(w.weeklyHolidayStatus)),
    );
    rows.push(summary(at("total"), "주간 소계(주휴 포함)", "", "", won(w.totalAmount)));
  }
  rows.push(summary("total", "급여 소계", "", "", won(b.totalAmount)));
  return rows;
}

/** 표 아래 안내 — api 의 isDifferentFromItems 그대로(손으로 고쳤거나 표 합이 저장된 계산값과 다름). 없으면 null */
export const workBreakdownNotice = (b: PayslipWorkBreakdown | null) => (b?.isDifferentFromItems ? WORK_BREAKDOWN_NOTICE : null);
