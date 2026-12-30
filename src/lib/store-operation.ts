// 픽업오더 매장정보(픽업오더 앱이 읽는 값) — 정기휴무 · 영업시간 · 브레이크 타임 · SNS 링크 · 점포 소개 · 편의시설의 칸 값 · 검사 · 요청 만들기.
// 정책은 okf stores.md 「픽업오더 매장정보」(2026-11-27 류제영 검토 · 2026-12-01 브레이크 평일 · 주말, spec-store S-STRINF · 1팀 확인 필요).
// api 계약(2026-12-02): POST · PUT /stores 의 introduction · businessHours · breakTimes · amenities. 서브 이미지는 따로 경로다(stores.ts).
// 영업시간의 24시간 · 익일마감(api isOpen24Hours · closesNextDay, 2026-12-10 api #358)은 화면에 따로 칸을 두지 않고 시각으로 가른다 —
// 00:00 ~ 00:00 은 24시간, 끝이 시작보다 이르면 다음 날 마감이다(2026-12-10 사용자 결정). 보낼 때 시각에서 두 칸을 채운다.
// node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { StoreAmenity, StoreDetail, StoreOperationInput, Weekday } from "./store-types.ts";

/** 묶음 이름 — 등록 · 수정 · 상세 탭이 같다(2026-12-30 사용자 지정, 전엔 「점포 운영정보」) */
export const PICKUP_INFO_TITLE = "픽업오더 매장정보";

/** 요일 — api enum Weekday. 값마다 순서를 적게 해 두어 enum 이 바뀌면 컴파일이 깨진다 */
const DAY_ORDER = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6, SUN: 7 } satisfies Record<Weekday, number>;
export const DAYS = (Object.keys(DAY_ORDER) as Weekday[]).sort((a, b) => DAY_ORDER[a] - DAY_ORDER[b]);
/** 요일 한 글자 — 공통코드 · enum 한글이 아니라 달력 글자라 코드에 둔다 */
export const DAY_LABEL: Record<Weekday, string> = { MON: "월", TUE: "화", WED: "수", THU: "목", FRI: "금", SAT: "토", SUN: "일" };
/** 브레이크 타임 묶음 — 평일(월~금) · 주말(토 · 일)(2026-12-01 사용자 결정) */
export const BREAK_GROUPS = { weekday: ["MON", "TUE", "WED", "THU", "FRI"], weekend: ["SAT", "SUN"] } as const satisfies Record<string, readonly Weekday[]>;
export type BreakGroup = keyof typeof BREAK_GROUPS;
export const BREAK_GROUP_LABEL: Record<BreakGroup, { name: string }> = {
  weekday: { name: "평일" },
  weekend: { name: "주말" },
};

/** 점포 소개 상한 — 500자, 줄바꿈 보존(api 와 같다) */
export const INTRODUCTION_MAX = 500;
/** SNS 링크 — http(s) 주소 하나(2026-12-16 류제영). 상세에서 링크로 열리므로 javascript: 같은 주소를 막는다. api 는 제어 문자도 막는다 */
const SNS_URL_PATTERN = /^https?:\/\/\S+$/i;
export const isSnsUrl = (url: string) => SNS_URL_PATTERN.test(url);
export const SNS_URL_MAX = 2048;
/** 서브 이미지 상한 — 대표 이미지와 따로 9장(api 409 「서브 이미지는 9장까지 올릴 수 있습니다.」) */
export const SUB_IMAGE_MAX = 9;

export type TimeRange = { start: string; end: string };
export type OperationForm = {
  /** 정기휴무 요일 — 그 요일은 영업시간 칸을 막고 시각 없이 저장한다(2026-12-30 사용자 지정, 전엔 표시일 뿐이라 막지 않았다). 비면 「연중무휴」 */
  holidays: Weekday[];
  /** 요일마다 영업 시작 · 끝(HH:MM, "" 는 없음). 휴무로 고른 요일의 값은 칸에만 있다 — 휴무를 풀면 되살아나고, 검사 · 저장은 `withoutHolidayHours` 로 비운다. 00:00 ~ 00:00 은 24시간, 끝 < 시작은 익일마감 */
  hours: Record<Weekday, TimeRange>;
  breaks: Record<BreakGroup, TimeRange>;
  snsUrl: string;
  introduction: string;
  /** 고른 편의시설 — 보낼 때 enum 순서로 맞춘다 */
  amenities: StoreAmenity[];
};

/** 정기휴무 · 영업시간 · 브레이크 타임 중 하나라도 입력했는가 — 모두 비었으면 상세는 「연중무휴」 대신 「-」로 보인다 */
export const hasOperationTime = ({ holidays, hours, breaks }: Pick<OperationForm, "holidays" | "hours" | "breaks">): boolean =>
  holidays.length > 0 || [...Object.values(hours), ...Object.values(breaks)].some((r) => r.start || r.end);

const emptyRange = (): TimeRange => ({ start: "", end: "" });
const emptyHours = () => Object.fromEntries(DAYS.map((d) => [d, emptyRange()])) as Record<Weekday, TimeRange>;
export const EMPTY_OPERATION_FORM: OperationForm = {
  holidays: [],
  hours: emptyHours(),
  breaks: { weekday: emptyRange(), weekend: emptyRange() },
  snsUrl: "",
  introduction: "",
  amenities: [],
};

const isDay = (v: unknown): v is Weekday => typeof v === "string" && Object.hasOwn(DAY_ORDER, v);
/** api 가 "HH:MM:SS" 로 줄 수도 있어 앞 다섯 글자만 쓴다 */
const hhmm = (v: string | null | undefined) => (v ? v.slice(0, 5) : "");

type OperationDetail = Pick<StoreDetail, "snsUrl" | "introduction" | "businessHours" | "breakTimes" | "amenities">;

/** 상세 값으로 칸을 채운다. 영업시간을 넣은 적이 없으면 빈 목록이 온다 */
export function operationFormOf(d: OperationDetail): OperationForm {
  const rows = (d.businessHours ?? []).filter((r) => isDay(r.dayOfWeek));
  const hours = emptyHours();
  // 24시간이면 시각은 null 로 온다 — 칸에는 00:00 ~ 00:00 으로 둔다(표시가 시각보다 앞선다). closesNextDay 는 읽지 않고 시각(끝 < 시작)으로 다시 가른다 — api 가 둘을 맞춰 준다
  for (const r of rows) hours[r.dayOfWeek] = r.isOpen24Hours ? { ...ALL_DAY } : { start: hhmm(r.openTime), end: hhmm(r.closeTime) };
  const breakOf = (group: BreakGroup): TimeRange => {
    const given = d.breakTimes?.[group];
    if (given) return { start: hhmm(given.startTime), end: hhmm(given.endTime) };
    // 묶음 요일 값이 서로 다르면(DB 를 직접 고친 경우) api 는 null 을 준다 — 값이 있는 첫 행을 쓴다
    const row = rows.find((r) => (BREAK_GROUPS[group] as readonly Weekday[]).includes(r.dayOfWeek) && r.breakStartTime && r.breakEndTime);
    return row ? { start: hhmm(row.breakStartTime), end: hhmm(row.breakEndTime) } : emptyRange();
  };
  return {
    holidays: DAYS.filter((day) => rows.some((r) => r.dayOfWeek === day && r.isRegularHoliday)),
    hours,
    breaks: { weekday: breakOf("weekday"), weekend: breakOf("weekend") },
    snsUrl: d.snsUrl ?? "",
    introduction: d.introduction ?? "",
    amenities: [...new Set(d.amenities ?? [])],
  };
}

/** 그 묶음(평일 · 주말) 요일이 모두 정기휴무인가 — 브레이크 칸도 막는다 */
export const isGroupClosed = (group: BreakGroup, holidays: readonly Weekday[]) => BREAK_GROUPS[group].every((day) => holidays.includes(day));
/** 정기휴무 요일의 영업시간(모두 휴무인 묶음은 브레이크도)을 비운 값 — 검사 · 저장이 쓴다. 막힌 칸의 값이 말없이 저장되거나 오류로 걸리지 않게 */
export const withoutHolidayHours = (f: OperationForm): OperationForm => ({
  ...f,
  hours: Object.fromEntries(DAYS.map((d) => [d, f.holidays.includes(d) ? emptyRange() : f.hours[d]])) as Record<Weekday, TimeRange>,
  breaks: {
    weekday: isGroupClosed("weekday", f.holidays) ? emptyRange() : f.breaks.weekday,
    weekend: isGroupClosed("weekend", f.holidays) ? emptyRange() : f.breaks.weekend,
  },
});

/** 휴무가 아닌 맨 위 요일 — [모든 요일에 적용]의 기준. 일곱 요일이 모두 휴무면 undefined */
export const firstOpenDay = (holidays: readonly Weekday[]) => DAYS.find((d) => !holidays.includes(d));
/** [모든 요일에 적용] — 휴무가 아닌 맨 위 요일의 영업 시작 · 끝을 휴무가 아닌 나머지 요일에 채운다(24시간 · 익일마감도 시각이라 함께 간다). 그 요일이 비었으면 null(화면이 안내한다) */
export function copyFirstDayHours(form: OperationForm): OperationForm | null {
  const day = firstOpenDay(form.holidays);
  const first = day && form.hours[day];
  if (!first?.start || !first.end) return null;
  return { ...form, hours: Object.fromEntries(DAYS.map((d) => [d, form.holidays.includes(d) ? form.hours[d] : { ...first }])) as Record<Weekday, TimeRange> };
}

export type OperationField = "hours" | "breakWeekday" | "breakWeekend" | "snsUrl" | "introduction";
export type OperationErrors = Partial<Record<OperationField, string>>;
export const breakFieldOf = (group: BreakGroup): OperationField => (group === "weekday" ? "breakWeekday" : "breakWeekend");

// 10분 단위 HH:MM — 가장 늦은 시각은 23:50 이다(24:00 은 없다). 하루 종일은 00:00 ~ 00:00, 자정을 넘기면 끝을 시작보다 이른 시각으로 넣는다
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
// 문구는 api 와 같다(2026-12-02 api 오류 문구 표) — 저장 전에 칸 아래에서 먼저 알린다
const TIME_MESSAGE = "시각은 10분 단위 HH:MM 입니다.";
function timeProblem(t: string): string | null {
  if (!t) return null;
  if (!TIME_PATTERN.test(t) || minutesOf(t) % 10 !== 0) return TIME_MESSAGE;
  return null;
}
/** 24시간 영업 — 00:00 ~ 00:00(2026-12-10 사용자 결정). 다른 같은 시각(09:00 ~ 09:00)은 오타일 수 있어 막는다 */
const ALL_DAY: TimeRange = { start: "00:00", end: "00:00" };
export const isAllDay = (r: TimeRange) => r.start === ALL_DAY.start && r.end === ALL_DAY.end;
/** 익일마감 — 끝이 시작보다 이르다(18:00 ~ 02:00) */
export const isNextDay = (r: TimeRange) => Boolean(r.start && r.end) && !isAllDay(r) && minutesOf(r.end) < minutesOf(r.start);
/** 영업시간 한 줄 — 함께 적거나 함께 비운다. 끝이 시작보다 이르면 다음 날 마감이고, 같으면 00:00 ~ 00:00(24시간)만 받는다 */
function hoursProblem(r: TimeRange): string | null {
  const format = timeProblem(r.start) ?? timeProblem(r.end);
  if (format) return format;
  if (Boolean(r.start) !== Boolean(r.end)) return "영업 시작 · 끝 시각은 함께 넣거나 함께 비웁니다.";
  if (r.start && !isAllDay(r) && minutesOf(r.end) === minutesOf(r.start)) return "시작과 끝이 같습니다. 24시간 영업이면 00:00 ~ 00:00 으로 입력해 주세요.";
  return null;
}
/** 시각을 다 적은 요일인지 — 줄 검사를 통과한 것만 */
const hasHours = (h: TimeRange) => !hoursProblem(h) && Boolean(h.start && h.end);
/** 줄 끝 회색 표시 — 검사를 통과한 줄만 「24시간 영업」 · 「익일마감」(형식이 틀린 18:00 ~ 02:05 에 오류와 함께 붙지 않게) */
export const hoursHint = (h: TimeRange) => (!hasHours(h) ? null : isAllDay(h) ? "24시간 영업" : isNextDay(h) ? "익일마감" : null);
/**
 * 전날 익일마감이 오늘 영업 시작보다 늦은 첫 요일의 오류 문구, 없으면 null — 일요일 다음은 월요일이다(한 주가 되풀이된다).
 * 오늘이 24시간이면 전날 영업에 이어 여는 것이라 보지 않는다. 마감 = 시작은 겹치지 않는다
 */
function overnightOverlap(hours: Record<Weekday, TimeRange>): string | null {
  for (const [i, prev] of DAYS.entries()) {
    const day = DAYS[(i + 1) % DAYS.length];
    const p = hours[prev];
    const c = hours[day];
    if (!hasHours(p) || !hasHours(c) || !isNextDay(p) || isAllDay(c)) continue;
    if (minutesOf(p.end) > minutesOf(c.start)) return `${DAY_LABEL[prev]}요일 마감(익일 ${p.end})이 ${DAY_LABEL[day]}요일 영업 시작보다 늦습니다.`;
  }
  return null;
}
/** 자정을 넘는 브레이크 — 끝이 시작보다 이르다(23:30 ~ 00:30). 23:00 ~ 00:00 처럼 자정에 끝나는 것도 여기 든다 */
const crossesMidnight = (b: TimeRange) => minutesOf(b.end) < minutesOf(b.start);
/**
 * 브레이크가 그 요일 영업시간 안인지(api breakFits 와 같다). 24시간이면 그 요일 안에서는 아무 시각이나 된다(자정을 넘는 브레이크의 다음 날 쪽은 nextDayCovers 가 본다). 익일마감은 저녁 구간(시작 ~ 자정)과
 * 자정 뒤 구간(자정 ~ 끝) 두 토막이다 — 같은 날 브레이크는 둘 중 한 토막 안에, 자정을 넘는 브레이크는 시작이 저녁 구간 · 끝이
 * 자정 뒤 구간에 들면 된다. 같은 날 마감 요일의 자정을 넘는 브레이크는 부르기 전에 막는다(2026-12-11 사용자 결정 — api 와 맞춰 받는다)
 */
function breakInside(b: TimeRange, h: TimeRange): boolean {
  if (isAllDay(h)) return true;
  const [bs, be, hs, he] = [b.start, b.end, h.start, h.end].map(minutesOf);
  if (!isNextDay(h)) return bs >= hs && be <= he;
  return crossesMidnight(b) ? bs >= hs && be <= he : bs >= hs || be <= he;
}
/** 브레이크 한 묶음의 형식 — 함께 적고 시작과 끝이 다르다. 끝 < 시작(자정 넘김)은 여기서 막지 않고 validateOperation 이 영업시간과 견줘 본다 */
function breakProblem(r: TimeRange, name: string): string | null {
  const format = timeProblem(r.start) ?? timeProblem(r.end);
  if (format) return format;
  if (Boolean(r.start) !== Boolean(r.end)) return `${name} 브레이크 타임은 시작 · 끝을 함께 입력해 주세요.`;
  if (r.start && r.start === r.end) return `${name} 브레이크 타임의 시작과 끝이 같습니다.`;
  return null;
}
/**
 * 24시간 요일의 자정을 넘는 브레이크는 끝부분이 다음 날 새벽이다 — 다음 날이 24시간이거나 00:00 에 열어 그 끝까지 영업해야 한다
 * (익일마감 요일은 자기 자정 뒤 구간이라 breakInside 가 봤다). 일요일 다음은 월요일. 끝이 00:00 이면 다음 날에 걸치지 않는다(api 와 같다)
 */
function nextDayCovers(b: TimeRange, day: Weekday, hours: Record<Weekday, TimeRange>): boolean {
  if (!isAllDay(hours[day]) || b.end === "00:00") return true;
  const next = hours[DAYS[(DAYS.indexOf(day) + 1) % DAYS.length]];
  return isAllDay(next) || (hasHours(next) && next.start === "00:00" && minutesOf(next.end) >= minutesOf(b.end));
}

/** 칸별 오류. 모두 선택 칸이라 비어 있는 것은 오류가 아니다 — api 도 같은 규칙으로 다시 본다 */
export function validateOperation(form: OperationForm): OperationErrors {
  const f = withoutHolidayHours(form);
  const errors: OperationErrors = {};
  for (const day of DAYS) {
    const problem = hoursProblem(f.hours[day]);
    if (problem) {
      errors.hours = `${DAY_LABEL[day]}요일 — ${problem}`;
      break;
    }
  }
  if (!errors.hours) {
    const overlap = overnightOverlap(f.hours);
    if (overlap) errors.hours = overlap;
  }
  for (const group of ["weekday", "weekend"] as const) {
    const key = breakFieldOf(group);
    const b = f.breaks[group];
    const name = BREAK_GROUP_LABEL[group].name;
    const problem = breakProblem(b, name);
    if (problem) {
      errors[key] = problem;
      continue;
    }
    if (!b.start) continue;
    // 그 묶음에서 영업시간이 있는 모든 요일의 영업시간 안이어야 한다. 영업시간이 있는 요일이 하나도 없으면 넣을 수 없다(api 와 같다)
    const open = BREAK_GROUPS[group].filter((day) => hasHours(f.hours[day]));
    if (!open.length) {
      errors[key] = `${name} 브레이크 타임을 넣으려면 그 요일들의 영업시간이 필요합니다.`;
      continue;
    }
    // 자정을 넘는 브레이크는 묶음의 영업 요일이 모두 익일마감 · 24시간일 때만 받는다(문구는 api 와 같다)
    if (crossesMidnight(b) && open.some((day) => !isAllDay(f.hours[day]) && !isNextDay(f.hours[day]))) {
      errors[key] = `${name} 브레이크 타임의 끝은 시작보다 뒤여야 합니다. 자정을 넘는 브레이크 타임은 익일마감 · 24시간 영업 요일에만 넣습니다.`;
      continue;
    }
    const outside = open.find((day) => !breakInside(b, f.hours[day]));
    if (outside) {
      errors[key] = `${name} 브레이크 타임은 그 요일 영업시간 안이어야 합니다(${DAY_LABEL[outside]}요일 ${hoursText(f.hours[outside])}).`;
      continue;
    }
    if (crossesMidnight(b) && open.some((day) => !nextDayCovers(b, day, f.hours))) errors[key] = `${name} 브레이크 타임의 끝(익일 ${b.end})이 다음 날 영업시간 밖입니다.`;
  }
  if (f.snsUrl.trim() && !isSnsUrl(f.snsUrl.trim())) errors.snsUrl = "http:// 또는 https://로 시작하는 링크를 입력해 주세요.";
  // 입력칸 maxLength 로 막으면 붙여 넣은 긴 주소가 말없이 잘려 깨진 링크로 저장된다 — 검사에서 알린다
  else if (f.snsUrl.trim().length > SNS_URL_MAX) errors.snsUrl = `SNS 링크는 ${SNS_URL_MAX}자까지입니다.`;
  if (f.introduction.trim().length > INTRODUCTION_MAX) errors.introduction = `점포 소개는 ${INTRODUCTION_MAX}자까지입니다.`;
  return errors;
}

/**
 * 요청에 더할 칸. 영업시간은 빈 목록이거나 일곱 요일을 함께 보낸다(api 「영업시간은 월~일 일곱 요일을 함께 보냅니다.」).
 * 정기휴무 · 영업시간 · 브레이크가 모두 비면 빈 목록이다 — 일곱 빈 줄을 보내면 api 가 고치지 않은 「영업시간」을 변경이력에 남긴다(코드 리뷰).
 * 브레이크는 평일 · 주말 두 값으로 보내고 api 가 그 묶음 요일 행에 같은 값을 넣는다. 정기휴무 요일은 시각 없이 보낸다(`withoutHolidayHours`).
 * 24시간(00:00 ~ 00:00) · 익일마감(끝 < 시작)은 시각에서 가려 isOpen24Hours · closesNextDay 로 싣는다 — 켜진 것만(생략하면 false, api 계약). 24시간이면 시각은 null 이다.
 * 편의시설은 겹치지 않게만 보낸다 — 순서는 api 가 enum 순서로 맞춘다.
 * keepHolidayHours 는 운영정보를 고치지 않는 저장(상세의 상태 변경)용 — 전에 휴무 요일에 저장한 시각을 그대로 돌려보낸다.
 * 비우면 상태만 바꿔도 시각이 지워지고, 그 시각에 기대던 브레이크가 api 400 에 걸려 상태를 바꾸지 못한다(코드 리뷰)
 */
export function toOperationInput(form: OperationForm, { keepHolidayHours = false } = {}): StoreOperationInput {
  const f = keepHolidayHours ? form : withoutHolidayHours(form);
  const range = (r: TimeRange) => (r.start && r.end ? { startTime: r.start, endTime: r.end } : null);
  const empty =
    !f.holidays.length &&
    DAYS.every((day) => !f.hours[day].start && !f.hours[day].end) &&
    (["weekday", "weekend"] as const).every((g) => !f.breaks[g].start && !f.breaks[g].end);
  return {
    snsUrl: f.snsUrl.trim() || null,
    introduction: f.introduction.trim() ? f.introduction.trim() : null,
    businessHours: empty
      ? []
      : DAYS.map((day) => {
          const h = f.hours[day];
          const allDay = isAllDay(h);
          return {
            dayOfWeek: day,
            isRegularHoliday: f.holidays.includes(day),
            openTime: (!allDay && h.start) || null,
            closeTime: (!allDay && h.end) || null,
            ...(allDay ? { isOpen24Hours: true } : {}),
            ...(isNextDay(h) ? { closesNextDay: true } : {}),
          };
        }),
    breakTimes: { weekday: range(f.breaks.weekday), weekend: range(f.breaks.weekend) },
    amenities: [...new Set(f.amenities)],
  };
}

/** 상세 「정기휴무」 — 고른 요일을 월 → 일 순서로 「토요일, 일요일」, 없으면 「연중무휴」(2026-12-30 사용자 지정) */
export const holidayText = (holidays: readonly Weekday[]) =>
  holidays.length ? DAYS.filter((d) => holidays.includes(d)).map((d) => `${DAY_LABEL[d]}요일`).join(", ") : "연중무휴";
/** 브레이크 「15:00 ~ 16:00」 · 자정을 넘으면 「23:30 ~ 익일 00:30」, 비었으면 null */
export const rangeText = (r: TimeRange) => (r.start && r.end ? `${r.start} ~ ${crossesMidnight(r) ? "익일 " : ""}${r.end}` : null);
/** 영업시간 한 요일 — 「07:30 ~ 21:00」 · 「18:00 ~ 익일 02:00」 · 「24시간 영업」, 비었으면 null(2026-12-10) */
export const hoursText = (h: TimeRange) => (isAllDay(h) ? "24시간 영업" : h.start && h.end ? `${h.start} ~ ${isNextDay(h) ? "익일 " : ""}${h.end}` : null);

/**
 * 서브 이미지를 칸대로 맞추는 계획 — api 는 올린 것을 맨 뒤에 붙이고 지우면 뒤의 것을 당긴다(순서는 따로 PUT).
 * savedIds — 저장된 fileId(순서대로), slots — 화면 칸(저장된 것은 fileId, 새 것은 key). 지우기를 먼저 해 9장이 찬 점포에서도 빼고 더할 수 있다.
 * orderAfter — 올린 새 fileId 를 받아, 순서 PUT 이 필요하면 그 목록 · 필요 없으면 null
 */
export function planSubImages(savedIds: readonly number[], slots: readonly ({ kind: "saved"; fileId: number } | { kind: "new"; key: string })[]) {
  const kept = new Set(slots.flatMap((s) => (s.kind === "saved" ? [s.fileId] : [])));
  const removed = savedIds.filter((id) => !kept.has(id));
  const added = slots.flatMap((s) => (s.kind === "new" ? [s.key] : []));
  const changed = removed.length > 0 || added.length > 0 || slots.map((s) => (s.kind === "saved" ? s.fileId : 0)).join() !== savedIds.join();
  const orderAfter = (newIds: ReadonlyMap<string, number>): number[] | null => {
    const order = slots.map((s) => (s.kind === "saved" ? s.fileId : (newIds.get(s.key) as number)));
    const current = [...savedIds.filter((id) => kept.has(id)), ...added.map((key) => newIds.get(key) as number)];
    return order.join() === current.join() ? null : order;
  };
  return { changed, removed, added, orderAfter };
}
