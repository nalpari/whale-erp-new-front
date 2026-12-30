// node --test src/app/customers/customers-href.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { isJoinedPeriodReversed } from "../../lib/customer-paging.ts";
import { customersHref, parseCustomersQuery } from "./customers-href.ts";

test("주소 값이 틀리면 기본값으로 — api 에 400 을 일으키지 않는다", () => {
  assert.deepEqual(
    parseCustomersQuery({ page: "0", pageSize: "30", searchType: "ID", status: "active", keyword: "  ", joinedFrom: "2026-1-5", joinedTo: "x" }),
    { page: 1, pageSize: 20, status: undefined, searchType: "CODE", keyword: undefined, joinedFrom: undefined, joinedTo: undefined },
  );
  assert.equal(parseCustomersQuery({ page: "10000001" }).page, 1);
  assert.equal(parseCustomersQuery({ joinedFrom: "2026-02-30" }).joinedFrom, undefined);
  assert.equal(parseCustomersQuery({ joinedFrom: "2028-02-29" }).joinedFrom, "2028-02-29");
  assert.equal(parseCustomersQuery({ page: ["2", "3"] }).page, 1);
});

test("주소와 조건이 오가도 같다", () => {
  const query = parseCustomersQuery({
    status: "WITHDRAWN",
    searchType: "PHONE",
    keyword: " 4567 ",
    joinedFrom: "2026-01-01",
    joinedTo: "2026-12-31",
    pageSize: "50",
    page: "3",
  });
  const href = customersHref(query);
  assert.equal(href, "/customers?status=WITHDRAWN&searchType=PHONE&keyword=4567&joinedFrom=2026-01-01&joinedTo=2026-12-31&pageSize=50&page=3");
  assert.deepEqual(parseCustomersQuery(Object.fromEntries(new URL(href, "http://x").searchParams)), query);
});

test("기본 조건은 빈 주소, 검색어 없는 검색 기준은 싣지 않는다", () => {
  assert.equal(customersHref(parseCustomersQuery({})), "/customers");
  assert.equal(customersHref({ searchType: "EMAIL", page: 1, pageSize: 20 }), "/customers");
});

test("가입일 끝이 시작보다 앞이면 뒤집힌 기간", () => {
  assert.equal(isJoinedPeriodReversed({ joinedFrom: "2026-02-01", joinedTo: "2026-01-31" }), true);
  assert.equal(isJoinedPeriodReversed({ joinedFrom: "2026-02-01", joinedTo: "2026-02-01" }), false);
  assert.equal(isJoinedPeriodReversed({ joinedFrom: "2026-02-01" }), false);
});
