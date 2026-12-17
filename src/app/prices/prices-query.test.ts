import assert from "node:assert/strict";
import { test } from "node:test";
import {
  backHrefOf,
  historiesApiSearch,
  historiesHref,
  idOf,
  isDate,
  isListsEmptied,
  isOn,
  isPeriodReversed,
  lastPageOf,
  listsApiSearch,
  listsHref,
  multiCheckOf,
  parseHistoriesQuery,
  parseListsQuery,
  PROMOTION_STATUSES,
  withBack,
  withOn,
} from "./prices-query.ts";

test("체크박스 묶음 - 모두 켜면 조건 없음, 모두 끄면 빈 배열(NONE), 모르는 값은 버리고 순서는 정한 대로", () => {
  assert.equal(multiCheckOf(PROMOTION_STATUSES, undefined), undefined);
  assert.deepEqual(multiCheckOf(PROMOTION_STATUSES, "NONE"), []);
  assert.deepEqual(multiCheckOf(PROMOTION_STATUSES, "ENDED,SCHEDULED,x"), ["SCHEDULED", "ENDED"]);
  assert.equal(multiCheckOf(PROMOTION_STATUSES, "SCHEDULED,ONGOING,ENDED"), undefined);
  assert.equal(multiCheckOf(PROMOTION_STATUSES, "x"), undefined);
  assert.equal(isOn(undefined, "ENDED"), true);
  assert.equal(isOn([], "ENDED"), false);
  assert.deepEqual(withOn(PROMOTION_STATUSES, undefined, "ENDED", false), ["SCHEDULED", "ONGOING"]);
  assert.deepEqual(withOn(PROMOTION_STATUSES, ["ENDED"], "ENDED", false), []);
  assert.equal(withOn(PROMOTION_STATUSES, ["SCHEDULED", "ONGOING"], "ENDED", true), undefined);
});

test("목록 주소 - 기본값은 빼고, 상태는 프로모션 탭에만 싣는다", () => {
  const q = parseListsQuery({ keyword: " 여름 ", productList: "3", status: "NONE", page: "2", pageSize: "100" });
  assert.deepEqual(q, { keyword: "여름", productListId: 3, statuses: [], page: 2, pageSize: 100 });
  assert.equal(listsHref("PROMOTION", q), "/prices/promotions?keyword=%EC%97%AC%EB%A6%84&productList=3&status=NONE&page=2&pageSize=100");
  assert.equal(listsHref("GENERAL", q), "/prices?keyword=%EC%97%AC%EB%A6%84&productList=3&page=2&pageSize=100");
  assert.equal(listsHref("GENERAL", parseListsQuery({ page: "0", pageSize: "30", productList: "-1" })), "/prices");
  assert.equal(isListsEmptied("PROMOTION", q), true);
  assert.equal(isListsEmptied("GENERAL", q), false);
});

test("목록 api 쿼리 - 상태는 여러 번 싣고, 일반 탭에는 싣지 않는다", () => {
  const q = parseListsQuery({ status: "SCHEDULED,ONGOING" });
  assert.equal(listsApiSearch("PROMOTION", q), "priceListType=PROMOTION&promotionStatuses=SCHEDULED&promotionStatuses=ONGOING&page=1&pageSize=50");
  assert.equal(listsApiSearch("GENERAL", q), "priceListType=GENERAL&page=1&pageSize=50");
});

test("이력 주소 - 없는 날짜는 버리고, 가격 종류는 여러 번, 거꾸로 된 기간을 가른다", () => {
  assert.equal(isDate("2026-02-30"), false);
  assert.equal(isDate("2026-02-28"), true);
  const q = parseHistoriesQuery({ from: "2026-12-01", to: "2026-02-30", kind: "PROMOTION,STANDARD", priceList: "9" });
  assert.deepEqual(q, { from: "2026-12-01", to: "", keyword: "", priceKinds: ["STANDARD", "PROMOTION"], priceListId: 9, page: 1, pageSize: 50 });
  assert.equal(historiesHref(q), "/prices/histories?from=2026-12-01&kind=STANDARD%2CPROMOTION&priceList=9");
  assert.equal(historiesApiSearch(q), "from=2026-12-01&priceKinds=STANDARD&priceKinds=PROMOTION&priceListId=9&page=1&pageSize=50");
  assert.equal(isPeriodReversed({ from: "2026-12-02", to: "2026-12-01" }), true);
  assert.equal(isPeriodReversed({ from: "2026-12-01", to: "2026-12-01" }), false);
  assert.equal(isPeriodReversed({ from: "2026-12-01", to: "" }), false);
});

test("쪽 옮기기 · 돌아갈 주소 · 주소 id", () => {
  assert.equal(lastPageOf({ page: 3, pageSize: 50 }, 0, 120), 3);
  assert.equal(lastPageOf({ page: 5, pageSize: 50 }, 0, 120), 3);
  assert.equal(lastPageOf({ page: 1, pageSize: 50 }, 0, 0), null);
  assert.equal(withBack("/prices/3", "/prices"), "/prices/3");
  assert.equal(withBack("/prices/3", "/prices?page=2"), "/prices/3?back=%2Fprices%3Fpage%3D2");
  assert.equal(backHrefOf("/prices/promotions?page=2", "PROMOTION"), "/prices/promotions?page=2");
  assert.equal(backHrefOf("/prices?page=2", "PROMOTION"), "/prices/promotions");
  assert.equal(backHrefOf("https://x.y/?a", "GENERAL"), "/prices");
  assert.equal(backHrefOf("/prices/histories", "GENERAL"), "/prices/histories");
  assert.equal(backHrefOf("/prices/histories?kind=STANDARD", "PROMOTION"), "/prices/histories?kind=STANDARD");
  assert.equal(backHrefOf("/prices/histories-x", "GENERAL"), "/prices");
  assert.equal(withBack("/prices/3", "/prices/histories"), "/prices/3?back=%2Fprices%2Fhistories");
  assert.equal(idOf("12"), 12);
  assert.equal(idOf("0"), null);
  assert.equal(idOf("abc"), null);
  assert.equal(idOf("99999999999"), null);
});
