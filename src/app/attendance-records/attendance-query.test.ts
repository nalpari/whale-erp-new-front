// node --test src/app/attendance-records/attendance-query.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyBulkResult, BULK_CORRECTION_MAX, bulkFailureAction, bulkItemOf, bulkLineView, bulkSaveSummary, CHANGED_NOT_RELOADED, bulkPickable, bulkPreviewOf, byLabel, type DayRow, defaultQuery, editTail, fixRowsOf, fixPairIndex, leavesFixList, lateMinutes, matchesFilter, matchesSummary, mondayOf, needsFix, openCheckInSearch, fixSaveNote, fixPoints, forcedNextDay, hasFutureTime, initialNextDay, laterDayMark, overnightNote, pairFrom, parseAttendanceQuery, proxyPoints, soleStaffOf, sortForBulk, storeParams, toAttendanceSearch, weekSummary } from "./attendance-query.ts";

const TODAY = "2026-10-23";
const def = defaultQuery(TODAY);

const punch = (time: string, extra: Partial<NonNullable<DayRow["pairs"][number]["checkIn"]>> = {}) => ({
  attendanceRecordId: 1,
  recordedAt: `2026-10-22T${time}:00+09:00`,
  time,
  reviewReason: null,
  entryMethod: "SELF" as const,
  isCorrected: false,
  ...extra,
});
const row = (patch: Partial<DayRow> = {}): DayRow => ({
  date: "2026-10-22",
  staffMemberId: 1,
  name: "오세라",
  phone: "01012345678",
  storeId: 7,
  storeName: "성수점",
  storeIsHq: false,
  employmentType: "PART_TIME",
  employmentStatus: "EMPLOYED",
  schedules: [],
  pairs: [{ checkIn: punch("09:00"), checkOut: punch("18:00") }],
  status: "NORMAL",
  isPayslipConfirmed: false,
  ...patch,
});

test("보정 패널은 고칠 짝(사유 · 빈 쪽)으로 연다, 없으면 첫 짝", () => {
  const punch = (time: string, reviewReason: string | null = null) => ({ time, reviewReason }) as unknown as DayRow["pairs"][number]["checkIn"];
  const pairs = (list: [DayRow["pairs"][number]["checkIn"], DayRow["pairs"][number]["checkOut"]][]) => ({ pairs: list.map(([checkIn, checkOut]) => ({ checkIn, checkOut })) }) as Pick<DayRow, "pairs">;
  assert.equal(fixPairIndex(pairs([[punch("09:00"), punch("12:00")], [punch("13:00"), null]])), 1);
  assert.equal(fixPairIndex(pairs([[punch("09:00"), punch("12:00")], [punch("13:00"), punch("18:00", "OUT_OF_RADIUS_CHECKOUT")]])), 1);
  assert.equal(fixPairIndex(pairs([[punch("09:00"), punch("12:00")]])), 0);
});

test("openCheckInSearch: 그 점포 · 보정할 수 있는 3개월로 열고, 92일이 넘는 달에도 기본 한 달로 돌아가지 않는다", () => {
  const open = (today: string) => parseAttendanceQuery(Object.fromEntries(new URLSearchParams(openCheckInSearch(67, today))), today);
  assert.deepEqual(open("2026-12-30"), { ...defaultQuery("2026-12-30"), storeIds: [67], fixFrom: "2026-09-30", fixTo: "2026-12-30", openOnly: true });
  // 07-01 ~ 10-01 은 93일이라 첫날을 하루 뒤로 자른다
  assert.equal(open("2026-10-01").fixFrom, "2026-07-02");
});

test("fixRowsOf openOnly — 근무 중인 정상 줄까지 퇴근 없는 출근만, 다른 보정 대상은 뺀다", () => {
  const open = [{ checkIn: punch("09:00"), checkOut: null }];
  const rows = [
    row({ staffMemberId: 1, pairs: open, status: "NORMAL" }),
    row({ staffMemberId: 2, pairs: open, status: "MISSING_CHECK_OUT" }),
    row({ staffMemberId: 3, pairs: [{ checkIn: null, checkOut: punch("18:00") }], status: "MISSING_CHECK_IN" }),
    row({ staffMemberId: 4 }),
  ];
  const ids = (openOnly: boolean) => fixRowsOf(rows, { ...def, openOnly }).map((r) => r.staffMemberId);
  assert.deepEqual(ids(true), [1, 2]);
  assert.deepEqual(ids(false), [2, 3]);
  // 직원 한 명의 기간 기록 전체(fixAll)가 앞선다
  assert.deepEqual(fixRowsOf(rows, { ...def, fixAll: true, openOnly: true }).map((r) => r.staffMemberId), [1, 2, 3, 4]);
});

test("기본값 — 체크 묶음 전부 · 재직 · 오늘 · 이번 주 · 한 달", () => {
  assert.deepEqual(parseAttendanceQuery({}, TODAY), def);
  assert.equal(def.week, "2026-10-19");
  assert.equal(def.fixFrom, "2026-09-22");
  assert.equal(toAttendanceSearch(def, TODAY), "");
});

test("체크 묶음은 아는 값만, 다 빼면 빈 배열 · 기간이 이상하면 기본 기간", () => {
  const q = parseAttendanceQuery({ status: "LATE,X", reason: "", employment: "X", fixFrom: "2026-01-01", fixTo: TODAY, week: "2026-10-22" }, TODAY);
  assert.deepEqual(q.statuses, ["LATE"]);
  assert.deepEqual(q.reasons, []);
  assert.equal(q.employment, "EMPLOYED");
  assert.equal(q.fixFrom, def.fixFrom);
  assert.equal(q.week, "2026-10-19");
});

test("주소 왕복 — 기본값은 빼고 바꾼 것만", () => {
  const q = { ...def, storeIds: [7, 8], staff: "오", statuses: ["LATE" as const], employment: "ALL" as const, date: "2026-10-22" };
  const search = toAttendanceSearch(q, TODAY);
  assert.equal(search, "?storeIds=7%2C8&staff=%EC%98%A4&status=LATE&employment=ALL&date=2026-10-22");
  assert.deepEqual(parseAttendanceQuery(Object.fromEntries(new URLSearchParams(search)), TODAY), q);
});

test("api 점포 조건 — 고른 점포 · 점포 하나 범위는 storeIds, 직영 · 가맹 범위는 storeTypes, 전체는 없음", () => {
  assert.equal(storeParams({ ...def, storeIds: [7] }).toString(), "storeIds=7");
  assert.equal(storeParams({ ...def, scope: { type: "STORE", storeId: 9 } }).toString(), "storeIds=9");
  assert.equal(storeParams({ ...def, scope: { type: "FRANCHISE" } }).toString(), "storeTypes=FRANCHISE");
  assert.equal(storeParams({ ...def, scope: { type: "ALL" } }).toString(), "");
});

test("거르기 — 직원(이름 · 번호), 상태, 사유 · 기록 구분은 그 값이 있는 줄에만", () => {
  assert.equal(matchesFilter(row(), { ...def, staff: "세라" }), true);
  assert.equal(matchesFilter(row(), { ...def, staff: "010-1234" }), true);
  assert.equal(matchesFilter(row(), { ...def, staff: "김" }), false);
  assert.equal(matchesFilter(row(), { ...def, statuses: ["LATE"] }), false);
  assert.equal(matchesFilter(row({ status: null }), { ...def, statuses: [] }), true);
  // 사유 없는 줄은 사유를 다 빼도 남는다
  assert.equal(matchesFilter(row(), { ...def, reasons: [] }), true);
  const outRow = row({ pairs: [{ checkIn: punch("09:00"), checkOut: punch("18:00", { reviewReason: "OUT_OF_RADIUS_CHECKOUT" }) }] });
  assert.equal(matchesFilter(outRow, { ...def, reasons: ["MOCK_LOCATION"] }), false);
  // 선택지에서 뺀 위치 오차 초과만 남은 줄은 사유 거르기에 걸리지 않는다
  const accuracyRow = row({ pairs: [{ checkIn: punch("09:00", { reviewReason: "ACCURACY_EXCEEDED" }), checkOut: punch("18:00") }] });
  assert.equal(matchesFilter(accuracyRow, { ...def, reasons: ["MOCK_LOCATION"] }), true);
  // 기록 구분 — 보정됨만 고르면 보정 안 한 직원 등록 줄은 빠지고, 기록 없는 줄은 남는다
  assert.equal(matchesFilter(row(), { ...def, entries: ["CORRECTED"] }), false);
  assert.equal(matchesFilter(row({ pairs: [], status: "OFF" }), { ...def, entries: ["CORRECTED"] }), true);
  // 재직 상태 기본은 재직
  assert.equal(matchesFilter(row({ employmentStatus: "RETIRED" }), def), false);
  assert.equal(matchesSummary(row({ employmentStatus: "RETIRED" }), { ...def, employment: "ALL" }), true);
});

test("보정이 필요한 기록 — 미등록 · 확인 필요 · 대신 등록 · 보정됨", () => {
  assert.equal(needsFix(row()), false);
  assert.equal(needsFix(row({ status: "MISSING_CHECK_OUT" })), true);
  assert.equal(needsFix(row({ pairs: [{ checkIn: punch("09:00", { reviewReason: "MOCK_LOCATION" }), checkOut: null }] })), true);
  assert.equal(needsFix(row({ pairs: [{ checkIn: punch("09:00", { entryMethod: "PROXY" }), checkOut: null }] })), true);
  assert.equal(needsFix(row({ pairs: [{ checkIn: punch("09:00", { isCorrected: true }), checkOut: null }] })), true);
});

test("이상 없음 처리 뒤 목록에서 빠지는 줄 — 직원이 찍은 기록만, 미등록 · 보정 · 대신 등록 줄은 남는다", () => {
  const reason = { reviewReason: "MOCK_LOCATION" } as const;
  assert.equal(leavesFixList(row({ pairs: [{ checkIn: punch("09:00", reason), checkOut: punch("18:00") }] })), true);
  assert.equal(leavesFixList(row({ status: "MISSING_CHECK_OUT", pairs: [{ checkIn: punch("09:00", reason), checkOut: null }] })), false);
  assert.equal(leavesFixList(row({ pairs: [{ checkIn: punch("09:00", { ...reason, entryMethod: "PROXY" }), checkOut: punch("18:00") }] })), false);
  assert.equal(leavesFixList(row({ pairs: [{ checkIn: punch("09:00", reason), checkOut: punch("18:00", { isCorrected: true }) }] })), false);
});

test("급여명세서에서 온 기간 기록 전체(fixAll) — 직원 레코드가 있을 때만 켜지고 주소에 남는다, 보정 대상이 아닌 줄도 보인다", () => {
  const q = parseAttendanceQuery({ staffMemberId: "1", fixAll: "1", fixFrom: "2026-09-28", fixTo: "2026-10-20" }, TODAY);
  assert.equal(q.fixAll, true);
  assert.match(toAttendanceSearch(q, TODAY), /fixAll=1/);
  // 직원 레코드가 없으면 켜지지 않는다 — 직원 칸을 고쳐 레코드 조건이 풀리면 함께 풀린다
  assert.equal(parseAttendanceQuery({ fixAll: "1" }, TODAY).fixAll, false);
  assert.doesNotMatch(toAttendanceSearch({ ...q, staffMemberId: null }, TODAY), /fixAll/);
  assert.equal(parseAttendanceQuery({ staffMemberId: "1", fixAll: "true" }, TODAY).fixAll, false);
  // 3개월보다 오래된 명세서 기간은 기본 기간으로 돌아가므로 기간 기록 전체도 끈다
  assert.equal(parseAttendanceQuery({ staffMemberId: "1", fixAll: "1", fixFrom: "2026-06-29", fixTo: "2026-07-10" }, TODAY).fixAll, false);
  // 3개월 경계에 걸리기만 하면 앞쪽만 잘리고 그대로 켜져 있다
  assert.equal(parseAttendanceQuery({ staffMemberId: "1", fixAll: "1", fixFrom: "2026-07-20", fixTo: "2026-07-31" }, TODAY).fixAll, true)
  const normal = row();
  const absent = row({ status: "ABSENT" as DayRow["status"], pairs: [] });
  const missing = row({ status: "MISSING_CHECK_OUT" });
  const other = row({ staffMemberId: 2 });
  assert.deepEqual(fixRowsOf([normal, absent, missing, other], { ...def, staffMemberId: 1 }), [missing]);
  assert.deepEqual(fixRowsOf([normal, absent, missing, other], { ...def, staffMemberId: 1, fixAll: true }), [normal, absent, missing]);
});

test("근태 요약 — 횟수는 줄에서, 근무 · 연장 · 주휴 대상은 api 직원별 값(급여 계산과 같은 규칙)을 거른 줄의 직원만 더한다", () => {
  const rows = [row(), row({ status: "LATE" }), row({ status: "ABSENT", pairs: [] }), row({ status: "MISSING_CHECK_OUT", pairs: [{ checkIn: punch("09:00"), checkOut: null }] })];
  const weekStaff = [
    { staffMemberId: rows[0].staffMemberId, workedMinutes: 2_000, overtimeMinutes: 90, isWeeklyHolidayEligible: true },
    // 필터로 줄이 빠진 직원은 더하지 않는다
    { staffMemberId: 999, workedMinutes: 500, overtimeMinutes: 60, isWeeklyHolidayEligible: true },
  ];
  assert.deepEqual(weekSummary(rows, weekStaff), {
    normal: 1,
    late: 1,
    missing: 2,
    workedMinutes: 2_000,
    overtimeMinutes: 90,
    nightMinutes: 0,
    weeklyHolidayStaff: 1,
  });
  assert.equal(mondayOf("2026-10-25"), "2026-10-19");
});

test("근태 요약 — 야간(22~06시)은 줄에서 센다", () => {
  const night = row({
    staffMemberId: 2,
    pairs: [{ checkIn: punch("21:00"), checkOut: { ...punch("06:30"), recordedAt: "2026-10-23T06:30:00+09:00" } }],
  });
  assert.equal(weekSummary([night], []).nightMinutes, 8 * 60);
});

test("다음 날 퇴근 안내 — 퇴근이 출근보다 이르거나 같을 때만", () => {
  assert.equal(overnightNote("2026-10-23", "15:00", "02:00"), "다음 날(10/24) 02:00 퇴근으로 저장됩니다.");
  assert.equal(overnightNote("2026-10-31", "22:00", "22:00"), "다음 날(11/1) 22:00 퇴근으로 저장됩니다.");
  assert.equal(overnightNote("2026-10-23", "09:00", "18:00"), null);
  assert.equal(overnightNote("2026-10-23", "15:00", "2:0"), null);
});

test("보정이 필요한 기록 꼬리 · 처리한 사람 · 지각 분", () => {
  const edits = [
    { at: "2026-08-30T01:12:00.000Z", kind: "CORRECTION" as const, by: "정하윤", byRole: "BP 마스터", before: "출근 09:02 · 퇴근 없음", after: "출근 09:02 · 퇴근 18:30", reason: "퇴근 등록 누락" },
    { at: "2026-08-27T09:05:00.000Z", kind: "PROXY" as const, by: "정하윤", byRole: null, before: null, after: "출근 10:00 · 퇴근 16:00", reason: "위치 수집 일시 중지" },
  ];
  assert.equal(editTail(edits, "CORRECTION"), "08-30 정하윤");
  assert.equal(editTail(edits, "PROXY"), "위치 수집 일시 중지 · 정하윤");
  assert.equal(editTail([], "PROXY"), null);
  assert.equal(byLabel(edits[0]), "정하윤 (BP 마스터)");
  assert.equal(byLabel(edits[1]), "정하윤");
  const punch = (time: string) => ({ attendanceRecordId: 1, recordedAt: "", time, reviewReason: null, entryMethod: "SELF" as const, isCorrected: false });
  const late = { status: "LATE" as const, schedules: [{ startTime: "13:00", endTime: "22:00", breakMinutes: 0 }], pairs: [{ checkIn: punch("13:18"), checkOut: null }] };
  assert.equal(lateMinutes(late), 18);
  assert.equal(lateMinutes({ ...late, status: "NORMAL" }), 0);
});

test("보정 퇴근 날 — 처음 값은 원래 퇴근이 다음 날인가, 퇴근이 출근보다 이르면 늘 다음 날, 안내는 api 가 저장할 날", () => {
  assert.equal(laterDayMark("2026-10-23", "2026-10-24T01:00:00.000Z"), "(다음날)");
  assert.equal(laterDayMark("2026-10-23", "2026-10-23T09:00:00.000Z"), "");
  assert.equal(laterDayMark("2026-10-23", "2026-10-25T01:00:00.000Z"), "(+2일)");
  assert.equal(initialNextDay("2026-10-23", { recordedAt: "2026-10-24T01:00:00.000Z" }), true);
  assert.equal(initialNextDay("2026-10-23", { recordedAt: "2026-10-23T09:00:00.000Z" }), false);
  assert.equal(initialNextDay("2026-10-23", null), false);
  assert.equal(forcedNextDay("22:00", "06:00"), true);
  assert.equal(forcedNextDay("09:00", "10:00"), false);
  // 24시간 넘는 짝(09:00 → 다음 날 10:00)을 다음 날 09:30 으로
  assert.equal(fixSaveNote("2026-10-23", true, "09:00", "09:30", true), "다음 날(10/24) 09:30 퇴근으로 저장됩니다.");
  assert.equal(fixSaveNote("2026-10-23", true, "09:00", "18:00", false), null);
  assert.equal(fixSaveNote("2026-10-23", true, "22:00", "06:00", false), "다음 날(10/24) 06:00 퇴근으로 저장됩니다.");
  // 출근 없는 퇴근에 밤 출근을 채우면 출근이 전날이다
  assert.equal(fixSaveNote("2026-10-24", false, "22:00", "06:00", false), "전날(10/23) 22:00 출근으로 저장됩니다.");
  assert.equal(fixSaveNote("2026-10-24", false, "05:00", "06:00", false), null);
});

test("미래 시각 — 거절 문장을 내릴 때를 api 와 같은 순간으로 가른다", () => {
  const now = Date.parse("2026-11-05T14:00:00+09:00");
  assert.equal(hasFutureTime(proxyPoints("2026-11-05", "09:00", "13:00"), now), false);
  assert.equal(hasFutureTime(proxyPoints("2026-11-05", "15:00", ""), now), true);
  assert.equal(hasFutureTime(proxyPoints("2026-11-05", "11:12", "00:14"), now), true); // 다음 날 00:14
  assert.equal(hasFutureTime(proxyPoints("2026-11-04", "22:00", "06:00"), now), false); // 오늘 06:00 은 지났다
  assert.equal(hasFutureTime(fixPoints("2026-11-05", true, "09:00", "10:00", true), now), true); // 다음 날 퇴근을 골랐다
  assert.equal(hasFutureTime(fixPoints("2026-11-05", false, "23:00", "08:00", false), now), false); // 출근은 전날 23:00
  assert.equal(hasFutureTime(proxyPoints("2026-11-05", "", ""), now), false);
});

test("저장 순간 — 대신 등록은 퇴근이 출근보다 이르거나 같으면 다음 날, 보정은 고른 값 · 강제 다음 날 · 출근 없는 짝의 전날(api shiftOf · correct)", () => {
  assert.deepEqual(proxyPoints("2026-11-04", "22:00", "06:00"), [["2026-11-04", "22:00"], ["2026-11-05", "06:00"]]);
  assert.deepEqual(proxyPoints("2026-11-05", "09:00", "09:00"), [["2026-11-05", "09:00"], ["2026-11-06", "09:00"]]);
  assert.deepEqual(proxyPoints("2026-11-05", "09:00", ""), [["2026-11-05", "09:00"], ["2026-11-05", ""]]);
  assert.deepEqual(fixPoints("2026-11-05", true, "23:00", "01:00", false), [["2026-11-05", "23:00"], ["2026-11-06", "01:00"]]);
  assert.deepEqual(fixPoints("2026-11-05", false, "08:00", "12:00", false), [["2026-11-05", "08:00"], ["2026-11-05", "12:00"]]);
  assert.deepEqual(fixPoints("2026-11-05", false, "08:00", "08:00", false), [["2026-11-04", "08:00"], ["2026-11-05", "08:00"]]);
  const now = Date.parse("2026-11-05T14:00:00+09:00");
  assert.equal(hasFutureTime(fixPoints("2026-11-04", true, "23:00", "01:00", false), now), false);
});

test("일괄 보정 — 고를 수 있는 줄은 최근 3개월 안 · 짝 하나", () => {
  const from = "2026-07-23";
  assert.equal(BULK_CORRECTION_MAX, 100);
  assert.deepEqual(bulkPickable(row(), from), { ok: true });
  assert.deepEqual(bulkPickable(row({ pairs: [] }), from), { ok: false, reason: "NO_RECORD" });
  const two = row({ pairs: [{ checkIn: punch("09:00"), checkOut: punch("12:00") }, { checkIn: punch("13:00"), checkOut: punch("18:00") }] });
  assert.deepEqual(bulkPickable(two, from), { ok: false, reason: "MANY_PAIRS" });
  assert.deepEqual(bulkPickable(row({ date: "2026-07-22" }), from), { ok: false, reason: "TOO_OLD" });
  // 경계 — 보정할 수 있는 첫날(editableFrom)은 고를 수 있다
  assert.deepEqual(bulkPickable(row({ date: from }), from), { ok: true });
});

test("일괄 보정 줄 본문 — 비운 쪽은 원래 값, 새로 넣은 퇴근은 퇴근 ≤ 출근일 때만 다음 날, 비운 퇴근은 원래 날, 본 시각을 함께", () => {
  const missingOut = row({ status: "MISSING_CHECK_OUT", pairs: [{ checkIn: punch("09:05", { attendanceRecordId: 11 }), checkOut: null }] });
  assert.deepEqual(bulkItemOf(missingOut, "09:00", "18:00"), {
    recordId: 11,
    checkInTime: "09:00",
    checkOutTime: "18:00",
    checkOutNextDay: false,
    expectedCheckInAt: "2026-10-22T09:05:00+09:00",
  });
  // 퇴근 미등록 줄에 출근만 — 퇴근은 계속 비어 있다(질문 3)
  assert.deepEqual(bulkItemOf(missingOut, "09:00", ""), { recordId: 11, checkInTime: "09:00", expectedCheckInAt: "2026-10-22T09:05:00+09:00" });
  // 퇴근만 — 출근은 원래 값을 보낸다(지우지 않는다)
  const full = row({ pairs: [{ checkIn: punch("09:00", { attendanceRecordId: 21 }), checkOut: punch("18:07", { attendanceRecordId: 22 }) }] });
  assert.deepEqual(bulkItemOf(full, "", "18:00"), {
    recordId: 21,
    checkInTime: "09:00",
    checkOutTime: "18:00",
    checkOutNextDay: false,
    expectedCheckInAt: "2026-10-22T09:00:00+09:00",
    expectedCheckOutAt: "2026-10-22T18:07:00+09:00",
  });
  // 퇴근이 출근보다 이르거나 같으면 다음 날
  assert.equal(bulkItemOf(full, "22:00", "06:00")?.checkOutNextDay, true);
  // 원래 다음 날 퇴근(09:00 → 다음 날 10:00) — 퇴근을 비우면 그대로 다음 날, 새로 넣으면 퇴근 ≤ 출근일 때만 다음 날(18:00 을 맞춰 33시간이 되지 않게)
  const overnight = row({ pairs: [{ checkIn: punch("09:00"), checkOut: { ...punch("10:00"), recordedAt: "2026-10-23T10:00:00+09:00" } }] });
  assert.equal(bulkItemOf(overnight, "09:00", "")?.checkOutNextDay, true);
  assert.equal(bulkItemOf(overnight, "", "18:00")?.checkOutNextDay, false);
  assert.equal(bulkItemOf(overnight, "", "08:00")?.checkOutNextDay, true);
  // 출근 없는 퇴근 — 기록 ID 는 퇴근, 다음 날 퇴근은 보내지 않는다
  const missingIn = row({ status: "MISSING_CHECK_IN", pairs: [{ checkIn: null, checkOut: punch("18:00", { attendanceRecordId: 31 }) }] });
  assert.deepEqual(bulkItemOf(missingIn, "09:00", ""), { recordId: 31, checkInTime: "09:00", checkOutTime: "18:00", expectedCheckOutAt: "2026-10-22T18:00:00+09:00" });
  assert.equal(bulkItemOf(full, "", ""), null);
});

test("일괄 보정 미리보기 — fixPoints 와 같은 저장 순간 · 바뀐 값 없음 · 미래 시각", () => {
  const now = Date.parse("2026-10-22T15:00:00+09:00");
  const full = row({ pairs: [{ checkIn: punch("09:00"), checkOut: punch("18:00") }] });
  const same = bulkPreviewOf(full, "09:00", "18:00", now)!;
  assert.deepEqual(same.before, { checkIn: "09:00", checkOut: "18:00" });
  assert.deepEqual(same.after, { checkIn: "09:00", checkOut: "18:00" });
  assert.equal(same.unchanged, true);
  // 확인 필요 사유가 남은 줄은 값이 같아도 보정(사유 해제 + 이력)
  const reviewed = row({ pairs: [{ checkIn: punch("09:00", { reviewReason: "OUT_OF_RADIUS_CHECKIN" }), checkOut: punch("18:00") }] });
  assert.equal(bulkPreviewOf(reviewed, "09:00", "18:00", now)!.unchanged, false);
  // 오늘 줄에 지금(15:00)보다 늦은 퇴근 — 그 줄만 걸린다
  assert.equal(bulkPreviewOf(full, "09:00", "18:00", now)!.future, true);
  const yesterday = row({ date: "2026-10-21", pairs: [{ checkIn: { ...punch("09:00"), recordedAt: "2026-10-21T09:00:00+09:00" }, checkOut: null }] });
  assert.equal(bulkPreviewOf(yesterday, "09:00", "18:00", now)!.future, false);
  // 다음 날 퇴근 · 원래 다음 날 퇴근의 보정 전 표시
  assert.deepEqual(bulkPreviewOf(full, "22:00", "06:00", now)!.after, { checkIn: "22:00", checkOut: "06:00(다음날)" });
  const overnight = row({ pairs: [{ checkIn: punch("09:00"), checkOut: { ...punch("10:00"), recordedAt: "2026-10-23T10:00:00+09:00" } }] });
  const keep = bulkPreviewOf(overnight, "09:00", "", now)!;
  assert.deepEqual(keep.before, { checkIn: "09:00", checkOut: "10:00(다음날)" });
  assert.deepEqual(keep.after, { checkIn: "09:00", checkOut: "10:00(다음날)" });
  // 원래 다음 날 퇴근인 짝에 퇴근을 새로 넣으면 출근한 날 퇴근 — 미래 시각에 걸리지 않는 때로 본다
  const moved = bulkPreviewOf(overnight, "", "18:00", Date.parse("2026-10-24T00:00:00+09:00"))!;
  assert.equal(moved.before.checkOut, "10:00(다음날)");
  assert.deepEqual(moved.after, { checkIn: "09:00", checkOut: "18:00" });
  assert.equal(moved.future, false);
  // 출근 없는 퇴근에 늦은 출근을 채우면 전날 출근 — 단건 fixSaveNote 와 같다
  const missingIn = row({ status: "MISSING_CHECK_IN", pairs: [{ checkIn: null, checkOut: punch("06:00") }] });
  assert.deepEqual(bulkPreviewOf(missingIn, "22:00", "", now)!.after, { checkIn: "22:00(전날)", checkOut: "06:00" });
  assert.equal(fixSaveNote("2026-10-22", false, "22:00", "06:00", false), "전날(10/21) 22:00 출근으로 저장됩니다.");
  // 퇴근 미등록에 출근만 — 퇴근은 그대로 비어 있다
  const missingOut = row({ status: "MISSING_CHECK_OUT", pairs: [{ checkIn: punch("09:05"), checkOut: null }] });
  assert.deepEqual(bulkPreviewOf(missingOut, "09:00", "", now)!.after, { checkIn: "09:00", checkOut: null });
  assert.equal(bulkPreviewOf(full, "", "", now), null);
});

test("일괄 보정 — 원래 퇴근보다 늦은 출근만 넣은 줄은 저장에서 빼고, 퇴근을 넣으면 풀리고, 원래 다음 날 퇴근은 그대로", () => {
  const now = Date.parse("2026-10-24T00:00:00+09:00");
  // 당일 09:00 ~ 18:00 에 출근만 20:00 — 원래 퇴근 날(같은 날)을 둔다, 퇴근 글자는 보정 전 그대로
  const sameDay = row({ pairs: [{ checkIn: punch("09:00", { attendanceRecordId: 41 }), checkOut: punch("18:00", { attendanceRecordId: 42 }) }] });
  assert.equal(bulkItemOf(sameDay, "20:00", "")?.checkOutNextDay, false);
  const blocked = bulkPreviewOf(sameDay, "20:00", "", now)!;
  assert.equal(blocked.outBeforeIn, true);
  assert.deepEqual(blocked.after, { checkIn: "20:00", checkOut: "18:00" });
  assert.equal(blocked.unchanged, false);
  assert.equal(blocked.future, false);
  // 같은 줄에 퇴근 06:00 까지 넣으면 다음 날 06:00 — 저장할 수 있다
  assert.equal(bulkItemOf(sameDay, "20:00", "06:00")?.checkOutNextDay, true);
  const fixed = bulkPreviewOf(sameDay, "20:00", "06:00", now)!;
  assert.equal(fixed.outBeforeIn, false);
  assert.deepEqual(fixed.after, { checkIn: "20:00", checkOut: "06:00(다음날)" });
  // 원래 22:00 → 다음 날 06:00 짝에 출근만 23:00 — 퇴근은 다음 날 06:00 그대로
  const overnight = row({ pairs: [{ checkIn: punch("22:00", { attendanceRecordId: 51 }), checkOut: { ...punch("06:00", { attendanceRecordId: 52 }), recordedAt: "2026-10-23T06:00:00+09:00" } }] });
  assert.equal(bulkItemOf(overnight, "23:00", "")?.checkOutNextDay, true);
  const kept = bulkPreviewOf(overnight, "23:00", "", now)!;
  assert.equal(kept.outBeforeIn, false);
  assert.deepEqual(kept.after, { checkIn: "23:00", checkOut: "06:00(다음날)" });
});

test("applyBulkResult: 응답 index 로 보낸 줄을 찾아 완료 · 바뀐 값 없음 · 실패(409 REFRESH · 404 · 짝 없는 409 LOCK · 500 RETRY)를 붙인다", () => {
  const at = (day: string, time: string) => `${day}T${time}:00+09:00`;
  const p = (id: number, day: string, time: string) => ({ attendanceRecordId: id, recordedAt: at(day, time), time, reviewReason: null });
  const line = (key: string, pair: { checkIn: ReturnType<typeof p> | null; checkOut: ReturnType<typeof p> | null }) => ({
    key,
    row: { date: "2026-10-22" },
    pair,
    on: true,
    editing: false,
    result: null,
  });
  const lines = [
    line("a", { checkIn: null, checkOut: p(1, "2026-10-22", "06:00") }), // 출근 없는 퇴근 06:00 — 22:00 채움
    line("skip", { checkIn: p(2, "2026-10-22", "09:00"), checkOut: p(3, "2026-10-22", "18:00") }), // 보내지 않은 줄
    line("b", { checkIn: p(4, "2026-10-22", "09:05"), checkOut: null }),
    line("c", { checkIn: p(5, "2026-10-22", "09:05"), checkOut: null }),
    line("d", { checkIn: p(6, "2026-10-22", "09:05"), checkOut: null }),
    line("e", { checkIn: p(7, "2026-10-22", "09:05"), checkOut: null }),
    line("f", { checkIn: p(8, "2026-10-22", "09:05"), checkOut: null }),
  ];
  // 보낸 순서는 화면 줄 순서와 다르다 — index 는 보낸 순서다
  const sent = ["f", "e", "d", "c", "b", "a"];
  const changed = "그사이 다른 관리자가 이 기록을 고쳤습니다. 최신 기록을 다시 불러왔습니다.";
  const next = applyBulkResult(lines, sent, {
    corrected: [{ index: 5, recordId: 1, isPayslipConfirmed: false, pair: { checkIn: p(9, "2026-10-21", "22:00"), checkOut: p(1, "2026-10-22", "06:00") } }],
    unchanged: [{ index: 0, recordId: 8 }],
    failed: [
      { index: 1, recordId: 7, statusCode: 409, code: "ATTENDANCE_CHANGED", message: changed, pair: { checkIn: p(7, "2026-10-22", "09:10"), checkOut: null } },
      { index: 2, recordId: 6, statusCode: 404, code: null, message: "출퇴근 기록을 찾을 수 없습니다.", pair: null },
      { index: 3, recordId: 5, statusCode: 500, code: "ATTENDANCE_SAVE_FAILED", message: "저장하지 못했습니다.", pair: null },
      { index: 4, recordId: 4, statusCode: 409, code: "ATTENDANCE_CHANGED", message: changed, pair: null },
    ],
  });
  const by = Object.fromEntries(next.map((l) => [l.key, l]));
  // 완료 — 보정 후는 응답 짝, 출근 없는 퇴근에 채운 출근은 「(전날)」(미리보기와 같은 글자)
  assert.deepEqual(by.a.result, { kind: "done", before: { checkIn: null, checkOut: "06:00" }, after: { checkIn: "22:00(전날)", checkOut: "06:00" } });
  assert.equal(by.a.pair.checkIn?.attendanceRecordId, 9);
  assert.equal(by.a.on, false);
  // 보내지 않은 줄에는 아무 결과도 붙지 않는다
  assert.equal(by.skip, lines[1]);
  assert.deepEqual(by.f.result, { kind: "unchanged" });
  // 409 + 짝 — 최신 짝으로 갈아 끼우고 체크를 둔다
  assert.deepEqual(by.e.result, { kind: "failed", message: changed, locked: false });
  assert.equal(by.e.pair.checkIn?.time, "09:10");
  assert.equal(by.e.on, true);
  // 404 — 잠근다
  assert.deepEqual(by.d.result, { kind: "failed", message: "출퇴근 기록을 찾을 수 없습니다.", locked: true });
  assert.equal(by.d.on, false);
  // 500 — 지금 짝 그대로 다시 시도
  assert.deepEqual(by.c.result, { kind: "failed", message: "저장하지 못했습니다.", locked: false });
  assert.equal(by.c.pair, lines[3].pair);
  // 짝 없는 409(다시 읽기 실패) — 같은 expected 로 다시 보내면 또 409 라 잠그고 패널을 닫고 다시 고르라고 한다(리뷰 판단 3 ⓑ)
  assert.deepEqual(by.b.result, { kind: "failed", message: CHANGED_NOT_RELOADED, locked: true });
  assert.equal(by.b.on, false);
  assert.equal(by.b.pair, lines[2].pair);
});

test("applyBulkResult: 409 로 돌려받은 짝으로 줄의 날도 짝의 날로 갈아 끼운다(키는 그대로)", () => {
  const p = (id: number, day: string, time: string) => ({ attendanceRecordId: id, recordedAt: `${day}T${time}:00+09:00`, time, reviewReason: null });
  // 10/22 06:00 퇴근만 있던 줄 — 그사이 10/21 22:00 출근이 짝으로 붙었다
  const line = { key: "1-2026-10-22", row: { date: "2026-10-22" }, pair: { checkIn: null, checkOut: p(1, "2026-10-22", "06:00") }, on: true, editing: false, result: null };
  const [next] = applyBulkResult([line], [line.key], {
    corrected: [],
    unchanged: [],
    failed: [{ index: 0, recordId: 1, statusCode: 409, code: "ATTENDANCE_CHANGED", message: "그사이 다른 관리자가 이 기록을 고쳤습니다. 최신 기록을 다시 불러왔습니다.", pair: { checkIn: p(2, "2026-10-21", "22:00"), checkOut: p(1, "2026-10-22", "06:00") } }],
  });
  assert.equal(next.key, line.key);
  assert.equal(next.row.date, "2026-10-21");
  // 이후 미리보기 — 출근은 10/21(전날 표시 없음), 퇴근은 다음 날
  const preview = bulkPreviewOf({ date: next.row.date, pairs: [next.pair] }, "21:00", "", Date.parse("2026-10-24T00:00:00+09:00"))!;
  assert.deepEqual(preview.before, { checkIn: "22:00", checkOut: "06:00(다음날)" });
  assert.deepEqual(preview.after, { checkIn: "21:00", checkOut: "06:00(다음날)" });
  assert.equal(bulkItemOf({ date: next.row.date, pairs: [next.pair] }, "21:00", "")?.checkOutNextDay, true);
});

test("「전체 기록 보기」 직원 — 필터에 걸린 기간 줄의 직원이 하나일 때만", () => {
  const a = row({ staffMemberId: 1, name: "오세라" });
  const b = row({ staffMemberId: 2, name: "김알바", phone: "01099998888" });
  assert.equal(soleStaffOf([a, b], def), null);
  assert.equal(soleStaffOf([a, b], { ...def, staff: "오세" }), 1);
  assert.equal(soleStaffOf([a, { ...a, date: "2026-10-21" }], def), 1);
  assert.equal(soleStaffOf([], def), null);
});

test("sortForBulk: 직원 이름 · 직원 ID · 날짜 오름차순", () => {
  const rows = [
    row({ staffMemberId: 2, name: "오세라", date: "2026-10-22" }),
    row({ staffMemberId: 3, name: "김알바", date: "2026-10-22" }),
    row({ staffMemberId: 1, name: "오세라", date: "2026-10-22" }),
    row({ staffMemberId: 1, name: "오세라", date: "2026-10-21" }),
  ];
  assert.deepEqual(
    sortForBulk(rows).map((r) => `${r.name}-${r.staffMemberId}-${r.date}`),
    ["김알바-3-2026-10-22", "오세라-1-2026-10-21", "오세라-1-2026-10-22", "오세라-2-2026-10-22"],
  );
  // 원래 배열은 그대로 둔다
  assert.equal(rows[0].staffMemberId, 2);
});

test("pairFrom: 응답 짝에 그 줄이 갖고 있던 확인 필요 사유를 잇는다", () => {
  const old = { checkIn: punch("09:05", { attendanceRecordId: 11, reviewReason: "OUT_OF_RADIUS_CHECKIN" as const }), checkOut: punch("18:00", { attendanceRecordId: 12 }) };
  const next = {
    checkIn: { attendanceRecordId: 11, recordedAt: "2026-10-22T09:00:00+09:00", time: "09:00" },
    checkOut: { attendanceRecordId: 12, recordedAt: "2026-10-22T18:30:00+09:00", time: "18:30" },
  };
  assert.deepEqual(pairFrom(next, old), {
    checkIn: { ...next.checkIn, reviewReason: "OUT_OF_RADIUS_CHECKIN" },
    checkOut: { ...next.checkOut, reviewReason: null },
  });
  // 응답에 없는 쪽은 null 그대로
  assert.deepEqual(pairFrom({ checkIn: next.checkIn, checkOut: null }, { checkIn: old.checkIn, checkOut: null }), {
    checkIn: { ...next.checkIn, reviewReason: "OUT_OF_RADIUS_CHECKIN" },
    checkOut: null,
  });
});

test("bulkFailureAction: 연속 3건 실패 뒤 남은 줄은 다시 시도할 수 있다 · 짝을 찾지 못한 줄 · 짝 없는 409 는 잠근다", () => {
  const saveFailed = { statusCode: 500, code: "ATTENDANCE_SAVE_FAILED" as const, pair: null };
  // 500 세 줄 · 그 뒤 시도하지 않은 줄 모두 ATTENDANCE_SAVE_FAILED · pair null — 잠그지 않는다
  assert.deepEqual([saveFailed, saveFailed, saveFailed, saveFailed].map(bulkFailureAction), ["RETRY", "RETRY", "RETRY", "RETRY"]);
  assert.equal(bulkFailureAction({ statusCode: 404, code: null, pair: null }), "LOCK");
  // 409 ATTENDANCE_CHANGED 인데 다시 읽기에 실패해 짝이 없다 — 다시 보내면 또 409 라 잠근다(리뷰 판단 3 ⓑ)
  assert.equal(bulkFailureAction({ statusCode: 409, code: "ATTENDANCE_CHANGED", pair: null }), "LOCK");
  const pair = { checkIn: { attendanceRecordId: 1, recordedAt: "2026-10-22T09:10:00+09:00", time: "09:10" }, checkOut: null };
  assert.equal(bulkFailureAction({ statusCode: 409, code: "ATTENDANCE_CHANGED", pair }), "REFRESH");
  assert.equal(bulkFailureAction({ statusCode: 400, code: null, pair }), "REFRESH");
});

test("bulkLineView: [시각 고치기]에 덜 친 시각이 있는 줄은 요청에 넣지 않되 자동 제외로 보지 않는다(리뷰 판단 3 ⓒ)", () => {
  const now = Date.parse("2026-10-24T00:00:00+09:00");
  const pair = { checkIn: punch("09:00", { attendanceRecordId: 11 }), checkOut: punch("18:00", { attendanceRecordId: 12 }) };
  const line = (own: { checkIn: string; checkOut: string } | null, on = true) => ({ row: { date: "2026-10-22" }, pair, on, own, result: null });
  const common = { checkIn: "08:30", checkOut: "" };
  // 개별 09:00 / 「18」 — 09:00 만 보면 「바뀐 값 없음」이지만 판정하지 않는다. 체크박스는 살고(skipped false) 요청에는 넣지 않는다
  const partial = bulkLineView(line({ checkIn: "09:00", checkOut: "18" }), common, now);
  assert.equal(partial.ownInvalid, true);
  assert.equal(partial.skipped, false);
  assert.equal(partial.item, null);
  assert.equal(partial.preview?.unchanged, true);
  // 끈 줄도 요청에 없다
  assert.equal(bulkLineView(line({ checkIn: "09:00", checkOut: "18" }, false), common, now).item, null);
  // 원래 퇴근보다 늦은 출근 · 미래가 될 시각이어도 덜 친 줄은 제외로 보지 않는다
  assert.equal(bulkLineView(line({ checkIn: "20:00", checkOut: "1" }), common, now).skipped, false);
  // 정상 줄 — 맞출 시각으로 요청에 들어간다
  const normal = bulkLineView(line(null), common, now);
  assert.equal(normal.ownInvalid, false);
  assert.equal(normal.item?.recordId, 11);
  assert.equal(normal.item?.checkInTime, "08:30");
  // 다 친 개별 시각이 원래와 같으면 그대로 「바뀐 값 없음」 제외
  const same = bulkLineView(line({ checkIn: "09:00", checkOut: "18:00" }), common, now);
  assert.equal(same.skipped, true);
  assert.equal(same.item, null);
  // 잠긴 줄(완료)은 요청에 없다
  const done = bulkLineView({ ...line(null), result: { kind: "done" as const, before: { checkIn: null, checkOut: null }, after: { checkIn: null, checkOut: null } } }, common, now);
  assert.equal(done.locked, true);
  assert.equal(done.item, null);
});

test("bulkSaveSummary: 서버 실패와 화면이 걸러 낸 줄을 나눠 센다(리뷰 판단 4)", () => {
  // 1 저장 · 1 실패 · 1 미래
  assert.equal(bulkSaveSummary(1, 1, 1), "1건을 보정했고 1건은 보정하지 못했으며 1건은 저장하지 않았습니다.");
  // 걸러 낸 줄만
  assert.equal(bulkSaveSummary(2, 0, 1), "2건을 보정했고 1건은 저장하지 않았습니다.");
  // 실패만 — 지금 문장 그대로
  assert.equal(bulkSaveSummary(2, 1, 0), "2건을 보정했고 1건은 보정하지 못했습니다.");
});

test("bulkLineView: 미래 시각 줄은 판정 시점(now)이 지나면 풀린다(리뷰 판단 5)", () => {
  const pair = { checkIn: punch("09:00", { attendanceRecordId: 11 }), checkOut: punch("17:00", { attendanceRecordId: 12 }) };
  const line = { row: { date: "2026-10-22" }, pair, on: true, own: null, result: null };
  const common = { checkIn: "", checkOut: "18:00" };
  // 오늘 퇴근 18:00 — 17:59 에는 아직 오지 않은 시각이라 빠진다
  const before = bulkLineView(line, common, Date.parse("2026-10-22T17:59:00+09:00"));
  assert.equal(before.preview?.future, true);
  assert.equal(before.skipped, true);
  assert.equal(before.item, null);
  // 18:01 에 다시 판정하면 풀려 요청에 들어간다
  const after = bulkLineView(line, common, Date.parse("2026-10-22T18:01:00+09:00"));
  assert.equal(after.preview?.future, false);
  assert.equal(after.item?.checkOutTime, "18:00");
  // 관리자가 끈 미래 줄 — 시각이 지나도 요청에 넣지 않는다(리뷰 판단 7, 체크박스는 활성)
  const off = { ...line, on: false };
  assert.equal(bulkLineView(off, common, Date.parse("2026-10-22T17:59:00+09:00")).item, null);
  assert.equal(bulkLineView(off, common, Date.parse("2026-10-22T18:01:00+09:00")).item, null);
});

test("bulkLineView: 넣을 시각이 하나도 없는 줄은 blank — 요청에 넣지 않고 자동 제외로도 보지 않는다(리뷰 판단 6)", () => {
  const now = Date.parse("2026-10-24T00:00:00+09:00");
  const pair = { checkIn: punch("09:05", { attendanceRecordId: 11 }), checkOut: punch("18:00", { attendanceRecordId: 12 }) };
  const line = (own: { checkIn: string; checkOut: string } | null) => ({ row: { date: "2026-10-22" }, pair, on: true, own, result: null });
  // [시각 고치기] 두 칸을 다 지운 줄 — 맞출 시각이 있어도 그 줄은 시각이 없다
  const cleared = bulkLineView(line({ checkIn: "", checkOut: "" }), { checkIn: "08:30", checkOut: "" }, now);
  assert.equal(cleared.blank, true);
  assert.equal(cleared.skipped, false);
  assert.equal(cleared.item, null);
  // 맞출 시각이 비었고 개별 시각도 없는 줄
  assert.equal(bulkLineView(line(null), { checkIn: "", checkOut: "" }, now).blank, true);
  // 개별 09:00 + 맞출 시각 빔 — 시각이 있고 요청에 들어간다
  const own = bulkLineView(line({ checkIn: "09:00", checkOut: "" }), { checkIn: "", checkOut: "" }, now);
  assert.equal(own.blank, false);
  assert.equal(own.item?.checkInTime, "09:00");
});
