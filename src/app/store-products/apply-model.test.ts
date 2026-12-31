import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, draftKey, draftOf, lockOf, PAST_MESSAGES, pastErrors, periodErrors, productsViewOf, shouldAdopt, STANDARD_PRICE, toSaveInput, yearRows, type Draft, type DraftRow } from "./apply-model.ts";

const p = (productListId: number | null, startDate: string | null, endDate: string | null): DraftRow => ({ productListId, startDate, endDate, generalPriceListId: null, promotionPriceListId: null });
const NAMES = new Map([[1, "여름 메뉴"], [2, "기본 메뉴"]]);

test("상품 보기 - 저장된 줄만 열고 바꾼 줄은 이유로 막는다. 삭제된 리스트의 줄도 연다", () => {
  const saved = (productListScheduleId: number | null, productListId: number, isProductListDeleted = false) => ({ ...p(productListId, "2026-12-20", "2026-12-31"), productListId, productListScheduleId, isProductListDeleted });
  const rows = [saved(11, 1), saved(12, 2, true)];
  assert.deepEqual(productsViewOf(p(1, "2026-12-20", "2026-12-31"), rows), { scheduleId: 11 });
  assert.match(productsViewOf(p(1, "2026-12-20", "2026-12-30"), rows).reason!, /저장하지 않은/);
  assert.match(productsViewOf({ ...p(1, "2026-12-20", "2026-12-31"), promotionPriceListId: 5 }, rows).reason!, /저장하지 않은/);
  assert.deepEqual(productsViewOf(p(2, "2026-12-20", "2026-12-31"), rows), { scheduleId: 12 });
  assert.deepEqual(productsViewOf(p(1, "2026-12-20", "2026-12-31"), [saved(null, 1)]), { scheduleId: null });
});

test("기간 오류 - 데모 ERROR_DRAFT: 두 줄 겹침 + 한 줄 종료일 앞섬(그 줄은 겹침을 따지지 않는다)", () => {
  const r = periodErrors([p(2, "2026-12-20", "2026-12-31"), p(2, "2026-12-28", "2027-01-05"), p(1, "2027-02-10", "2027-02-01")], NAMES);
  assert.deepEqual(r.bad, { 0: "overlap", 1: "overlap", 2: "rev" });
  assert.deepEqual(r.messages, [
    "기본 메뉴(12.20 ~ 12.31): 다른 기간 상품 리스트와 기간이 겹칩니다.",
    "기본 메뉴(12.28 ~ 01.05): 다른 기간 상품 리스트와 기간이 겹칩니다.",
    "여름 메뉴(02.10 ~ 02.01): 종료일은 시작일 이후로 선택해 주세요.",
  ]);
});

test("기간 오류 - 앞 종료일과 뒤 시작일이 같은 날도 겹침, 리스트가 없으면 「상품 리스트 선택 전」", () => {
  const r = periodErrors([p(null, "2026-12-01", "2026-12-10"), p(1, "2026-12-10", "2026-12-20")], NAMES);
  assert.deepEqual(r.bad, { 0: "overlap", 1: "overlap" });
  assert.equal(r.messages[0], "상품 리스트 선택 전(12.01 ~ 12.10): 다른 기간 상품 리스트와 기간이 겹칩니다.");
  assert.deepEqual(periodErrors([p(1, "2026-12-01", "2026-12-09"), p(1, "2026-12-10", "2026-12-20")], NAMES), { bad: {}, messages: [] });
});

test("초안 - 저장된 적용에서 만들고, 키로 바뀜을 가른다", () => {
  const base = { listRole: "DEFAULT" as const, productListId: 1, startDate: null, endDate: null, generalPriceListId: 7, promotionPriceListId: null };
  const period = { ...base, listRole: "PERIOD" as const, productListId: 2, startDate: "2026-12-01", endDate: "2026-12-10", generalPriceListId: null };
  const d = draftOf({ base, periods: [period] });
  assert.deepEqual(d.base, { productListId: 1, startDate: null, endDate: null, generalPriceListId: 7, promotionPriceListId: null });
  assert.equal(draftKey(d), draftKey(structuredClone(d)));
  assert.notEqual(draftKey(d), draftKey({ ...d, periods: [{ ...d.periods[0], endDate: "2026-12-11" }] }));
});

test("저장 요청 - 리스트 · 날짜를 다 고르지 않은 기간 줄은 뺀다", () => {
  const d = { base: { ...p(1, null, null), generalPriceListId: 7 }, periods: [p(2, "2026-12-01", "2026-12-10"), p(null, "2026-12-20", "2026-12-25"), p(2, "2027-01-01", null)] };
  assert.deepEqual(toSaveInput(d, "2026-12-18T01:00:00.000Z"), {
    base: { productListId: 1, generalPriceListId: 7, promotionPriceListId: null },
    periods: [{ productListId: 2, startDate: "2026-12-01", endDate: "2026-12-10", generalPriceListId: null, promotionPriceListId: null }],
    updatedAt: "2026-12-18T01:00:00.000Z",
  });
});

test("날짜 더하기 - 해 넘김 · 빼기", () => {
  assert.equal(addDays("2026-12-28", 7), "2027-01-04");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("yearRows — 기간 없음이면 기본 한 줄 365일, 기간 하나면 기본 · 기간 · 기본", () => {
  const describe = (r: DraftRow) => ({ productListName: String(r.productListId), general: "표준가격", promotion: "-" });
  const base: DraftRow = { productListId: 1, startDate: null, endDate: null, generalPriceListId: null, promotionPriceListId: null };
  const one = yearRows({ base, periods: [] }, 2027, describe, "2026-12-18");
  assert.deepEqual(one.map((r) => [r.kind, r.from, r.to, r.days]), [["기본", "2027-01-01", "2027-12-31", 365]]);
  const period = { ...base, productListId: 2, startDate: "2027-03-01", endDate: "2027-03-10" };
  const three = yearRows({ base, periods: [period] }, 2027, describe, "2026-12-18");
  assert.deepEqual(three.map((r) => [r.kind, r.from, r.to]), [["기본", "2027-01-01", "2027-02-28"], ["기간", "2027-03-01", "2027-03-10"], ["기본", "2027-03-11", "2027-12-31"]]);
});

test("yearRows — 해 넘는 기간은 그 해 안만 + 원래 기간, 겹친 기간은 둘 다", () => {
  const describe = () => ({ productListName: "x", general: "-", promotion: "-" });
  const base: DraftRow = { productListId: 1, startDate: null, endDate: null, generalPriceListId: null, promotionPriceListId: null };
  const cross = { ...base, productListId: 2, startDate: "2026-12-28", endDate: "2027-01-05" };
  const rows = yearRows({ base, periods: [cross] }, 2027, describe, "2026-12-18");
  assert.deepEqual(rows[0], { key: 0, kind: "기간", from: "2027-01-01", to: "2027-01-05", days: 5, productListName: "x", general: "-", promotion: "-", state: "예정", original: { from: "2026-12-28", to: "2027-01-05" } });
  const a = { ...base, productListId: 2, startDate: "2027-05-01", endDate: "2027-05-10" };
  const b = { ...base, productListId: 3, startDate: "2027-05-05", endDate: "2027-05-20" };
  const both = yearRows({ base, periods: [a, b] }, 2027, describe, "2026-12-18");
  assert.deepEqual(both.map((r) => [r.kind, r.from, r.to]), [["기본", "2027-01-01", "2027-04-30"], ["기간", "2027-05-01", "2027-05-10"], ["기간", "2027-05-05", "2027-05-20"], ["기본", "2027-05-21", "2027-12-31"]]);
});

test("지난 날짜 - 종료는 그대로, 진행 중은 종료일만 오늘 이후, 새 줄은 오늘부터(2026-12-23, api pastError 와 같다)", () => {
  const today = "2026-12-23";
  const p = (productListId: number, startDate: string, endDate: string): DraftRow => ({ productListId, startDate, endDate, generalPriceListId: null, promotionPriceListId: null });
  const ended = p(2, "2026-12-05", "2026-12-20");
  const running = p(3, "2026-12-21", "2027-01-11");
  const future = p(2, "2027-01-16", "2027-01-28");
  const saved = [ended, running, future];
  assert.equal(lockOf(ended, saved, today), "ended");
  assert.equal(lockOf({ ...running, endDate: "2027-02-01" }, saved, today), "running");
  assert.equal(lockOf(future, saved, today), null);
  assert.deepEqual(pastErrors([ended, running], saved, today), { bad: [], messages: [] });
  assert.deepEqual(pastErrors([running], saved, today).messages, [PAST_MESSAGES.ended]);
  assert.deepEqual(pastErrors([ended, { ...running, endDate: "2026-12-22" }], saved, today), { bad: [1], messages: [PAST_MESSAGES.runningEnd] });
  assert.deepEqual(pastErrors([ended, running, p(9, "2026-12-01", "2026-12-03")], saved, today), { bad: [2], messages: [PAST_MESSAGES.start] });
  assert.deepEqual(pastErrors([p(9, "2026-12-23", "2026-12-30")], [], today), { bad: [], messages: [] });
});

test("yearRows — 지난 기본이 있던 날은 그 값으로 나눈다(PL-3)", () => {
  const d: Draft = { base: { productListId: 1, startDate: null, endDate: null, generalPriceListId: null, promotionPriceListId: null }, periods: [] };
  const describe = () => ({ productListName: "여름 메뉴", general: "A", promotion: "-" });
  const rows = yearRows(d, 2026, describe, "2026-12-23", [{ productListName: "표준", startDate: null, endDate: "2026-12-22", generalPriceListName: null, promotionPriceListName: null }]);
  assert.deepEqual(
    rows.map((r) => [r.from, r.to, r.productListName, r.general]),
    [
      ["2026-01-01", "2026-12-22", "표준", STANDARD_PRICE],
      ["2026-12-23", "2026-12-31", "여름 메뉴", "A"],
    ],
  );
});

test("다시 받은 일정 받아들이기 - 고친 초안은 유지하고 내 저장 · 409 · 같은 일정일 때만 바꾼다", () => {
  const base = { base: { ...p(1, null, null), productListId: 1 }, periods: [] as { productListId: number; startDate: string | null; endDate: string | null; generalPriceListId: null; promotionPriceListId: null }[] };
  const edited: Draft = { base: p(1, null, null), periods: [p(2, "2027-01-01", "2027-01-07")] };
  const other = { ...base, periods: [{ ...p(2, "2027-02-01", "2027-02-07"), productListId: 2 }] };
  const same = { ...base, periods: [{ ...p(2, "2027-01-01", "2027-01-07"), productListId: 2 }] };
  assert.equal(shouldAdopt(edited, base, base, true), false, "같은 응답이면 바꾸지 않는다");
  assert.equal(shouldAdopt(draftOf(base), base, other, false), true, "고친 것이 없으면 바꾼다");
  assert.equal(shouldAdopt(edited, base, other, false), false, "다른 사람이 저장해도 고친 초안은 유지한다");
  assert.equal(shouldAdopt(edited, base, other, true), true, "내 저장 · 409 뒤면 바꾼다");
  assert.equal(shouldAdopt(edited, base, same, false), true, "결과 모름 뒤 실제로 저장됐으면(초안과 같은 일정) 바꾼다");
});
