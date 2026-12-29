import assert from "node:assert/strict";
import test from "node:test";
import { baseSegments, calendarRange, clampSpan, dayDiff, dayIndexAt, isPromotionOut, monthFirst, moveRange, nextFreeDate, overlapSpans, packRows, promotionDays, resizeRange, spanOf, splitByPastBase, todayRows } from "./apply-cal.ts";

const TODAY = "2026-12-18";
const row = (startDate: string | null, endDate: string | null) => ({ productListId: 1, startDate, endDate, generalPriceListId: null, promotionPriceListId: null });
const draft = (...periods: ReturnType<typeof row>[]) => ({ base: row(null, null), periods });

test("상품 보기 - 프로모션이 적용되는 날: 전체 · 일부 · 겹치지 않음, 기본 줄은 오늘부터", () => {
  const promotion = { startDate: "2026-12-10", endDate: "2026-12-20" };
  assert.deepEqual(promotionDays(row("2026-12-01", "2026-12-31"), promotion, TODAY), { from: "2026-12-10", to: "2026-12-20", isPartial: true });
  assert.deepEqual(promotionDays(row("2026-12-10", "2026-12-20"), promotion, TODAY), { from: "2026-12-10", to: "2026-12-20", isPartial: false });
  assert.equal(promotionDays(row("2026-12-21", "2026-12-31"), promotion, TODAY), null);
  assert.deepEqual(promotionDays(row(null, null), promotion, TODAY), { from: "2026-12-18", to: "2026-12-20", isPartial: true });
  assert.equal(promotionDays(row(null, null), promotion, "2026-12-21"), null);
});

test("날짜 셈 - 달 · 해를 넘긴다", () => {
  assert.equal(dayDiff("2026-12-30", "2027-01-02"), 3);
  assert.equal(monthFirst("2026-12-18", 1), "2027-01-01");
  assert.equal(monthFirst("2026-01-31", -1), "2025-12-01");
});

test("날짜 칸 - 칸 안 어디든 그 날, 왼쪽 밖이면 첫 칸", () => {
  assert.equal(dayIndexAt(131, 100, 16), 1);
  assert.equal(dayIndexAt(132, 100, 16), 2);
  assert.equal(dayIndexAt(50, 100, 16), 0);
});

test("옮기기 · 늘리고 줄이기 - 하루보다 짧아지지 않는다", () => {
  const span = { from: "2026-12-30", to: "2027-01-02" };
  assert.deepEqual(moveRange(span, 3), { from: "2027-01-02", to: "2027-01-05" });
  assert.deepEqual(resizeRange(span, "from", 10), { from: "2027-01-02", to: "2027-01-02" });
  assert.deepEqual(resizeRange(span, "to", -10), { from: "2026-12-30", to: "2026-12-30" });
  assert.deepEqual(resizeRange(span, "to", 1), { from: "2026-12-30", to: "2027-01-03" });
});

test("막대 구간 - 거꾸로인 날짜는 바꿔 그리고 비운 날짜도 그린다", () => {
  assert.deepEqual(spanOf(row("2026-12-20", "2026-12-10"), TODAY), { from: "2026-12-10", to: "2026-12-20" });
  assert.deepEqual(spanOf(row(null, "2026-12-10"), TODAY), { from: "2026-12-10", to: "2026-12-10" });
  assert.deepEqual(spanOf(row(null, null), TODAY), { from: TODAY, to: TODAY });
});

test("줄 나누기 - 겹치면 다음 줄, 이어지면 같은 줄", () => {
  const spans = [
    { from: "2026-12-10", to: "2026-12-20" },
    { from: "2026-12-01", to: "2026-12-10" },
    { from: "2026-12-11", to: "2026-12-15" },
  ];
  assert.deepEqual(packRows(spans), { rows: [1, 0, 0], count: 2 });
  assert.deepEqual(overlapSpans([row("2026-12-01", "2026-12-10"), row("2026-12-10", "2026-12-20"), row("2026-12-30", "2026-12-05")]), [{ from: "2026-12-10", to: "2026-12-10" }]);
});

test("기본 줄 - 기간으로 덮인 날을 뺀 나머지, 맞닿은 기간은 한 덩이", () => {
  assert.deepEqual(
    baseSegments([{ from: "2026-12-05", to: "2026-12-07" }, { from: "2026-12-08", to: "2026-12-10" }], "2026-12-01", "2026-12-12"),
    [
      { from: "2026-12-01", to: "2026-12-04", isBase: true },
      { from: "2026-12-05", to: "2026-12-10", isBase: false },
      { from: "2026-12-11", to: "2026-12-12", isBase: true },
    ],
  );
  assert.deepEqual(baseSegments([{ from: "2026-11-01", to: "2027-01-31" }], "2026-12-01", "2026-12-12"), [{ from: "2026-12-01", to: "2026-12-12", isBase: false }]);
});

test("달력 범위 - 달 단위로, 기간이 밖에 있으면 그 달까지", () => {
  assert.deepEqual(calendarRange([], TODAY), { from: "2026-11-01", to: "2027-05-31" });
  assert.deepEqual(calendarRange([{ from: "2026-08-10", to: "2027-07-02" }], TODAY), { from: "2026-08-01", to: "2027-07-31" });
});

test("오늘 판매 - 진행 중이면 끝난 다음 날, 아니면 가장 가까운 예정", () => {
  assert.deepEqual(todayRows(draft(), TODAY), { current: "base", next: null });
  assert.deepEqual(todayRows(draft(row("2026-12-25", "2026-12-31"), row("2026-12-20", "2026-12-22")), TODAY), { current: "base", next: { key: 1, from: "2026-12-20" } });
  assert.deepEqual(todayRows(draft(row("2026-12-10", "2026-12-20")), TODAY), { current: 0, next: { key: "base", from: "2026-12-21" } });
  assert.deepEqual(todayRows(draft(row("2026-12-21", "2026-12-25"), row("2026-12-10", "2026-12-20")), TODAY), { current: 1, next: { key: 0, from: "2026-12-21" } });
});

test("키보드로 놓는 자리 - 마지막 기간 다음 날, 없으면 내일", () => {
  assert.equal(nextFreeDate([], TODAY), "2026-12-19");
  assert.equal(nextFreeDate([row("2026-12-20", "2026-12-31"), row("2026-11-01", "2026-11-02")], TODAY), "2027-01-01");
});

test("프로모션 기간 밖 - 기간 줄은 겹치지 않을 때, 기본 줄은 끝났을 때", () => {
  const promotion = { startDate: "2026-12-01", endDate: "2026-12-10" };
  assert.equal(isPromotionOut(promotion, row("2026-12-10", "2026-12-12"), false, TODAY), false);
  assert.equal(isPromotionOut(promotion, row("2026-12-11", "2026-12-12"), false, TODAY), true);
  assert.equal(isPromotionOut(promotion, row(null, null), true, TODAY), true);
  assert.equal(isPromotionOut(promotion, row(null, null), true, "2026-12-10"), false);
});

test("clampSpan - 지난 날짜에 닿지 않게", () => {
  const today = "2026-12-23";
  const o = { from: "2026-12-25", to: "2026-12-31" };
  assert.deepEqual(clampSpan({ from: "2026-12-20", to: "2026-12-26" }, o, "move", null, today), { from: "2026-12-23", to: "2026-12-29" });
  assert.deepEqual(clampSpan({ from: "2026-12-20", to: "2026-12-31" }, o, "from", null, today), { from: "2026-12-23", to: "2026-12-31" });
  assert.deepEqual(clampSpan({ from: "2026-12-26", to: "2027-01-02" }, o, "move", null, today), { from: "2026-12-26", to: "2027-01-02" });
  const run = { from: "2026-12-21", to: "2027-01-11" };
  assert.deepEqual(clampSpan({ from: "2026-12-21", to: "2026-12-22" }, run, "to", "running", today), { from: "2026-12-21", to: "2026-12-23" });
  assert.deepEqual(clampSpan({ from: "2026-12-25", to: "2027-01-15" }, run, "move", "running", today), run);
  assert.deepEqual(clampSpan({ from: "2026-12-25", to: "2027-01-15" }, run, "move", "ended", today), run);
});

test("splitByPastBase — 지난 기본의 경계에서 나누고 그 뒤는 지금 기본", () => {
  const histories = [
    { startDate: null, endDate: "2026-12-10" },
    { startDate: "2026-12-11", endDate: "2026-12-22" },
  ];
  assert.deepEqual(splitByPastBase([{ from: "2026-12-01", to: "2026-12-31", isBase: true }], histories), [
    { from: "2026-12-01", to: "2026-12-10", isBase: true, past: 0 },
    { from: "2026-12-11", to: "2026-12-22", isBase: true, past: 1 },
    { from: "2026-12-23", to: "2026-12-31", isBase: true },
  ]);
  // 지난 기본과 겹치지 않는 조각은 그대로
  assert.deepEqual(splitByPastBase([{ from: "2026-12-24", to: "2026-12-26" }], histories), [{ from: "2026-12-24", to: "2026-12-26" }]);
  // 조각 안에서 끝나는 지난 기본
  assert.deepEqual(splitByPastBase([{ from: "2026-12-20", to: "2026-12-25" }], histories), [
    { from: "2026-12-20", to: "2026-12-22", past: 1 },
    { from: "2026-12-23", to: "2026-12-25" },
  ]);
});
