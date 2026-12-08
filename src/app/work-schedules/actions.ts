"use server";

import { revalidatePath } from "next/cache";
import { OVERLAP_MESSAGE } from "./work-schedule-view";
import { ApiError, expiredFailureOf } from "@/lib/api";
import {
  bulkCreateSchedules,
  copyLastWeek,
  createSchedule,
  deleteSchedule,
  getScheduleDefaults,
  getScheduleRangeCount,
  getScheduleStaff,
  rangeCreateSchedules,
  rangeDeleteSchedules,
  rangeUpdateSchedules,
  updateSchedule,
  type BulkResult,
  type RangeResult,
  type RangeRow,
  type RangeUpdateResult,
  type ScheduleRangeQuery,
  type ScheduleDefaults,
  type ScheduleFields,
  type ScheduleStaff,
} from "@/lib/work-schedules-api";
import type { ActionFailure, ActionResult } from "../staff-members/[id]/actions";

// 근무스케줄 등록 · 수정 · 삭제(#203)와 등록 패널의 직원 · 계약 값. 메뉴 권한(근무스케줄 관리) · 업무 범위 · 규칙(계약 · 퇴직일 · 겹침 ·
// 가입 전 · 본사 가림)은 api 가 다시 본다. server action 은 공개 엔드포인트라 경로 · 쿼리에 넣는 id 와 날짜 모양만 다시 본다.
// 실패 모양은 TO-DO · 직원 상세와 같아 useFailure 를 같이 쓴다.

const validId = (id: unknown): id is number => typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= 2_147_483_647;
const validDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const NOT_FOUND: ActionFailure = { ok: false, status: 404, message: "근무스케줄을 찾을 수 없습니다." };
const BAD_INPUT: ActionFailure = { ok: false, status: 400, message: "직원과 근무일을 선택해 주세요." };
const BAD_RANGE: ActionFailure = { ok: false, status: 400, message: "기간과 요일이 올바르지 않습니다." };
type ScheduleShift = Omit<ScheduleFields, "workDate">;
/** 등록 결과를 모를 때 — 이미 저장됐을 수 있어 다시 저장하게 두지 않는다(같은 시각이면 겹침으로 막히지만, 화면을 새로 받아 확인하게 한다) */
const SAVE_UNKNOWN = "저장 결과를 확인하지 못했습니다. 화면을 새로 불러왔으니 확인해 주세요.";

/** api 의 400 · 403 · 404 · 409 문장은 한국어라 그대로 보인다. 401 은 고정 문구, 5xx · 연결 실패는 결과 모름(status 없음) */
// 시간 겹침(409 WORK_SCHEDULE_OVERLAP)은 api 문구 「같은 직원의 근무스케줄과 시간이 겹칩니다.」가 누구와 겹치는지 흐려 화면 문구로 바꾼다 —
// 1명 오류 · 여러 명 줄 · 기간 등록 건너뛴 날 모두. 이름은 화면이 붙인다(withStaffName, 2026-11-23 사용자 지정)
const messageOf = (code: string | null | undefined, message: string) => (code === "WORK_SCHEDULE_OVERLAP" ? OVERLAP_MESSAGE : message);
const codeOf = (body: unknown) => (body && typeof body === "object" && "code" in body && typeof body.code === "string" ? body.code : null);
const withMessages = <T extends { failed: { code: string | null; message: string }[] }>(result: T): T => ({
  ...result,
  failed: result.failed.map((f) => ({ ...f, message: messageOf(f.code, f.message) })),
});

function failureOf(error: unknown, what: string, log: object): ActionFailure {
  const expired = expiredFailureOf(error);
  if (expired) return expired;
  if (error instanceof ApiError) {
    if (error.status < 500) return { ok: false, status: error.status, message: messageOf(codeOf(error.body), error.message) };
  }
  console.error(`근무스케줄 ${what} 결과 모름`, log, error);
  return { ok: false, message: SAVE_UNKNOWN };
}

/** 처리 뒤 화면을 새로 받는다. 무효화가 실패해도 처리는 끝났으므로 성공으로 돌려준다 */
function refresh() {
  try {
    revalidatePath("/work-schedules");
  } catch (error) {
    console.error("근무스케줄 화면 갱신 실패", error);
  }
}

/** 직원 목록 — 종료일(toDate)을 주면 기간 안 하루라도 받을 수 있는 직원과 계약 구간(WHALEERP-787) */
export async function getScheduleStaffAction(storeId: unknown, workDate: unknown, toDate?: unknown): Promise<ActionResult<{ staff: ScheduleStaff[] }>> {
  if (!validId(storeId) || !validDate(workDate) || (toDate !== undefined && !validDate(toDate))) return BAD_INPUT;
  try {
    return { ok: true, staff: await getScheduleStaff(storeId, workDate, toDate) };
  } catch (error) {
    return failureOf(error, "직원 목록 조회", { storeId, workDate, toDate });
  }
}

export async function getScheduleDefaultsAction(staffMemberId: unknown, workDate: unknown): Promise<ActionResult<{ defaults: ScheduleDefaults }>> {
  if (!validId(staffMemberId) || !validDate(workDate)) return BAD_INPUT;
  try {
    return { ok: true, defaults: await getScheduleDefaults(staffMemberId, workDate) };
  } catch (error) {
    return failureOf(error, "계약 값 조회", { staffMemberId, workDate });
  }
}

export async function createScheduleAction(staffMemberId: unknown, body: ScheduleFields): Promise<ActionResult> {
  if (!validId(staffMemberId)) return BAD_INPUT;
  try {
    await createSchedule({ ...body, staffMemberId });
    refresh();
    return { ok: true };
  } catch (error) {
    const failure = failureOf(error, "등록", { staffMemberId, workDate: body.workDate });
    if (failure.status === undefined) refresh();
    return failure;
  }
}

/** 여러 명 일괄 — 규칙에 걸린 줄은 failed 로 돌려주고 나머지는 저장된다 */
export async function bulkCreateSchedulesAction(
  workDate: unknown,
  rows: { staffMemberId: number; startTime: string; endTime: string; breakMinutes: number }[],
): Promise<ActionResult<{ result: BulkResult }>> {
  if (!validDate(workDate) || !Array.isArray(rows) || rows.length === 0 || !rows.every((r) => validId(r.staffMemberId))) return BAD_INPUT;
  try {
    const result = withMessages(await bulkCreateSchedules({ workDate, rows }));
    refresh();
    return { ok: true, result };
  } catch (error) {
    const failure = failureOf(error, "일괄 등록", { workDate, count: rows.length });
    if (failure.status === undefined) refresh();
    return failure;
  }
}

const validWeekdays = (w: unknown) => Array.isArray(w) && w.length > 0 && w.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);

/** 기간 등록(WHALEERP-730) — 시작일 ~ 종료일 안에서 줄마다 그 줄의 요일 · 구간의 날. 넣을 수 없는 날은 failed 로 돌려주고 나머지는 저장된다 */
export async function rangeCreateSchedulesAction(fromDate: unknown, toDate: unknown, rows: RangeRow[]): Promise<ActionResult<{ result: RangeResult }>> {
  if (
    !validDate(fromDate) ||
    !validDate(toDate) ||
    !Array.isArray(rows) ||
    rows.length === 0 ||
    // 인자는 브라우저가 마음대로 보낼 수 있다 — 줄이 객체가 아니면 try 밖에서 터지지 않게 먼저 거른다(PR Agent 지적)
    !rows.every((r: unknown) => !!r && typeof r === "object" && validId((r as { staffMemberId?: unknown }).staffMemberId) && validWeekdays((r as { weekdays?: unknown }).weekdays))
  )
    return BAD_INPUT;
  try {
    const result = withMessages(await rangeCreateSchedules({ fromDate, toDate, rows }));
    refresh();
    return { ok: true, result };
  } catch (error) {
    const failure = failureOf(error, "기간 등록", { fromDate, toDate, count: rows.length });
    if (failure.status === undefined) refresh();
    return failure;
  }
}

/** 기간 수정 · 삭제의 기간 모양(WHALEERP-791) — 인자는 브라우저가 마음대로 보낼 수 있다 */
const validRange = (q: unknown): q is ScheduleRangeQuery =>
  !!q && typeof q === "object" && validDate((q as ScheduleRangeQuery).fromDate) && validDate((q as ScheduleRangeQuery).toDate) && validWeekdays((q as ScheduleRangeQuery).weekdays);

/** 기간 수정 · 삭제의 대상 건수 */
export async function getScheduleRangeCountAction(id: unknown, q: unknown): Promise<ActionResult<{ count: number }>> {
  if (!validId(id)) return NOT_FOUND;
  if (!validRange(q)) return BAD_RANGE;
  try {
    return { ok: true, count: await getScheduleRangeCount(id, q) };
  } catch (error) {
    return failureOf(error, "기간 건수 조회", { id });
  }
}

/** 기간 수정 — 쪼갠 근무 날 · 바꿀 수 없는 날은 skipped 로 돌려주고 나머지는 저장된다 */
export async function rangeUpdateSchedulesAction(id: unknown, q: unknown, shift: ScheduleShift): Promise<ActionResult<{ result: RangeUpdateResult }>> {
  if (!validId(id)) return NOT_FOUND;
  if (!validRange(q) || !shift || typeof shift !== "object") return BAD_RANGE;
  try {
    const result = await rangeUpdateSchedules(id, { fromDate: q.fromDate, toDate: q.toDate, weekdays: q.weekdays, startTime: shift.startTime, endTime: shift.endTime, breakMinutes: shift.breakMinutes });
    refresh();
    return { ok: true, result: { ...result, skipped: result.skipped.map((f) => ({ ...f, message: messageOf(f.code, f.message) })) } };
  } catch (error) {
    const failure = failureOf(error, "기간 수정", { id });
    if (failure.status === undefined || failure.status === 404) refresh();
    return failure;
  }
}

/** 기간 삭제 — 지운 건수 */
export async function rangeDeleteSchedulesAction(id: unknown, q: unknown): Promise<ActionResult<{ deleted: number }>> {
  if (!validId(id)) return NOT_FOUND;
  if (!validRange(q)) return BAD_RANGE;
  try {
    const deleted = await rangeDeleteSchedules(id, q);
    refresh();
    return { ok: true, deleted };
  } catch (error) {
    const failure = failureOf(error, "기간 삭제", { id });
    if (failure.status === undefined || failure.status === 404) refresh();
    return failure;
  }
}

export async function updateScheduleAction(id: unknown, body: ScheduleFields): Promise<ActionResult> {
  if (!validId(id)) return NOT_FOUND;
  try {
    await updateSchedule(id, body);
    refresh();
    return { ok: true };
  } catch (error) {
    const failure = failureOf(error, "수정", { id });
    if (failure.status === undefined || failure.status === 404) refresh();
    return failure;
  }
}

export async function deleteScheduleAction(id: unknown): Promise<ActionResult> {
  if (!validId(id)) return NOT_FOUND;
  try {
    await deleteSchedule(id);
    refresh();
    return { ok: true };
  } catch (error) {
    const failure = failureOf(error, "삭제", { id });
    if (failure.status === undefined || failure.status === 404) refresh();
    return failure;
  }
}

/** 지난 주 복사(#204) — 넣을 주의 월요일. 빈 주가 아니면 409 문장 그대로 */
export async function copyLastWeekAction(storeId: unknown, weekStart: unknown): Promise<ActionResult<{ copied: number }>> {
  if (!validId(storeId) || !validDate(weekStart)) return { ok: false, status: 400, message: "점포와 주를 다시 선택해 주세요." };
  try {
    const result = await copyLastWeek(storeId, weekStart);
    refresh();
    return { ok: true, copied: result.staff.filter((s) => s.copied.days > 0).length };
  } catch (error) {
    const failure = failureOf(error, "지난 주 복사", { storeId, weekStart });
    if (failure.status === undefined) refresh();
    return failure;
  }
}
