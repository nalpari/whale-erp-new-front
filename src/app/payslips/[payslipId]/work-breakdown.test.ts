// node --test "src/app/payslips/[payslipId]/work-breakdown.test.ts"
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PayslipWorkBreakdown, PayslipWorkDay, PayslipWorkWeek } from "../../../lib/payslips.ts";
import { WORK_BREAKDOWN_NOTICE, workBreakdownNotice, workBreakdownRows, workHoursText } from "./work-breakdown.ts";

const WEEKDAY: Record<string, string> = { MON: "월", TUE: "화", WED: "수", THU: "목", FRI: "금", SAT: "토", SUN: "일" };
const REASON: Record<string, string> = {
  PAID: "지급",
  UNDER_15_HOURS: "소정 주 15시간 미만",
  ABSENT: "소정근로일 결근",
  OUTSIDE_CONTRACT: "근로계약 기간 밖 날 포함",
  PAID_IN_PREVIOUS_MONTH: "앞 달 명세서에서 지급",
  COUNTED_IN_NEXT_MONTH: "다음 달 명세서에서 셈",
};
const labels = { weekday: (v: string) => WEEKDAY[v] ?? v, holidayStatus: (v: string) => REASON[v] ?? v };

const day = (over: Partial<PayslipWorkDay>): PayslipWorkDay => ({
  workDate: "2026-12-01",
  weekday: "TUE",
  workedMinutes: 480,
  overtimeMinutes: 0,
  hourlyWage: 10_030,
  baseAmount: 80_240,
  overtimeAmount: 0,
  amount: 80_240,
  ...over,
});

const week = (over: Partial<PayslipWorkWeek>): PayslipWorkWeek => ({
  weekStartDate: "2026-11-30",
  days: [],
  workedMinutes: 0,
  priorMonthOvertimeMinutes: 0,
  priorMonthOvertimeHourlyWage: null,
  priorMonthOvertimeAmount: 0,
  amount: 0,
  weeklyHolidayStatus: "UNDER_15_HOURS",
  priorMonthWorkedMinutes: 0,
  weeklyHolidayBaseMinutes: 0,
  weeklyHolidayMinutes: 0,
  weeklyHolidayHourlyWage: null,
  weeklyHolidayAmount: 0,
  totalAmount: 0,
  ...over,
});

const breakdown = (weeks: PayslipWorkWeek[], over: Partial<PayslipWorkBreakdown> = {}): PayslipWorkBreakdown => ({
  weeks,
  totalAmount: 0,
  isDifferentFromItems: false,
  ...over,
});

test("시간 글자 — 근로계약 소정근로시간 표와 같은 「8 h」 · 「6.5 h」 · 「7.83 h」, 0분은 「0 h」", () => {
  assert.equal(workHoursText(480), "8 h");
  assert.equal(workHoursText(390), "6.5 h");
  assert.equal(workHoursText(470), "7.83 h");
  assert.equal(workHoursText(0), "0 h");
  // 주휴 시간은 ÷ 5 라 소수 분일 수 있다 — 2352 ÷ 5 = 470.4분
  assert.equal(workHoursText(470.4), "7.84 h");
});

test("null 이면 줄이 없고 안내도 없다", () => {
  assert.deepEqual(workBreakdownRows(null, labels), []);
  assert.equal(workBreakdownNotice(null), null);
});

test("주마다 주 머리 줄 → 날짜 줄 → 주간 소계 → 주휴 수당 → 주간 소계(주휴 포함), 맨 아래 급여 소계 — 날짜 줄 없는 주에도 머리 줄, 값은 api 그대로", () => {
  const b = breakdown(
    [
      week({
        weekStartDate: "2026-11-30",
        days: [
          day({ workDate: "2026-12-01", weekday: "TUE", workedMinutes: 390, overtimeMinutes: 60, hourlyWage: 10_030, amount: 66_198 }),
          day({ workDate: "2026-12-02", weekday: "WED", workedMinutes: 480, hourlyWage: 10_030, amount: 80_240 }),
        ],
        workedMinutes: 870,
        amount: 146_438,
        weeklyHolidayStatus: "PAID",
        weeklyHolidayBaseMinutes: 810,
        weeklyHolidayMinutes: 162,
        weeklyHolidayHourlyWage: 10_030,
        weeklyHolidayAmount: 27_081,
        totalAmount: 173_519,
      }),
      week({ weekStartDate: "2026-12-07", days: [], weeklyHolidayStatus: "COUNTED_IN_NEXT_MONTH" }),
    ],
    { totalAmount: 173_519 },
  );
  assert.deepEqual(workBreakdownRows(b, labels), [
    { key: "2026-11-30/week", kind: "week", date: "", weekday: "", label: "11/30 – 12/6", note: null, hours: "", wage: "", amount: "" },
    { key: "2026-11-30/2026-12-01", kind: "day", date: "12/1", weekday: "화", label: "", note: null, hours: "6.5 h (연장 1 h)", wage: "10,030 원", amount: "66,198 원" },
    { key: "2026-11-30/2026-12-02", kind: "day", date: "12/2", weekday: "수", label: "", note: null, hours: "8 h", wage: "10,030 원", amount: "80,240 원" },
    { key: "2026-11-30/subtotal", kind: "summary", date: "", weekday: "", label: "주간 소계", note: null, hours: "14.5 h", wage: "", amount: "146,438 원" },
    { key: "2026-11-30/holiday", kind: "summary", date: "", weekday: "", label: "주휴 수당", note: null, hours: "2.7 h", wage: "10,030 원", amount: "27,081 원" },
    { key: "2026-11-30/total", kind: "summary", date: "", weekday: "", label: "주간 소계(주휴 포함)", note: null, hours: "", wage: "", amount: "173,519 원" },
    { key: "2026-12-07/week", kind: "week", date: "", weekday: "", label: "12/7 – 12/13", note: null, hours: "", wage: "", amount: "" },
    { key: "2026-12-07/subtotal", kind: "summary", date: "", weekday: "", label: "주간 소계", note: null, hours: "0 h", wage: "", amount: "0 원" },
    { key: "2026-12-07/holiday", kind: "summary", date: "", weekday: "", label: "주휴 수당", note: "다음 달 명세서에서 셈", hours: "", wage: "", amount: "0 원" },
    { key: "2026-12-07/total", kind: "summary", date: "", weekday: "", label: "주간 소계(주휴 포함)", note: null, hours: "", wage: "", amount: "0 원" },
    { key: "total", kind: "summary", date: "", weekday: "", label: "급여 소계", note: null, hours: "", wage: "", amount: "173,519 원" },
  ]);
});

test("앞 달 근무 연장 가산 줄은 금액 > 0 일 때만 날짜 줄 뒤에 — 주간 소계 시간에는 넣지 않는다(week.workedMinutes 그대로)", () => {
  const withPremium = week({
    weekStartDate: "2026-11-30",
    days: [day({ workDate: "2026-12-01", weekday: "TUE" })],
    workedMinutes: 480,
    priorMonthOvertimeMinutes: 120,
    priorMonthOvertimeHourlyWage: 10_030,
    priorMonthOvertimeAmount: 10_030,
    amount: 90_270,
  });
  const rows = workBreakdownRows(breakdown([withPremium]), labels);
  assert.deepEqual(
    rows.map((r) => r.label || r.date),
    ["11/30 – 12/6", "12/1", "앞 달 근무 연장 가산", "주간 소계", "주휴 수당", "주간 소계(주휴 포함)", "급여 소계"],
  );
  assert.deepEqual(rows[2], {
    key: "2026-11-30/prior-overtime",
    kind: "summary",
    date: "",
    weekday: "",
    label: "앞 달 근무 연장 가산",
    note: null,
    hours: "2 h",
    wage: "10,030 원",
    amount: "10,030 원",
  });
  assert.equal(rows[3].hours, "8 h");

  // 가산 끔 — 분이 있어도 금액이 0 이라 줄이 없다
  const off = workBreakdownRows(breakdown([{ ...withPremium, priorMonthOvertimeAmount: 0 }]), labels);
  assert.ok(!off.some((r) => r.key.endsWith("/prior-overtime")));
});

test("같은 주에 시급이 다른 날 — 날짜 줄마다 그 날 시급을 api 그대로 보인다", () => {
  const rows = workBreakdownRows(
    breakdown([
      week({
        days: [
          day({ workDate: "2026-12-01", weekday: "TUE", hourlyWage: 10_030, amount: 80_240 }),
          day({ workDate: "2026-12-02", weekday: "WED", hourlyWage: 11_000, amount: 88_000 }),
        ],
      }),
    ]),
    labels,
  );
  assert.deepEqual(
    rows.filter((r) => r.kind === "day").map((r) => ({ date: r.date, wage: r.wage, amount: r.amount })),
    [
      { date: "12/1", wage: "10,030 원", amount: "80,240 원" },
      { date: "12/2", wage: "11,000 원", amount: "88,000 원" },
    ],
  );
});

test("앞 달 근무 연장 가산 — 금액 > 0 인데 시급이 null 이면 시급 칸만 비운다", () => {
  const rows = workBreakdownRows(
    breakdown([week({ priorMonthOvertimeMinutes: 120, priorMonthOvertimeHourlyWage: null, priorMonthOvertimeAmount: 10_030 })]),
    labels,
  );
  const prior = rows.find((r) => r.key.endsWith("/prior-overtime"))!;
  assert.deepEqual({ hours: prior.hours, wage: prior.wage, amount: prior.amount }, { hours: "2 h", wage: "", amount: "10,030 원" });
});

test("주휴 수당 줄 — 앞 달 근무가 들어가면 「(앞 달 근무 N h 포함)」", () => {
  const rows = workBreakdownRows(
    breakdown([
      week({
        weeklyHolidayStatus: "PAID",
        priorMonthWorkedMinutes: 750,
        weeklyHolidayBaseMinutes: 2400,
        weeklyHolidayMinutes: 480,
        weeklyHolidayHourlyWage: 10_030,
        weeklyHolidayAmount: 80_240,
      }),
    ]),
    labels,
  );
  const holiday = rows.find((r) => r.label === "주휴 수당")!;
  assert.equal(holiday.hours, "8 h (앞 달 근무 12.5 h 포함)");
  assert.equal(holiday.wage, "10,030 원");
  assert.equal(holiday.note, null);
});

test("주휴를 주지 않은 주 — 금액 0 원과 까닭(GET /enums 한글), 시간 · 시급은 비운다", () => {
  for (const status of ["UNDER_15_HOURS", "ABSENT", "OUTSIDE_CONTRACT", "PAID_IN_PREVIOUS_MONTH", "COUNTED_IN_NEXT_MONTH"] as const) {
    const holiday = workBreakdownRows(breakdown([week({ weeklyHolidayStatus: status })]), labels).find((r) => r.label === "주휴 수당")!;
    assert.deepEqual({ hours: holiday.hours, wage: holiday.wage, amount: holiday.amount, note: holiday.note }, { hours: "", wage: "", amount: "0 원", note: REASON[status] });
  }
});

test("0분 출근 날은 0 h · 0 원 줄로 남는다", () => {
  const rows = workBreakdownRows(
    breakdown([week({ days: [day({ workDate: "2026-12-03", weekday: "THU", workedMinutes: 0, baseAmount: 0, amount: 0 })] })]),
    labels,
  );
  const zero = rows.find((r) => r.kind === "day")!;
  assert.deepEqual({ date: zero.date, weekday: zero.weekday, hours: zero.hours, amount: zero.amount }, { date: "12/3", weekday: "목", hours: "0 h", amount: "0 원" });
});

test("해를 넘는 주의 머리 줄 — 「12/28 – 1/3」", () => {
  const head = workBreakdownRows(breakdown([week({ weekStartDate: "2026-12-28" })]), labels)[0];
  assert.deepEqual({ key: head.key, kind: head.kind, label: head.label }, { key: "2026-12-28/week", kind: "week", label: "12/28 – 1/3" });
});

test("안내 문구 — isDifferentFromItems 일 때만", () => {
  assert.equal(workBreakdownNotice(breakdown([week({})], { isDifferentFromItems: true })), WORK_BREAKDOWN_NOTICE);
  assert.equal(workBreakdownNotice(breakdown([week({})], { isDifferentFromItems: false })), null);
  assert.equal(WORK_BREAKDOWN_NOTICE, "계산값 기준 내역이며 고친 금액과 다를 수 있습니다");
});
