import assert from "node:assert/strict";
import { test } from "node:test";
import { OVERLAP_MESSAGE } from "./work-schedule-view.ts";
import {
  EMPTY_SHIFT,
  END_TIMES,
  endOptionLabel,
  dayText,
  hasDefaults,
  nextToDate,
  rangeDates,
  rangeDays,
  rangeProblem,
  linesOf,
  lineDays,
  linesProblem,
  countProblem,
  countText,
  rangeResultText,
  rangeTargetText,
  shiftBody,
  shiftOf,
  shiftOfDefaults,
  shiftProblem,
  START_TIMES,
  workMinutes,
} from "./schedule-form-model.ts";

test("선택지 — 시작 00:00~23:30, 종료 00:30~24:00, 30분 단위", () => {
  assert.equal(START_TIMES.length, 48);
  assert.deepEqual([START_TIMES[0], START_TIMES.at(-1)], ["00:00", "23:30"]);
  assert.deepEqual([END_TIMES[0], END_TIMES.at(-1)], ["00:30", "24:00"]);
  assert.equal(endOptionLabel("22:00", "02:00"), "익일 02:00");
  assert.equal(endOptionLabel("09:00", "24:00"), "24:00");
  assert.equal(endOptionLabel("", "02:00"), "02:00");
});

test("근무 길이 — 종료가 이르면 다음 날", () => {
  assert.equal(workMinutes("09:00", "18:00"), 540);
  assert.equal(workMinutes("22:00", "02:00"), 240);
  assert.equal(workMinutes("09:00", "24:00"), 900);
  assert.equal(workMinutes("09:00", "09:00"), 1440);
});

test("화면에서 막는 것 — 빈칸 · 24시간 · 휴게", () => {
  const ok = { startTime: "09:00", endTime: "18:00", breakMinutes: "60" };
  assert.equal(shiftProblem(ok), null);
  assert.equal(shiftProblem({ ...ok, endTime: "" }), "시작시간과 종료시간을 선택해 주세요.");
  assert.equal(shiftProblem({ ...ok, endTime: "09:00" }), "근무시간은 24시간보다 짧아야 합니다.");
  assert.equal(shiftProblem({ startTime: "00:00", endTime: "24:00", breakMinutes: "0" }), "근무시간은 24시간보다 짧아야 합니다.");
  assert.equal(shiftProblem({ ...ok, breakMinutes: "" }), "휴게시간을 0 이상의 분으로 넣어 주세요.");
  assert.equal(shiftProblem({ ...ok, breakMinutes: "-5" }), "휴게시간을 0 이상의 분으로 넣어 주세요.");
  assert.equal(shiftProblem({ ...ok, breakMinutes: "540" }), "휴게시간은 근무시간보다 짧아야 합니다.");
  assert.equal(shiftProblem({ startTime: "22:00", endTime: "02:00", breakMinutes: "30" }), null);
  assert.deepEqual(shiftBody(ok), { startTime: "09:00", endTime: "18:00", breakMinutes: 60 });
});

test("등록된 값 · 계약 값 → 입력칸 — 자정에 끝나면 24:00, 계약에 시간이 없으면 빈칸", () => {
  assert.deepEqual(shiftOf({ startTime: "16:00", endTime: "00:00", breakMinutes: 30 }), { startTime: "16:00", endTime: "24:00", breakMinutes: "30" });
  assert.deepEqual(shiftOfDefaults({ startTime: "09:00", endTime: "18:00", breakMinutes: 60 }), { startTime: "09:00", endTime: "18:00", breakMinutes: "60" });
  assert.deepEqual(shiftOfDefaults({ startTime: null, endTime: null, breakMinutes: null }), { startTime: "", endTime: "", breakMinutes: "" });
  assert.equal(hasDefaults({ startTime: "09:00", endTime: "18:00" }), true);
  assert.equal(hasDefaults({ startTime: null, endTime: null }), false);
  assert.equal(hasDefaults(null), false);
});

test("기간 등록 — 고른 요일의 날만 순서대로, 휴일도 든다(WHALEERP-730)", () => {
  // 2026-11-16(월) ~ 11-22(일) 가운데 월 · 수 · 금
  assert.deepEqual(rangeDates("2026-11-16", "2026-11-22", [1, 3, 5]), ["2026-11-16", "2026-11-18", "2026-11-20"]);
  assert.equal(rangeDays("2026-11-16", "2026-11-16"), 1);
  assert.equal(rangeDays("2026-10-01", "2026-12-31"), 92);
});

test("기간을 막는 이유 — 종료일 없음 · 앞섬 · 92일 초과", () => {
  assert.equal(rangeProblem("2026-11-16", ""), "종료일을 선택해 주세요.");
  assert.equal(rangeProblem("2026-11-16", "2026-11-15"), "종료일이 시작일보다 앞섭니다.");
  assert.equal(rangeProblem("2026-10-01", "2027-01-01"), "기간은 최대 92일까지 정할 수 있습니다.");
  assert.equal(rangeProblem("2026-10-01", "2026-12-31"), null);
});

test("계약 구간 → 줄 — 구간마다 같은 시간의 요일끼리 한 줄, 근무일 없으면 월~일 빈칸(WHALEERP-787)", () => {
  const day = (weekday: number, startTime: string, endTime: string) => ({ weekday, startTime, endTime, breakMinutes: 30 });
  const lines = linesOf(
    [
      { fromDate: "2026-12-03", toDate: "2026-12-14", workDays: [day(1, "07:00", "14:00"), day(2, "10:00", "16:00"), day(3, "07:00", "14:00")] },
      { fromDate: "2026-12-15", toDate: "2026-12-31", workDays: [] },
    ],
    "2026-12-03",
    "2026-12-31",
  );
  assert.deepEqual(lines, [
    { fromDate: "2026-12-03", toDate: "2026-12-14", weekdays: [1, 3], shift: { startTime: "07:00", endTime: "14:00", breakMinutes: "30" } },
    { fromDate: "2026-12-03", toDate: "2026-12-14", weekdays: [2], shift: { startTime: "10:00", endTime: "16:00", breakMinutes: "30" } },
    { fromDate: "2026-12-15", toDate: "2026-12-31", weekdays: [1, 2, 3, 4, 5, 6, 0], shift: EMPTY_SHIFT },
  ]);
  // 12-03(목) ~ 12-14(월) 의 월 · 수 = 12-07 · 12-09 · 12-14
  assert.equal(lineDays(lines[0]), 3);
  // 계약 구간이 없으면 기간 전체 한 줄, 공백에서 열었으면 그 시간
  const gap = { startTime: "09:00", endTime: "12:00", breakMinutes: "0" };
  assert.deepEqual(linesOf([], "2026-12-03", "2026-12-04", gap), [{ fromDate: "2026-12-03", toDate: "2026-12-04", weekdays: [1, 2, 3, 4, 5, 6, 0], shift: gap }]);
});

test("직원 줄들을 막는 이유 — 요일 없음 · 같은 구간 줄끼리 요일 겹침 · 시간", () => {
  const shift = { startTime: "09:00", endTime: "13:00", breakMinutes: "0" };
  const line = (weekdays: number[], fromDate = "2026-12-03", toDate = "2026-12-14") => ({ fromDate, toDate, weekdays, shift });
  assert.equal(linesProblem([line([1]), line([])]), "요일을 하나 이상 선택해 주세요.");
  assert.equal(linesProblem([line([1, 3]), line([3])]), "같은 직원의 줄끼리 요일이 겹칩니다.");
  // 구간이 다르면 같은 요일이어도 겹치지 않는다
  assert.equal(linesProblem([line([1]), line([1], "2026-12-15", "2026-12-31")]), null);
  // 짧은 구간(12-03 목 ~ 12-05 토)에 없는 월요일은 두 줄에 모두 골라도 겹치지 않는다
  assert.equal(linesProblem([line([1, 4], "2026-12-03", "2026-12-05"), line([1, 5], "2026-12-03", "2026-12-05")]), null);
  assert.equal(linesProblem([{ ...line([1]), shift: EMPTY_SHIFT }]), "시작시간과 종료시간을 선택해 주세요.");
});

test("건수 — 날 없음 · 100줄 · 500건 초과를 막고, 합계 문구는 직원별 날 수", () => {
  assert.equal(countProblem(0, 1), "기간 안에 고른 요일에 해당하는 날이 없습니다.");
  assert.match(countProblem(10, 101) ?? "", /100줄까지/);
  assert.match(countProblem(501, 6) ?? "", /500건까지/);
  assert.equal(countProblem(500, 6), null);
  assert.equal(countText([21], ["김알바"]), "총 21일의 근무스케줄을 등록합니다.");
  assert.equal(countText([22, 22, 8], ["김알바", "김미들", "김주말"]), "김알바 22일 · 김미들 22일 · 김주말 8일, 총 52건의 근무스케줄을 등록합니다.");
});

test("시작일을 바꿀 때 종료일 — 하루 등록이면 따라가고, 기간이면 두되 앞서게 되면 시작일로 당긴다", () => {
  assert.equal(nextToDate("2026-11-16", "2026-11-16", "2026-11-18"), "2026-11-18");
  assert.equal(nextToDate("2026-11-16", "2026-11-30", "2026-11-18"), "2026-11-30");
  assert.equal(nextToDate("2026-11-16", "2026-11-30", "2026-12-05"), "2026-12-05");
  assert.equal(nextToDate("2026-11-16", "2026-11-30", ""), "2026-11-30");
  assert.equal(dayText("2026-11-17"), "11월 17일(화)");
});

test("기간 등록 결과 요약 — 건수와 사유별 건수, 지시 말투 없이(WHALEERP-789)", () => {
  const overlap = Array<string>(52).fill(OVERLAP_MESSAGE);
  assert.equal(rangeResultText(0, overlap), "52건을 등록하지 못했습니다. 이미 등록된 근무스케줄과 시간이 겹치는 날 52건");
  assert.equal(rangeResultText(31, overlap.slice(0, 21)), "31건을 등록했고 21건은 건너뛰었습니다. 이미 등록된 근무스케줄과 시간이 겹치는 날 21건");
  assert.equal(
    rangeResultText(0, [OVERLAP_MESSAGE, "계약 기간이 아닙니다.", "계약 기간이 아닙니다."]),
    "3건을 등록하지 못했습니다. 이미 등록된 근무스케줄과 시간이 겹치는 날 1건 · 계약 기간이 아닙니다. 2건",
  );
});

test("기간 수정 결과 · 대상 건수 문구(WHALEERP-791)", () => {
  assert.equal(rangeResultText(2, ["같은 날 근무스케줄이 2건 이상인 날(쪼갠 근무)"], "수정"), "2건을 수정했고 1건은 건너뛰었습니다. 같은 날 근무스케줄이 2건 이상인 날(쪼갠 근무) 1건");
  assert.equal(rangeResultText(0, ["x", "x"], "수정"), "2건을 수정하지 못했습니다. x 2건");
  assert.deepEqual(rangeTargetText(0), { text: "기간 안 고른 요일에 근무스케줄이 없습니다.", problem: true });
  assert.equal(rangeTargetText(501).problem, true);
  assert.equal(rangeTargetText(500).problem, false);
  assert.match(rangeTargetText(12).text, /^대상 근무스케줄 12건/);
});
