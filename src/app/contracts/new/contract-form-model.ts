// 근로계약서 초안 폼의 순수 로직 — 입력값 → API 본문, 주 소정근로시간, 만 19세 판정.
// 테스트: node --test src/app/contracts/new/contract-form-model.test.ts

import type { components } from "../../../lib/api-types.generated";
import type { StoreOption } from "./load-form-data";

export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type EmploymentType = "FULL_TIME" | "PART_TIME";
export type PayMonth = "CURRENT_MONTH" | "NEXT_MONTH";
export type PayMethod = "ACCOUNT" | "CASH";
export const GENDERS = ["MALE", "FEMALE"] as const;
export type Gender = (typeof GENDERS)[number];
export type ContractMethod = "ELECTRONIC" | "PAPER";

/** 시 · 분 (분은 00 · 30) */
export interface HourMinute {
  hour: string;
  minute: "00" | "30";
}
export interface TimeSpan {
  start: HourMinute;
  end: HourMinute;
}
/** 한 요일의 근무시간 · 휴게시간. 휴게 null 은 「휴게 없음」 — 하루 4시간 미만 근로는 휴게 의무가 없다(근로기준법 제54조, WHALEERP-824) */
export interface DayTimes {
  work: TimeSpan;
  rest: TimeSpan | null;
}

/**
 * 화면의 입력값. 근무시간 · 휴게시간은 고른 요일 모두에 같게 들어간다(데모 contracts-new, 2026-10-02 재영).
 * 파트타이머는 소정근로시간 표에서 요일마다 고칠 수 있다(dayTimes, 데모 확인 2026-10-15). 정직원의 요일별 시간은 근무스케줄에서 고친다.
 */
export interface ContractForm {
  name: string;
  phone: string;
  birthDate: string;
  /** 성별 — 가입 값과 본인 대조(WHALEERP-125). 처음엔 고르지 않은 상태 */
  gender: Gender | "";
  /** 외국인 여부 — 체크하지 않으면 내국인 */
  isForeigner: boolean;
  storeId: string;
  jobTitle: string;
  employmentType: EmploymentType;
  startDate: string;
  endDate: string;
  wage: string;
  days: Weekday[];
  work: TimeSpan;
  /** null 은 「휴게 없음」(DayTimes.rest) */
  rest: TimeSpan | null;
  payMonth: PayMonth;
  payDay: string;
  isHealthPensionInsured: boolean;
  isEmploymentInjuryInsured: boolean;
  workLocation: string;
  // 계약서 임금 · 근로시간 조항 (현업 요구사항, 2026-10-12 재영). 금액은 쉼표 넣은 글자, 시간은 글자 그대로.
  mealAllowance: string;
  carAllowance: string;
  childcareAllowance: string;
  baseHours: string;
  monthlyOvertimeHours: string;
  baseNightHours: string;
  annualLeaveTerms: string;
  severancePayTerms: string;
  /** 파트타이머가 표에서 고친 요일의 시간. 없는 요일은 위 근무시간 · 휴게시간(work · rest)을 쓴다. 위 시간을 바꾸면 비운다 */
  dayTimes: Partial<Record<Weekday, DayTimes>>;
  /** 관리자가 고른 주휴일. 비었거나 근무 요일이면 근무하지 않는 가장 뒤 요일로 본다(weeklyHolidayOf) */
  weeklyHoliday: Weekday | "";
  payMethod: PayMethod;
  /**
   * 화면이 채운 연차 · 퇴직금 기본 문구가 따르는 조건(주 15시간 미만인가). 새로 쓰는 계약만 두고, 다시 연 계약(이어 쓰기 · 재계약 · 수정 요청)은
   * 없다 — 저장된 문구가 화면이 채운 것인지 알 수 없어 자동으로 바꾸지 않는다(ip-code-review). 보내지 않는다
   */
  autoTerms?: { under15: boolean };
  /** 전자계약 · 종이 계약. 종이 계약은 날인본 파일과 함께 등록하면 발송 · 날인 없이 체결 완료다(CTR-23) */
  contractMethod: ContractMethod;
  /** 수습(정직원만) — 기간 1~3개월 · 임금 감액률 0~10% (노무사 확인 2026-10-14) */
  probation: boolean;
  probationMonths: "1" | "2" | "3";
  probationRate: string;
}

/** 월 근로시간 칸 — 폼 키와 api 칸 이름이 같다. 휴일근무 두 칸(baseHolidayHours · monthlyExtraHolidayHours)은 화면에서 뺐다(2026-10-13) */
export const HOUR_FIELDS = ["baseHours", "monthlyOvertimeHours", "baseNightHours"] as const;
export type HourField = (typeof HOUR_FIELDS)[number];

/** 조항 기본 문구. DB 가 아니라 작성 화면이 채우고 관리자가 고친다(2026-10-12 재영) */
// 연차유급휴가는 근로기준법 제60조다 — 전엔 「제50조(근로시간)에 의거하여 연차휴가를 제공함」으로 조항이 틀렸다(2026-12-03 통합테스트)
export const DEFAULT_ANNUAL_LEAVE_TERMS = "근로기준법 제60조에 따라 연차유급휴가를 부여함";
export const DEFAULT_SEVERANCE_PAY_TERMS = "계속근로기간 1년에 대하여 30일분의 퇴직금을 지급함";
/**
 * 의무가 없을 때의 계약서 조항 기본 문구 — 4주 평균 주 15시간 미만은 연차(근로기준법 제18조 ③) · 퇴직금(퇴직급여법 제4조 ① 단서)이 의무가 아니다.
 * 그대로 두면 주지 않아도 될 연차 · 퇴직금을 계약서로 약속하게 된다(2026-12-07 사용자 지정). 사업장 규모(5인 미만) 문구는 두지 않는다 — 계약은 늘 가산 ·
 * 연차를 주는 것으로 쓰고 가산 여부는 급여명세서에서 정하기로 했다(2026-12-08 사용자 결정)
 */
export const UNDER_15_ANNUAL_LEAVE_TERMS = "1주 소정근로시간이 15시간 미만이라 연차유급휴가를 부여하지 않음";
export const UNDER_15_SEVERANCE_PAY_TERMS = "1주 소정근로시간이 15시간 미만이라 퇴직금을 지급하지 않음";


/** POST · PUT /contracts 본문. api 의 openapi.json 에서 만든 타입을 쓴다(pnpm openapi:types). 임시저장이면 계약 칸은 비워 보낼 수 있다 */
export type CreateContractBody = components["schemas"]["CreateContractDto"];

/** 저장 응답 — 저장 뒤 상태와 초대 유형으로 시스템이 한 처리를 알린다(WHALEERP-132) */
export type SavedContract = components["schemas"]["CreatedContractResponseDto"];

/** 같은 점포 · 같은 번호의 진행 중 계약 — 대체할지 묻는 데 쓴다 */
// 이름 · 기간은 확인창에서 누구 계약인지 보이려고 api 가 싣는다(api #49) — 번호를 넘겨받은 다른 사람의 계약일 수 있다.
export type InProgressContract = { contractId: number; status: string; name: string | null; startDate: string | null; endDate: string | null };

/** 저장 서버 액션의 실패 결과. 작성 · 이어 쓰기는 임시저장이면 성공(draftSaved)도 돌아오고, 그 밖에 성공하면 액션이 그 계약 상세로 보낸다 — 근로자 정보 수정은 성공도 돌려준다(WorkerSaved, WHALEERP-681) */
export interface SaveResult {
  error: string;
  /** 로그인 만료 — useAction 이 「로그인 만료」 팝업을 띄우고 화면에 넘기지 않는다(expiredFailureOf) */
  expired?: true;
  /** 있으면 같은 점포에 진행 중 계약이 있어 저장하지 않았다 — 대체를 확인받아 다시 보낸다 */
  inProgress?: InProgressContract[];
  /**
   * 있으면 종이 계약이 같은 점포 · 같은 번호의 체결 완료 계약과 기간이 겹쳐 등록하지 않았다(api SIGNED_CONTRACT_OVERLAP, WHALEERP-156).
   * 잘못 올린 계약이면 「잘못 올린 계약 바로잡기」로 이 목록을 대체해 다시 보낸다
   */
  signedOverlap?: InProgressContract[];
  /** 저장 요청의 결과를 받지 못했다(저장 · 발송됐을 수 있음) — 같은 폼으로 다시 저장하지 못하게 막는다 */
  locked?: boolean;
  /**
   * 임시저장에 성공했다 — 목록으로 가지 않고 작성 화면에 머문다(2026-12-02 사용자 지정, 전엔 목록 + 「임시저장했습니다」 띠). 새 계약이면 화면이 이 ID 의
   * 이어 쓰기 주소로 바꿔 다음 임시저장이 같은 계약을 고친다. 성공이라 error 는 빈 글자다
   */
  draftSaved?: { contractId: number };
}

/**
 * api 409 본문에서 대체할 진행 중 계약 목록을 꺼낸다(code CONTRACT_IN_PROGRESS). 다른 409(근무 시간 겹침 ·
 * 재직 중)는 undefined — 그 문장을 그대로 보이면 된다(겹침 문장에 겹친 요일 · 시간이 들어 있다 — 형식은 api, 점포는 없다,
 * WHALEERP-744).
 */
export const inProgressOf = (body: unknown) => contractsOf(body, "CONTRACT_IN_PROGRESS");

/** api 409 본문에서 종이 계약과 기간이 겹치는 체결 완료 — 바로잡기가 대체할 목록을 꺼낸다(code SIGNED_CONTRACT_OVERLAP, WHALEERP-156) */
export const signedOverlapOf = (body: unknown) => contractsOf(body, "SIGNED_CONTRACT_OVERLAP");

function contractsOf(body: unknown, code: string): InProgressContract[] | undefined {
  const b = body as { code?: unknown; contracts?: unknown } | null;
  if (b?.code !== code || !Array.isArray(b.contracts)) return undefined;
  const text = (v: unknown) => (typeof v === "string" && v ? v : null);
  const list = b.contracts
    .filter((c): c is { contractId: number; status: string } & Record<string, unknown> => typeof c?.contractId === "number" && typeof c?.status === "string")
    .map((c) => ({ contractId: c.contractId, status: c.status, name: text(c.name), startDate: text(c.startDate), endDate: text(c.endDate) }));
  return list.length ? list : undefined;
}

/** 대체 확인창 정보 상자의 계약 기간 — 「2026-12-01 ~ 기간의 정함 없음」. 시작일이 없으면 「-」(근로계약 상세 계약 기간과 같은 글자) */
export function inProgressPeriod(c: Pick<InProgressContract, "startDate" | "endDate">): string {
  return c.startDate ? `${c.startDate} ~ ${c.endDate ?? "기간의 정함 없음"}` : "-";
}

/**
 * 대체하면 기존 계약에 일어나는 일 한 문장 — 그 계약들의 상태에 맞는 것만(2026-12-02 사용자 지정, 전엔 모든 상태를 늘어놓았다). 작성 중은 지우고,
 * 그 밖(서명 요청 전 · 직원 서명 대기 · 직원 수정 요청)은 종료한다
 */
export function replaceOutcome(list: Pick<InProgressContract, "status">[]): string {
  const drafts = list.filter((c) => c.status === "DRAFT").length;
  if (drafts === list.length) return "기존 근로계약은 삭제됩니다.";
  if (drafts === 0) return "기존 근로계약은 종료됩니다.";
  return "작성 중인 근로계약은 삭제되고, 나머지 근로계약은 종료됩니다.";
}

/** 기존 계약의 이름이 지금 입력한 이름과 다른가 — 번호를 잘못 넣었을 수 있다. 이름이 없는 계약은 보지 않는다 */
export const otherNameOf = (list: Pick<InProgressContract, "name">[], name: string): string | null =>
  list.find((c) => c.name && c.name.trim() !== name.trim())?.name ?? null;

/** 바로잡기로 다시 보낸 뒤 진행 중 목록(CONTRACT_IN_PROGRESS)으로 다시 물을 때 — 바로잡기 문구는 목록에 체결 완료가 있을 때만 */
export const stillCorrecting = (body: CreateContractBody, list: InProgressContract[]): boolean =>
  body.correctSignedContracts === true && list.some((c) => c.status === "SIGNED");

/**
 * 대체 확인을 누르면 보낼 본문 — 대체할 계약은 확인창에 보인 목록(api checkReplace 는 지금 목록과 같은 집합만 받는다), 바로잡기
 * (correctSignedContracts)는 확인창이 바로잡기 문구일 때만 싣는다. 한 곳에서 정한다 — 바로잡기 뒤 「대체」 문구로 다시 물었는데
 * 본문에 바로잡기가 남으면 확인창을 띄워 둔 사이 체결된 계약이 대체 확인만으로 종료된다(빼면 api 가 SIGNED_CONTRACT_OVERLAP 으로
 * 바로잡기를 다시 묻는다, front #135 재리뷰 · 셀프 code-review)
 */
export function replaceConfirmBody(body: CreateContractBody, list: InProgressContract[], correcting: boolean): CreateContractBody {
  const plain = { ...body, replaceContractIds: list.map((c) => c.contractId) };
  delete plain.correctSignedContracts;
  return correcting ? { ...plain, correctSignedContracts: true } : plain;
}

const span = (sh: string, eh: string): TimeSpan => ({ start: { hour: sh, minute: "00" }, end: { hour: eh, minute: "00" } });

/** 주 15시간 미만인가 — 근무 요일을 바꾸는 중간(주 0시간)은 판단하지 않는다(null). 0시간을 15시간 이상 쪽으로 세면 요일만 바꿔도 경계를 넘은 것으로 봤다(ip-code-review) */
export const underFifteenOf = (f: ContractForm): boolean | null => {
  const weekly = weeklyHours(f);
  return weekly > 0 ? weekly < 15 : null;
};
/** 그 조건에서 화면이 채우는 연차 · 퇴직금 기본 문구 */
const autoTermsOf = (under15: boolean) =>
  under15
    ? { annual: UNDER_15_ANNUAL_LEAVE_TERMS, severance: UNDER_15_SEVERANCE_PAY_TERMS }
    : { annual: DEFAULT_ANNUAL_LEAVE_TERMS, severance: DEFAULT_SEVERANCE_PAY_TERMS };

/**
 * 새로 쓰는 계약에서 근무를 고쳐 주 15시간 미만 · 이상이 바뀌면 연차휴가 · 퇴직금 기본 문구를 맞춘다 — 폼을 고칠 때마다 부른다(2026-12-07 사용자 지정).
 * 칸 문구가 화면이 그 전에 채운 문구와 같을 때만 바꾸고(관리자가 고쳐 쓴 문구 · 비운 칸은 그대로), 다시 연 계약(autoTerms 없음)은 바꾸지 않는다(ip-code-review).
 * 4대보험 체크는 사장님이 정한다 — 화면은 가입 대상인지 문구로만 알린다.
 */
export function withAutoFields(f: ContractForm): ContractForm {
  if (!f.autoTerms) return f;
  const under15 = underFifteenOf(f);
  if (under15 === null || under15 === f.autoTerms.under15) return f;
  const before = autoTermsOf(f.autoTerms.under15);
  const after = autoTermsOf(under15);
  return {
    ...f,
    autoTerms: { under15 },
    annualLeaveTerms: f.annualLeaveTerms === before.annual ? after.annual : f.annualLeaveTerms,
    severancePayTerms: f.severancePayTerms === before.severance ? after.severance : f.severancePayTerms,
  };
}

/**
 * 작성 화면에 여는 값. 정직원 월 기본시간은 읽기 전용이라(WHALEERP-804, 2026-12-07 사용자 결정 — 전엔 고칠 수 있었다) 비었거나 1 미만이면
 * 근무로 계산한 값을 채운다 — 고칠 수 없는 칸이 빈 채로 필수 검사에 걸리지 않게. 30분 단위가 아니거나 상한을 넘는 값도 계산값으로
 * 바꾼다 — 고칠 수 없는 칸의 형식 오류로 저장이 막히지 않게. 그 밖의 저장된 값은 그대로 연다 — 이름만 고치려고 연 계약의 월급이 안내
 * 없이 바뀌지 않게(2026-12-07 사용자 결정, 근무를 바꾸거나 정직원으로 바꿀 때만 다시 계산). 이어 쓰기 · 수정 요청 고치기가 이 값으로
 * 연다. 재계약은 새 계약이라 renewalFromDetail 이 계산값으로 연다.
 */
export function editableForm(f: ContractForm): ContractForm {
  const saved = hoursOf(f.baseHours);
  return saved !== null && !Number.isNaN(saved) && saved >= 1 ? f : { ...f, baseHours: baseHoursOf(f) };
}

/** 근무 요일 · 시간을 바꾼다. 정직원 월 기본시간은 바뀐 근무로 다시 계산한다(baseHoursOf, 읽기 전용 칸) */
export function withSchedule(f: ContractForm, patch: Partial<Pick<ContractForm, "days" | "work" | "rest" | "dayTimes">>): ContractForm {
  const next = { ...f, ...patch };
  return { ...next, baseHours: baseHoursOf(next) };
}

/**
 * 위 「휴게 없음」 체크를 켜고 끈다(rest: null 이면 켬). 위 휴게와 같은 휴게를 쓰던 요일만 함께 바꾸고, 파트타이머가 표에서 요일마다 따로 정한
 * 휴게와 요일별 근무시간은 그대로 둔다 — 휴게 체크 하나로 다른 요일의 저장된 휴게 · 근무시간 · 급여가 바뀌지 않게(WHALEERP-824, PR-Agent 지적).
 * 켜기 전 값을 기록해 되돌리지 않는다 — 화면을 연 때 · 템플릿 · 요일 체크와 섞이면 기록이 낡거나 덮였다(2026-12-11 사용자 결정)
 */
export function withNoRest(f: ContractForm, rest: TimeSpan | null): ContractForm {
  const followsTop = (t: DayTimes) => JSON.stringify(t.rest) === JSON.stringify(f.rest);
  const dayTimes = Object.fromEntries(Object.entries(f.dayTimes).map(([d, t]) => [d, followsTop(t) ? { ...t, rest } : t]));
  return withSchedule(f, { rest, dayTimes });
}

/**
 * 고용 형태를 바꾼다. 정직원으로 바꾸면 월 기본시간을 근무로 다시 계산한다(읽기 전용 칸). 파트타이머는 이 칸을 보내지 않으므로 그대로 둔다.
 */
export function withEmploymentType(f: ContractForm, employmentType: EmploymentType): ContractForm {
  return { ...f, employmentType, baseHours: employmentType === "FULL_TIME" ? baseHoursOf(f) : f.baseHours };
}

/** 처음 열었을 때의 값. 정직원 · 월~금 09~18 · 휴게 12~13 · 익월 10일(데모와 같다), 월 기본시간은 그 근무로 계산한 209. 주휴일은 근무로 정해진다 */
export function initialForm(storeId = ""): ContractForm {
  const f: ContractForm = {
    name: "",
    phone: "",
    birthDate: "",
    gender: "",
    isForeigner: false,
    storeId,
    jobTitle: "",
    employmentType: "FULL_TIME",
    startDate: "",
    endDate: "",
    wage: "",
    days: ["MON", "TUE", "WED", "THU", "FRI"],
    work: span("09", "18"),
    rest: span("12", "13"),
    payMonth: "NEXT_MONTH",
    payDay: "10",
    isHealthPensionInsured: false,
    isEmploymentInjuryInsured: false,
    workLocation: "",
    mealAllowance: "",
    carAllowance: "",
    childcareAllowance: "",
    baseHours: "",
    monthlyOvertimeHours: "",
    baseNightHours: "",
    annualLeaveTerms: DEFAULT_ANNUAL_LEAVE_TERMS,
    severancePayTerms: DEFAULT_SEVERANCE_PAY_TERMS,
    dayTimes: {},
    weeklyHoliday: "",
    payMethod: "ACCOUNT",
    // 새 계약은 보통 문구(부여함 · 지급함)로 시작한다 — 주 15시간 미만이 되면 withAutoFields 가 바꾼다
    autoTerms: { under15: false },
    contractMethod: "ELECTRONIC",
    probation: false,
    probationMonths: "3",
    probationRate: "10",
  };
  return { ...f, baseHours: baseHoursOf(f) };
}

/**
 * 처음 근무지 — 근무지(본사 뺀 점포)가 하나뿐이면 그 점포, 아니면 근로계약 목록에서 점포를 하나만 걸어 두고 들어왔을 때 그 점포(선택지에 있을 때만).
 * 그 점포만 보던 관리자는 대개 그 점포 계약을 쓴다 — 한 번 덜 고르게(2026-12-03 사용자 지정). 둘 다 아니면 빈칸
 */
export function initialStoreIdOf(branches: readonly { storeId: number }[], stores: readonly { storeId: number }[], listStoreId?: number): string {
  if (branches.length === 1) return String(branches[0].storeId);
  return listStoreId !== undefined && stores.some((s) => s.storeId === listStoreId) ? String(listStoreId) : "";
}

/**
 * 소속 근무지를 고른다. 근무 장소가 비었거나 앞 근무지명 그대로면 새 근무지명으로 채운다 — 관리자가 고쳐 쓴 장소는 그대로 둔다.
 * 근무지를 비우면 채워 둔 근무지명도 비운다.
 */
export function withStore(f: ContractForm, storeId: string, stores: readonly { storeId: number; name: string }[]): ContractForm {
  const nameOf = (id: string) => stores.find((s) => String(s.storeId) === id)?.name ?? "";
  const edited = f.workLocation.trim() !== "" && f.workLocation !== nameOf(f.storeId);
  return { ...f, storeId, workLocation: edited ? f.workLocation : nameOf(storeId) };
}

/**
 * 이어 쓰기 · 수정 화면의 근무지 선택지. 선택지(운영 중 · 맡은 점포, WHALEERP-722)에 지금 근무지가 없으면(이미 미운영 점포로
 * 만든 계약 등) 「선택」으로 보인다 — 지금 근무지를 뒤에 더한다. api 는 같은 근무지면 그대로 받는다(옮길 때만 운영 중 · 범위를 본다).
 * 점포 행이 없어 이름이 null 이면 더하지 않는다. 지운 · 폐점 점포는 이름이 있어 더해지고, 저장하면 api 가 404 로 알린다.
 */
export function storesWithCurrent(
  stores: readonly StoreOption[],
  current: { storeId: number; storeName: string | null; storeIsHq: boolean },
): StoreOption[] {
  if (current.storeName === null || stores.some((s) => s.storeId === current.storeId)) return [...stores];
  // 본사면 선택칸에도 「[본사] 상호」로 보이게 본사 여부를 함께 싣는다(WHALEERP-750)
  return [...stores, { storeId: current.storeId, name: current.storeName, isHq: current.storeIsHq }];
}

/** GET /contracts/:contractId. api 의 openapi.json 에서 만든 타입을 쓴다(pnpm openapi:types) */
export type ContractDetail = components["schemas"]["ContractDetailDto"];

export const toHourMinute = (hhmm: string): HourMinute => ({ hour: hhmm.slice(0, 2), minute: hhmm.slice(3, 5) === "30" ? "30" : "00" });

/** 저장된 휴게 시각을 폼 값으로. 둘 다 없으면 「휴게 없음」(null) — 처음 값 12~13 으로 채우면 없던 휴게 1시간이 생긴다(WHALEERP-824) */
export const restOf = (w: { breakStartTime?: string | null; breakEndTime?: string | null }): TimeSpan | null =>
  w.breakStartTime && w.breakEndTime ? { start: toHourMinute(w.breakStartTime), end: toHourMinute(w.breakEndTime) } : null;

/**
 * 임시저장한 계약을 폼으로 되돌린다. 위 근무시간 · 휴게시간은 첫 근무 요일의 시각을 쓰고, 파트타이머는 요일마다 저장한 시각을
 * 표의 요일별 시간(dayTimes)으로 연다. 비어 있는 칸은 처음 값(initialForm)을 둔다 — 근무시간 · 휴게 · 지급 월 · 지급 방식처럼 늘 값이 있는 칸.
 * 근무 요일이 있는데 휴게가 없으면 「휴게 없음」으로 연다. 근무 요일이 하나도 없는 임시저장만 휴게를 처음 값으로 둔다.
 */
export function fromDetail(d: ContractDetail): ContractForm {
  const base = initialForm(String(d.storeId));
  const first = d.workDays[0];
  const timesFrom = (w: ContractDetail["workDays"][number]): DayTimes => ({
    work: { start: toHourMinute(w.startTime), end: toHourMinute(w.endTime) },
    rest: restOf(w),
  });
  return {
    ...base,
    name: d.name,
    phone: formatPhone(d.phone),
    birthDate: d.birthDate ?? "",
    gender: d.gender ?? "",
    isForeigner: d.isForeigner,
    jobTitle: d.jobTitle,
    employmentType: d.employmentType,
    startDate: d.startDate ?? "",
    endDate: d.endDate ?? "",
    wage: d.wageAmount === null ? "" : d.wageAmount.toLocaleString("ko-KR"),
    days: d.workDays.map((w) => w.weekday),
    work: first ? { start: toHourMinute(first.startTime), end: toHourMinute(first.endTime) } : base.work,
    rest: first ? restOf(first) : base.rest,
    payMonth: d.payMonth ?? base.payMonth,
    payDay: d.payDay === null ? "" : String(d.payDay),
    isHealthPensionInsured: d.isHealthPensionInsured ?? false,
    isEmploymentInjuryInsured: d.isEmploymentInjuryInsured ?? false,
    workLocation: d.workLocation ?? "",
    mealAllowance: moneyText(d.mealAllowanceAmount),
    carAllowance: moneyText(d.carAllowanceAmount),
    childcareAllowance: moneyText(d.childcareAllowanceAmount),
    baseHours: hoursText(d.baseHours),
    monthlyOvertimeHours: hoursText(d.monthlyOvertimeHours),
    baseNightHours: hoursText(d.baseNightHours),
    // 임시저장에서 조항을 비워 두었으면 비운 채로 연다 — 기본 문구는 새로 쓸 때만 채운다
    annualLeaveTerms: d.annualLeaveTerms ?? "",
    severancePayTerms: d.severancePayTerms ?? "",
    dayTimes: d.employmentType === "PART_TIME" ? Object.fromEntries(d.workDays.map((w) => [w.weekday, timesFrom(w)])) : {},
    weeklyHoliday: d.weeklyHoliday ?? "",
    payMethod: d.payMethod ?? base.payMethod,
    // 다시 연 계약은 저장된 조항 문구를 자동으로 바꾸지 않는다(autoTerms 없음, ip-code-review)
    autoTerms: undefined,
    contractMethod: d.contractMethod ?? base.contractMethod,
    probation: d.probationMonths != null,
    probationMonths: d.probationMonths === 1 || d.probationMonths === 2 ? (String(d.probationMonths) as "1" | "2") : "3",
    probationRate: d.probationWageReductionRate == null ? base.probationRate : String(d.probationWageReductionRate),
  };
}

/**
 * 재계약(WHALEERP-156) 작성 화면의 처음 값 — 직전 계약 값을 채우고 기간을 새로 잡는다. 시작일은 직전 계약 종료일 다음 날인데, 그 날이
 * 오늘(한국 날짜)보다 앞이면(기간이 끝난 지 오래된 계약) 비워 관리자가 고르게 한다 — 지난 날로 시작하는 계약이 그대로 나가지 않게.
 * 종료일은 비운다. 수습은 이어 일하는 직원이라 끈다(관리자가 다시 켤 수 있다). 월 기본시간은 직전 값 대신 지금 근무로 계산한 값이다
 * — 새 계약이라 예전 값(209 고정 시절 등)을 고칠 수 없는 칸에 이어받지 않게(2026-12-07 사용자 결정). 파트타이머는 이 칸을 보내지 않는다.
 */
export function renewalFromDetail(d: ContractDetail, now = new Date()): ContractForm {
  const base = fromDetail(d);
  const today = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  const start = d.endDate ? nextDay(d.endDate) : "";
  // 직전 야간근로는 그대로 둔다 — 새 월 기본시간보다 크면 「월 야간근로(기본시간 내)는 월 기본시간보다 클 수 없습니다」가 떠서 관리자가 야간근로 칸(고칠 수
  // 있다)을 다시 본다. 말없이 비우면 야간근로수당 없이 나갈 수 있다(PR-Agent 리뷰)
  return {
    ...base,
    startDate: start && start >= today ? start : "",
    endDate: "",
    probation: false,
    baseHours: baseHoursOf(base),
  };
}

/** 재계약 시작일 안내 — api 400 과 같은 문장 */
export const renewalStartProblem = (previousStartDate: string) => `재계약 시작일은 직전 계약 시작일(${previousStartDate}) 다음 날부터입니다.`;

const nextDay = (iso: string) => {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};

/**
 * 재계약을 시작할 수 있는 계약 — 체결 완료이거나, 기간이 끝나 하루 배치가 체결 완료에서 닫은 것(api 의 SIGNED_ONCE 와 같다 — 이력
 * 체결 완료 → 종료, 시스템). 대체로 닫힌 체결 완료(관리자)는 새 계약이 이미 그 자리를 이어 재계약하지 않는다(api #152 리뷰).
 */
export function canRenew(d: Pick<ContractDetail, "status" | "histories" | "renewedBy">): boolean {
  // 이미 체결된 재계약이 이어져 있으면 다시 띄우지 않는다 — 다 쓰고 저장하면 api 가 막는다(front #135 code-review). 진행 중 재계약은
  // api 가 싣지 않는다(저장 때 대체를 묻는다). 칸이 없는 옛 api 응답(undefined)은 막지 않는다
  if (d.renewedBy != null) return false;
  return d.status === "SIGNED" || (d.status === "ENDED" && d.histories.some((h) => h.fromStatus === "SIGNED" && h.toStatus === "ENDED" && h.actor === "SYSTEM"));
}

export const moneyText = (n: number | null | undefined) => (n == null ? "" : n.toLocaleString("ko-KR"));
export const hoursText = (n: number | null | undefined) => (n == null ? "" : String(n));

export const digits = (s: string) => s.replace(/\D/g, "");

/**
 * 입력칸에 보이는 휴대전화번호. 숫자만 남기고 하이픈을 넣는다. 저장은 숫자만 보낸다.
 * 010 은 11자리라 치는 동안에도 3-4-4, 그 밖(011 · 016 …)은 10자리라 3-3-4 로 가다가 11자리가 되면 3-4-4.
 */
export function formatPhone(input: string): string {
  const d = digits(input).slice(0, 11);
  const mid = d.startsWith("010") || d.length === 11 ? 4 : 3;
  if (d.length <= 3) return d;
  if (d.length <= 3 + mid) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 3 + mid)}-${d.slice(3 + mid)}`;
}
export const hm = (t: HourMinute) => `${t.hour}:${t.minute}`;
const minutes = (t: HourMinute) => Number(t.hour) * 60 + Number(t.minute);

/** 금액 칸 상한 — api integer 칸(2,147,483,647) */
export const MAX_AMOUNT = 2147483647;

// 종이 계약 날인본 파일(CTR-23). 허용 형식은 GET /enums/AttachmentFileType 값(PDF · JPG · PNG)을 받아 쓰고, 여기에는 형식별 MIME · 확장자만 둔다 —
// 브라우저 파일 선택 창 규칙이라 코드에 둔다. api 가 내용으로 다시 판정한다.
const PAPER_FORMAT: Record<string, { mime: string; extensions: string[] }> = {
  PDF: { mime: "application/pdf", extensions: [".pdf"] },
  JPG: { mime: "image/jpeg", extensions: [".jpg", ".jpeg"] },
  PNG: { mime: "image/png", extensions: [".png"] },
};
/** 날인본 한 개의 상한 — api 첨부 저장소의 10MB */
export const PAPER_FILE_MAX_BYTES = 10 * 1024 * 1024;

/** enum 값 중 화면이 아는 형식만 — ["PDF", "JPG", "PNG"] */
export const paperFileTypesOf = (values: readonly string[]) => values.filter((v) => Object.hasOwn(PAPER_FORMAT, v));

/** 파일 선택 창의 accept — "application/pdf,.pdf,image/jpeg,.jpg,…" */
export const paperFileAccept = (types: readonly string[]) => types.flatMap((t) => [PAPER_FORMAT[t].mime, ...PAPER_FORMAT[t].extensions]).join(",");

/** 고른 날인본을 올릴 수 있는가. 문제가 없으면 null */
export function paperFileError(file: { name: string; type: string; size: number }, types: readonly string[]): string | null {
  const name = file.name.toLowerCase();
  if (!types.some((t) => file.type === PAPER_FORMAT[t].mime || PAPER_FORMAT[t].extensions.some((e) => name.endsWith(e))))
    return `${types.join(" · ")} 파일만 올릴 수 있습니다.`;
  if (file.size === 0) return "빈 파일입니다. 다른 파일을 선택해 주세요.";
  if (file.size > PAPER_FILE_MAX_BYTES) return "파일은 10MB까지 올릴 수 있습니다.";
  return null;
}

/** 입력칸에 보이는 급여액. 숫자만 남기고 세 자리마다 쉼표. 10자리까지만 받는다(그 위는 숫자가 뭉개진다) */
export function formatWage(input: string): string {
  const d = digits(input).replace(/^0+(?=\d)/, "").slice(0, 10);
  return d ? Number(d).toLocaleString("ko-KR") : "";
}

/** 근로시간 칸 글자. 숫자와 소수점 한 번만 남긴다 */
export function formatHours(input: string): string {
  const [whole, ...rest] = input.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 1)}` : whole;
}

/** 근로시간 글자를 시간으로. 비었으면 null, 0 이상 · 30분(0.5) 단위 · 9999.5 이하가 아니면 NaN */
export function hoursOf(text: string): number | null {
  if (!text.trim()) return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 && n <= 9999.5 && Number.isInteger(n * 2) ? n : NaN;
}

/** 하루 소정근로시간(시간). 종업 - 시업 - 휴게(휴게 없음은 0) */
export function dailyHours(f: Pick<ContractForm, "work" | "rest">): number {
  const rest = f.rest ? minutes(f.rest.end) - minutes(f.rest.start) : 0;
  return Math.max(0, minutes(f.work.end) - minutes(f.work.start) - rest) / 60;
}

/** 시간 계산에 쓰는 칸. 고용 형태 · 요일별 시간이 없으면 모든 요일이 위 근무시간 · 휴게시간이다 */
type Schedule = Pick<ContractForm, "days" | "work" | "rest"> & Partial<Pick<ContractForm, "employmentType" | "dayTimes">>;

/** 그 요일의 시간. 파트타이머가 표에서 고친 요일이면 그 값, 아니면 위 근무시간 · 휴게시간 */
export function timesOf(f: Omit<Schedule, "days">, d: Weekday): DayTimes {
  return (f.employmentType === "PART_TIME" && f.dayTimes?.[d]) || { work: f.work, rest: f.rest };
}

/**
 * 근무요일 중 위 근무시간 · 휴게시간과 다른 요일이 있는가 — 파트타이머가 소정근로시간 표에서 요일마다 고친 경우. 그러면 위 칸은
 * 표의 일부 요일 값일 뿐이라 근무시간 칸 아래에 알린다(2026-12-03 사용자 지정)
 */
export function hasDayDifference(f: Schedule): boolean {
  const top = JSON.stringify({ work: f.work, rest: f.rest });
  return f.days.some((d) => JSON.stringify(timesOf(f, d)) !== top);
}

/** 주 소정근로시간(시간). 근무 요일마다 종업 - 시업 - 휴게를 더한다 */
export function weeklyHours(f: Schedule): number {
  return f.days.reduce((sum, d) => sum + dailyHours(timesOf(f, d)), 0);
}

/** 월 소정근로시간(시간) — 주 시간 × 4.345. 60시간 이상이면 4대보험 가입이 원칙이다(노무사 확인 2026-10-14, 질문 6) */
export const monthlyHours = (f: Schedule) => weeklyHours(f) * WEEKS_PER_MONTH;

/** 정직원 월 기본시간에 넣는 소정근로시간 상한 — 1일 8시간 · 1주 40시간(근로기준법 제50조). 넘는 시간은 연장근로다 */
const MAX_DAILY_HOURS = 8;
const MAX_WEEKLY_HOURS = 40;

/** 주휴시간 — 주 15시간 이상이면 주 시간 ÷ 5(8시간까지), 미만이면 0(노무사 확인 2026-10-14, 질문 1) */
export const weeklyHolidayHours = (weekly: number) => (weekly >= 15 ? Math.min(8, weekly / 5) : 0);

/**
 * 정직원 주 소정근로시간 — 요일마다 8시간까지만 더하고 그 합을 40시간으로 자른다. 정직원만 쓰는 칸이라 늘 정직원 근무(위 근무 ·
 * 휴게시간, 요일별 시간표 없음)로 센다 — 파트타이머로 고친 요일별 시간이 정직원으로 바꾼 뒤 칸에 남지 않게.
 */
function regularWeeklyHours(f: Schedule): number {
  const fullTime = { ...f, employmentType: "FULL_TIME" as const };
  const daily = f.days.reduce((sum, d) => sum + Math.min(MAX_DAILY_HOURS, dailyHours(timesOf(fullTime, d))), 0);
  return Math.min(MAX_WEEKLY_HOURS, daily);
}

/**
 * 정직원 주 근무 중 하루 8시간 · 주 40시간을 넘어 월 기본시간에 넣지 않은 시간(겹치는 시간은 한 번만) — 0 이면 없음. 화면이 월 고정
 * 연장근로 칸에 넣으라고 안내한다.
 */
export const weeklyHoursOverLimit = (f: Schedule) =>
  Math.max(0, weeklyHours({ ...f, employmentType: "FULL_TIME" }) - regularWeeklyHours(f));

/**
 * 정직원 월 기본시간 — (주 소정근로시간 + 주휴시간) × 4.345 를 정수로 반올림(주 40시간이면 208.56 → 209). 읽기 전용이다
 * (2026-12-04 자동 계산 — 예전엔 209 고정, WHALEERP-804 · 2026-12-07 관리자가 고칠 수 없게). 주 소정근로시간은 하루 8시간 · 주 40시간까지만 센다(regularWeeklyHours) — 넘는 시간은
 * 월 고정 연장근로 칸 몫이라 두 번 들어가지 않게(2026-12-04 사용자 결정, 월 기본시간은 최대 209). 1 미만(근무 요일 없음)이면 비운다 —
 * 임시저장은 빈 칸을 받고, "0" 이면 1 이상 검사가 임시저장까지 막는다.
 */
export function baseHoursOf(f: Schedule): string {
  const weekly = regularWeeklyHours(f);
  const hours = Math.round((weekly + weeklyHolidayHours(weekly)) * WEEKS_PER_MONTH);
  return hours >= 1 ? String(hours) : "";
}

// 급여 계산(현업 엑셀 견본, 2026-10-13). 저장하지 않고 화면에만 보인다 — api 는 시급과 입력 칸만 받는다.
const wageOf = (f: Pick<ContractForm, "wage">) => Number(digits(f.wage)) || 0;
const wonOf = (text: string) => Number(digits(text)) || 0;

/** 정직원 급여 항목의 시급 배율 — 기본시간 1, 연장 1.5, 야간 0.5(가산분) */
export const PAY_RATES: Record<HourField, number> = {
  baseHours: 1,
  monthlyOvertimeHours: 1.5,
  baseNightHours: 0.5,
};
/** 정직원 급여. 월급여 = 급여 항목 합계 + 비과세 합계, 연봉 = 월급여 × 12. 칸이 비었거나 틀리면 그 줄은 0 원 */
export function fullTimePay(f: ContractForm) {
  const wage = wageOf(f);
  const items = HOUR_FIELDS.map((key) => {
    const hours = hoursOf(f[key]);
    return { key, amount: hours === null || Number.isNaN(hours) ? 0 : Math.round(hours * wage * PAY_RATES[key]) };
  });
  const payTotal = items.reduce((sum, i) => sum + i.amount, 0);
  const taxFree = wonOf(f.mealAllowance) + wonOf(f.carAllowance) + wonOf(f.childcareAllowance);
  const monthly = payTotal + taxFree;
  return { items, payTotal, taxFree, monthly, annual: monthly * 12 };
}

/** 월 환산 주 수(365 ÷ 7 ÷ 12) */
export const WEEKS_PER_MONTH = 4.345;

/**
 * 파트타이머 급여. 요일 소계 = 시급 × 그날 시간(원 미만 반올림), 근무 소계 = 요일 소계의 합, 주휴시간 = 주 시간 ÷ 5(주 15시간 이상, 8시간까지 —
 * 노무사 확인 2026-10-14, 질문 1), 주급 = 근무 소계 + 주휴수당, 월급여 = 주급 × 4.345. 견본의 「수당」 줄은 저장할 칸이 정해지지 않아 뺐다(2026-10-13).
 */
/**
 * 파트타이머 소정근로시간 표 합계 줄 이름 옆의 작은 계산식 — 사장님이 「왜 이 금액인지」 표만 보고는 알기 어려웠다. 금액까지 풀어 쓰면 너무 상세해
 * 무엇을 나누고 더하고 곱하는지만 쓴다(2026-12-07 사용자 지정). 주휴시간은 주 15시간 미만이면 0 이라 식을 두지 않는다.
 */
export function partTimeRowFormula(key: string, workHours: number): string | undefined {
  if (key === "holiday") return workHours >= 15 ? `주 ${Number(workHours.toFixed(2))}h ÷ 5${workHours > 40 ? " (최대 8h)" : ""}` : undefined;
  if (key === "weekly") return "기본급 + 주휴수당";
  if (key === "monthly") return "예상 주급 × 4.345주";
  return undefined;
}

export function partTimePay(f: ContractForm) {
  const wage = wageOf(f);
  const days = WEEKDAYS.map((d) => {
    const hours = f.days.includes(d) ? dailyHours(timesOf(f, d)) : null;
    return { d, hours, amount: hours === null ? null : Math.round(hours * wage) };
  });
  const workHours = weeklyHours(f);
  const workPay = days.reduce((sum, d) => sum + (d.amount ?? 0), 0);
  const holidayHours = weeklyHolidayHours(workHours);
  const holidayPay = Math.round(holidayHours * wage);
  const weekly = workPay + holidayPay;
  return { days, workHours, workPay, holidayHours, holidayPay, weekly, monthly: Math.round(weekly * WEEKS_PER_MONTH) };
}

/** 시급 옆 월급 칸. 정직원은 월급여, 파트타이머는 주급 × 4.345. 시급이 비었으면 null */
export function monthlyWage(f: ContractForm): number | null {
  if (!wageOf(f)) return null;
  return f.employmentType === "FULL_TIME" ? fullTimePay(f).monthly : partTimePay(f).monthly;
}

const FROM_SUNDAY: Weekday[] = ["SUN", "SAT", "FRI", "THU", "WED", "TUE", "MON"];

/**
 * 주휴일(노무사 확인 2026-10-14, 질문 4 — 특정 요일로 정해 계약서 휴일 조항에 적는다). 주 15시간 미만이면 null(주휴 대상 아님).
 * 15시간 이상이면 관리자가 고른 요일, 고르지 않았거나 그 요일에 근무하면 월~일 중 근무하지 않는 가장 뒤 요일.
 * 7일 모두 근무하면 둘 요일이 없다(NO_DAY_OFF, 서명 요청이 막힌다).
 */
export function weeklyHolidayOf(f: Schedule & Partial<Pick<ContractForm, "weeklyHoliday">>): Weekday | null | "NO_DAY_OFF" {
  if (weeklyHours(f) < 15) return null;
  if (f.weeklyHoliday && !f.days.includes(f.weeklyHoliday)) return f.weeklyHoliday;
  return FROM_SUNDAY.find((d) => !f.days.includes(d)) ?? "NO_DAY_OFF";
}

/**
 * 지금 최저임금 — api 공통코드 MINIMUM_WAGE · HOURLY 하나(`GET /contracts/minimum-wage`, WHALEERP-595). 계약 시작일과 상관없이
 * 이 값으로 본다. 공통코드를 쓸 수 없으면 hourlyWage 는 null, problem 이 저장 400 문장이다
 */
export type MinimumWage = components["schemas"]["MinimumWageResponseDto"];

/**
 * 지금 식대 · 자가운전보조금 월 비과세 상한 — api 공통코드 TAX_FREE_LIMIT(`GET /contracts/tax-free-limits`, WHALEERP-817).
 * 육아수당은 자녀 1명당 한도라 상한이 없다. 공통코드를 쓸 수 없으면 두 값이 null 이다
 */
export type TaxFreeLimits = components["schemas"]["TaxFreeLimitsResponseDto"];

/**
 * 비과세 칸에 넣으려는 값이 상한을 넘는가 — 넘으면 칸이 그 입력을 받지 않는다(안내 문구 없이, 2026-12-09 사용자 지정).
 * 상한을 모르면 막지 않는다(저장하면 api 가 같은 값으로 다시 본다)
 */
export const overTaxFreeLimit = (value: string, limit: number | null | undefined) =>
  limit != null && Number(digits(value)) > limit;

/**
 * 불러온 값(템플릿)이 상한을 넘는 식대 · 자가운전보조금 칸은 채우지 않고 불러오기 전 값을 둔다 — 칸이 받지 않는 값이다(WHALEERP-817).
 * 지난 명세서 불러오기와 같다
 */
export function keepWithinTaxFreeLimits(before: ContractForm, next: ContractForm, limits: TaxFreeLimits | null): ContractForm {
  const meal = overTaxFreeLimit(next.mealAllowance, limits?.mealAllowanceAmount);
  const car = overTaxFreeLimit(next.carAllowance, limits?.carAllowanceAmount);
  if (!meal && !car) return next;
  return { ...next, ...(meal && { mealAllowance: before.mealAllowance }), ...(car && { carAllowance: before.carAllowance }) };
}

/** 수습 중 시급의 하한 — 최저임금의 90%, 원 미만 올림(노무사 확인 2026-10-14, 질문 19). api 와 같다 */
export const probationWageFloor = (minimumWage: number) => Math.ceil((minimumWage * 90) / 100);

/** 「최저임금의 90%(9,288원)」 — 수습 중 시급 오류 문장이 쓴다(칸 제목 옆 설명은 금액 없이). 최저임금을 모르면 금액 없이 */
export const probationFloorLabel = (minimumWage: number | null) =>
  minimumWage ? `최저임금의 90%(${probationWageFloor(minimumWage).toLocaleString("ko-KR")}원)` : "최저임금의 90%";

/** 수습 중 시급 = 시급 × (1 − 감액률), 원 미만 반올림(api 와 같은 정수 셈). 시급이 비었거나 감액률이 틀리면 null */
export function probationWage(f: Pick<ContractForm, "wage" | "probationRate">): number | null {
  const rate = Number(f.probationRate);
  if (!wageOf(f) || !/^\d+$/.test(f.probationRate) || rate > 10) return null;
  return Math.round((wageOf(f) * (100 - rate)) / 100);
}

/** start 부터 1년이 되는 날(그날 포함) — 2026-01-01 이면 2026-12-31. api 와 같다 */
function oneYearLastDay(start: string): string {
  const d = new Date(`${start}T00:00:00.000Z`);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** 수습을 둘 수 있는 계약 기간인가 — 1년 이상이거나 기간의 정함이 없을 때. 시작일이 비었으면 아직 따지지 않는다 */
export const probationTermOk = (f: Pick<ContractForm, "startDate" | "endDate">) =>
  !f.startDate || !f.endDate || f.endDate >= oneYearLastDay(f.startDate);

export const DAY_KO: Record<Weekday, string> = { MON: "월", TUE: "화", WED: "수", THU: "목", FRI: "금", SAT: "토", SUN: "일" };

/** 근무시간 · 휴게시간 한 벌의 문제. who 는 「월요일 」처럼 요일을 앞에 붙일 때 */
function timeProblems(t: DayTimes, who = ""): { work: string[]; rest: string[] } {
  const work: string[] = [];
  const rest: string[] = [];
  if (minutes(t.work.end) <= minutes(t.work.start)) work.push(`${who}근무시간은 끝이 시작보다 뒤여야 합니다.`);
  // 휴게 없음은 보지 않는다. 0 h(시작 = 끝)로 휴게 없음을 나타내지 않고 [휴게 없음]을 체크하게 한다 — 위 칸 · 파트타이머 표 요일 모두 체크가 있다(WHALEERP-824)
  if (t.rest && minutes(t.rest.end) === minutes(t.rest.start)) rest.push(`${who}휴게가 없으면 [휴게 없음]을 체크하세요.`);
  else if (t.rest && !(minutes(t.rest.start) >= minutes(t.work.start) && minutes(t.rest.end) > minutes(t.rest.start) && minutes(t.rest.end) <= minutes(t.work.end)))
    rest.push(`${who}휴게시간은 근무시간 안이어야 합니다.`);
  return { work, rest };
}

/** on 날짜에 만 몇 살인지. 생일 당일에 한 살 는다. api ageOn 과 같다 */
export function ageOn(birth: string, on: string): number {
  const [by, bm, bd] = birth.split("-").map(Number);
  const [oy, om, od] = on.split("-").map(Number);
  return oy - by - (om < bm || (om === bm && od < bd) ? 1 : 0);
}

/** 계약 시작일 기준 만 19세 미만인지. 두 날짜가 다 있어야 판정한다 */
export const isMinor = (f: Pick<ContractForm, "birthDate" | "startDate">) =>
  Boolean(f.birthDate && f.startDate) && ageOn(f.birthDate, f.startDate) < 19;

/**
 * 오류를 보일 입력 칸 — 저장 때 찾은 유효성 오류는 그 칸 바로 아래에 보인다(WHALEERP-631, 2026-10-29 재영 공지 1번).
 * schedule 은 요일별 소정근로시간 표, hours 는 급여 항목 표(월 근로시간), allowances 는 비과세 항목 표다.
 */
export type ProblemField =
  | "name" | "phone" | "birthDate" | "gender" | "storeId" | "jobTitle" | "employmentFile" | "startDate" | "endDate"
  | "days" | "work" | "rest" | "schedule" | "wage" | "allowances" | "hours" | "weeklyHoliday" | "payDay"
  | "probationMonths" | "probationRate" | "probationWage";
export type Problem = { field: ProblemField; message: string };

/**
 * 저장 전에 화면이 먼저 막는 것을 칸과 함께. api 도 같은 것을 다시 본다. 순서는 화면 위에서 아래로다.
 * 임시저장은 직원 칸(이름 · 번호 · 직무)과 근무지만 필수이고, 비운 칸은 묻지 않되 넣은 값은 똑같이 본다.
 */
export function fieldProblems(
  f: ContractForm,
  temporary = false,
  hasEmploymentFile = false,
  previousStartDate?: string,
  minimumWage: MinimumWage | null = null,
): Problem[] {
  const out: Problem[] = [];
  const add = (field: ProblemField, message: string) => out.push({ field, message });
  const need = (field: ProblemField, empty: boolean, message: string) => {
    if (empty && !temporary) add(field, message);
  };
  if (!f.name.trim()) add("name", "이름을 입력해 주세요.");
  if (!/^[0-9]{10,11}$/.test(digits(f.phone))) add("phone", "휴대전화번호를 숫자 10~11자리로 입력해 주세요.");
  need("birthDate", !f.birthDate, "생년월일을 입력해 주세요.");
  if (isMinor(f)) add("birthDate", "만 19세 미만 직원은 등록할 수 없습니다.");
  need("gender", !f.gender, "성별을 선택해 주세요.");
  if (!f.storeId) add("storeId", "소속 근무지를 선택하세요.");
  if (!f.jobTitle.trim()) add("jobTitle", "직무를 입력해 주세요.");
  // 종이 계약 등록은 당사자가 모두 날인한 근로계약서가 있어야 한다(CTR-23). 임시저장은 파일 없이 둔다
  if (f.contractMethod === "PAPER" && !temporary && !hasEmploymentFile) add("employmentFile", "당사자가 모두 서명한 근로계약서 파일을 올려 주세요.");
  need("startDate", !f.startDate, "계약 시작일을 입력해 주세요.");
  // 재계약은 직전 계약 시작일 다음 날부터 — 그 뒤로는 직전 계약과 겹쳐도 된다(WHALEERP-156, 2026-10-26 김민식 · 재영 확인)
  if (previousStartDate && f.startDate && f.startDate <= previousStartDate) add("startDate", renewalStartProblem(previousStartDate));
  if (f.startDate && f.endDate && f.endDate < f.startDate) add("endDate", "계약 종료일은 시작일보다 앞설 수 없습니다.");
  need("days", f.days.length === 0, "근무요일을 하나 이상 선택하세요.");
  const top = timeProblems(f);
  top.work.forEach((m) => add("work", m));
  top.rest.forEach((m) => add("rest", m));
  // 파트타이머가 표에서 고친 요일은 그 요일 시간도 본다
  if (f.employmentType === "PART_TIME")
    for (const d of WEEKDAYS) {
      const t = f.dayTimes[d];
      if (!t || !f.days.includes(d)) continue;
      const day = timeProblems(t, `${DAY_KO[d]}요일 `);
      [...day.work, ...day.rest].forEach((m) => add("schedule", m));
    }
  if (digits(f.wage) ? !(Number(digits(f.wage)) > 0) : !temporary) add("wage", "시급을 입력해 주세요."); // 고용 형태와 상관없이 시급(2026-10-12 재영)
  if (Number(digits(f.wage)) > MAX_AMOUNT) add("wage", "시급은 2,147,483,647원 이하로 입력하세요.");
  if (f.employmentType === "FULL_TIME") {
    if ([f.mealAllowance, f.carAllowance, f.childcareAllowance].some((t) => Number(digits(t)) > MAX_AMOUNT))
      add("allowances", "비과세 수당은 2,147,483,647원 이하로 입력하세요.");
    if (HOUR_FIELDS.some((k) => Number.isNaN(hoursOf(f[k])))) add("hours", "월 근로시간은 0 이상, 30분(0.5시간) 단위로 입력하세요.");
    const base = hoursOf(f.baseHours), night = hoursOf(f.baseNightHours);
    // 월 기본시간은 읽기 전용 계산값이라(WHALEERP-804) 고칠 곳인 근무를 가리킨다. 근무요일 · 근무시간 · 휴게시간 오류가 이미 떴으면 겹치지 않게 뺀다
    if (f.days.length > 0 && top.work.length + top.rest.length === 0 && (base === null ? !temporary : Number(f.baseHours) < 1)) add("hours", "월 기본시간이 계산되지 않았습니다. 근무요일 · 근무시간을 확인하세요.");
    if (base !== null && night !== null && night > base) add("hours", "월 야간근로(기본시간 내)는 월 기본시간보다 클 수 없습니다.");
  }
  need("weeklyHoliday", weeklyHolidayOf(f) === "NO_DAY_OFF", "주 15시간 이상이면 근무하지 않는 요일이 있어야 주휴일을 정할 수 있습니다.");
  const payDay = Number(f.payDay);
  if (f.payDay ? !(Number.isInteger(payDay) && payDay >= 1 && payDay <= 31) : !temporary) add("payDay", "임금지급일은 1~31입니다.");
  if (f.employmentType === "FULL_TIME" && f.probation) {
    if (!probationTermOk(f)) add("probationMonths", "수습은 계약 기간이 1년 이상이거나 기간의 정함이 없을 때만 둘 수 있습니다.");
    if (!/^\d+$/.test(f.probationRate) || Number(f.probationRate) > 10) add("probationRate", "수습 임금 감액률은 0~10% 정수로 입력하세요.");
    // 지금 최저임금으로 본다(계약 시작일과 상관없이, api 와 같다). 값을 받지 못했거나 공통코드를 쓸 수 없으면(problem) 화면은
    // 막지 않고 저장 때 api 가 본다 — 화면을 연 뒤 관리자가 공통코드를 고쳐도 새로 고침 없이 저장되게(front #203 code-review)
    const pw = probationWage(f);
    const hourly = minimumWage?.hourlyWage ?? null;
    if (pw !== null && hourly && pw < probationWageFloor(hourly))
      add("probationWage", `수습 중 시급은 ${probationFloorLabel(hourly)} 이상이어야 합니다.`);
  }
  return out;
}

/**
 * 보일 칸 오류 — 저장을 누른 때 오류가 난 칸(shown)만 지금 값으로. 고쳐진 칸은 빠지고, 저장 뒤 고치다 새로 생긴 칸 오류는 다음
 * 저장 때 보인다(칠 때마다 role="alert" 가 새로 울리지 않게, front #170 code-review). 두 화면(작성 · 근로자 정보 수정)이 같이 쓴다.
 */
export function shownProblems<K extends string, V>(live: Partial<Record<K, V>>, shown: ReadonlySet<K>): Partial<Record<K, V>> {
  const out: Partial<Record<K, V>> = {};
  for (const k of shown) if (live[k] !== undefined) out[k] = live[k];
  return out;
}

/** 칸마다 오류 문장 — 화면이 칸 아래에 보인다 */
export function problemsByField(list: readonly Problem[]): Partial<Record<ProblemField, string[]>> {
  const out: Partial<Record<ProblemField, string[]>> = {};
  for (const p of list) (out[p.field] ??= []).push(p.message);
  return out;
}

/** temporary 면 임시저장으로 보낸다. 비운 칸은 보내지 않는다. 지금은 어느 쪽도 초대를 보내지 않는다(초대 발송 전) */
export function toBody(f: ContractForm, temporary = false): CreateContractBody {
  const days = WEEKDAYS.filter((d) => f.days.includes(d));
  const holiday = weeklyHolidayOf(f);
  return {
    name: f.name.trim(),
    phone: digits(f.phone),
    ...(f.birthDate ? { birthDate: f.birthDate } : {}),
    ...(f.gender ? { gender: f.gender } : {}),
    isForeigner: f.isForeigner,
    storeId: Number(f.storeId),
    jobTitle: f.jobTitle.trim(),
    employmentType: f.employmentType,
    contractMethod: f.contractMethod,
    ...(f.startDate ? { startDate: f.startDate } : {}),
    ...(f.endDate ? { endDate: f.endDate } : {}),
    ...(digits(f.wage) ? { wageAmount: Number(digits(f.wage)) } : {}),
    ...(f.workLocation.trim() ? { workLocation: f.workLocation.trim() } : {}),
    // 요일 순서는 월~일로 맞춘다(누른 순서와 상관없이)
    ...(days.length === 0
      ? {}
      : {
          workDays: days.map((weekday) => {
            const t = timesOf(f, weekday);
            return {
              weekday,
              startTime: hm(t.work.start),
              endTime: hm(t.work.end),
              // 휴게 없음은 휴게 시각을 보내지 않는다 — api 가 둘 다 없으면 휴게 없음으로 저장한다
              ...(t.rest ? { breakStartTime: hm(t.rest.start), breakEndTime: hm(t.rest.end) } : {}),
            };
          }),
        }),
    // 주 15시간 미만이면 주휴일이 없어 보내지 않는다
    ...(holiday && holiday !== "NO_DAY_OFF" ? { weeklyHoliday: holiday } : {}),
    payMonth: f.payMonth,
    ...(f.payDay ? { payDay: Number(f.payDay) } : {}),
    payMethod: f.payMethod,
    isHealthPensionInsured: f.isHealthPensionInsured,
    isEmploymentInjuryInsured: f.isEmploymentInjuryInsured,
    // 비과세 수당 · 월 근로시간은 정직원 칸이다. 파트타이머로 바꾸면 화면에서 숨기고 보내지 않는다.
    ...(f.employmentType === "FULL_TIME"
      ? {
          ...money("mealAllowanceAmount", f.mealAllowance),
          ...money("carAllowanceAmount", f.carAllowance),
          ...money("childcareAllowanceAmount", f.childcareAllowance),
          ...Object.fromEntries(HOUR_FIELDS.flatMap((k) => (hoursOf(f[k]) === null ? [] : [[k, hoursOf(f[k])]]))),
          // 수습은 정직원만(노무사 확인 2026-10-14). 기간과 감액률을 함께 보낸다
          ...(f.probation ? { probationMonths: Number(f.probationMonths), probationWageReductionRate: Number(f.probationRate) } : {}),
        }
      : {}),
    ...(f.annualLeaveTerms.trim() ? { annualLeaveTerms: f.annualLeaveTerms.trim() } : {}),
    ...(f.severancePayTerms.trim() ? { severancePayTerms: f.severancePayTerms.trim() } : {}),
    ...(temporary ? { isTemporarySave: true } : {}),
  };
}

// 수당은 0 원도 값이다(비과세 수당 없음). 비운 칸만 보내지 않는다.
const money = (key: "mealAllowanceAmount" | "carAllowanceAmount" | "childcareAllowanceAmount", text: string) =>
  digits(text) ? { [key]: Number(digits(text)) } : {};
