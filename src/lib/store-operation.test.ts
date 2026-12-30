// node --test src/lib/store-operation.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_OPERATION_FORM,
  hasOperationTime,
  copyFirstDayHours,
  holidayText,
  hoursHint,
  hoursText,
  operationFormOf,
  planSubImages,
  rangeText,
  toOperationInput,
  validateOperation,
  type OperationForm,
} from "./store-operation.ts";

/** 한 요일 영업시간 — 00:00 ~ 00:00 은 24시간, 끝 < 시작은 익일 마감(2026-12-10) */
const h = (start: string, end: string) => ({ start, end });
const ALL_DAY = h("00:00", "00:00");
const withHours = (start: string, end: string): OperationForm => ({
  ...EMPTY_OPERATION_FORM,
  hours: Object.fromEntries(Object.keys(EMPTY_OPERATION_FORM.hours).map((d) => [d, h(start, end)])) as OperationForm["hours"],
});
const withDays = (days: Partial<OperationForm["hours"]>, breaks?: Partial<OperationForm["breaks"]>): OperationForm => ({
  ...EMPTY_OPERATION_FORM,
  hours: { ...EMPTY_OPERATION_FORM.hours, ...days },
  breaks: { ...EMPTY_OPERATION_FORM.breaks, ...breaks },
});

test("빈 칸은 오류가 아니고, 하나도 넣지 않았으면 영업시간을 빈 목록으로 보낸다 — 고치지 않은 영업시간이 변경이력에 남지 않게", () => {
  assert.deepEqual(validateOperation(EMPTY_OPERATION_FORM), {});
  const input = toOperationInput(EMPTY_OPERATION_FORM);
  assert.deepEqual(input.businessHours, []);
  assert.deepEqual(input.breakTimes, { weekday: null, weekend: null });
  assert.equal(input.introduction, null);
  assert.deepEqual(input.amenities, []);
  // 하나라도 넣으면(정기 휴무만이어도) 일곱 요일을 함께 보낸다
  const holiday = toOperationInput({ ...EMPTY_OPERATION_FORM, holidays: ["SUN"] });
  assert.equal(holiday.businessHours.length, 7);
  assert.deepEqual(holiday.businessHours[0], { dayOfWeek: "MON", isRegularHoliday: false, openTime: null, closeTime: null });
});

test("서브 이미지 계획 — 지우기 → 올리기(맨 뒤) → 순서가 다를 때만 순서 저장", () => {
  const saved = [11, 12, 13];
  const asSaved = (ids: number[]) => ids.map((fileId) => ({ kind: "saved" as const, fileId }));
  assert.equal(planSubImages(saved, asSaved(saved)).changed, false);
  // 9장에서 한 장 빼고 한 장 더해 맨 뒤에 두면 순서 저장은 없다
  const nine = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const swap = planSubImages(nine, [...asSaved(nine.slice(1)), { kind: "new" as const, key: "n1" }]);
  assert.deepEqual(swap.removed, [1]);
  assert.deepEqual(swap.added, ["n1"]);
  assert.equal(swap.orderAfter(new Map([["n1", 20]])), null);
  // 새 것을 맨 앞에 두면 올린 뒤 순서를 보낸다
  const front = planSubImages(saved, [{ kind: "new" as const, key: "n1" }, ...asSaved(saved)]);
  assert.deepEqual(front.orderAfter(new Map([["n1", 30]])), [30, 11, 12, 13]);
  // 순서만 바꿔도 바뀐 것이다
  const reordered = planSubImages(saved, asSaved([13, 11, 12]));
  assert.equal(reordered.changed, true);
  assert.deepEqual(reordered.orderAfter(new Map()), [13, 11, 12]);
});

test("영업시간 — 10분 단위 · 시작과 끝 함께", () => {
  const f = withHours("09:00", "18:00");
  assert.deepEqual(validateOperation(f), {});
  assert.equal(validateOperation({ ...f, hours: { ...f.hours, TUE: h("09:05", "18:00") } }).hours, "화요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.equal(validateOperation({ ...f, hours: { ...f.hours, MON: h("09:00", "") } }).hours, "월요일 — 영업 시작 · 끝 시각은 함께 넣거나 함께 비웁니다.");
});

test("24시간 — 00:00 ~ 00:00 으로 받고, 요청은 isOpen24Hours 를 싣고 시각은 null 이다", () => {
  const f = withDays({ SAT: ALL_DAY });
  assert.deepEqual(validateOperation(f), {});
  assert.deepEqual(toOperationInput(f).businessHours[5], { dayOfWeek: "SAT", isRegularHoliday: false, openTime: null, closeTime: null, isOpen24Hours: true });
  // 하나만 24시간이어도 빈 목록이 아니라 일곱 요일을 보낸다
  assert.equal(toOperationInput(f).businessHours.length, 7);
  assert.equal(hoursText(ALL_DAY), "24시간 영업");
  // 00:00 이 아닌 같은 시각은 오타일 수 있어 막는다
  assert.equal(validateOperation(withDays({ SAT: h("09:00", "09:00") })).hours, "토요일 — 시작과 끝이 같습니다. 24시간 영업이면 00:00 ~ 00:00 으로 입력해 주세요.");
  // 00:00 에 열어 23:50 에 닫는 것은 같은 날 영업이다
  assert.deepEqual(toOperationInput(withDays({ SAT: h("00:00", "23:50") })).businessHours[5], { dayOfWeek: "SAT", isRegularHoliday: false, openTime: "00:00", closeTime: "23:50" });
});

test("익일 마감 — 끝이 시작보다 이르면 다음 날 마감으로 보고 closesNextDay 를 싣는다", () => {
  const f = withDays({ FRI: h("18:00", "02:00") });
  assert.deepEqual(validateOperation(f), {});
  assert.deepEqual(toOperationInput(f).businessHours[4], { dayOfWeek: "FRI", isRegularHoliday: false, openTime: "18:00", closeTime: "02:00", closesNextDay: true });
  assert.equal(hoursText(f.hours.FRI), "18:00 ~ 익일 02:00");
  // 자정에 닫는 것도 다음 날 00:00 마감이다
  assert.deepEqual(toOperationInput(withDays({ FRI: h("18:00", "00:00") })).businessHours[4], { dayOfWeek: "FRI", isRegularHoliday: false, openTime: "18:00", closeTime: "00:00", closesNextDay: true });
  // 같은 날 영업은 싣지 않는다
  assert.equal("closesNextDay" in toOperationInput(withDays({ FRI: h("09:00", "18:00") })).businessHours[4], false);
});

test("전날 익일 마감이 오늘 시작보다 늦으면 막는다 — 일 → 월도 보고, 오늘이 24시간이면 보지 않는다", () => {
  const late = withDays({ FRI: h("18:00", "10:00"), SAT: h("09:00", "18:00") });
  assert.equal(validateOperation(late).hours, "금요일 마감(익일 10:00)이 토요일 영업 시작보다 늦습니다.");
  // 마감 = 다음 날 시작은 겹치지 않는다
  assert.deepEqual(validateOperation(withDays({ FRI: h("18:00", "09:00"), SAT: h("09:00", "18:00") })), {});
  assert.equal(validateOperation(withDays({ SUN: h("20:00", "08:00"), MON: h("07:00", "18:00") })).hours, "일요일 마감(익일 08:00)이 월요일 영업 시작보다 늦습니다.");
  // 금 18:00 ~ 익일 02:00 다음 토 24시간은 이어서 여는 것이다(데모 견본 값과 같다)
  assert.deepEqual(validateOperation(withDays({ FRI: h("18:00", "02:00"), SAT: ALL_DAY })), {});
  // 다음 날 영업시간이 없으면 볼 것이 없다
  assert.deepEqual(validateOperation(withDays({ FRI: h("18:00", "10:00") })), {});
});

test("브레이크 — 익일 마감이면 자정 뒤 구간에도 둘 수 있고, 24시간 요일은 아무 시각이나 된다", () => {
  const night = (start: string, end: string) => validateOperation(withDays({ MON: h("18:00", "03:00") }, { weekday: { start, end } })).breakWeekday;
  assert.equal(night("01:00", "01:30"), undefined);
  assert.equal(night("20:00", "20:30"), undefined);
  assert.equal(night("18:00", "23:50"), undefined);
  assert.equal(night("00:00", "03:00"), undefined);
  assert.equal(night("03:00", "04:00"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 03:00).");
  assert.match(night("12:00", "13:00") ?? "", /영업시간 안이어야/);
  // 자정을 넘는 브레이크(23:30 ~ 00:30)는 시작이 저녁 구간 · 끝이 자정 뒤 구간이면 받는다(2026-12-11 — api 와 같다)
  assert.equal(night("23:30", "00:30"), undefined);
  assert.equal(night("23:00", "00:00"), undefined);
  assert.equal(night("17:30", "00:30"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 03:00).");
  assert.equal(night("23:30", "03:10"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 03:00).");
  assert.equal(night("15:00", "15:00"), "평일 브레이크 타임의 시작과 끝이 같습니다.");
  // 24시간 요일만 있는 묶음은 어느 시각이든 된다
  assert.equal(validateOperation(withDays({ SAT: ALL_DAY, SUN: ALL_DAY }, { weekend: { start: "03:00", end: "04:00" } })).breakWeekend, undefined);
  assert.equal(validateOperation(withDays({ SAT: ALL_DAY }, { weekend: { start: "15:00", end: "16:00" } })).breakWeekend, undefined);
});

test("브레이크 — 한 묶음에 익일 마감 요일과 같은 날 마감 요일이 섞이면 둘 다의 영업시간 안이어야 한다", () => {
  const mixed = (start: string, end: string) =>
    validateOperation(withDays({ MON: h("18:00", "03:00"), TUE: h("09:00", "18:00") }, { weekday: { start, end } })).breakWeekday;
  // 월 자정 뒤 구간이지만 화 09:00 ~ 18:00 밖이다
  assert.equal(mixed("01:00", "01:30"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(화요일 09:00 ~ 18:00).");
  // 화 영업시간 안이지만 월 18:00 ~ 익일 03:00 밖이다
  assert.equal(mixed("12:00", "13:00"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 03:00).");
  // 화 끝에 붙은 17:50 ~ 18:00 은 월 영업 시작(18:00) 전이라 월에서 걸린다 — 두 요일이 겹치는 구간이 없다
  assert.match(mixed("17:50", "18:00") ?? "", /월요일/);
});

test("자정 마감(끝 00:00)은 익일 마감이고 자정 뒤 구간이 없다 — 00:00 부터의 브레이크는 막고, 다음 날 00:00 시작과는 겹치지 않는다", () => {
  const midnight = (start: string, end: string) =>
    validateOperation(withDays({ MON: h("18:00", "00:00") }, { weekday: { start, end } })).breakWeekday;
  assert.equal(midnight("00:00", "00:10"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 00:00).");
  assert.equal(midnight("23:00", "23:50"), undefined);
  assert.deepEqual(validateOperation(withDays({ FRI: h("18:00", "00:00"), SAT: h("00:00", "09:00") })), {});
});

test("전날 겹침 — 오늘도 익일 마감이어도 보고, 정기 휴무 요일의 시각은 보지 않는다", () => {
  assert.equal(
    validateOperation(withDays({ FRI: h("22:00", "05:00"), SAT: h("04:00", "02:00") })).hours,
    "금요일 마감(익일 05:00)이 토요일 영업 시작보다 늦습니다.",
  );
  assert.equal(
    validateOperation({ ...withDays({ SUN: h("20:00", "08:00"), MON: h("07:00", "18:00") }), holidays: ["SUN"] }).hours,
    undefined,
  );
});

test("응답 읽기 — 24시간 표시가 시각보다 앞서고, 표시가 없는 예전 응답은 시각 그대로, 휴무 요일의 24시간은 저장할 때 비운다", () => {
  type Row = Parameters<typeof operationFormOf>[0]["businessHours"][number];
  const base = { snsUrl: null, introduction: null, amenities: [], breakTimes: { weekday: null, weekend: null } };
  const flagged = operationFormOf({
    ...base,
    businessHours: [{ dayOfWeek: "MON", isRegularHoliday: false, openTime: "09:00", closeTime: "18:00", isOpen24Hours: true, closesNextDay: false, breakStartTime: null, breakEndTime: null }],
  });
  assert.deepEqual(flagged.hours.MON, ALL_DAY);
  // 두 표시를 싣기 전 api 응답 — 키가 없어도 시각으로 읽는다
  const legacy = operationFormOf({
    ...base,
    businessHours: [{ dayOfWeek: "TUE", isRegularHoliday: false, openTime: "18:00", closeTime: "02:00", breakStartTime: null, breakEndTime: null } as unknown as Row],
  });
  assert.deepEqual(legacy.hours.TUE, h("18:00", "02:00"));
  const holiday = operationFormOf({
    ...base,
    businessHours: [{ dayOfWeek: "SAT", isRegularHoliday: true, openTime: null, closeTime: null, isOpen24Hours: true, closesNextDay: false, breakStartTime: null, breakEndTime: null }],
  });
  assert.deepEqual(holiday.holidays, ["SAT"]);
  assert.deepEqual(
    toOperationInput(holiday).businessHours.find((r) => r.dayOfWeek === "SAT"),
    { dayOfWeek: "SAT", isRegularHoliday: true, openTime: null, closeTime: null },
  );
});

test("자정을 넘는 브레이크 — 묶음 영업 요일이 모두 익일 마감 · 24시간일 때만, 24시간 요일은 다음 날이 이어서 열어야 한다", () => {
  const wk = (days: Partial<OperationForm["hours"]>, start: string, end: string) => validateOperation(withDays(days, { weekday: { start, end } })).breakWeekday;
  // 같은 날 마감 요일이 하나라도 있으면 막는다(문구는 api 와 같다)
  assert.equal(
    wk({ MON: h("18:00", "03:00"), TUE: h("09:00", "23:50") }, "23:30", "00:30"),
    "평일 브레이크 타임의 끝은 시작보다 뒤여야 합니다. 자정을 넘는 브레이크 타임은 익일 마감 · 24시간 영업 요일에만 넣습니다.",
  );
  // 24시간 요일 — 다음 날이 24시간이면 된다(묶음 안 24시간 요일마다 본다 — 금의 다음 날은 주말 묶음의 토요일이다)
  assert.equal(wk({ THU: ALL_DAY, FRI: ALL_DAY, SAT: ALL_DAY }, "23:30", "00:30"), undefined);
  assert.equal(wk({ MON: ALL_DAY, TUE: ALL_DAY }, "23:30", "00:30"), "평일 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.");
  // 다음 날이 00:00 에 열어 끝(00:30)까지 영업하면 된다
  assert.equal(wk({ FRI: ALL_DAY, SAT: h("00:00", "09:00") }, "23:30", "00:30"), undefined);
  // 다음 날이 비었거나 늦게 열면 막는다 — 금요일 24시간의 다음 날은 토요일(주말 묶음)이어도 본다
  assert.equal(wk({ FRI: ALL_DAY }, "23:30", "00:30"), "평일 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.");
  assert.equal(wk({ FRI: ALL_DAY, SAT: h("09:00", "18:00") }, "23:30", "00:30"), "평일 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.");
  assert.equal(wk({ FRI: ALL_DAY, SAT: h("00:00", "00:20") }, "23:30", "00:30"), "평일 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.");
  // 자정에 끝나면 다음 날에 걸치지 않는다
  assert.equal(wk({ FRI: ALL_DAY }, "23:00", "00:00"), undefined);
  // 일요일 24시간의 다음 날은 월요일이다
  assert.equal(
    validateOperation(withDays({ SUN: ALL_DAY, MON: h("09:00", "18:00") }, { weekend: { start: "23:30", end: "00:30" } })).breakWeekend,
    "주말 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.",
  );
});

test("자정을 넘는 브레이크 경계 — 자정 마감 요일, 영업시간을 꽉 채우는 브레이크, 다음 날 끝과 같은 끝", () => {
  const wk = (days: Partial<OperationForm["hours"]>, start: string, end: string) => validateOperation(withDays(days, { weekday: { start, end } })).breakWeekday;
  // 자정 마감(18:00 ~ 00:00)은 자정 뒤 구간이 0 이다 — 자정에 끝나는 브레이크만 된다
  assert.equal(wk({ MON: h("18:00", "00:00") }, "23:00", "00:00"), undefined);
  assert.equal(wk({ MON: h("18:00", "00:00") }, "23:30", "00:10"), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 00:00).");
  // 익일 마감 영업시간 전체를 브레이크로 채워도 된다
  assert.equal(wk({ MON: h("18:00", "03:00") }, "18:00", "03:00"), undefined);
  // 다음 날이 00:00 에 열어 브레이크 끝과 같은 시각에 닫아도 된다
  assert.equal(wk({ FRI: ALL_DAY, SAT: h("00:00", "00:30") }, "23:30", "00:30"), undefined);
});

test("자정을 넘는 브레이크 — 익일 마감과 24시간이 섞인 묶음은 두 검사를 차례로 보고, 영업시간 안 검사가 먼저다", () => {
  const wk = (days: Partial<OperationForm["hours"]>) => validateOperation(withDays(days, { weekday: { start: "23:30", end: "00:30" } })).breakWeekday;
  assert.equal(wk({ MON: h("18:00", "02:00"), FRI: ALL_DAY, SAT: ALL_DAY }), undefined);
  // 화요일 24시간의 다음 날(수)이 비어 있다
  assert.equal(wk({ MON: h("18:00", "02:00"), TUE: ALL_DAY }), "평일 브레이크 타임의 끝(익일 00:30)이 다음 날 영업시간 밖입니다.");
  // 월요일 영업시간 밖이 먼저 걸리고 다음 날 문구는 나오지 않는다(금 24시간의 다음 날 토도 비어 있다)
  assert.equal(wk({ MON: h("18:00", "00:20"), FRI: ALL_DAY }), "평일 브레이크 타임은 그 요일 영업시간 안이어야 합니다(월요일 18:00 ~ 익일 00:20).");
  // 일요일 24시간의 다음 날 월요일이 00:00 에 열면 된다
  assert.equal(
    validateOperation(withDays({ SUN: ALL_DAY, MON: h("00:00", "09:00") }, { weekend: { start: "23:30", end: "00:30" } })).breakWeekend,
    undefined,
  );
});

test("상세 브레이크 표기 — 자정을 넘으면 끝 앞에 「익일」", () => {
  assert.equal(rangeText(h("15:00", "16:00")), "15:00 ~ 16:00");
  assert.equal(rangeText(h("23:30", "00:30")), "23:30 ~ 익일 00:30");
  assert.equal(rangeText(h("23:00", "00:00")), "23:00 ~ 익일 00:00");
  assert.equal(rangeText(h("", "")), null);
});

test("줄 끝 표시 — 검사를 통과한 줄만 「24시간 영업」 · 「익일 마감」", () => {
  assert.equal(hoursHint(ALL_DAY), "24시간 영업");
  assert.equal(hoursHint(h("18:00", "02:00")), "익일 마감");
  assert.equal(hoursHint(h("09:00", "21:00")), null);
  assert.equal(hoursHint(h("", "")), null);
  // 형식이 틀리면 오류 문구만 보이고 표시는 붙지 않는다
  assert.equal(hoursHint(h("18:00", "02:05")), null);
  assert.equal(hoursHint(h("09:00", "09:00")), null);
  assert.equal(hoursHint(h("18:00", "")), null);
});

test("브레이크 타임은 그 묶음에서 영업시간이 있는 요일의 영업시간 안이어야 한다", () => {
  const f = { ...withHours("09:00", "18:00"), breaks: { weekday: { start: "15:00", end: "16:00" }, weekend: { start: "08:00", end: "10:00" } } };
  const errors = validateOperation(f);
  assert.equal(errors.breakWeekday, undefined);
  assert.match(errors.breakWeekend ?? "", /^주말 브레이크 타임은 그 요일 영업시간 안이어야 합니다\(토요일/);
  // 영업시간이 없는 요일은 보지 않지만, 그 묶음에 영업시간이 있는 요일이 하나도 없으면 넣을 수 없다(api 400)
  const someDays = { ...f, hours: { ...EMPTY_OPERATION_FORM.hours, MON: h("09:00", "18:00") }, breaks: { ...f.breaks, weekend: { start: "", end: "" } } };
  assert.deepEqual(validateOperation(someDays), {});
  const noHours = { ...EMPTY_OPERATION_FORM, breaks: f.breaks };
  assert.equal(validateOperation(noHours).breakWeekday, "평일 브레이크 타임을 넣으려면 그 요일들의 영업시간이 필요합니다.");
  assert.equal(validateOperation({ ...f, breaks: { ...f.breaks, weekday: { start: "16:00", end: "15:00" } } }).breakWeekday, "평일 브레이크 타임의 끝은 시작보다 뒤여야 합니다. 자정을 넘는 브레이크 타임은 익일 마감 · 24시간 영업 요일에만 넣습니다.");
});

test("휴무 요일은 영업시간을 비워 보낸다", () => {
  const f = { ...withHours("09:00", "18:00"), holidays: ["FRI", "SUN"] as OperationForm["holidays"], introduction: "  소개\n두 줄  ", amenities: ["WIFI", "WIFI", "PARKING"] as OperationForm["amenities"] };
  const input = toOperationInput(f);
  assert.deepEqual(input.businessHours[4], { dayOfWeek: "FRI", isRegularHoliday: true, openTime: null, closeTime: null });
  assert.deepEqual(input.businessHours[3], { dayOfWeek: "THU", isRegularHoliday: false, openTime: "09:00", closeTime: "18:00" });
  assert.equal(input.introduction, "소개\n두 줄");
  assert.deepEqual(input.amenities, ["WIFI", "PARKING"]);
  assert.equal(holidayText(f.holidays), "금, 일");
  assert.equal(holidayText([]), "연중무휴");
});

test("상세 값으로 칸을 채운다 — 묶음 브레이크가 null 이면 행에서 읽는다", () => {
  const f = operationFormOf({
    snsUrl: null,
    introduction: null,
    amenities: ["WIFI"],
    breakTimes: { weekday: { startTime: "15:00", endTime: "16:00" }, weekend: null },
    businessHours: [
      { dayOfWeek: "MON", isRegularHoliday: false, openTime: "09:00:00", closeTime: "18:00", isOpen24Hours: false, closesNextDay: false, breakStartTime: "15:00", breakEndTime: "16:00" },
      { dayOfWeek: "SAT", isRegularHoliday: true, openTime: null, closeTime: null, isOpen24Hours: false, closesNextDay: false, breakStartTime: "12:00", breakEndTime: "13:00" },
    ],
  });
  assert.deepEqual(f.hours.MON, h("09:00", "18:00"));
  assert.deepEqual(f.hours.TUE, h("", ""));
  assert.deepEqual(f.holidays, ["SAT"]);
  assert.deepEqual(f.breaks, { weekday: { start: "15:00", end: "16:00" }, weekend: { start: "12:00", end: "13:00" } });
});

test("상세 값으로 칸을 채운다 — 24시간은 00:00 ~ 00:00, 익일 마감은 받은 시각 그대로", () => {
  const f = operationFormOf({
    snsUrl: null,
    introduction: null,
    amenities: [],
    breakTimes: { weekday: null, weekend: null },
    businessHours: [
      { dayOfWeek: "FRI", isRegularHoliday: false, openTime: "18:00:00", closeTime: "02:00:00", isOpen24Hours: false, closesNextDay: true, breakStartTime: null, breakEndTime: null },
      { dayOfWeek: "SAT", isRegularHoliday: false, openTime: null, closeTime: null, isOpen24Hours: true, closesNextDay: false, breakStartTime: null, breakEndTime: null },
    ],
  });
  assert.deepEqual(f.hours.FRI, h("18:00", "02:00"));
  assert.deepEqual(f.hours.SAT, ALL_DAY);
  // 왕복해도 같은 값을 보낸다
  const input = toOperationInput(f);
  assert.deepEqual(input.businessHours[4], { dayOfWeek: "FRI", isRegularHoliday: false, openTime: "18:00", closeTime: "02:00", closesNextDay: true });
  assert.deepEqual(input.businessHours[5], { dayOfWeek: "SAT", isRegularHoliday: false, openTime: null, closeTime: null, isOpen24Hours: true });
});

test("[모든 요일에 적용] — 월요일이 비었으면 하지 않고, 24시간 · 익일 마감도 시각이라 함께 복사한다", () => {
  assert.equal(copyFirstDayHours(EMPTY_OPERATION_FORM), null);
  assert.deepEqual(copyFirstDayHours(withDays({ MON: h("07:30", "21:00") }))?.hours.SUN, h("07:30", "21:00"));
  assert.deepEqual(copyFirstDayHours(withDays({ MON: h("18:00", "02:00") }))?.hours.TUE, h("18:00", "02:00"));
  const all = copyFirstDayHours(withDays({ MON: ALL_DAY, TUE: h("09:00", "18:00") }));
  assert.deepEqual(all?.hours.TUE, ALL_DAY);
  assert.deepEqual(all?.hours.SUN, ALL_DAY);
  // 월요일이 휴무면 화요일이 기준이고, 휴무 요일의 값은 그대로 둔다
  const skip = copyFirstDayHours({ ...withDays({ MON: h("01:00", "02:00"), TUE: h("09:00", "18:00") }), holidays: ["MON"] });
  assert.deepEqual([skip?.hours.MON, skip?.hours.SUN], [h("01:00", "02:00"), h("09:00", "18:00")]);
  assert.equal(copyFirstDayHours({ ...withDays({ MON: ALL_DAY }), holidays: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] }), null);
});

test("정기 휴무 — 막힌 칸의 틀린 시각은 오류로 걸리지 않고, 묶음이 모두 휴무면 브레이크도 비운다", () => {
  const f: OperationForm = { ...withDays({ SAT: h("09:05", ""), SUN: h("10:00", "10:00") }, { weekend: h("15:00", "16:00") }), holidays: ["SAT", "SUN"] };
  assert.deepEqual(validateOperation(f), {});
  assert.equal(toOperationInput(f).breakTimes?.weekend, null);
  // 한 요일만 휴무면 브레이크는 나머지 요일의 영업시간으로 본다
  const one: OperationForm = { ...withDays({ SAT: h("09:00", "18:00"), SUN: h("20:00", "22:00") }, { weekend: h("15:00", "16:00") }), holidays: ["SUN"] };
  assert.deepEqual(validateOperation(one), {});
  assert.deepEqual(toOperationInput(one).breakTimes?.weekend, { startTime: "15:00", endTime: "16:00" });
});

test("브레이크 — 그 묶음에서 영업시간이 있는 모든 요일을 본다(요일마다 다를 때)", () => {
  const f: OperationForm = {
    ...EMPTY_OPERATION_FORM,
    hours: { ...EMPTY_OPERATION_FORM.hours, MON: h("09:00", "18:00"), TUE: h("12:00", "18:00") },
    breaks: { weekday: { start: "10:00", end: "11:00" }, weekend: { start: "", end: "" } },
  };
  assert.match(validateOperation(f).breakWeekday ?? "", /화요일 12:00 ~ 18:00/);
  // 영업시간이 빈 요일(수~금)은 보지 않는다
  assert.equal(validateOperation({ ...f, breaks: { ...f.breaks, weekday: { start: "15:00", end: "16:00" } } }).breakWeekday, undefined);
});

test("경계값 — 23:50 은 되고 23:55 · 24:00 · 9:00 은 안 된다, 끝 = 시작은 막고 브레이크는 영업 경계와 같아도 된다", () => {
  const at = (start: string, end: string) => validateOperation({ ...EMPTY_OPERATION_FORM, hours: { ...EMPTY_OPERATION_FORM.hours, MON: h(start, end) } }).hours;
  assert.equal(at("09:00", "23:50"), undefined);
  for (const end of ["23:55", "24:00"]) assert.equal(at("09:00", end), "월요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.equal(at("9:00", "18:00"), "월요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.match(at("09:00", "09:00") ?? "", /시작과 끝이 같습니다/);
  const open = withHours("09:00", "18:00");
  for (const b of [{ start: "09:00", end: "10:00" }, { start: "17:00", end: "18:00" }])
    assert.equal(validateOperation({ ...open, breaks: { weekday: b, weekend: { start: "", end: "" } } }).breakWeekday, undefined);
  assert.equal(validateOperation({ ...open, breaks: { weekday: { start: "15:05", end: "16:00" }, weekend: { start: "", end: "" } } }).breakWeekday, "시각은 10분 단위 HH:MM 입니다.");
});

test("서브 이미지 계획 — 지우기와 순서 바꾸기가 섞여도 순서를 맞춘다", () => {
  const saved = [11, 12, 13];
  const mixed = planSubImages(saved, [{ kind: "saved", fileId: 13 }, { kind: "new", key: "n1" }, { kind: "saved", fileId: 11 }]);
  assert.deepEqual(mixed.removed, [12]);
  assert.deepEqual(mixed.orderAfter(new Map([["n1", 40]])), [13, 40, 11]);
  // 지우기만 하고 순서가 그대로면 순서 저장은 없다
  const onlyRemove = planSubImages(saved, [{ kind: "saved", fileId: 11 }, { kind: "saved", fileId: 13 }]);
  assert.deepEqual(onlyRemove.removed, [12]);
  assert.equal(onlyRemove.orderAfter(new Map()), null);
});

test("SNS 링크 — 선택이고 http(s) 주소만 받는다. 앞뒤 공백은 빼고, 비우면 null 을 보낸다", () => {
  const of = (snsUrl: string) => ({ ...EMPTY_OPERATION_FORM, snsUrl });
  const message = "http:// 또는 https://로 시작하는 링크를 입력해 주세요.";
  for (const ok of ["", "  ", "https://www.instagram.com/whale", " HTTP://blog.example.com/한글 "]) assert.deepEqual(validateOperation(of(ok)), {});
  for (const bad of ["www.instagram.com/whale", "javascript:alert(1)", "https://", "https://a b"]) assert.equal(validateOperation(of(bad)).snsUrl, message);
  assert.equal(validateOperation(of(`https://a.kr/${"a".repeat(2048 - 13)}`)).snsUrl, undefined);
  assert.equal(validateOperation(of(`https://a.kr/${"a".repeat(2048 - 12)}`)).snsUrl, "SNS 링크는 2048자까지입니다.");
  assert.equal(toOperationInput(of(" https://a.kr ")).snsUrl, "https://a.kr");
  assert.equal(toOperationInput(of(" ")).snsUrl, null);
});

test("시간 정보를 하나라도 입력했는지 — 정기 휴무 · 영업시간 · 브레이크만 본다", () => {
  const empty = EMPTY_OPERATION_FORM;
  assert.equal(hasOperationTime(empty), false);
  assert.equal(hasOperationTime({ ...empty, holidays: ["MON"] }), true);
  assert.equal(hasOperationTime({ ...empty, hours: { ...empty.hours, [Object.keys(empty.hours)[0]]: { start: "09:00", end: "18:00" } } }), true);
  assert.equal(hasOperationTime({ ...empty, breaks: { ...empty.breaks, weekend: { start: "15:00", end: "16:00" } } }), true);
});
