import assert from "node:assert/strict";
import { test } from "node:test";
import { appliedLists, periodState, viewDateOf } from "./apply-labels.ts";

const row = (productListId: number, productListName: string, startDate: string | null = null, endDate: string | null = null) => ({ productListId, productListName, startDate, endDate });

test("기간 상태 - 종료 · 진행 중 · 예정, 날짜가 없으면 -", () => {
  assert.equal(periodState({ startDate: "2026-11-01", endDate: "2026-11-29" }, "2026-11-30"), "종료");
  assert.equal(periodState({ startDate: "2026-11-30", endDate: "2026-11-30" }, "2026-11-30"), "진행 중");
  assert.equal(periodState({ startDate: "2026-12-01", endDate: "2026-12-31" }, "2026-11-30"), "예정");
  assert.equal(periodState({ startDate: null, endDate: null }, "2026-11-30"), "-");
});

test("적용 리스트 - 오늘 판매 중인 리스트 먼저, 다음 기본 · 기간 시작일순, 같은 리스트는 한 번", () => {
  const apply = {
    base: row(1, "여름 메뉴"),
    periods: [row(3, "신년 메뉴", "2027-01-01", "2027-01-05"), row(2, "기본 메뉴", "2026-12-20", "2026-12-31"), row(1, "여름 메뉴", "2027-02-01", "2027-02-10"), row(2, "기본 메뉴", "2027-03-01", "2027-03-05")],
  };
  assert.deepEqual(appliedLists(apply, "2026-11-30"), [
    { productListId: 1, label: "여름 메뉴 · 오늘 판매 중", deleted: false },
    { productListId: 2, label: "기본 메뉴", deleted: false },
    { productListId: 3, label: "신년 메뉴", deleted: false },
  ]);
  assert.deepEqual(appliedLists(apply, "2027-01-02").map((l) => l.label), ["신년 메뉴 · 오늘 판매 중", "여름 메뉴", "기본 메뉴"]);
});

test("적용 리스트 - 끝난 기간의 삭제된 리스트는 「(삭제)」로 넣는다", () => {
  const apply = { base: row(1, "여름 메뉴"), periods: [{ ...row(4, "가을 메뉴", "2026-10-01", "2026-10-10"), isProductListDeleted: true }] };
  assert.deepEqual(appliedLists(apply, "2026-11-30"), [
    { productListId: 1, label: "여름 메뉴 · 오늘 판매 중", deleted: false },
    { productListId: 4, label: "가을 메뉴(삭제)", deleted: true },
  ]);
});

test("조회 기준일 - 삭제된 리스트는 그 리스트의 마지막 끝난 기간 종료일, 아니면 보내지 않는다", () => {
  const gone = (s: string, e: string) => ({ ...row(4, "가을 메뉴", s, e), isProductListDeleted: true });
  const apply = { base: row(1, "여름 메뉴"), periods: [gone("2026-10-01", "2026-10-10"), gone("2026-11-01", "2026-11-05"), row(2, "기본 메뉴", "2026-12-20", "2026-12-31")] };
  assert.equal(viewDateOf(apply, 4), "2026-11-05");
  assert.equal(viewDateOf(apply, 2), null);
  assert.equal(viewDateOf({ base: { ...row(7, "폐점 전용 메뉴"), isProductListDeleted: true }, periods: [] }, 7), null);
  // 폐점 점포의 지금 기본이 끝난 기간에도 걸렸으면 기간 날짜가 아니라 오늘 기준(보내지 않는다)
  assert.equal(viewDateOf({ base: { ...row(7, "폐점 전용 메뉴"), isProductListDeleted: true }, periods: [{ ...row(7, "폐점 전용 메뉴", "2026-10-01", "2026-10-10"), isProductListDeleted: true }] }, 7), null);
});

test("적용 리스트 - 예정된 기본은 기본 뒤", () => {
  const apply = { base: row(1, "여름 메뉴"), plannedBases: [row(5, "겨울 메뉴", "2026-12-01", null)], periods: [row(2, "기본 메뉴", "2026-12-20", "2026-12-31")] };
  assert.deepEqual(appliedLists(apply, "2026-11-30").map((l) => l.label), ["여름 메뉴 · 오늘 판매 중", "겨울 메뉴", "기본 메뉴"]);
});

test("적용 리스트 - 삭제된 지금 기본은 「(삭제)」로 표시하고 폐점 점포는 「오늘 판매 중」을 붙이지 않는다", () => {
  const apply = { isClosed: true, base: { ...row(7, "폐점 전용 메뉴"), isProductListDeleted: true }, periods: [{ ...row(4, "가을 메뉴", "2026-10-01", "2026-10-10"), isProductListDeleted: true }] };
  assert.deepEqual(appliedLists(apply, "2026-11-30"), [
    { productListId: 7, label: "폐점 전용 메뉴(삭제)", deleted: true },
    { productListId: 4, label: "가을 메뉴(삭제)", deleted: true },
  ]);
});
