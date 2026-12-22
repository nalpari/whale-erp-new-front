// node --test "src/app/payslips/[payslipId]/payslip-edit.test.ts"
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount, type PayslipBonusTypes, type PayslipItem, type PayslipPrevious } from "../../../lib/payslips.ts";
import {
  overTaxFreeLimitAmount,
  addAdditionalLine,
  addBonusLine,
  BONUS_TEMP_ID_START,
  applyPrevious,
  blockedRecheck,
  confirmBlockedUntil,
  msUntilNextKstDay,
  nextRecheckMs,
  RECHECK_FIRST_MS,
  RECHECK_MAX_MS,
  removeLine,
  saveItems,
  editSnapshot,
  HOURS_INPUT,
  missingHours,
  notHalfHours,
  HOURS_MAX_MINUTES,
  hoursTextOf,
  loadedHoursAmount,
  overHours,
  parseHours,
} from "./payslip-edit.ts";

const item = (over: Partial<PayslipItem>): PayslipItem => ({
  payslipItemId: 1,
  itemCategory: "EARNING",
  payslipItemMasterId: 1,
  itemCode: "BASE_PAY",
  itemName: "기본급",
  isTaxFree: false,
  calculatedAmount: null,
  adjustedAmount: null,
  isEntered: false,
  workMinutes: null,
  calculationText: null,
  bonusTypeCode: null,
  ...over,
});

const lines = [
  item({ payslipItemId: 101, payslipItemMasterId: 1, calculatedAmount: 1_000_000, isEntered: true }),
  item({ payslipItemId: 108, payslipItemMasterId: 8, itemCode: "BONUS", itemName: "상여" }),
  item({ payslipItemId: 112, payslipItemMasterId: 12, itemCategory: "BASIC", itemCode: "NATIONAL_PENSION", itemName: "국민연금" }),
];

test("임시저장 본문 — 줄마다 급여 항목 id 와 금액(빈 칸은 null, 쉼표 무시), 숫자가 아니면 그 이름을 돌려준다", () => {
  const texts = new Map([
    [101, "1,000,000"],
    [108, ""],
    [112, "0"],
  ]);
  assert.deepEqual(saveItems(lines, texts), {
    items: [
      { payslipItemMasterId: 1, amount: 1_000_000 },
      { payslipItemMasterId: 8, amount: null },
      { payslipItemMasterId: 12, amount: 0 },
    ],
    invalid: [],
  });
  assert.deepEqual(saveItems(lines, new Map([[108, "12a"]])).invalid, ["상여"]);
});

test("정산 추가 공제 칸만 마이너스(환급)를 싣는다 — 다른 칸의 「-」는 숫자가 아니다(WHALEERP-826)", () => {
  const settlement = item({ payslipItemId: -18, payslipItemMasterId: 18, itemCategory: "ADDITIONAL", itemCode: "YEAR_END_SETTLEMENT", itemName: "연말(중도)정산" });
  const stock = item({ payslipItemId: -27, payslipItemMasterId: 27, itemCategory: "ADDITIONAL", itemCode: "STOCK_OPTION", itemName: "스톡옵션" });
  const texts = new Map([
    [-18, "-120,000"],
    [-27, "-5,000"],
    [112, "-1"],
  ]);
  assert.deepEqual(saveItems([lines[2], settlement, stock], texts), {
    items: [
      { payslipItemMasterId: 12, amount: Number.NaN },
      { payslipItemMasterId: 18, amount: -120_000 },
      { payslipItemMasterId: 27, amount: Number.NaN },
    ],
    invalid: ["국민연금", "스톡옵션"],
  });
});

test("야간 · 휴일근로수당은 근무시간 칸을 분으로 싣는다 — 0.5시간 단위, 빈 칸은 null(WHALEERP-755)", () => {
  const night = item({ payslipItemId: 104, payslipItemMasterId: 4, itemCode: "NIGHT_WORK_PAY", itemName: "야간근로수당" });
  const holiday = item({ payslipItemId: 105, payslipItemMasterId: 5, itemCode: "HOLIDAY_WORK_PAY", itemName: "휴일근로수당" });
  const texts = new Map([
    [104, "30,000"],
    [105, ""],
  ]);
  assert.deepEqual(saveItems([night, holiday, lines[1]], texts, new Map([[104, "2.5"]])), {
    items: [
      { payslipItemMasterId: 4, amount: 30_000, workMinutes: 150 },
      { payslipItemMasterId: 5, amount: null, workMinutes: null },
      { payslipItemMasterId: 8, amount: null },
    ],
    invalid: [],
  });
  // 끝이 점인 「2.」은 치다 만 값 — 2시간으로 받지 않고 잘못된 입력(PR #336 재검사)
  assert.deepEqual(saveItems([night], texts, new Map([[104, "2."]])).invalid, ["야간근로수당 시간"]);
  assert.ok(Number.isNaN(parseHours("2.")));
  assert.equal(parseHours(".5"), 30);
  assert.equal(parseHours("2.5"), 150);
  // 「2.3」은 분으로 받고(138분) 0.5시간 단위 검사가 막는다
  assert.equal(parseHours("2.3"), 138);
  assert.deepEqual(saveItems([night], texts, new Map([[104, "2.3"]])).invalid, []);
  assert.deepEqual(notHalfHours([night, holiday], new Map([[104, "2.3"], [105, "2.5"]])), ["야간근로수당"]);
  assert.deepEqual(notHalfHours([night], new Map([[104, "2."]])), []);
  // 아주 긴 숫자(Infinity)는 잘못된 입력 — 스냅샷이 빈 칸과 같아지지 않게
  const huge = "9".repeat(400);
  assert.ok(Number.isNaN(parseHours(huge)));
  assert.ok(Number.isNaN(parseAmount(huge)));
  assert.equal(parseAmount("9".repeat(20)), 1e20);
  assert.notEqual(editSnapshot([night], texts, new Map([[104, huge]]), true, false), editSnapshot([night], texts, new Map([[104, ""]]), true, false));
  assert.notEqual(editSnapshot([night], new Map([[104, huge]]), new Map(), true, false), editSnapshot([night], new Map([[104, ""]]), new Map(), true, false));
  assert.ok(Number.isNaN(parseHours(".")));
  assert.equal(parseHours(" "), null);
  assert.ok(Number.isNaN(parseHours("-1")));
  assert.equal(hoursTextOf(90), "1.5");
  assert.equal(hoursTextOf(null), "");
  // 응답에 칸이 없는 옛 api — 「NaN」이 아니라 빈 칸(최종 게이트)
  assert.equal(hoursTextOf(undefined), "");
  // 금액이 있는데 시간이 빈 칸만 확정 전에 막는다 — 0원 · 빈 금액 · 시간 있는 칸은 아니다
  assert.deepEqual(
    missingHours([night, holiday], new Map([[104, "30,000"], [105, "0"]]), new Map([[104, ""], [105, ""]])),
    ["야간근로수당"],
  );
  assert.deepEqual(missingHours([night, holiday], new Map([[104, "30,000"], [105, ""]]), new Map([[104, "2"]])), []);
  // 0 시간도 시간이 없는 것 — 금액 0 · 시간 0 은 통과(재영 리뷰)
  assert.deepEqual(missingHours([night, holiday], new Map([[104, "30,000"], [105, "0"]]), new Map([[104, "0"], [105, "0"]])), ["야간근로수당"]);
  // 칸은 숫자와 .0 · .5 만 받는다
  // 치는 중에는 소수 자리를 묻지 않는다 — 「2.3」의 「3」을 거부하면 「2.」가 남았다
  assert.ok(HOURS_INPUT.test("12.5") && HOURS_INPUT.test("3.") && HOURS_INPUT.test("") && HOURS_INPUT.test("2.3") && HOURS_INPUT.test(".5"));
  assert.ok(!HOURS_INPUT.test("1.2.3") && !HOURS_INPUT.test("-1") && !HOURS_INPUT.test("a"));
  // 소수는 한 자리까지 — 「2.499」가 반올림돼 0.5시간 검사를 지나거나, 붙여 넣은 「744.001」이 잘려 744시간이 되지 않게(PR #336 재검사)
  assert.ok(!HOURS_INPUT.test("2.49") && !HOURS_INPUT.test("2.499") && !HOURS_INPUT.test("744.001"));
  assert.ok(Number.isNaN(parseHours("2.499")) && Number.isNaN(parseHours("744.001")));
  // 744시간(api 와 같은 한 달 상한)까지 — 넘으면 화면이 이름을 모아 막는다
  assert.deepEqual(overHours([night, holiday, lines[1]], new Map([[104, "744"], [105, "744.5"]])), ["휴일근로수당"]);
  assert.equal(HOURS_MAX_MINUTES, 44_640);
});

test("바뀜 스냅샷 — 잘못 친 근무시간 · 금액은 빈 칸과 다르게 남아 저장 전 검사를 탄다(PR #336 리뷰)", () => {
  const night = item({ payslipItemId: 104, payslipItemMasterId: 4, itemCode: "NIGHT_WORK_PAY", itemName: "야간근로수당" });
  const texts = new Map([[104, "30,000"]]);
  const saved = editSnapshot([night], texts, new Map([[104, ""]]), true, false);
  assert.notEqual(editSnapshot([night], texts, new Map([[104, "."]]), true, false), saved);
  assert.notEqual(editSnapshot([night], new Map([[104, "1,2a"]]), new Map([[104, ""]]), true, false), editSnapshot([night], new Map([[104, ""]]), new Map([[104, ""]]), true, false));
  // 같은 값이면 같다 — 스위치는 따로 본다
  assert.equal(editSnapshot([night], texts, new Map([[104, ""]]), true, false), saved);
  assert.notEqual(editSnapshot([night], texts, new Map([[104, ""]]), false, false), saved);
});

test("지난 명세서에서 야간 · 휴일근로수당 금액을 채웠을 때만 시간을 넣으라고 알린다(WHALEERP-755)", () => {
  const previous = (amount: number): PayslipPrevious => ({
    payslipId: 39,
    periodStartDate: "2026-09-01",
    periodEndDate: "2026-09-30",
    items: [
      { payslipItemMasterId: 8, itemCode: "BONUS", itemName: "상여", itemCategory: "EARNING", amount: 100_000, bonusTypeCode: null },
      { payslipItemMasterId: 4, itemCode: "NIGHT_WORK_PAY", itemName: "야간근로수당", itemCategory: "EARNING", amount, bonusTypeCode: null },
    ],
  });
  assert.equal(loadedHoursAmount(previous(30_000)), true);
  assert.equal(loadedHoursAmount(previous(0)), false);
});

test("추가 공제 붙이기 · 떼기 — 새 줄은 음수 임시 id(급여 항목 id 의 음수), 빈 칸으로 선다", () => {
  const added = addAdditionalLine(lines, { payslipItemMasterId: 18, itemCode: "YEAR_END_SETTLEMENT", name: "연말(중도)정산" });
  assert.equal(added.length, 4);
  assert.deepEqual(added[3], item({
    payslipItemId: -18,
    payslipItemMasterId: 18,
    itemCategory: "ADDITIONAL",
    itemCode: "YEAR_END_SETTLEMENT",
    itemName: "연말(중도)정산",
  }));
  // 이미 붙은 항목은 다시 붙이지 않는다
  assert.equal(addAdditionalLine(added, { payslipItemMasterId: 18, itemCode: "YEAR_END_SETTLEMENT", name: "연말(중도)정산" }).length, 4);
  assert.deepEqual(removeLine(added, -18), added.slice(0, 3));
});

test("지난 명세서 불러오기 — 같은 급여 항목 칸을 채우고, 없는 추가 공제는 붙인다. 시스템 계산 칸 · 종류 없는 옛 「상여」 줄은 건드리지 않는다", () => {
  const previous: PayslipPrevious = {
    payslipId: 39,
    periodStartDate: "2026-09-01",
    periodEndDate: "2026-09-30",
    items: [
      { payslipItemMasterId: 8, itemCode: "BONUS", itemName: "상여", itemCategory: "EARNING", amount: 100_000, bonusTypeCode: null },
      { payslipItemMasterId: 12, itemCode: "NATIONAL_PENSION", itemName: "국민연금", itemCategory: "BASIC", amount: 0, bonusTypeCode: null },
      { payslipItemMasterId: 27, itemCode: "STOCK_OPTION", itemName: "스톡옵션", itemCategory: "ADDITIONAL", amount: 7_000, bonusTypeCode: null },
      // 이 명세서에 없는 지급 · 기본 공제 줄(예: 정직원 명세서의 원천징수)은 버린다
      { payslipItemMasterId: 28, itemCode: "BUSINESS_INCOME_TAX", itemName: "사업소득세(3%)", itemCategory: "WITHHOLDING", amount: 3, bonusTypeCode: null },
    ],
  };
  const result = applyPrevious(lines, new Map([[101, "1,000,000"]]), previous, null);
  // 지난 명세서의 옛 「상여」(종류 없음) 줄은 가져오지 않는다 — 이 명세서의 옛 「상여」 줄(108)도 그대로(WHALEERP-796)
  assert.equal(result.filled, 2);
  assert.deepEqual(result.lines.map((l) => l.payslipItemId), [101, 108, 112, -27]);
  assert.deepEqual([...result.texts], [
    [101, "1,000,000"],
    [112, "0"],
    [-27, "7,000"],
  ]);
});

const BONUS_TYPES: PayslipBonusTypes = {
  payslipItemMasterId: 8,
  items: [
    { bonusTypeCode: "PERFECT_ATTENDANCE", name: "만근상여" },
    { bonusTypeCode: "MANAGER_ALLOWANCE", name: "매니저수당" },
  ],
};

test("상여 줄 붙이기 · 떼기 — 종류 이름 · 상여 항목 id 로 빈 칸, 같은 종류는 한 줄, 임시 id 는 상여 줄끼리 · 추가 공제와 겹치지 않는다(WHALEERP-796)", () => {
  const { lines: one, added } = addBonusLine(lines, 8, BONUS_TYPES.items[0]);
  assert.equal(one.length, 4);
  assert.deepEqual(one[3], item({
    payslipItemId: BONUS_TEMP_ID_START - 1,
    payslipItemMasterId: 8,
    itemCode: "BONUS",
    itemName: "만근상여",
    bonusTypeCode: "PERFECT_ATTENDANCE",
  }));
  // 새로 붙인 줄을 함께 돌려준다
  assert.equal(added, one[3]);
  // 같은 종류는 다시 붙이지 않는다(줄 그대로 · added null) — 종류 없는 옛 「상여」 줄(108)이 있어도 종류 줄은 붙는다
  const again = addBonusLine(one, 8, BONUS_TYPES.items[0]);
  assert.equal(again.lines, one);
  assert.equal(again.added, null);
  const two = addAdditionalLine(addBonusLine(one, 8, BONUS_TYPES.items[1]).lines, { payslipItemMasterId: 18, itemCode: "YEAR_END_SETTLEMENT", name: "연말(중도)정산" });
  const ids = two.map((l) => l.payslipItemId);
  assert.deepEqual(ids, [101, 108, 112, BONUS_TEMP_ID_START - 1, BONUS_TEMP_ID_START - 2, -18]);
  assert.equal(new Set(ids).size, ids.length);
  // 급여 항목 id 의 음수(추가 공제 임시 id)는 int4 범위 안이라 상여 임시 id 와 겹칠 수 없다
  assert.ok(ids.filter((id) => id < 0 && id >= -2_147_483_647).every((id) => id === -18));
  // 떼면 그 줄만 빠진다 — 옛 「상여」 줄도 같은 방법으로 뗀다
  assert.deepEqual(removeLine(two, BONUS_TEMP_ID_START - 1).map((l) => l.payslipItemId), [101, 108, 112, BONUS_TEMP_ID_START - 2, -18]);
  assert.deepEqual(removeLine(two, 108).map((l) => l.payslipItemId), [101, 112, BONUS_TEMP_ID_START - 1, BONUS_TEMP_ID_START - 2, -18]);
});

test("상여 줄을 붙이고 → 떼고 → 다른 종류를 붙이면 같은 임시 id 를 받고, 그 줄을 added 로 돌려줘 남은 금액 칸을 비우거나 덮을 수 있다(WHALEERP-796)", () => {
  const a = addBonusLine(lines, 8, BONUS_TYPES.items[0]);
  assert.ok(a.added);
  const removed = removeLine(a.lines, a.added.payslipItemId);
  const b = addBonusLine(removed, 8, BONUS_TYPES.items[1]);
  assert.ok(b.added);
  assert.equal(b.added.payslipItemId, a.added.payslipItemId);
  assert.equal(b.added.bonusTypeCode, "MANAGER_ALLOWANCE");
  // 「상여 추가」는 added 의 칸을 빈 칸으로 넣는다 — 뗀 A 줄에 쳐 둔 금액이 B 줄로 따라오지 않는다
  const texts = new Map([[a.added.payslipItemId, "30,000"]]);
  texts.set(b.added.payslipItemId, "");
  assert.equal(texts.get(b.lines[b.lines.length - 1].payslipItemId), "");
  // 지난 명세서 불러오기로 붙인 줄도 같은 임시 id 의 남은 금액 대신 지난 금액으로 채운다
  const previous: PayslipPrevious = {
    payslipId: 39,
    periodStartDate: "2026-09-01",
    periodEndDate: "2026-09-30",
    items: [{ payslipItemMasterId: 8, itemCode: "BONUS", itemName: "매니저수당", itemCategory: "EARNING", amount: 200_000, bonusTypeCode: "MANAGER_ALLOWANCE" }],
  };
  const loaded = applyPrevious(removed, new Map([[a.added.payslipItemId, "30,000"]]), previous, BONUS_TYPES);
  assert.deepEqual(loaded.lines.map((l) => [l.payslipItemId, l.bonusTypeCode]).slice(-1), [[a.added.payslipItemId, "MANAGER_ALLOWANCE"]]);
  assert.equal(loaded.texts.get(a.added.payslipItemId), "200,000");
});

test("임시저장 본문 — 종류를 골라 붙인 상여 줄은 bonusTypeCode 를 싣고, 옛 「상여」 줄은 bonusTypeCode 없이 보낸다(WHALEERP-796)", () => {
  const withBonus = addBonusLine(lines, 8, BONUS_TYPES.items[0]).lines;
  const texts = new Map([
    [101, "1,000,000"],
    [108, "50,000"],
    [BONUS_TEMP_ID_START - 1, "30,000"],
  ]);
  assert.deepEqual(saveItems(withBonus, texts).items, [
    { payslipItemMasterId: 1, amount: 1_000_000 },
    { payslipItemMasterId: 8, amount: 50_000 },
    { payslipItemMasterId: 12, amount: null },
    { payslipItemMasterId: 8, amount: 30_000, bonusTypeCode: "PERFECT_ATTENDANCE" },
  ]);
  // 상여 줄을 붙이거나 떼면 바뀐 것으로 본다
  assert.notEqual(editSnapshot(withBonus, texts, new Map(), true, false), editSnapshot(lines, texts, new Map(), true, false));
  assert.deepEqual(saveItems(withBonus, new Map([[BONUS_TEMP_ID_START - 1, "3a"]])).invalid, ["만근상여"]);
});

test("지난 명세서 불러오기 — 상여 줄은 종류로 맞춰 덮거나 지금 이름으로 붙이고, 옛 줄 · 사용 중이 아닌 종류는 건너뛴다(WHALEERP-796)", () => {
  // 이 명세서: 옛 「상여」 줄(108) + 매니저수당 줄(붙일 때 이름 「매니저 수당」)
  const current = [...lines, item({ payslipItemId: 130, payslipItemMasterId: 8, itemCode: "BONUS", itemName: "매니저 수당", bonusTypeCode: "MANAGER_ALLOWANCE" })];
  const bonus = (bonusTypeCode: string | null, itemName: string, amount: number) => ({
    payslipItemMasterId: 8,
    itemCode: "BONUS",
    itemName,
    itemCategory: "EARNING" as const,
    amount,
    bonusTypeCode,
  });
  const previous: PayslipPrevious = {
    payslipId: 39,
    periodStartDate: "2026-09-01",
    periodEndDate: "2026-09-30",
    items: [
      bonus(null, "상여", 100_000),
      bonus("MANAGER_ALLOWANCE", "매니저수당", 200_000),
      bonus("PERFECT_ATTENDANCE", "만근 상여", 30_000),
      bonus("INCENTIVE", "인센티브", 50_000),
    ],
  };
  const result = applyPrevious(current, new Map(), previous, BONUS_TYPES);
  // 매니저수당은 같은 종류 줄(130)을 덮고 이름은 그대로, 만근상여는 지금 이름으로 붙이고, 옛 줄 · 지금 사용 중이 아닌 인센티브는 건너뛴다
  assert.equal(result.filled, 2);
  assert.deepEqual(
    result.lines.map((l) => [l.payslipItemId, l.itemName, l.bonusTypeCode]),
    [
      [101, "기본급", null],
      [108, "상여", null],
      [112, "국민연금", null],
      [130, "매니저 수당", "MANAGER_ALLOWANCE"],
      [BONUS_TEMP_ID_START - 1, "만근상여", "PERFECT_ATTENDANCE"],
    ],
  );
  assert.deepEqual([...result.texts], [
    [130, "200,000"],
    [BONUS_TEMP_ID_START - 1, "30,000"],
  ]);
  // 상여 종류 목록을 모르면 새로 붙이지 않고 같은 종류 줄만 덮는다
  const unknown = applyPrevious(current, new Map(), previous, null);
  assert.equal(unknown.filled, 1);
  assert.equal(unknown.lines.length, current.length);
  // 지난 명세서에 없는 이 명세서의 상여 줄은 그대로
  const kept = applyPrevious(current, new Map([[130, "1,000"]]), { ...previous, items: [] }, BONUS_TYPES);
  assert.deepEqual([...kept.texts], [[130, "1,000"]]);
});

test("확정할 수 있는 첫날 전이면 그날을, 그날부터는 null — 확정할 수 없는 상태(null)도 null(WHALEERP-690)", () => {
  assert.equal(confirmBlockedUntil("2026-12-01", "2026-11-30"), "2026-12-01");
  assert.equal(confirmBlockedUntil("2026-12-01", "2026-12-01"), null);
  assert.equal(confirmBlockedUntil("2026-12-01", "2026-12-02"), null);
  assert.equal(confirmBlockedUntil(null, "2026-11-30"), null);
});

test("다음 한국 자정까지 남은 시간 — UTC 15시가 한국 자정이고, 자정 바로 그때는 0 이 아니라 하루(연달아 새로 받지 않게)", () => {
  assert.equal(msUntilNextKstDay(new Date("2026-11-30T14:59:00.000Z")), 60_000);
  assert.equal(msUntilNextKstDay(new Date("2026-11-30T15:00:00.000Z")), 24 * 60 * 60 * 1000);
  assert.equal(msUntilNextKstDay(new Date("2026-11-30T15:00:00.001Z")), 24 * 60 * 60 * 1000 - 1);
  assert.equal(msUntilNextKstDay(new Date("2026-11-30T03:00:00.000Z")), 12 * 60 * 60 * 1000);
});

test("막힌 [확정] 다시 보기 — 확정 가능일 전에는 받지 않고 다음 한국 자정에, 그날이 되면 받고 재시도 간격 뒤에", () => {
  // 2026-11-29 12:00 KST — 확정 가능일 12-01 전이라 받지 않고 다음 한국 자정(11-30 00:00, 12시간 뒤 +1초)에 다시 본다
  assert.deepEqual(blockedRecheck("2026-12-01", new Date("2026-11-29T03:00:00.000Z"), RECHECK_FIRST_MS), {
    refresh: false,
    delayMs: 12 * 60 * 60 * 1000 + 1000,
  });
  // 2026-11-30 23:59:59.999 KST — 아직 전날이라 받지 않는다(경계 바로 앞)
  assert.equal(blockedRecheck("2026-12-01", new Date("2026-11-30T14:59:59.999Z"), RECHECK_FIRST_MS).refresh, false);
  // 2026-12-01 00:00 KST — 그날이 되었으니 받는다
  assert.deepEqual(blockedRecheck("2026-12-01", new Date("2026-11-30T15:00:00.000Z"), RECHECK_FIRST_MS), {
    refresh: true,
    delayMs: RECHECK_FIRST_MS,
  });
  // 확정 가능일을 지난 날도 받는다(브라우저 시계가 빠른 경우)
  assert.equal(blockedRecheck("2026-12-01", new Date("2026-12-03T03:00:00.000Z"), RECHECK_FIRST_MS).refresh, true);
});

test("재시도 간격은 두 배씩 늘고 30분에서 멈춘다", () => {
  assert.equal(nextRecheckMs(RECHECK_FIRST_MS), 2 * 60_000);
  assert.equal(nextRecheckMs(16 * 60_000), RECHECK_MAX_MS);
  assert.equal(nextRecheckMs(RECHECK_MAX_MS), RECHECK_MAX_MS);
});

test("비과세 상한 — 식대 · 자가운전보조금만 넘는 금액을 막고, 육아수당 · 상한 모름 · 미입력은 막지 않는다(WHALEERP-817)", () => {
  const limits = { mealAllowanceAmount: 200000, carAllowanceAmount: 150000, problem: null };
  assert.equal(overTaxFreeLimitAmount("MEAL_ALLOWANCE", 200000, limits), false);
  assert.equal(overTaxFreeLimitAmount("MEAL_ALLOWANCE", 200001, limits), true);
  assert.equal(overTaxFreeLimitAmount("CAR_ALLOWANCE", 150001, limits), true);
  assert.equal(overTaxFreeLimitAmount("CHILDCARE_ALLOWANCE", 900000, limits), false);
  assert.equal(overTaxFreeLimitAmount("BONUS", 900000, limits), false);
  assert.equal(overTaxFreeLimitAmount("MEAL_ALLOWANCE", null, limits), false);
  assert.equal(overTaxFreeLimitAmount("MEAL_ALLOWANCE", 900000, null), false);
  assert.equal(overTaxFreeLimitAmount("MEAL_ALLOWANCE", 900000, { mealAllowanceAmount: null, carAllowanceAmount: null, problem: "없음." }), false);
});

test("3.3% 원천징수 — 사업소득세 3% · 지방소득세는 그 10%, 둘 다 10원 미만 버림", async () => {
  const { withholdingTaxes } = await import("./payslip-edit.ts");
  assert.deepEqual(withholdingTaxes(1_706_250), { income: 51_180, local: 5_110 });
  assert.deepEqual(withholdingTaxes(1_736_250), { income: 52_080, local: 5_200 });
  assert.deepEqual(withholdingTaxes(0), { income: 0, local: 0 });
  assert.deepEqual(withholdingTaxes(-100), { income: 0, local: 0 });
});

test("3.3% 칸 채우기 — 직접 고친 칸은 두고, 지방소득세는 고친 사업소득세로 셈한다", async () => {
  const { applyWithholdingTaxes } = await import("./payslip-edit.ts");
  const lines = [
    { payslipItemId: 1, itemCode: "BUSINESS_INCOME_TAX" },
    { payslipItemId: 2, itemCode: "BUSINESS_LOCAL_INCOME_TAX" },
    { payslipItemId: 3, itemCode: "BASE_PAY" },
  ];
  const texts = new Map([[1, ""], [2, ""], [3, "1,706,250"]]);
  const auto = applyWithholdingTaxes(lines, texts, new Set(), 1_706_250);
  assert.equal(auto.get(1), "51,180");
  assert.equal(auto.get(2), "5,110");
  assert.equal(auto.get(3), "1,706,250");
  const typed = applyWithholdingTaxes(lines, new Map([[1, "50,000"], [2, ""]]), new Set([1]), 1_706_250);
  assert.equal(typed.get(1), "50,000");
  assert.equal(typed.get(2), "5,000");
  const bothTyped = applyWithholdingTaxes(lines, new Map([[1, "50,000"], [2, "4,000"]]), new Set([1, 2]), 1_706_250);
  assert.equal(bothTyped.get(2), "4,000");
  const badIncome = applyWithholdingTaxes(lines, new Map([[1, "abc"], [2, "7"]]), new Set([1]), 1_706_250);
  assert.equal(badIncome.get(2), "7");
});
