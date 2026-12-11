// node --test src/components/common/date-math.test.ts
// Node 24 가 타입을 벗겨 그대로 실행한다. 테스트 도구를 따로 깔지 않는다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, atMonth, colonizeTime, floorTime, hyphenateDate, isTime, iso, monthGrid, parse, parseTime, pickerMinutes, shiftMonth } from "./date-math.ts";

test("parse 는 사람이 치는 모양까지 받고, 없는 날짜는 버린다", () => {
  assert.equal(iso(parse("2020-08-28")!), "2020-08-28");
  assert.equal(iso(parse("2020-8-5")!), "2020-08-05");
  assert.equal(iso(parse("2020/08/28")!), "2020-08-28");
  assert.equal(parse("2025-02-30"), null, "2월 30일은 3월로 넘어가면 안 된다");
  assert.equal(parse("2020-13-01"), null);
  assert.equal(parse("20200828"), null);
  assert.equal(parse(""), null);
});

test("iso 는 지역 시간 기준이다", () => {
  // toISOString() 이면 한국 시간 09:00 이전이 하루 앞으로 밀린다.
  assert.equal(iso(new Date(2020, 7, 28, 0, 30)), "2020-08-28");
});

test("shiftMonth 는 날짜를 지키고 넘치면 말일로 당긴다", () => {
  assert.equal(iso(shiftMonth(parse("2020-01-31")!, 1)), "2020-02-29");
  assert.equal(iso(shiftMonth(parse("2021-01-31")!, 1)), "2021-02-28");
  assert.equal(iso(shiftMonth(parse("2020-03-15")!, -1)), "2020-02-15");
  assert.equal(iso(shiftMonth(parse("2020-12-15")!, 1)), "2021-01-15");
});

test("monthGrid 는 일요일에서 시작하는 42칸이다", () => {
  const grid = monthGrid(parse("2020-08-28")!);
  assert.equal(grid.length, 42);
  assert.equal(grid[0].getDay(), 0);
  assert.equal(iso(grid[0]), "2020-07-26");
  assert.equal(iso(grid[41]), "2020-09-05");
  assert.ok(grid.some((d) => iso(d) === "2020-08-01"));
  assert.ok(grid.some((d) => iso(d) === "2020-08-31"));
});

test("addDays 는 달과 해를 넘긴다", () => {
  assert.equal(iso(addDays(parse("2020-12-31")!, 1)), "2021-01-01");
  assert.equal(iso(addDays(parse("2020-03-01")!, -1)), "2020-02-29");
});

test("hyphenateDate 는 숫자를 칠 때 YYYY-MM-DD 로 하이픈을 넣고, 다음 숫자가 와야 붙인다", () => {
  assert.equal(hyphenateDate("1998"), "1998");
  assert.equal(hyphenateDate("19980"), "1998-0");
  assert.equal(hyphenateDate("199807"), "1998-07");
  assert.equal(hyphenateDate("1998071"), "1998-07-1");
  assert.equal(hyphenateDate("19980712"), "1998-07-12");
  // 지울 때: "1998-07-" 에서 하나 지우면 "1998-07" 이 되고 하이픈이 다시 붙지 않는다
  assert.equal(hyphenateDate("1998-07"), "1998-07");
  assert.equal(hyphenateDate("1998-0712"), "1998-07-12");
  assert.equal(hyphenateDate("199807123"), "1998-07-12");
  assert.equal(hyphenateDate(""), "");
});

test("hyphenateDate 는 하이픈을 두 번 친 값(한 자리 달 · 날)을 그대로 둔다 (2026-8-5 를 parse 가 받는다)", () => {
  assert.equal(hyphenateDate("2026-8-"), "2026-8-");
  assert.equal(hyphenateDate("2026-8-5"), "2026-8-5");
  assert.equal(hyphenateDate("1998-07-12"), "1998-07-12");
  assert.equal(hyphenateDate("1998-07-123"), "1998-07-12");
});

test("hyphenateDate 는 / · . 로 친 값은 그대로 둔다 (2020/8/5 를 parse 가 받는다)", () => {
  assert.equal(hyphenateDate("2020/8/5"), "2020/8/5");
  assert.equal(hyphenateDate("2020.08.05"), "2020.08.05");
});

test("colonizeTime 은 숫자 네 자리가 되면 쌍점을 넣고, 세 자리까지는 그대로 둔다", () => {
  assert.equal(colonizeTime("09"), "09");
  assert.equal(colonizeTime("093"), "093", "세 자리에서 쌍점을 넣으면 930 이 93:0 이 된다");
  assert.equal(colonizeTime("0930"), "09:30");
  assert.equal(colonizeTime("093015"), "093015", "네 자리 넘게 치면 자르지 않고 그대로 둔다(읽지 못해 저장 검사가 알린다)");
  assert.equal(colonizeTime("09:301"), "09:301", "쌍점 뒤로 넘치게 붙여넣어도 자르지 않는다");
  assert.equal(colonizeTime("9:5"), "9:5", "쌍점을 직접 친 모양은 그대로");
  assert.equal(colonizeTime("9.05"), "9:05", "점은 쌍점으로 바꾸고 자리를 지킨다");
  assert.equal(colonizeTime("09:3a0"), "09:3a0", "숫자가 아닌 글자가 섞이면 지우지 않는다");
  assert.equal(parseTime(colonizeTime("1:30 PM")), null, "오후 표기를 지워 01:30 으로 통과시키지 않는다");
  assert.equal(parseTime(colonizeTime("9시")), null);
});

// 칸은 한 글자 칠 때마다 colonizeTime 을 거치고, 칸을 벗어날 때 parseTime 으로 읽는다 — 그 길 그대로 확인한다.
const typed = (keys: string) => [...keys].reduce((v, k) => colonizeTime(v + k), "");
const typedThenLeft = (keys: string) => parseTime(typed(keys));

test("한 글자씩 친 뒤 칸을 벗어나면 다 친 모양만 시각으로 읽는다", () => {
  assert.equal(typedThenLeft("0930"), "09:30");
  assert.equal(typedThenLeft("1234"), "12:34");
  assert.equal(typedThenLeft("1830"), "18:30");
  assert.equal(typedThenLeft("9:30"), "09:30");
  assert.equal(typedThenLeft("9.05"), "09:05");
  assert.equal(typedThenLeft("9:3"), null, "분 한 자리는 9:03 인지 9:30 인지 몰라 읽지 않는다");
  assert.equal(typedThenLeft("2400"), null);
  assert.equal(typedThenLeft("09301"), null, "다섯 자리는 맞는 시각으로 자르지 않는다");
  assert.equal(parseTime(colonizeTime("09:301")), null, "넘치게 붙여넣은 값은 읽지 않는다");
});

test("덜 친 1~3자리 숫자는 시각으로 채우지 않는다 — 1830 을 치다 18 · 123 에서 저장해도 18:00 · 01:23 이 되지 않게", () => {
  for (const digits of ["1", "9", "18", "123", "130", "905", "930"]) {
    assert.equal(typedThenLeft(digits), null, `${digits}: 덜 친 값`);
  }
});

test("atMonth 는 연 · 월만 바꾸고 날이 없으면 말일로 당긴다", () => {
  assert.equal(iso(atMonth(new Date(2026, 0, 31), 2026, 1)), "2026-02-28");
  assert.equal(iso(atMonth(new Date(2024, 0, 31), 2024, 1)), "2024-02-29");
  assert.equal(iso(atMonth(new Date(2024, 1, 29), 2025, 1)), "2025-02-28");
  assert.equal(iso(atMonth(new Date(2026, 2, 31), 2026, 3)), "2026-04-30");
  assert.equal(iso(atMonth(new Date(2026, 4, 15), 1998, 6)), "1998-07-15");
});

test("parseTime 은 사람이 치는 모양을 HH:MM 으로 맞추고 범위 밖은 버린다", () => {
  assert.equal(parseTime("09:30"), "09:30");
  assert.equal(parseTime("9:05"), "09:05");
  assert.equal(parseTime("9:5"), null, "쌍점 뒤 분은 두 자리만");
  assert.equal(parseTime("9.05"), "09:05");
  assert.equal(parseTime("0905"), "09:05");
  assert.equal(parseTime("905"), null, "세 자리는 덜 친 값");
  assert.equal(parseTime("9"), null, "한 자리는 덜 친 값");
  assert.equal(parseTime("23:59"), "23:59");
  assert.equal(parseTime("24:00"), null);
  assert.equal(parseTime("12:60"), null);
  assert.equal(parseTime("가나"), null);
  assert.equal(parseTime(""), null);
  assert.equal(isTime("09:30"), true);
  assert.equal(isTime("9:30"), false);
});

test("시간 판 분 목록 — 기본 1분은 00~59, 점포 영업시간 10분은 00 · 10 · … · 50", () => {
  assert.equal(pickerMinutes(1).length, 60);
  assert.equal(pickerMinutes(1)[59], "59");
  assert.deepEqual(pickerMinutes(10), ["00", "10", "20", "30", "40", "50"]);
});

test("[지금] — 간격으로 내린다(14:37 → 14:30, 14:59 → 14:50, 14:00 은 그대로), 1분 간격은 그대로", () => {
  const at = (h: number, m: number) => new Date(2026, 11, 11, h, m);
  assert.equal(floorTime(at(14, 37), 10), "14:30");
  assert.equal(floorTime(at(14, 59), 10), "14:50");
  assert.equal(floorTime(at(14, 0), 10), "14:00");
  assert.equal(floorTime(at(9, 7), 1), "09:07");
  assert.equal(floorTime(at(0, 5), 10), "00:00");
});
