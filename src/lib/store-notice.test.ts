import assert from "node:assert/strict";
import { test } from "node:test";
import { noticeStateOf, noticeStatusText, validateNotice } from "./store-notice.ts";

const notice = { content: "연말 영업 안내", startDate: "2026-12-16", endDate: "2026-12-31" };

test("게시 상태 — 시작일 전은 예정, 시작일부터 종료일 당일까지 게시 중, 지나면 종료", () => {
  assert.equal(noticeStateOf(notice, "2026-12-15"), "scheduled");
  assert.equal(noticeStateOf(notice, "2026-12-16"), "posting");
  assert.equal(noticeStateOf(notice, "2026-12-31"), "posting");
  assert.equal(noticeStateOf(notice, "2027-01-01"), "ended");
});

test("상태 문구 — 예정은 시작일부터, 나머지는 종료일까지", () => {
  assert.equal(noticeStatusText(notice, "scheduled"), "공지 게시 예정 2026-12-16부터");
  assert.equal(noticeStatusText(notice, "posting"), "공지 게시 중 2026-12-31까지");
  assert.equal(noticeStatusText(notice, "ended"), "공지 게시 종료 2026-12-31까지");
});

test("검사 — 시작일 · 종료일 · 내용 모두 필수, 같은 날은 된다", () => {
  assert.deepEqual(validateNotice(notice), {});
  assert.deepEqual(validateNotice({ ...notice, endDate: notice.startDate }), {});
  assert.deepEqual(validateNotice({ content: " \n ", startDate: "2026-12-16", endDate: "" }), {
    dates: "공지 시작일과 종료일을 입력해 주세요.",
    content: "공지 내용을 입력해 주세요.",
  });
  assert.equal(validateNotice({ ...notice, endDate: "2026-12-15" }).dates, "공지 종료일은 시작일 이후로 선택해 주세요.");
  assert.equal(validateNotice({ ...notice, content: "가".repeat(200) }).content, undefined);
  assert.equal(validateNotice({ ...notice, content: "가".repeat(201) }).content, "공지 내용은 200자까지입니다.");
});
