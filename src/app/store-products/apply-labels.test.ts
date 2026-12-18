import assert from "node:assert/strict";
import { test } from "node:test";
import { appliedLists, periodState } from "./apply-labels.ts";

const row = (productListId: number, productListName: string, startDate: string | null = null, endDate: string | null = null) => ({ productListId, productListName, startDate, endDate });

test("기간 상태 - 종료 · 진행 중 · 예정, 날짜가 없으면 -", () => {
  assert.equal(periodState({ startDate: "2026-11-01", endDate: "2026-11-29" }, "2026-11-30"), "종료");
  assert.equal(periodState({ startDate: "2026-11-30", endDate: "2026-11-30" }, "2026-11-30"), "진행 중");
  assert.equal(periodState({ startDate: "2026-12-01", endDate: "2026-12-31" }, "2026-11-30"), "예정");
  assert.equal(periodState({ startDate: null, endDate: null }, "2026-11-30"), "-");
});

test("적용 리스트 - 기본 먼저, 다음 기간 시작일순, 같은 리스트는 한 번", () => {
  const apply = {
    base: row(1, "여름 메뉴"),
    periods: [row(3, "신년 메뉴", "2027-01-01", "2027-01-05"), row(2, "기본 메뉴", "2026-12-20", "2026-12-31"), row(1, "여름 메뉴", "2027-02-01", "2027-02-10"), row(2, "기본 메뉴", "2027-03-01", "2027-03-05")],
  };
  assert.deepEqual(appliedLists(apply, "2026-11-30"), [
    { productListId: 1, label: "여름 메뉴 — 기본" },
    { productListId: 2, label: "기본 메뉴 — 기간 12.20 ~ 12.31 · 예정" },
    { productListId: 3, label: "신년 메뉴 — 기간 01.01 ~ 01.05 · 예정" },
  ]);
});
