// node --test src/lib/store-operation.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_OPERATION_FORM,
  copyFirstDayHours,
  holidayText,
  operationFormOf,
  planSubImages,
  toOperationInput,
  validateOperation,
  type OperationForm,
} from "./store-operation.ts";

const withHours = (start: string, end: string): OperationForm => ({
  ...EMPTY_OPERATION_FORM,
  hours: Object.fromEntries(Object.keys(EMPTY_OPERATION_FORM.hours).map((d) => [d, { start, end }])) as OperationForm["hours"],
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

test("영업시간 — 10분 단위 · 시작과 끝 함께 · 끝은 시작보다 뒤(자정 넘김 막음)", () => {
  const f = withHours("09:00", "18:00");
  assert.deepEqual(validateOperation(f), {});
  assert.equal(validateOperation({ ...f, hours: { ...f.hours, TUE: { start: "09:05", end: "18:00" } } }).hours, "화요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.equal(validateOperation({ ...f, hours: { ...f.hours, MON: { start: "09:00", end: "" } } }).hours, "월요일 — 영업 시작 · 끝 시각은 함께 넣거나 함께 비웁니다.");
  assert.equal(
    validateOperation({ ...f, hours: { ...f.hours, MON: { start: "22:00", end: "02:00" } } }).hours,
    "월요일 — 영업 끝 시각은 시작보다 뒤여야 합니다. 자정을 넘기는 영업은 아직 받지 않습니다.",
  );
});

test("브레이크 타임은 그 묶음에서 영업시간이 있는 요일의 영업시간 안이어야 한다", () => {
  const f = { ...withHours("09:00", "18:00"), breaks: { weekday: { start: "15:00", end: "16:00" }, weekend: { start: "08:00", end: "10:00" } } };
  const errors = validateOperation(f);
  assert.equal(errors.breakWeekday, undefined);
  assert.match(errors.breakWeekend ?? "", /^주말 브레이크 타임은 그 요일 영업시간 안이어야 합니다\(토요일/);
  // 영업시간이 없는 요일은 보지 않지만, 그 묶음에 영업시간이 있는 요일이 하나도 없으면 넣을 수 없다(api 400)
  const someDays = { ...f, hours: { ...EMPTY_OPERATION_FORM.hours, MON: { start: "09:00", end: "18:00" } }, breaks: { ...f.breaks, weekend: { start: "", end: "" } } };
  assert.deepEqual(validateOperation(someDays), {});
  const noHours = { ...EMPTY_OPERATION_FORM, breaks: f.breaks };
  assert.equal(validateOperation(noHours).breakWeekday, "평일 브레이크 타임을 넣으려면 그 요일들의 영업시간이 필요합니다.");
  assert.equal(validateOperation({ ...f, breaks: { ...f.breaks, weekday: { start: "16:00", end: "15:00" } } }).breakWeekday, "평일 브레이크 타임의 끝은 시작보다 뒤여야 합니다.");
});

test("휴무 요일도 영업시간을 보내고, 정기 휴무는 표시용 값으로 따로 싣는다", () => {
  const f = { ...withHours("09:00", "18:00"), holidays: ["FRI", "SUN"] as OperationForm["holidays"], introduction: "  소개\n두 줄  ", amenities: ["WIFI", "WIFI", "PARKING"] as OperationForm["amenities"] };
  const input = toOperationInput(f);
  assert.deepEqual(input.businessHours[4], { dayOfWeek: "FRI", isRegularHoliday: true, openTime: "09:00", closeTime: "18:00" });
  assert.equal(input.introduction, "소개\n두 줄");
  assert.deepEqual(input.amenities, ["WIFI", "PARKING"]);
  assert.equal(holidayText(f.holidays), "금, 일");
  assert.equal(holidayText([]), "연중무휴");
});

test("상세 값으로 칸을 채운다 — 묶음 브레이크가 null 이면 행에서 읽는다", () => {
  const f = operationFormOf({
    introduction: null,
    amenities: ["WIFI"],
    breakTimes: { weekday: { startTime: "15:00", endTime: "16:00" }, weekend: null },
    businessHours: [
      { dayOfWeek: "MON", isRegularHoliday: false, openTime: "09:00:00", closeTime: "18:00", breakStartTime: "15:00", breakEndTime: "16:00" },
      { dayOfWeek: "SAT", isRegularHoliday: true, openTime: null, closeTime: null, breakStartTime: "12:00", breakEndTime: "13:00" },
    ],
  });
  assert.deepEqual(f.hours.MON, { start: "09:00", end: "18:00" });
  assert.deepEqual(f.hours.TUE, { start: "", end: "" });
  assert.deepEqual(f.holidays, ["SAT"]);
  assert.deepEqual(f.breaks, { weekday: { start: "15:00", end: "16:00" }, weekend: { start: "12:00", end: "13:00" } });
});

test("[모든 요일에 같게] — 월요일이 비었으면 하지 않는다", () => {
  assert.equal(copyFirstDayHours(EMPTY_OPERATION_FORM), null);
  const f = { ...EMPTY_OPERATION_FORM, hours: { ...EMPTY_OPERATION_FORM.hours, MON: { start: "07:30", end: "21:00" } } };
  assert.deepEqual(copyFirstDayHours(f)?.hours.SUN, { start: "07:30", end: "21:00" });
});

test("브레이크 — 그 묶음에서 영업시간이 있는 모든 요일을 본다(요일마다 다를 때)", () => {
  const f: OperationForm = {
    ...EMPTY_OPERATION_FORM,
    hours: { ...EMPTY_OPERATION_FORM.hours, MON: { start: "09:00", end: "18:00" }, TUE: { start: "12:00", end: "18:00" } },
    breaks: { weekday: { start: "10:00", end: "11:00" }, weekend: { start: "", end: "" } },
  };
  assert.match(validateOperation(f).breakWeekday ?? "", /화요일 12:00 ~ 18:00/);
  // 영업시간이 빈 요일(수~금)은 보지 않는다
  assert.equal(validateOperation({ ...f, breaks: { ...f.breaks, weekday: { start: "15:00", end: "16:00" } } }).breakWeekday, undefined);
});

test("경계값 — 23:50 은 되고 23:55 · 24:00 · 9:00 은 안 된다, 끝 = 시작은 막고 브레이크는 영업 경계와 같아도 된다", () => {
  const at = (start: string, end: string) => validateOperation({ ...EMPTY_OPERATION_FORM, hours: { ...EMPTY_OPERATION_FORM.hours, MON: { start, end } } }).hours;
  assert.equal(at("09:00", "23:50"), undefined);
  for (const end of ["23:55", "24:00"]) assert.equal(at("09:00", end), "월요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.equal(at("9:00", "18:00"), "월요일 — 시각은 10분 단위 HH:MM 입니다.");
  assert.match(at("09:00", "09:00") ?? "", /끝 시각은 시작보다 뒤/);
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
