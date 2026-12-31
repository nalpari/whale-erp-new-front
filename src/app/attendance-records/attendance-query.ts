// 출·퇴근 현황 조회 URL 쿼리 ↔ 조회 조건 ↔ api 쿼리 · 화면 거르기. 화면 상태는 URL 에만 둔다(TO-DO 목록 todo-list-query.ts 와 같은 규칙).
// 기본값은 URL 에서 빼고, 이상한 값은 오류 없이 그 칸만 기본값으로 돌린다. 체크 묶음은 모르는 값만 버린다 — 남는 게 없으면 0건이다.
// 점포 조건은 TO-DO 목록 · 점포 목록과 같은 네 가지다 — 필터에서 고른 점포(storeIds) · 비운 「전체」(빈 storeIds) · 헤더 범위(scope) ·
// 정해지지 않음(필터가 헤더 범위로 채운다). 필터는 화면을 떠나면 처음 값으로 돌아간다(STAFF-31 「유지 안 함」) — 주소에만 있다.
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { components } from "../../lib/api-types.generated.ts";
import type { BulkAttendancePair, BulkCorrectAttendanceItem, BulkCorrectAttendanceResult } from "../../lib/attendance-records-api.ts";
import type { Scope } from "../../lib/browser-storage.ts";
import { SCOPE_PARAM, scopeKeyOf, scopeOfParam } from "../../lib/store-scope.ts";
import { MAX_PICKED_STORES, pickedIdsOf } from "../stores/stores-query.ts";

type Schemas = components["schemas"];
export type DayRow = Schemas["AttendanceDayItemDto"];
/** 기간 조회의 줄 — 보정 · 대신 등록 이력(edits)이 붙는다 */
export type FixRow = Schemas["AttendancePeriodItemDto"];
type EditEntry = FixRow["edits"][number];
export type DayStatus = Schemas["AttendanceDayStatus"];
export type ReviewReason = Schemas["AttendanceReviewReason"];
export type EmploymentType = Schemas["EmploymentType"];

/** 필터 「출퇴근 상태」(STAFF-31) — 화면 순서 */
export const DAY_STATUSES: readonly DayStatus[] = ["NORMAL", "LATE", "ABSENT", "MISSING_CHECK_IN", "MISSING_CHECK_OUT", "OFF"];
/**
 * 필터 「확인 필요 사유」의 선택지 — 반경 밖 출근 · 반경 밖 퇴근 · 위치 조작 감지(ATT-11, 2026-10-26 재영) · 근무 12시간 초과(출근부터 퇴근까지
 * 12시간 넘는 직원 퇴근, 2026-10-27 재영) 넷. 위치 오차 초과(ACCURACY_EXCEEDED)는 확인 필요 사유에서 빠진 값이라(직원 앱 목업 HIST-4) api 는 값만 남겼다.
 */
export const REVIEW_REASONS: readonly ReviewReason[] = ["OUT_OF_RADIUS_CHECKIN", "OUT_OF_RADIUS_CHECKOUT", "MOCK_LOCATION", "LONG_SHIFT"];
export const EMPLOYMENT_TYPES: readonly EmploymentType[] = ["FULL_TIME", "PART_TIME"];
/** 필터 「기록 구분」 — 직원 등록 · 대신 등록 · 보정됨 */
export const ENTRY_KINDS = ["SELF", "PROXY", "CORRECTED"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];
export const ENTRY_KIND_LABELS: Record<EntryKind, string> = { SELF: "직원 등록", PROXY: "대신 등록", CORRECTED: "보정됨" };
/** 필터 「재직 상태」 — 기본 재직. 재직 · 퇴직 이름은 api 값 이름(EmploymentStatus)으로 그리고 「전체」만 화면 문구다(WHALEERP-721) */
export const EMPLOYMENTS = ["EMPLOYED", "RETIRED", "ALL"] as const;
export type Employment = (typeof EMPLOYMENTS)[number];

/** api 의 기간 한도(GET /attendance-records) — 보정 목록은 최근 3개월 안에서 고른다(STAFF-31) */
export const MAX_PERIOD_DAYS = 92;

export interface AttendanceQuery {
  storeIds: number[];
  storesCleared: boolean;
  scope: Scope | null;
  /** 직원(이름 또는 번호) */
  staff: string;
  /** 직원 레코드 하나로 좁힌다 — 급여명세서의 「출퇴근 기록 확인」 · 「출퇴근 기록 보기」(이름이 비슷한 다른 직원이 섞이지 않게). 직원 칸을 고치면 풀린다 */
  staffMemberId: number | null;
  employmentTypes: EmploymentType[];
  statuses: DayStatus[];
  reasons: ReviewReason[];
  entries: EntryKind[];
  employment: Employment;
  /** 일별 출퇴근의 날 */
  date: string;
  /** 근태 요약의 주(월요일) */
  week: string;
  /** 보정이 필요한 기록의 기간 — 끝 포함, 92일 이하 */
  fixFrom: string;
  fixTo: string;
  /**
   * 보정 목록에 그 직원 레코드의 기간 기록을 모두 보인다 — 급여명세서 [출퇴근 기록 확인] · [출퇴근 기록 보기]로 왔을 때(`fixAll=1`). 경고 띠의
   * 날짜(계약 종료 뒤 정상 기록 · 결근 · 휴무)는 보정 대상이 아니라 걸러지면 찾을 수 없어서다(WHALEERP-664). 직원 레코드(`staffMemberId`)가
   * 있을 때만 켜지고, 직원 칸을 고쳐 레코드 조건이 풀리면 함께 풀린다.
   */
  fixAll: boolean;
  /**
   * 보정 목록에 퇴근이 없는 출근만 보인다 — 폐점 조건의 [출퇴근 기록 보기]로 왔을 때(`openOnly=1`). 아직 근무 중이라 보정 대상이 아닌 줄(정상 · 지각)도
   * 넣어 폐점 조건의 건수와 맞춘다(2026-12-30 사용자 지적). `fixAll` 이 켜져 있으면 그쪽이 앞선다.
   */
  openOnly: boolean;
}

type RawSearch = Record<string, string | string[] | undefined>;

const MAX_ID = 2_147_483_647;
const DAY_MS = 24 * 60 * 60 * 1000;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const idOf = (v: string) => (/^[1-9]\d*$/.test(v) && Number(v) <= MAX_ID ? Number(v) : null);

function dateOf(raw: string | undefined): string {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
  const d = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === raw ? raw : "";
}

export function addDays(day: string, n: number): string {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}
/** 그날이 든 주의 월요일 — 주는 월~일 */
export function mondayOf(day: string): string {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((wd + 6) % 7));
}
const span = (from: string, to: string) => (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / DAY_MS + 1;

/** 보정 목록 기본 기간 — 오늘까지 한 달(데모 08-06 ~ 09-06) */
/** 보정 · 대신 등록할 수 있는 첫 날 — 한국 오늘의 3개월 전(api 와 같은 계산) */
export function editableFromOf(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 - 3 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 - 3, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export const defaultFixPeriod = (today: string) => ({ fixFrom: addDays(today, -31), fixTo: today });

export const defaultQuery = (today: string): AttendanceQuery => ({
  storeIds: [],
  storesCleared: false,
  scope: null,
  staff: "",
  staffMemberId: null,
  employmentTypes: [...EMPLOYMENT_TYPES],
  statuses: [...DAY_STATUSES],
  reasons: [...REVIEW_REASONS],
  entries: [...ENTRY_KINDS],
  employment: "EMPLOYED",
  date: today,
  week: mondayOf(today),
  ...defaultFixPeriod(today),
  fixAll: false,
  openOnly: false,
});

/** 쉼표 체크 묶음 — 없으면 전부, 있으면 아는 값만(남는 게 없으면 빈 배열 = 0건) */
function checks<T extends string>(raw: string | undefined, all: readonly T[]): T[] {
  if (raw === undefined) return [...all];
  const picked = new Set(raw.split(","));
  return all.filter((v) => picked.has(v));
}
const checksParam = <T extends string>(values: readonly T[], all: readonly T[]) =>
  values.length === all.length ? null : all.filter((v) => values.includes(v)).join(",");

export function parseAttendanceQuery(raw: RawSearch, today: string): AttendanceQuery {
  const def = defaultQuery(today);
  const rawStoreIds = first(raw.storeIds);
  const storeIds = [...new Set((rawStoreIds ?? "").split(",").map(idOf).filter((id) => id !== null))].slice(0, MAX_PICKED_STORES);
  // 보정이 필요한 기록의 기간은 최근 3개월 안 · 오늘까지(STAFF-31) — 주소로 그 밖이 와도 안으로 줄인다
  const editableFrom = editableFromOf(today);
  let fixFrom = dateOf(first(raw.fixFrom)) || def.fixFrom;
  let fixTo = dateOf(first(raw.fixTo)) || def.fixTo;
  if (fixFrom < editableFrom) fixFrom = editableFrom;
  if (fixTo > today) fixTo = today;
  const n = span(fixFrom, fixTo);
  // 주소의 기간을 쓸 수 없어 기본 기간으로 돌아가면 급여명세서의 기간이 아니므로 기간 기록 전체(fixAll)도 끈다 — 다른 기간을 명세서 기간으로 오해하지 않게
  const periodReset = n < 1 || n > MAX_PERIOD_DAYS;
  if (periodReset) ({ fixFrom, fixTo } = def);
  const employment = first(raw.employment);
  const staffMemberId = idOf(first(raw.staffMemberId) ?? "");
  return {
    storeIds,
    storesCleared: rawStoreIds !== undefined && !storeIds.length,
    scope: rawStoreIds !== undefined ? null : scopeOfParam(first(raw[SCOPE_PARAM])),
    staff: (first(raw.staff) ?? "").trim().slice(0, 50),
    staffMemberId,
    employmentTypes: checks(first(raw.employmentType), EMPLOYMENT_TYPES),
    statuses: checks(first(raw.status), DAY_STATUSES),
    reasons: checks(first(raw.reason), REVIEW_REASONS),
    entries: checks(first(raw.entry), ENTRY_KINDS),
    employment: EMPLOYMENTS.find((e) => e === employment) ?? def.employment,
    date: dateOf(first(raw.date)) || def.date,
    week: mondayOf(dateOf(first(raw.week)) || def.week),
    fixFrom,
    fixTo,
    fixAll: first(raw.fixAll) === "1" && staffMemberId !== null && !periodReset,
    openOnly: first(raw.openOnly) === "1",
  };
}

export function toAttendanceSearch(q: AttendanceQuery, today: string): string {
  const def = defaultQuery(today);
  const params = new URLSearchParams();
  if (q.storeIds.length) params.set("storeIds", q.storeIds.join(","));
  else if (q.storesCleared) params.set("storeIds", "");
  else if (q.scope) params.set(SCOPE_PARAM, scopeKeyOf(q.scope));
  if (q.staff) params.set("staff", q.staff);
  if (q.staffMemberId !== null) params.set("staffMemberId", String(q.staffMemberId));
  const sets: [string, string | null][] = [
    ["employmentType", checksParam(q.employmentTypes, EMPLOYMENT_TYPES)],
    ["status", checksParam(q.statuses, DAY_STATUSES)],
    ["reason", checksParam(q.reasons, REVIEW_REASONS)],
    ["entry", checksParam(q.entries, ENTRY_KINDS)],
  ];
  for (const [k, v] of sets) if (v !== null) params.set(k, v);
  if (q.employment !== def.employment) params.set("employment", q.employment);
  if (q.date !== def.date) params.set("date", q.date);
  if (q.week !== def.week) params.set("week", q.week);
  if (q.fixFrom !== def.fixFrom || q.fixTo !== def.fixTo) {
    params.set("fixFrom", q.fixFrom);
    params.set("fixTo", q.fixTo);
  }
  if (q.fixAll && q.staffMemberId !== null) params.set("fixAll", "1");
  if (q.openOnly) params.set("openOnly", "1");
  const s = params.toString();
  return s ? `?${s}` : "";
}

/**
 * 폐점을 막는 「퇴근 기록이 없는 출근」을 찾으러 여는 주소 — 그 점포 하나, 보정 목록 기간은 보정할 수 있는 3개월(api 폐점 확인이 세는 범위). 3개월이
 * `MAX_PERIOD_DAYS` 보다 길면 앞을 자른다 — 넘기면 기본 한 달로 돌아간다. 상태가 아니라
 * `openOnly` 로 좁힌다 — 오늘 출근해 아직 근무 중인 줄은 퇴근 미등록이 아니라 정상 · 지각이다.
 */
export function openCheckInSearch(storeId: number, today: string): string {
  const oldest = addDays(today, 1 - MAX_PERIOD_DAYS);
  const editableFrom = editableFromOf(today);
  return toAttendanceSearch({ ...defaultQuery(today), storeIds: [storeId], fixFrom: editableFrom < oldest ? oldest : editableFrom, fixTo: today, openOnly: true }, today);
}

/** api 점포 조건 — 고른 점포 · 점포 하나 범위면 storeIds, 직영 · 가맹 범위면 storeTypes, 전체 · 비운 「전체」면 싣지 않는다(TO-DO 목록과 같다) */
export function storeParams(q: AttendanceQuery): URLSearchParams {
  const params = new URLSearchParams();
  const ids = pickedIdsOf(q);
  if (ids.length) params.set("storeIds", ids.join(","));
  else if (q.scope?.type === "DIRECT" || q.scope?.type === "FRANCHISE") params.set("storeTypes", q.scope.type);
  return params;
}

const reasonsOf = (r: DayRow) => r.pairs.flatMap((p) => [p.checkIn, p.checkOut]).flatMap((x) => (x?.reviewReason ? [x.reviewReason] : []));
const entriesOf = (r: DayRow): EntryKind[] =>
  r.pairs.flatMap((p) => [p.checkIn, p.checkOut]).flatMap((x) => (x ? [x.entryMethod as EntryKind, ...(x.isCorrected ? (["CORRECTED"] as const) : [])] : []));

/**
 * 근태 요약에 걸리는 거르기 — 점포(api) · 고용형태 · 재직 상태만(STAFF-31 「근태 요약에는 점포·고용형태·재직만」).
 */
export function matchesSummary(r: DayRow, q: AttendanceQuery): boolean {
  if (!q.employmentTypes.includes(r.employmentType)) return false;
  if (q.employment !== "ALL" && r.employmentStatus !== q.employment) return false;
  return true;
}

/**
 * 일별 출퇴근 · 보정 목록의 거르기(STAFF-31 필터 7개). 사유 · 기록 구분은 그 값이 있는 줄에만 건다 — 사유가 없는 줄 · 기록이
 * 없는 줄(휴무 · 미출근)은 그 묶음으로 빠지지 않는다. 상태가 없는 줄(근무스케줄 시작 전)은 상태 거르기에 걸리지 않는다.
 */
export function matchesFilter(r: DayRow, q: AttendanceQuery): boolean {
  if (!matchesSummary(r, q)) return false;
  const needle = q.staff.replaceAll("-", "");
  if (needle && !r.name.includes(needle) && !r.phone.includes(needle)) return false;
  if (q.staffMemberId !== null && r.staffMemberId !== q.staffMemberId) return false;
  if (r.status !== null && !q.statuses.includes(r.status)) return false;
  // 선택지에 없는 사유(남아 있는 위치 오차 초과)는 거르기에 쓰지 않는다 — 그 줄이 필터로 사라지지 않게
  const reasons = reasonsOf(r).filter((x) => REVIEW_REASONS.includes(x));
  if (reasons.length && !reasons.some((x) => q.reasons.includes(x))) return false;
  const entries = entriesOf(r);
  if (entries.length && !entries.some((x) => q.entries.includes(x))) return false;
  return true;
}

/** 보정 목록에 보일 줄 — 보통은 보정이 필요한 기록만, `fixAll` 이면 그 직원의 기간 기록 모두, `openOnly` 면 퇴근이 없는 출근만(필터는 그대로 건다) */
export const fixRowsOf = <T extends DayRow>(rows: readonly T[], q: AttendanceQuery): T[] =>
  rows.filter((r) => (q.fixAll || (q.openOnly ? r.pairs.some((p) => p.checkIn && !p.checkOut) : needsFix(r))) && matchesFilter(r, q));

/** 보정이 필요한 기록 — 퇴근 · 출근 미등록과 확인 필요 사유가 남은 기록, 그리고 보정 · 대신 등록한 기록(데모 「보정이 필요한 기록」) */
/**
 * 「이상 없음 처리」(확인 필요 사유만 해제) 뒤 보정이 필요한 기록에서 빠지는 줄인가 — 출근 · 퇴근 미등록과 보정 · 대신 등록한 줄은 사유가 없어도
 * 남는다(needsFix). 빠질 때만 확인창에 「목록에서 제외됩니다」를 붙인다(2026-11-20 사용자 지정)
 */
export function leavesFixList(r: DayRow): boolean {
  return r.status !== "MISSING_CHECK_OUT" && r.status !== "MISSING_CHECK_IN" && entriesOf(r).every((e) => e === "SELF");
}

export function needsFix(r: DayRow): boolean {
  return r.status === "MISSING_CHECK_OUT" || r.status === "MISSING_CHECK_IN" || reasonsOf(r).length > 0 || entriesOf(r).some((e) => e !== "SELF");
}

export interface WeekSummary {
  normal: number;
  late: number;
  /** 미기록 — 미출근 · 출근 미등록 · 퇴근 미등록 */
  missing: number;
  /** 근무 분 — 급여 계산과 같은 규칙(휴게를 뺀다), api `weekStaff` 의 합 */
  workedMinutes: number;
  /** 연장 근로(분) — 급여 계산과 같은 규칙(정직원 하루 8시간 · 주 40시간 초과, 파트타이머는 계약 요일 시간 초과), api `weekStaff` 의 합 */
  overtimeMinutes: number;
  /** 야간 근로(분) — 22:00 ~ 06:00(한국) 사이에 일한 시간. 급여 계산에는 없어 화면이 센다 */
  nightMinutes: number;
  /** 주휴 대상 인원 — 1주 소정근로시간 15시간 이상이고 그 주 계약 요일을 모두 출근한 직원(PAY-02), api `weekStaff` */
  weeklyHolidayStaff: number;
}
/** 22:00 ~ 06:00(한국) 사이에 든 분 — start · end 는 순간(ms) */
function nightMinutesOf(start: number, end: number): number {
  const KST = 9 * 60 * 60 * 1000;
  const MIN = 60_000;
  let total = 0;
  // 한국 자정 기준으로 하루씩 22:00 ~ 다음 날 06:00 구간과 겹친 분을 센다
  const firstDay = Math.floor((start + KST) / 86_400_000) * 86_400_000 - KST;
  for (let day = firstDay - 86_400_000; day < end; day += 86_400_000) {
    const from = Math.max(start, day + 22 * 60 * MIN);
    const to = Math.min(end, day + 30 * 60 * MIN);
    if (to > from) total += Math.round((to - from) / MIN);
  }
  return total;
}
export type WeekStaff = NonNullable<Schemas["PeriodAttendanceResponseDto"]["weekStaff"]>[number];

/**
 * 근태 요약(한 주). 횟수 · 야간은 받은 줄에서 세고, 근무 · 연장 · 주휴 대상은 api 가 급여 계산과 같은 규칙으로 낸 직원별 값(`weekStaff`)을
 * 거른 줄에 남은 직원만 더한다(2026-10-23 사용자 결정 — 급여명세서와 숫자가 어긋나지 않게).
 */
export function weekSummary(rows: readonly DayRow[], weekStaff: readonly WeekStaff[]): WeekSummary {
  const s: WeekSummary = { normal: 0, late: 0, missing: 0, workedMinutes: 0, overtimeMinutes: 0, nightMinutes: 0, weeklyHolidayStaff: 0 };
  for (const r of rows) {
    if (r.status === "NORMAL") s.normal += 1;
    else if (r.status === "LATE") s.late += 1;
    else if (r.status === "ABSENT" || r.status === "MISSING_CHECK_IN" || r.status === "MISSING_CHECK_OUT") s.missing += 1;
    for (const p of r.pairs) if (p.checkIn && p.checkOut) s.nightMinutes += nightMinutesOf(Date.parse(p.checkIn.recordedAt), Date.parse(p.checkOut.recordedAt));
  }
  const shown = new Set(rows.map((r) => r.staffMemberId));
  for (const w of weekStaff) {
    if (!shown.has(w.staffMemberId)) continue;
    s.workedMinutes += w.workedMinutes;
    s.overtimeMinutes += w.overtimeMinutes;
    if (w.isWeeklyHolidayEligible) s.weeklyHolidayStaff += 1;
  }
  return s;
}

/** 「10월 23일 (금)」 */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${"일월화수목금토"[d.getUTCDay()]})`;
}
/** 「10월 23일」 — 근태 요약 주 이동 칸이 일별 칸(「10월 23일 (금)」)과 같은 표기를 쓰게(2026-11-04 사용자 지정, 전엔 「10-23 ~ 10-29」) */
export function monthDayLabel(day: string): string {
  return `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;
}
/** 「10-23」 */
export const shortDay = (day: string) => day.slice(5);

/** 보정 패널을 열 짝 — 확인 필요 사유가 있거나 빈 쪽(퇴근 · 출근 미등록)이 있는 첫 짝, 없으면 첫 짝. 하루에 짝이 여럿이면 고칠 짝으로 연다 */
export function fixPairIndex(r: Pick<DayRow, "pairs">): number {
  const i = r.pairs.findIndex((p) => p.checkIn?.reviewReason || p.checkOut?.reviewReason || !p.checkIn || !p.checkOut);
  return Math.max(0, i);
}
/** 「1,284h」 · 「12h 30m」 */
export const hoursLabel = (minutes: number) => (minutes % 60 ? `${Math.floor(minutes / 60).toLocaleString("ko-KR")}h ${minutes % 60}m` : `${(minutes / 60).toLocaleString("ko-KR")}h`);

/**
 * 보정 · 대신 등록 폼의 다음 날 퇴근 안내 — 퇴근이 출근보다 이르거나 같으면 api 가 다음 날 퇴근으로 저장한다.
 * 그때만 「다음 날(10/24) 02:00 퇴근으로 저장됩니다.」, 아니면(시각이 덜 들어왔거나 같은 날) null.
 */
export function overnightNote(date: string, checkIn: string, checkOut: string): string | null {
  const hhmm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  if (!hhmm.test(checkIn) || !hhmm.test(checkOut) || checkOut > checkIn) return null;
  const next = addDays(date, 1);
  return `다음 날(${Number(next.slice(5, 7))}/${Number(next.slice(8, 10))}) ${checkOut} 퇴근으로 저장됩니다.`;
}

/**
 * 저장할 출근 · 퇴근 순간이 하나라도 지금보다 뒤인가 — api 는 그런 값을 「아직 오지 않은 시각은 등록할 수 없습니다.」로 거절한다(assertNotFuture).
 * 화면은 이 판정으로 새 오류를 띄우지 않고, 그 거절 문장을 언제 내릴지(출퇴근이 정상이 됐을 때)만 정한다(2026-11-05 사용자 지정, 3팀 확인 필요).
 * points 는 [날, HH:mm] — 덜 들어온 시각은 보지 않는다. now 는 시험용.
 */
export function hasFutureTime(points: [day: string, time: string][], now = Date.now()): boolean {
  const hhmm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  return points.some(([day, time]) => hhmm.test(time) && Date.parse(`${day}T${time}:00+09:00`) > now);
}
/** 대신 등록이 저장할 순간 — 퇴근이 출근보다 이르거나 같으면 다음 날 퇴근(api shiftOf) */
export const proxyPoints = (date: string, checkIn: string, checkOut: string): [string, string][] => [
  [date, checkIn],
  [checkIn && checkOut && checkOut <= checkIn ? addDays(date, 1) : date, checkOut],
];
/** 보정이 저장할 순간 — 출근이 있는 짝은 퇴근을 다음 날로(고른 값 · 이르거나 같으면 늘), 출근 없는 퇴근에 채운 출근은 늦거나 같으면 전날(api correct) */
export function fixPoints(date: string, hasCheckIn: boolean, checkIn: string, checkOut: string, nextDay: boolean): [string, string][] {
  if (!hasCheckIn) return [[checkIn && checkOut && checkOut <= checkIn ? addDays(date, -1) : date, checkIn], [date, checkOut]];
  return [[date, checkIn], [nextDay || forcedNextDay(checkIn, checkOut) ? addDays(date, 1) : date, checkOut]];
}

const kstDateOf = (iso: string) => new Date(new Date(iso).getTime() + 9 * 60 * 60_000).toISOString().slice(0, 10);
const dayGap = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** 출근한 날(그 줄의 날) 뒤 퇴근이면 「(다음날)」 · 「(+2일)」 — api 이력 글자와 같다. 같은 날이면 빈 글자 */
export function laterDayMark(date: string, recordedAt: string): string {
  const n = dayGap(date, kstDateOf(recordedAt));
  return n === 1 ? "(다음날)" : n > 1 ? `(+${n}일)` : "";
}

/**
 * 출근이 있는 짝의 보정 — 퇴근 날을 「다음 날 퇴근」으로 api 에 보낸다(`checkOutNextDay`, PR #159 리뷰). 퇴근은 출근한 다음 날까지 받아
 * 24시간 넘는 짝(09:00 → 다음 날 10:00)이 있어 시각만으로는 날을 알 수 없다. 처음 값은 원래 퇴근이 출근한 날 뒤인가. 퇴근이 출근보다
 * 이르거나 같으면 다음 날일 수밖에 없어 늘 다음 날이다
 */
export function initialNextDay(date: string, checkOut: { recordedAt: string } | null): boolean {
  return !!checkOut && laterDayMark(date, checkOut.recordedAt) !== "";
}
export const forcedNextDay = (checkIn: string, checkOut: string) => !!checkIn && !!checkOut && checkOut <= checkIn;

/** 보정 패널 안내 — 출근이 있는 짝은 퇴근 날을, 출근 없는 퇴근에 출근을 채우면 출근 날을 알린다(api 가 저장할 순간과 같다). 같은 날이면 null */
export function fixSaveNote(date: string, hasCheckIn: boolean, checkIn: string, checkOut: string, nextDay: boolean): string | null {
  const hhmm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  if (!hhmm.test(checkIn) || !hhmm.test(checkOut)) return null;
  const md = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;
  // 출근 없는 퇴근: 퇴근은 그날 그대로, 출근이 퇴근보다 늦거나 같으면 전날 밤 출근이다(api correct)
  if (!hasCheckIn) return checkOut <= checkIn ? `전날(${md(addDays(date, -1))}) ${checkIn} 출근으로 저장됩니다.` : null;
  return nextDay || forcedNextDay(checkIn, checkOut) ? `다음 날(${md(addDays(date, 1))}) ${checkOut} 퇴근으로 저장됩니다.` : null;
}

/** 일괄 보정 한 번에 고를 수 있는 줄 수 — 근무스케줄 여러 명 일괄 등록(S-IVLJRO) 줄 한도와 같다(WHALEERP-792, 2026-12-04 사용자 결정) */
export const BULK_CORRECTION_MAX = 100;

/** 일괄 보정에 고를 수 없는 까닭 — 짝이 여럿인 날 · 기록이 없는 날 · 3개월 밖 */
export type BulkPickBlock = "MANY_PAIRS" | "NO_RECORD" | "TOO_OLD";
/**
 * 「보정이 필요한 기록」 줄을 일괄 보정에 고를 수 있나(WHALEERP-792 계약 「결정 2」) — 최근 3개월 안이고 출퇴근 짝이 하나인 줄. 짝이 여럿이면 같은 시각으로
 * 맞출 때 서로 겹치고, 기록이 없는 날은 대신 등록으로 채운다(2026-12-04 사용자 결정). 수정 권한은 부르는 쪽이 본다. 서버는 저장할 때 다시 본다
 */
export function bulkPickable(row: Pick<DayRow, "date" | "pairs">, editableFrom: string): { ok: true } | { ok: false; reason: BulkPickBlock } {
  if (row.date < editableFrom) return { ok: false, reason: "TOO_OLD" };
  if (row.pairs.length === 0) return { ok: false, reason: "NO_RECORD" };
  if (row.pairs.length > 1) return { ok: false, reason: "MANY_PAIRS" };
  return { ok: true };
}

/** 일괄 보정이 보는 기록 하나 — 기간 줄의 기록, 또는 저장 결과가 돌려준 지금 값(확인 필요 사유는 전 값을 이어 둔다) */
type BulkPunch = { attendanceRecordId: number; recordedAt: string; time: string; reviewReason?: ReviewReason | null };
/** 일괄 보정 줄 — 날과 짝 하나(bulkPickable 을 통과한 줄) */
export type BulkRow = { date: string; pairs: readonly { checkIn: BulkPunch | null; checkOut: BulkPunch | null }[] };

/**
 * 줄에 넣을 출근 · 퇴근 — 비운 쪽은 그 짝의 원래 값(2026-12-04 사용자 결정). 퇴근 날(계약 「줄 본문 만드는 규칙」, 2026-12-04 리뷰 판단):
 * 퇴근 시각을 새로 넣은 줄은 퇴근이 출근보다 이르거나 같을 때만 다음 날이고 원래 퇴근 날은 보지 않는다(원래 09:00 → 다음 날 10:00 인 짝에
 * 18:00 을 맞추면 33시간이 되지 않게). 퇴근을 비운 줄은 원래 퇴근 날만 보고 forcedNextDay 는 보지 않는다(ATT-38, 2026-12-04 리뷰 판단 2). 그래서 원래 같은 날 퇴근인 짝에 그 퇴근보다
 * 늦거나 같은 출근만 넣은 줄(outBeforeIn)은 저장할 수 없다 — 화면이 저장에서 뺀다. 일괄 입력에는 「다음 날 퇴근」 체크가 없다
 */
function bulkValuesOf(row: BulkRow, inTime: string, outTime: string) {
  const pair = row.pairs[0];
  const checkIn = inTime || pair.checkIn?.time || "";
  const checkOut = outTime || pair.checkOut?.time || "";
  const nextDay = !!pair.checkIn && !!checkOut && (outTime ? forcedNextDay(checkIn, checkOut) : initialNextDay(row.date, pair.checkOut));
  const outBeforeIn = !!pair.checkIn && !!pair.checkOut && !outTime && !initialNextDay(row.date, pair.checkOut) && forcedNextDay(checkIn, checkOut);
  return { pair, checkIn, checkOut, nextDay, outBeforeIn };
}

/**
 * 일괄 보정 요청의 짝 한 줄 — 단건 보정과 같은 본문에 퇴근 날을 bulkValuesOf 규칙으로 채운다(새로 넣은 퇴근은 퇴근 ≤ 출근일 때만 다음 날,
 * 비운 퇴근은 원래 날). 맞출 시각이 둘 다 비면 null(저장하지 않는다)
 */
export function bulkItemOf(row: BulkRow, inTime: string, outTime: string): BulkCorrectAttendanceItem | null {
  if (!inTime && !outTime) return null;
  const { pair, checkIn, checkOut, nextDay } = bulkValuesOf(row, inTime, outTime);
  return {
    recordId: (pair.checkIn ?? pair.checkOut)!.attendanceRecordId,
    ...(checkIn ? { checkInTime: checkIn } : {}),
    ...(checkOut ? { checkOutTime: checkOut } : {}),
    ...(pair.checkIn && checkOut ? { checkOutNextDay: nextDay } : {}),
    ...(pair.checkIn ? { expectedCheckInAt: pair.checkIn.recordedAt } : {}),
    ...(pair.checkOut ? { expectedCheckOutAt: pair.checkOut.recordedAt } : {}),
  };
}

/** 미리보기의 출근 · 퇴근 글자 — 「18:00(다음날)」 · 「22:00(전날)」, 없으면 null */
export type BulkTimes = { checkIn: string | null; checkOut: string | null };
export interface BulkPreview {
  before: BulkTimes;
  after: BulkTimes;
  /** 바뀐 값이 없고 확인 필요 사유도 없다 — 저장 대상에서 뺀다(단건 correct 의 before === after && !hasReason) */
  unchanged: boolean;
  /** 저장할 순간이 아직 오지 않았다 — api 가 그 줄을 400 으로 거절한다 */
  future: boolean;
  /**
   * 원래 퇴근보다 늦거나 같은 출근만 넣었다(원래 같은 날 퇴근) — 원래 퇴근 날을 두면 퇴근이 출근보다 이르고, 다음 날로 옮기면 비운 쪽을 바꾸게 되어
   * 저장에서 뺀다. 보정 후 퇴근은 보정 전 글자 그대로다(계약 「원래 퇴근보다 늦은 출근」)
   */
  outBeforeIn: boolean;
}

/**
 * 일괄 보정 줄의 보정 전 → 보정 후. 보정 후는 fixPoints 로 api 가 저장할 순간과 같게 만든다(출근 있는 짝의 다음 날 퇴근, 출근 없는 퇴근에 채운 출근의 전날).
 * 맞출 시각이 둘 다 비면 null. now 는 시험용
 */
export function bulkPreviewOf(row: BulkRow, inTime: string, outTime: string, now = Date.now()): BulkPreview | null {
  if (!inTime && !outTime) return null;
  const { pair, checkIn, checkOut, nextDay, outBeforeIn } = bulkValuesOf(row, inTime, outTime);
  const points = fixPoints(row.date, !!pair.checkIn, checkIn, checkOut, nextDay);
  // 원래 퇴근보다 늦은 출근 — 퇴근은 원래 순간 그대로라 fixPoints 의 다음 날 강제를 쓰지 않는다
  if (outBeforeIn) points[1] = [row.date, checkOut];
  const [[inDay], [outDay]] = points;
  const before: BulkTimes = {
    checkIn: pair.checkIn?.time ?? null,
    checkOut: pair.checkOut ? pair.checkOut.time + laterDayMark(row.date, pair.checkOut.recordedAt) : null,
  };
  const after: BulkTimes = {
    checkIn: checkIn ? checkIn + (inDay < row.date ? "(전날)" : "") : null,
    checkOut: outBeforeIn ? before.checkOut : checkOut ? checkOut + (outDay > row.date ? "(다음날)" : "") : null,
  };
  const hasReason = !!(pair.checkIn?.reviewReason || pair.checkOut?.reviewReason);
  return {
    before,
    after,
    unchanged: before.checkIn === after.checkIn && before.checkOut === after.checkOut && !hasReason,
    future: hasFutureTime(points, now),
    outBeforeIn,
  };
}

/**
 * 일괄 보정 체크 목록 한 줄의 판정 — 넣을 시각(그 줄의 [시각 고치기] 값, 없으면 「맞출 시각」) · 미리보기 · 잠금 · 자동 제외 · 요청 본문.
 * [시각 고치기]에 덜 친 시각이 있는 줄(ownInvalid)은 요청에 넣지 않지만 자동 제외(바뀐 값 없음 · 미래 · 원래 퇴근보다 늦은 출근)로 보지 않는다 —
 * 체크박스를 살려 관리자가 뺄 수 있게 한다(계약 「리뷰 판단 3」 ⓒ). now 는 시험용
 */
export function bulkLineView(
  line: Pick<BulkResultLine, "row" | "pair" | "on" | "result"> & { own: { checkIn: string; checkOut: string } | null },
  common: { checkIn: string; checkOut: string },
  now = Date.now(),
) {
  const hhmm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const valid = (t: string) => (hhmm.test(t) ? t : "");
  const times = line.own ?? common;
  const inTime = valid(times.checkIn);
  const outTime = valid(times.checkOut);
  const row = { date: line.row.date, pairs: [line.pair] };
  const preview = bulkPreviewOf(row, inTime, outTime, now);
  const locked = line.result?.kind === "done" || line.result?.kind === "unchanged" || (line.result?.kind === "failed" && line.result.locked);
  const ownInvalid = !!line.own && [line.own.checkIn, line.own.checkOut].some((t) => t && !hhmm.test(t));
  const skipped = !ownInvalid && !!preview && (preview.unchanged || preview.future || preview.outBeforeIn);
  const item = locked || ownInvalid || !line.on || !preview || skipped ? null : bulkItemOf(row, inTime, outTime);
  // 넣을 시각이 하나도 없는 줄 — [시각 고치기] 두 칸을 다 지웠거나, 개별 시각 없이 「맞출 시각」이 비었다. 체크된 채면 화면이 저장을 막는다(계약 「리뷰 판단 6」)
  const blank = line.own ? !line.own.checkIn && !line.own.checkOut : !common.checkIn && !common.checkOut;
  return { preview, locked, skipped, ownInvalid, blank, item };
}

/**
 * 패널을 두는 저장 결과의 요약 첫 문장 — 서버 실패(failed)와 체크된 채 화면이 걸러 낸 줄(heldBack: 미래 시각 · 원래 퇴근보다 늦은 출근)을 나눠 센다
 * (계약 「리뷰 판단 3」 ⓓ · 「리뷰 판단 4」). 확정 명세서 경고 · 다시 계산 안내는 화면이 뒤에 붙인다
 */
export function bulkSaveSummary(corrected: number, failed: number, heldBack: number): string {
  if (failed === 0) return `${corrected}건을 보정했고 ${heldBack}건은 저장하지 않았습니다.`;
  if (heldBack === 0) return `${corrected}건을 보정했고 ${failed}건은 보정하지 못했습니다.`;
  return `${corrected}건을 보정했고 ${failed}건은 보정하지 못했으며 ${heldBack}건은 저장하지 않았습니다.`;
}

/** 일괄 보정 요청 순서 — 직원 이름 · 직원 ID · 날짜 오름차순(api 가 앞 줄을 저장한 뒤 뒷 줄의 겹침을 본다, 계약) */
export const sortForBulk = <T extends Pick<DayRow, "name" | "staffMemberId" | "date">>(rows: readonly T[]): T[] =>
  [...rows].sort((a, b) => a.name.localeCompare(b.name, "ko") || a.staffMemberId - b.staffMemberId || a.date.localeCompare(b.date));

/** 응답의 짝(확인 필요 사유 없음)에 그 줄이 갖고 있던 사유를 잇는다 — 사유가 남았던 줄은 값이 같아도 보내야 해서다(api 가 사유가 없으면 「바뀐 값 없음」으로 돌려준다) */
export function pairFrom(next: BulkAttendancePair, old: BulkRow["pairs"][number]): BulkRow["pairs"][number] {
  return {
    checkIn: next.checkIn && { ...next.checkIn, reviewReason: old.checkIn?.reviewReason ?? null },
    checkOut: next.checkOut && { ...next.checkOut, reviewReason: old.checkOut?.reviewReason ?? null },
  };
}

/** 일괄 보정 응답의 실패 줄 */
export type BulkFailure = Schemas["BulkAttendanceCorrectionFailureDto"];
/**
 * 일괄 보정 실패 줄을 어떻게 남기나 — 짝을 돌려받았으면(409 등) 그 값으로 보정 전을 갈아 끼우고(REFRESH), 짝을 찾지 못한 줄(pair null · 404)은 잠근다(LOCK).
 * 409 ATTENDANCE_CHANGED 인데 pair 가 null(다시 읽기 실패)인 줄도 잠근다 — 같은 expected 로 다시 보내면 또 409 다(계약 「리뷰 판단 3」 ⓑ).
 * 그 밖에 pair 가 null 인 줄 — 보통 500, 연속 3건 실패 뒤 시도하지 않은 줄 포함 — 은 지금 짝 그대로 체크를 두어 다시 시도하게 한다(RETRY)
 */
export function bulkFailureAction(f: Pick<BulkFailure, "statusCode" | "code" | "pair">): "REFRESH" | "LOCK" | "RETRY" {
  if (f.pair) return "REFRESH";
  return f.statusCode === 404 || f.code === "ATTENDANCE_CHANGED" ? "LOCK" : "RETRY";
}

/** 짝의 출근 · 퇴근 글자 — 줄의 날 앞 출근은 「(전날)」, 뒤 퇴근은 「(다음날)」 · 「(+2일)」. 미리보기(bulkPreviewOf, fixPoints 로 만든 저장 순간)와 같은 글자다 */
export function bulkTimesOf(date: string, pair: BulkRow["pairs"][number]): BulkTimes {
  const { checkIn, checkOut } = pair;
  return {
    checkIn: checkIn ? checkIn.time + (kstDateOf(checkIn.recordedAt) < date ? "(전날)" : "") : null,
    checkOut: checkOut ? checkOut.time + laterDayMark(date, checkOut.recordedAt) : null,
  };
}

/** 일괄 보정 줄의 저장 결과 — 완료 · 바뀐 값 없음은 잠근다. 실패는 문장을 두고, 짝을 찾지 못한 줄(LOCK)만 잠근다 */
export type BulkLineResult =
  | { kind: "done"; before: BulkTimes; after: BulkTimes }
  | { kind: "unchanged" }
  | { kind: "failed"; message: string; locked: boolean };
type BulkResultLine = { key: string; row: { date: string }; pair: BulkRow["pairs"][number]; on: boolean; editing: boolean; result: BulkLineResult | null };

/** 409 ATTENDANCE_CHANGED 인데 짝을 돌려받지 못한 줄의 문장 — api 문장 끝 「최신 기록을 다시 불러왔습니다.」가 틀린 말이라 바꾸고, 그 줄은 잠근다(계약 「리뷰 판단 3」 ⓑ) */
export const CHANGED_NOT_RELOADED = "최신 기록을 불러오지 못했습니다. 패널을 닫고 기록을 다시 골라 주세요.";

/**
 * 일괄 보정 응답을 체크 목록 줄에 붙인다. 응답의 index 는 보낸 순서(sentKeys[index])라 줄 키로 찾는다 — 보내지 않은 줄 · 응답에 없는 줄은 그대로.
 * 완료 줄은 짝을 응답 값으로 갈아 끼우고 보정 전(보낸 짝) → 보정 후(응답 짝)를 bulkTimesOf 로 둔다. 실패 줄은 bulkFailureAction 으로 —
 * REFRESH 는 돌려받은 짝으로 보정 전 · expected · 줄의 날을 갈아 끼우고, LOCK 은 체크를 끄고 잠그고, RETRY 는 지금 짝 그대로 둔다.
 * 짝을 받지 못한 ATTENDANCE_CHANGED 줄은 문장을 CHANGED_NOT_RELOADED 로 바꾼다
 */
export function applyBulkResult<L extends BulkResultLine>(
  lines: readonly L[],
  sentKeys: readonly string[],
  result: Pick<BulkCorrectAttendanceResult, "corrected" | "unchanged" | "failed">,
): L[] {
  const done = new Map(result.corrected.map((c) => [sentKeys[c.index], c]));
  const same = new Set(result.unchanged.map((u) => sentKeys[u.index]));
  const failed = new Map(result.failed.map((f) => [sentKeys[f.index], f]));
  return lines.map((l): L => {
    const c = done.get(l.key);
    if (c) {
      const pair = pairFrom(c.pair, l.pair);
      return { ...l, pair, on: false, editing: false, result: { kind: "done", before: bulkTimesOf(l.row.date, l.pair), after: bulkTimesOf(l.row.date, pair) } };
    }
    if (same.has(l.key)) return { ...l, on: false, editing: false, result: { kind: "unchanged" } };
    const f = failed.get(l.key);
    if (!f) return l;
    const action = bulkFailureAction(f);
    const message = action === "REFRESH" || f.code !== "ATTENDANCE_CHANGED" ? f.message : CHANGED_NOT_RELOADED;
    if (action === "LOCK") return { ...l, on: false, editing: false, result: { kind: "failed", message, locked: true } };
    if (action === "REFRESH" && f.pair) {
      // 돌려받은 짝으로 줄의 날도 짝의 날(출근한 날, 출근이 없으면 퇴근한 날)로 갈아 끼운다 — 미리보기 · 저장 순간이 그 날로 계산되게(계약 「리뷰 판단 2」 ⑤)
      const date = kstDateOf((f.pair.checkIn ?? f.pair.checkOut)!.recordedAt);
      return { ...l, row: { ...l.row, date }, pair: pairFrom(f.pair, l.pair), result: { kind: "failed", message, locked: false } };
    }
    return { ...l, result: { kind: "failed", message, locked: false } };
  });
}

/**
 * 「전체 기록 보기」를 켤 직원 — 필터에 걸린 기간 줄(보정 필요 여부는 보지 않는다)의 직원이 하나뿐이면 그 직원 레코드 ID, 아니면 null.
 * 켜면 급여명세서에서 연 기간 기록 전체(fixAll)와 같은 목록이다(WHALEERP-792, 2026-12-04 사용자 결정)
 */
export function soleStaffOf(rows: readonly DayRow[], q: AttendanceQuery): number | null {
  const ids = new Set(rows.filter((r) => matchesFilter(r, q)).map((r) => r.staffMemberId));
  return ids.size === 1 ? [...ids][0] : null;
}

/** 처리한 사람 — 「정하윤 (BP 마스터)」(데모 이력 창) */
export const byLabel = (e: Pick<EditEntry, "by" | "byRole">) => (e.byRole ? `${e.by} (${e.byRole})` : e.by);

/**
 * 보정이 필요한 기록의 꼬리 글자(데모 fixList) — 「수정됨」 옆은 가장 최근 보정의 「08-30 정하윤」, 「대신 등록」 옆은 가장 최근 대신
 * 등록의 「위치 수집 일시 중지 · 정하윤」. 그 이력이 없으면 null. edits 는 새것부터다.
 */
export function editTail(edits: readonly EditEntry[], kind: EditEntry["kind"]): string | null {
  const e = edits.find((x) => x.kind === kind);
  if (!e) return null;
  if (kind === "PROXY") return `${e.reason} · ${e.by}`;
  const kst = new Date(Date.parse(e.at) + 9 * 60 * 60 * 1000).toISOString();
  return `${kst.slice(5, 10)} ${e.by}`;
}

/** 지각 분 — 첫 출근이 첫 근무스케줄 시작보다 늦은 분(목업 「지각 18분」). 지각이 아니면 0 */
export function lateMinutes(r: Pick<DayRow, "status" | "pairs" | "schedules">): number {
  const first = r.pairs.find((p) => p.checkIn)?.checkIn?.time;
  const start = r.schedules[0]?.startTime;
  if (r.status !== "LATE" || !first || !start) return 0;
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return Math.max(0, min(first) - min(start));
}
