// node --test src/lib/payslips.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PAYSLIP_STATUSES,
  confirmBlockOf,
  hasLockedSibling,
  isItemShown,
  isWithholdingLocked,
  monthLabel,
  parseAmount,
  parseItemAmount,
  payslipListApiSearch,
  payslipTotals,
  previousMonth,
  recalcToastText,
  segmentsText,
  sendTogetherText,
  shiftMonth,
  splitLabel,
  splitConfirmDisabled,
  isSplitPreviewCurrent,
  isSplitStale,
  splitPreviewKey,
  splitShareText,
  splitTotalsOf,
  withholdingToggleDisabled,
  type PayslipListQuery,
} from "./payslips.ts";

/** 4대보험 가입 여부(WHALEERP-756) — 예전 시험은 둘 다 가입(4대보험 줄이 모두 보이던 때)으로 본다 */
const BOTH = { isHealthPensionInsured: true, isEmploymentInjuryInsured: true };
const NONE = { isHealthPensionInsured: false, isEmploymentInjuryInsured: false };
/** 저장된 금액이 없는 줄(미입력) — 숨는지는 저장된 값으로 본다 */
const BLANK = { isEntered: false, adjustedAmount: null, calculatedAmount: null, bonusTypeCode: null };

test("지난달 · 달 이동은 해를 넘긴다", () => {
  assert.equal(previousMonth("2026-10-19"), "2026-09");
  assert.equal(previousMonth("2026-01-05"), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-03", -14), "2025-01");
});

test("달 글자", () => {
  assert.equal(monthLabel("2026-08"), "2026년 8월");
});

test("금액 입력 — 쉼표는 지우고, 빈 칸은 넣지 않음(null), 숫자 아닌 것은 NaN", () => {
  assert.equal(parseAmount("2,840,000"), 2_840_000);
  assert.equal(parseAmount("0"), 0);
  assert.equal(parseAmount(" "), null);
  assert.ok(Number.isNaN(parseAmount("12a")));
  assert.ok(Number.isNaN(parseAmount("-100")));
});

test("정산 추가 공제 칸만 맨 앞 「-」 하나를 받는다 — 7개 밖은 NaN, 「-0」은 0(WHALEERP-826)", () => {
  assert.equal(parseAmount("-120,000", true), -120_000);
  assert.ok(Object.is(parseAmount("-0", true), 0));
  assert.equal(parseAmount("", true), null);
  for (const text of ["-", "--1", "1-", "- 1a"]) assert.ok(Number.isNaN(parseAmount(text, true)), text);
  for (const itemCode of [
    "YEAR_END_SETTLEMENT",
    "YEAR_END_INCOME_TAX",
    "YEAR_END_LOCAL_TAX",
    "HEALTH_INSURANCE_SETTLEMENT",
    "LONG_TERM_CARE_SETTLEMENT",
    "EMPLOYMENT_INSURANCE_SETTLEMENT",
    "NATIONAL_PENSION_SETTLEMENT",
  ])
    assert.equal(parseItemAmount({ itemCode }, "-1"), -1, itemCode);
  for (const itemCode of ["LONG_TERM_CARE_ASSESSMENT", "RETIREMENT_RESERVE", "STOCK_OPTION", "NATIONAL_PENSION", "BUSINESS_INCOME_TAX", "BASE_PAY"])
    assert.ok(Number.isNaN(parseItemAmount({ itemCode }, "-1")), itemCode);
});

test("정산 환급(음수)은 공제액계에 그대로 더한다 — 공제 180,000 · 환급 −120,000 → 공제액계 60,000 · 실지급액 1,940,000(WHALEERP-826)", () => {
  const items = [
    { payslipItemId: 1, itemCategory: "EARNING" as const, itemCode: "BASE_PAY", ...BLANK },
    { payslipItemId: 12, itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK },
    { payslipItemId: 18, itemCategory: "ADDITIONAL" as const, itemCode: "YEAR_END_SETTLEMENT", ...BLANK },
  ];
  const amounts = new Map([
    [1, 2_000_000],
    [12, 180_000],
    [18, -120_000],
  ]);
  assert.deepEqual(payslipTotals(items, amounts, false, BOTH), { gross: 2_000_000, deduction: 60_000, net: 1_940_000, blankAmounts: 0 });
});

test("3.3% 를 켜면 소득세 · 지방소득세가 빠지고 원천징수 둘이 선다", () => {
  const basic = (itemCode: string) => ({ itemCategory: "BASIC" as const, itemCode, ...BLANK });
  const withholding = { itemCategory: "WITHHOLDING" as const, itemCode: "BUSINESS_INCOME_TAX", ...BLANK };
  assert.equal(isItemShown(basic("INCOME_TAX"), true, BOTH), false);
  assert.equal(isItemShown(basic("LOCAL_INCOME_TAX"), true, BOTH), false);
  assert.equal(isItemShown(basic("NATIONAL_PENSION"), true, BOTH), true);
  assert.equal(isItemShown(withholding, true, BOTH), true);
  assert.equal(isItemShown(basic("INCOME_TAX"), false, BOTH), true);
  assert.equal(isItemShown(withholding, false, BOTH), false);
});

test("가입 여부 칸이 없는 응답(api 를 되돌린 경우)은 4대보험 줄을 숨기지 않는다", () => {
  const missing = {} as typeof BOTH;
  assert.equal(isItemShown({ itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK }, false, missing), true);
  assert.equal(isItemShown({ itemCategory: "BASIC" as const, itemCode: "EMPLOYMENT_INSURANCE", ...BLANK }, false, missing), true);
});

test("합계 — 지급은 비과세 포함, 공제는 보이는 줄만, 비어 있는 공제가 있으면 표시한다", () => {
  const items = [
    { payslipItemId: 1, itemCategory: "EARNING" as const, itemCode: "BASE_PAY", ...BLANK },
    { payslipItemId: 2, itemCategory: "EARNING" as const, itemCode: "MEAL_ALLOWANCE", ...BLANK },
    { payslipItemId: 3, itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK },
    { payslipItemId: 4, itemCategory: "BASIC" as const, itemCode: "INCOME_TAX", ...BLANK },
    { payslipItemId: 5, itemCategory: "WITHHOLDING" as const, itemCode: "BUSINESS_INCOME_TAX", ...BLANK },
  ];
  const amounts = new Map<number, number | null>([
    [1, 1_000_000],
    [2, 58_000],
    [3, 45_000],
    [4, null],
    [5, 31_740],
  ]);
  // 꺼짐: 소득세가 비어 있다 — 원천징수 줄은 세지 않는다
  assert.deepEqual(payslipTotals(items, amounts, false, BOTH), { gross: 1_058_000, deduction: 45_000, net: 1_013_000, blankAmounts: 1 });
  // 켬: 소득세 줄이 빠져 비어 있는 공제가 없다
  assert.deepEqual(payslipTotals(items, amounts, true, BOTH), { gross: 1_058_000, deduction: 76_740, net: 981_260, blankAmounts: 0 });
  // 0 은 넣은 값이다(금액 미입력과 다르다)
  assert.equal(payslipTotals(items, new Map([...amounts, [4, 0]]), false, BOTH).blankAmounts, 0);
});

test("합계 — 상여 줄은 모두 지급에 더하고, 빈 종류 있는 상여 줄은 빈 공제처럼 센다(WHALEERP-796, D9)", () => {
  const items = [
    { payslipItemId: 1, itemCategory: "EARNING" as const, itemCode: "BASE_PAY", ...BLANK },
    { payslipItemId: -2_147_483_649, itemCategory: "EARNING" as const, itemCode: "BONUS", ...BLANK, bonusTypeCode: "PERFECT_ATTENDANCE" },
    { payslipItemId: -2_147_483_650, itemCategory: "EARNING" as const, itemCode: "BONUS", ...BLANK, bonusTypeCode: "INCENTIVE" },
    { payslipItemId: 8, itemCategory: "EARNING" as const, itemCode: "BONUS", ...BLANK, bonusTypeCode: null }, // 종류 없는 옛 「상여」 줄
    { payslipItemId: 9, itemCategory: "EARNING" as const, itemCode: "EXTRA_WORK_PAY", ...BLANK },
    { payslipItemId: 3, itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK },
  ];
  const amounts = new Map<number, number | null>([
    [1, 1_000_000],
    [-2_147_483_649, 30_000],
    [-2_147_483_650, null],
    [8, 0],
    [9, null],
    [3, 45_000],
  ]);
  // 빈 종류 있는 상여 줄 하나 — 0 원 상여 · 상여가 아닌 빈 지급 칸은 세지 않는다
  assert.deepEqual(payslipTotals(items, amounts, false, BOTH), { gross: 1_030_000, deduction: 45_000, net: 985_000, blankAmounts: 1 });
  // 잘못 친 상여 칸도 빈 칸으로 센다
  assert.equal(payslipTotals(items, new Map([...amounts, [-2_147_483_650, Number.NaN]]), false, BOTH).blankAmounts, 1);
  // 잘못 친 금액(아주 긴 숫자 · 글자)은 합계에 넣지 않는다 — 나머지 유효 금액만 더하고, 그 줄은 미입력으로 센다(PR #373 재검사)
  for (const text of ["9".repeat(400), "1만"]) {
    assert.deepEqual(payslipTotals(items, new Map([...amounts, [-2_147_483_650, parseAmount(text)]]), false, BOTH), {
      gross: 1_030_000,
      deduction: 45_000,
      net: 985_000,
      blankAmounts: 1,
    });
  }
  // 빈 공제 칸과 함께 센다
  assert.equal(payslipTotals(items, new Map([...amounts, [3, null]]), false, BOTH).blankAmounts, 2);
  // 종류 없는 옛 「상여」 줄은 비어도 세지 않는다 — 빈 종류 줄은 센다(D9)
  assert.equal(payslipTotals(items, new Map([...amounts, [-2_147_483_650, 10_000], [8, null]]), false, BOTH).blankAmounts, 0);
  assert.equal(payslipTotals(items, new Map([...amounts, [8, null]]), false, BOTH).blankAmounts, 1);
  // 옛 줄의 금액은 지급 합계에 든다
  assert.equal(payslipTotals(items, new Map([...amounts, [-2_147_483_650, 0], [8, 50_000]]), false, BOTH).gross, 1_080_000);
});

test("4대보험 줄은 근로계약의 가입 체크대로 — 미가입 · 건강보험 · 국민연금만 · 고용보험 · 산재보험만(WHALEERP-756)", () => {
  const codes = ["NATIONAL_PENSION", "HEALTH_INSURANCE", "EMPLOYMENT_INSURANCE", "LONG_TERM_CARE_INSURANCE", "INCOME_TAX", "LOCAL_INCOME_TAX"];
  const shown = (withholding: boolean, health: boolean, employment: boolean) =>
    codes.filter((itemCode) => isItemShown({ itemCategory: "BASIC", itemCode, ...BLANK }, withholding, { isHealthPensionInsured: health, isEmploymentInjuryInsured: employment }));
  assert.deepEqual(shown(false, false, false), ["INCOME_TAX", "LOCAL_INCOME_TAX"]);
  assert.deepEqual(shown(true, false, false), []);
  assert.deepEqual(shown(false, true, false), ["NATIONAL_PENSION", "HEALTH_INSURANCE", "LONG_TERM_CARE_INSURANCE", "INCOME_TAX", "LOCAL_INCOME_TAX"]);
  assert.deepEqual(shown(false, false, true), ["EMPLOYMENT_INSURANCE", "INCOME_TAX", "LOCAL_INCOME_TAX"]);
  // 3.3% 를 켜도 가입한 보험 줄은 그대로
  assert.deepEqual(shown(true, true, true), ["NATIONAL_PENSION", "HEALTH_INSURANCE", "EMPLOYMENT_INSURANCE", "LONG_TERM_CARE_INSURANCE"]);
  // 지급 · 추가 공제는 가입과 관계없다
  assert.equal(isItemShown({ itemCategory: "ADDITIONAL", itemCode: "ETC", ...BLANK }, false, NONE), true);
  assert.equal(isItemShown({ itemCategory: "EARNING", itemCode: "BASE_PAY", ...BLANK }, false, NONE), true);
});

test("미가입 4대보험 줄은 저장된 금액이 0 이 아니면 보이고 합계에 든다 — 0 · 미입력이면 숨는다(2026-11-24 사용자 결정)", () => {
  const pension = (over: object) => ({ itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK, isEntered: true, ...over });
  assert.equal(isItemShown(pension({ adjustedAmount: 45_000 }), false, NONE), true);
  assert.equal(isItemShown(pension({ calculatedAmount: 45_000 }), false, NONE), true);
  assert.equal(isItemShown(pension({ adjustedAmount: 0 }), false, NONE), false);
  assert.equal(isItemShown(pension({ isEntered: false }), false, NONE), false);
  // 입력 중 값(amounts)이 아니라 저장된 값으로 숨는지 본다 — 칸을 0 으로 지워도 저장 전에는 줄이 그대로이고 합계는 입력 값을 센다
  const items = [
    { payslipItemId: 1, itemCategory: "EARNING" as const, itemCode: "BASE_PAY", ...BLANK },
    { payslipItemId: 2, ...pension({ adjustedAmount: 45_000 }) },
  ];
  assert.deepEqual(payslipTotals(items, new Map([[1, 1_000_000], [2, 45_000]]), false, NONE), { gross: 1_000_000, deduction: 45_000, net: 955_000, blankAmounts: 0 });
  assert.deepEqual(payslipTotals(items, new Map([[1, 1_000_000], [2, 0]]), false, NONE), { gross: 1_000_000, deduction: 0, net: 1_000_000, blankAmounts: 0 });
  // 저장된 값이 미입력인 미가입 줄은 비어 있어도 확정을 막지 않는다
  assert.equal(payslipTotals([{ payslipItemId: 2, ...pension({ isEntered: false }) }], new Map([[2, null]]), false, NONE).blankAmounts, 0);
});

test("합계 — 가입하지 않은 4대보험 줄은 저장 값이 비었으면 숨어 빈 칸으로도, 입력 중 값으로도 세지 않는다(WHALEERP-756)", () => {
  const items = [
    { payslipItemId: 1, itemCategory: "EARNING" as const, itemCode: "BASE_PAY", ...BLANK },
    { payslipItemId: 2, itemCategory: "BASIC" as const, itemCode: "NATIONAL_PENSION", ...BLANK },
    { payslipItemId: 3, itemCategory: "BASIC" as const, itemCode: "EMPLOYMENT_INSURANCE", ...BLANK },
    { payslipItemId: 4, itemCategory: "BASIC" as const, itemCode: "INCOME_TAX", ...BLANK },
  ];
  const amounts = new Map<number, number | null>([
    [1, 1_000_000],
    [2, 45_000],
    [3, null],
    [4, 10_000],
  ]);
  assert.deepEqual(payslipTotals(items, amounts, false, NONE), { gross: 1_000_000, deduction: 10_000, net: 990_000, blankAmounts: 0 });
  assert.deepEqual(payslipTotals(items, amounts, false, { isHealthPensionInsured: true, isEmploymentInjuryInsured: false }), {
    gross: 1_000_000,
    deduction: 55_000,
    net: 945_000,
    blankAmounts: 0,
  });
  assert.equal(payslipTotals(items, amounts, false, { isHealthPensionInsured: false, isEmploymentInjuryInsured: true }).blankAmounts, 1);
});

test("3.3% 잠금 — 파트타이머 + 4대보험 가입(건강 · 국민연금 또는 고용 · 산재)이면 잠그고, 미가입 파트는 켤 수 있고, 정직원은 스위치가 없다(WHALEERP-821)", () => {
  assert.equal(isWithholdingLocked({ employmentType: "PART_TIME", ...BOTH }), true);
  assert.equal(isWithholdingLocked({ employmentType: "PART_TIME", isHealthPensionInsured: true, isEmploymentInjuryInsured: false }), true);
  assert.equal(isWithholdingLocked({ employmentType: "PART_TIME", isHealthPensionInsured: false, isEmploymentInjuryInsured: true }), true);
  assert.equal(isWithholdingLocked({ employmentType: "PART_TIME", ...NONE }), false);
  assert.equal(isWithholdingLocked({ employmentType: "FULL_TIME", ...BOTH }), false);
});

test("[확정] 끄는 까닭 — needsSplit 먼저, 가입 계약인데 3.3% 가 켜진 채 저장된 옛 명세서, 그 밖은 null(WHALEERP-821)", () => {
  const part = { employmentType: "PART_TIME" as const, needsSplit: false, isWithholdingApplied: false };
  assert.equal(confirmBlockOf({ ...part, ...NONE }), null);
  assert.equal(confirmBlockOf({ ...part, needsSplit: true, ...NONE }), "needsSplit");
  assert.equal(confirmBlockOf({ ...part, needsSplit: true, isWithholdingApplied: true, ...BOTH }), "needsSplit");
  assert.equal(confirmBlockOf({ ...part, isWithholdingApplied: true, isHealthPensionInsured: false, isEmploymentInjuryInsured: true }), "withholding");
  // 가입했어도 3.3% 를 끈 장 · 미가입 파트의 3.3% 는 막지 않는다
  assert.equal(confirmBlockOf({ ...part, ...BOTH }), null);
  assert.equal(confirmBlockOf({ ...part, isWithholdingApplied: true, ...NONE }), null);
});

test("나눈 장 이름 — 「12월 · 파트타이머(12/1 ~ 12/6)」, 월 · 일은 0 을 채우지 않는다", () => {
  assert.equal(splitLabel("2026-12-01", "2026-12-06", "파트타이머"), "12월 · 파트타이머(12/1 ~ 12/6)");
  assert.equal(splitLabel("2026-12-07", "2026-12-31", "정직원"), "12월 · 정직원(12/7 ~ 12/31)");
  assert.equal(splitLabel("2027-01-10", "2027-01-31", "정직원"), "1월 · 정직원(1/10 ~ 1/31)");
});

test("작성 팝업의 장 — 둘 이상이면 「파트타이머 12/1 ~ 12/6 · 정직원 12/7 ~ 12/31, 2장」, 한 장이면 null", () => {
  const label = (t: string) => (t === "FULL_TIME" ? "정직원" : "파트타이머");
  const seg = (employmentType: "FULL_TIME" | "PART_TIME", periodStartDate: string, periodEndDate: string) => ({ employmentType, periodStartDate, periodEndDate, contractId: 1 });
  assert.equal(
    segmentsText([seg("PART_TIME", "2026-12-01", "2026-12-06"), seg("FULL_TIME", "2026-12-07", "2026-12-31")], label),
    "파트타이머 12/1 ~ 12/6 · 정직원 12/7 ~ 12/31, 2장",
  );
  assert.equal(segmentsText([seg("PART_TIME", "2026-12-01", "2026-12-31")], label), null);
  assert.equal(segmentsText([], label), null);
});

test("공제 비율 안내 — 이 장 / 합계(소수 한 자리 %), 합계 0 이면 비율 없이", () => {
  assert.equal(splitShareText(1_000_000, 3_000_000), "이 달 공제는 장들의 과세 지급액 합계로 정해 비율로 나눕니다 · 이 장 1,000,000원 / 합계 3,000,000원(33.3%)");
  assert.equal(splitShareText(0, 0), "이 달 공제는 장들의 과세 지급액 합계로 정해 비율로 나눕니다 · 이 장 0원 / 합계 0원");
});

test("묶음에 확정 · 발송 장이 있으면 나눠 넣기를 끈다", () => {
  assert.equal(hasLockedSibling([{ status: "DRAFTING" }, { status: "REVIEWING" }]), false);
  assert.equal(hasLockedSibling([{ status: "DRAFTING" }, { status: "CONFIRMED" }]), true);
  assert.equal(hasLockedSibling([{ status: "SENT" }, { status: "REVIEWING" }]), true);
});

test("[발송] 확인 창 함께 보냄 문장 — api sendTogetherCount 2 이상만, 1 · 0 은 없음(결정 기록 18)", () => {
  assert.equal(sendTogetherText(2), "같은 달 2장을 함께 보냅니다.");
  assert.equal(sendTogetherText(3), "같은 달 3장을 함께 보냅니다.");
  assert.equal(sendTogetherText(1), null);
  assert.equal(sendTogetherText(0), null);
});

test("3.3% 스위치 끄기 — 잠금+꺼짐 끔 · 잠금+켜짐은 끌 수 있게 둠 · 미잠금 가능 · 고칠 수 없으면 늘 끔(WHALEERP-821)", () => {
  assert.equal(withholdingToggleDisabled(true, true, false), true);
  assert.equal(withholdingToggleDisabled(true, true, true), false);
  assert.equal(withholdingToggleDisabled(true, false, false), false);
  assert.equal(withholdingToggleDisabled(true, false, true), false);
  for (const locked of [true, false]) for (const checked of [true, false]) assert.equal(withholdingToggleDisabled(false, locked, checked), true);
});

test("[합계로 나눠 넣기] 입력 — 빈 칸 빼기 · 숫자 아닌 칸은 이름으로 막기 · 「0」은 0원 · 순서는 items 순서", () => {
  const items = [
    { payslipItemMasterId: 1, itemName: "국민연금" },
    { payslipItemMasterId: 2, itemName: "건강보험" },
    { payslipItemMasterId: 3, itemName: "소득세" },
  ];
  // 입력 순서와 상관없이 items 순서로
  const texts = new Map([
    [3, "74,350"],
    [1, "0"],
    [2, ""],
  ]);
  assert.deepEqual(splitTotalsOf(items, texts), {
    totals: [
      { payslipItemMasterId: 1, amount: 0 },
      { payslipItemMasterId: 3, amount: 74_350 },
    ],
    invalid: [],
  });
  assert.deepEqual(splitTotalsOf(items, new Map([[2, "abc"], [3, "100"]])), { totals: [{ payslipItemMasterId: 3, amount: 100 }], invalid: ["건강보험"] });
  assert.deepEqual(splitTotalsOf(items, new Map()), { totals: [], invalid: [] });
});

test("[합계로 나눠 넣기] 미리 보기 일치 · [넣기] 끄기 — 미리 본 뒤 한 칸 · 장 updatedAt · 장 목록이 바뀌면 불일치, 바뀜 · 잘못 친 칸 · 미리 보기 없음이면 끔", () => {
  const before = [{ payslipItemMasterId: 1, amount: 150_000 }];
  const sheets = [
    { payslipId: 10, updatedAt: "2026-12-11T01:00:00.000Z" },
    { payslipId: 11, updatedAt: "2026-12-11T01:00:00.000Z" },
  ];
  const key = splitPreviewKey(before, sheets);
  assert.equal(isSplitPreviewCurrent(key, [{ payslipItemMasterId: 1, amount: 150_000 }], sheets.map((s) => ({ ...s }))), true);
  assert.equal(isSplitPreviewCurrent(key, [{ payslipItemMasterId: 1, amount: 150_001 }], sheets), false);
  assert.equal(isSplitPreviewCurrent(key, [...before, { payslipItemMasterId: 3, amount: 74_350 }], sheets), false);
  // 합계가 같아도 한 장의 updatedAt 이 바뀌었거나(다른 사람이 저장) 장 목록이 바뀌면 다시 미리 봐야 한다
  assert.equal(isSplitPreviewCurrent(key, before, [sheets[0], { payslipId: 11, updatedAt: "2026-12-11T02:00:00.000Z" }]), false);
  assert.equal(isSplitPreviewCurrent(key, before, [...sheets, { payslipId: 12, updatedAt: "2026-12-11T01:00:00.000Z" }]), false);
  assert.equal(isSplitPreviewCurrent(key, before, [sheets[0]]), false);
  assert.equal(isSplitPreviewCurrent(null, before, sheets), false);
  assert.equal(splitConfirmDisabled({ dirty: false, invalid: [], previewCurrent: true }), false);
  assert.equal(splitConfirmDisabled({ dirty: true, invalid: [], previewCurrent: true }), true);
  assert.equal(splitConfirmDisabled({ dirty: false, invalid: ["건강보험"], previewCurrent: true }), true);
  assert.equal(splitConfirmDisabled({ dirty: false, invalid: [], previewCurrent: false }), true);
});

const base: PayslipListQuery = {
  reviewPending: false,
  month: "2026-09",
  storeIds: [],
  storesCleared: false,
  scope: null,
  staffName: "",
  statuses: [...PAYSLIP_STATUSES],
  page: 1,
  pageSize: 20,
};

test("api 쿼리 — 달 · 쪽 · 건수는 늘 싣고, 상태는 모두 골랐으면 뺀다", () => {
  assert.equal(payslipListApiSearch(base), "month=2026-09&page=1&pageSize=20");
  assert.equal(
    payslipListApiSearch({ ...base, statuses: ["CONFIRMED", "REVIEWING"], page: 2, pageSize: 50 }),
    "month=2026-09&status=REVIEWING%2CCONFIRMED&page=2&pageSize=50",
  );
});

test("api 쿼리 — 검토 대기만이면 reviewPending=true, 아니면 싣지 않는다", () => {
  assert.equal(payslipListApiSearch({ ...base, reviewPending: true }), "month=2026-09&reviewPending=true&page=1&pageSize=20");
});

test("api 쿼리 — 상태를 하나도 고르지 않았으면 status 를 뺀다(빈 값은 api 가 400)", () => {
  assert.equal(payslipListApiSearch({ ...base, statuses: [] }), "month=2026-09&page=1&pageSize=20");
});

test("api 쿼리 — 고른 점포는 storeIds, 직원명은 그대로 싣는다", () => {
  assert.equal(
    payslipListApiSearch({ ...base, storeIds: [5, 7], staffName: "서지안" }),
    "month=2026-09&storeIds=5%2C7&staffName=%EC%84%9C%EC%A7%80%EC%95%88&page=1&pageSize=20",
  );
});

test("api 쿼리 — 상단 범위: 점포 하나는 storeIds, 직영 · 가맹은 storeTypes, 전체 · 비운 전체는 조건 없음", () => {
  assert.equal(payslipListApiSearch({ ...base, scope: { type: "STORE", storeId: 9 } }), "month=2026-09&storeIds=9&page=1&pageSize=20");
  assert.equal(payslipListApiSearch({ ...base, scope: { type: "FRANCHISE" } }), "month=2026-09&storeTypes=FRANCHISE&page=1&pageSize=20");
  assert.equal(payslipListApiSearch({ ...base, scope: { type: "ALL" } }), "month=2026-09&page=1&pageSize=20");
  assert.equal(payslipListApiSearch({ ...base, storesCleared: true, scope: { type: "DIRECT" } }), "month=2026-09&page=1&pageSize=20");
});

test("다시 계산 토스트 — 장 수가 늘면 나눔, 늘지 않은 needsSplit 장은 계약에 맞춤, 그 밖은 지금 문구(WHALEERP-821)", () => {
  assert.equal(recalcToastText(true, 0, 2), "고용 형태별로 명세서를 나눴습니다.");
  assert.equal(recalcToastText(true, 2, 3), "고용 형태별로 명세서를 나눴습니다.");
  assert.equal(recalcToastText(true, 0, 0), "근로계약에 맞게 다시 계산했습니다.");
  assert.equal(recalcToastText(true, 2, 2), "근로계약에 맞게 다시 계산했습니다.");
  assert.equal(recalcToastText(false, 0, 0), "출퇴근으로 다시 계산했습니다.");
  assert.equal(recalcToastText(false, 2, 2), "출퇴근으로 다시 계산했습니다.");
});

test("[합계로 나눠 넣기] 그사이 같은 달 장이 바뀐 실패만 다시 불러오기로 푼다 — 확정 · 발송 장이 생긴 것은 아니다(WHALEERP-829)", () => {
  assert.equal(isSplitStale("PAYSLIP_STALE"), true);
  assert.equal(isSplitStale("SPLIT_SHEETS_MISMATCH"), true);
  assert.equal(isSplitStale("SPLIT_SHEET_NOT_EDITABLE"), false);
  assert.equal(isSplitStale(undefined), false);
  assert.equal(isSplitStale("NOT_SPLIT_PAYSLIP"), false);
  assert.equal(isSplitStale(""), false);
});
