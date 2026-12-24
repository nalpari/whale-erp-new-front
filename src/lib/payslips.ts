// 급여명세서 목록 · 상세의 타입과 조회 조건 · 달 · 합계. 응답 타입은 whale-erp-api openapi 에서 생성한 것을 그대로 쓴다.
// api 를 부르는 함수는 payslips-api.ts 에 있다 — 이 파일은 next/* 를 읽지 않아 node --test 가 바로 읽는다.
// node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { components, operations } from "./api-types.generated.ts";
import type { Scope } from "./browser-storage.ts";
import { pickedStoreIdsOf } from "./staff-members.ts";

type Schemas = components["schemas"];

export type PayslipStatus = Schemas["PayslipStatus"];
/** GET /enums 이름도 PayslipReviewReason 이다(Prisma 이름은 모델과 겹쳐 PayslipReviewReasonValue). */
export type PayslipReviewReasonValue = Schemas["PayslipReviewReason"];

/**
 * 목록 한 줄(GET /payslips). isMasked 면 근무지 · 급여 기간 밖의 칸은 모두 null 이다 — payslipId 도 null 이라 상세로 가지 못한다
 * (본사 제공 동의 없는 가맹 점포 직원, ATT-30). isAttendanceConfirmed 는 출퇴근 누락 사유가 없거나 모두 확인됐는가다.
 */
export type PayslipListItem = Schemas["PayslipListItemDto"];
/** total 은 모든 필터를 건 건수, statusCounts 는 상태 필터와 상관없이 점포 · 직원명 필터만 건 그 달 건수다(직원명으로 거르면 가린 줄은 뺀다). reviewPendingCount 는 그 달 · 고른 점포(직원명이면 그 이름)의 검토 대기 수다 — 가린 줄은 세지 않는다(ATT-30 v218). */
export type PayslipListResponse = Schemas["PayslipListResponseDto"];
/** 점포 · 달 급여 요약(GET /payslips/summary) — 네 상태 모두, 본사 역할은 본사 제공 동의한 가맹 직원만 센다(api 가 거른다, ATT-30). 점포 하나 화면의 직원 급여 카드가 쓴다 */
export type PayslipSummary = Schemas["PayslipSummaryResponseDto"];
/** 명세서 상세(GET /payslips/:id). 가려지는 명세서는 404 라 늘 직원 이름이 있다. */
export type PayslipDetail = Schemas["PayslipDetailResponseDto"];
/** 명세서 금액 한 줄. 금액은 adjustedAmount ?? calculatedAmount, 아직 넣지 않았으면 isEntered = false. */
export type PayslipItem = Schemas["PayslipItemDto"];
export type PayslipReviewReason = Schemas["PayslipReviewReasonDto"];
/**
 * 일자별 근무 내역(WHALEERP-794, S-DOVWAR) — 파트타이머 명세서에 저장된 주 줄이 있을 때만 상세에 있다(정직원 · 미계산 · 옛 명세서는 null).
 * 소계 · 주휴 시간 · 급여 소계 · 안내 여부는 api 가 셈해 준다 — 화면은 더하거나 곱하지 않는다.
 */
export type PayslipWorkBreakdown = Schemas["PayslipWorkBreakdownDto"];
export type PayslipWorkWeek = Schemas["PayslipWorkWeekDto"];
export type PayslipWorkDay = Schemas["PayslipWorkDayDto"];

/** 작성 대상(GET /payslips/candidates). contractId 가 null 이면 유효한 근로계약이 없어, payslipId 가 있으면 이미 있어 만들 수 없다. */
export type PayslipCandidates = Schemas["PayslipCandidatesResponseDto"];
export type PayslipCandidate = Schemas["PayslipCandidateDto"];
/** 직원 한 명 작성(POST /payslips) 결과 — payslipId 는 기간이 가장 앞선 장, payslipIds 는 만든 장 모두(기간 순, WHALEERP-821). */
export type PayslipCreated = Schemas["PayslipCreatedDto"];
/** 일괄 작성(POST /payslips/bulk) 결과 — 만든 것과 건너뛴 것(EXISTS 이미 있음 · NO_CONTRACT 계약 없음). */
export type PayslipBulkResult = Schemas["PayslipBulkCreateResponseDto"];
/** 「항목 추가」로 붙일 수 있는 추가 공제(GET /payslips/additional-items). */
export type PayslipAdditionalItem = Schemas["PayslipAdditionalItemDto"];
/** 「상여 추가」로 붙일 수 있는 상여 종류(GET /payslips/:id/bonus-types) — 명세서 BP 의 사용 중인 BONUS_TYPE 과 상여 급여 항목 id(WHALEERP-796). */
export type PayslipBonusTypes = Schemas["PayslipBonusTypesResponseDto"];
export type PayslipBonusType = Schemas["PayslipBonusTypeDto"];
/** 지난 명세서 값(GET /payslips/:id/previous-values). 없으면 null. */
export type PayslipPrevious = Schemas["PayslipPreviousDto"];
/** 일괄 발송 결과(POST /payslips/send) — 보낸 것과 실패한 것(이유 · 문장). 가린 명세서는 이름 없이 MASKED. */
export type PayslipSendResult = Schemas["PayslipSendResultDto"];
/** 임시저장 본문(PUT /payslips/:id). */
export type SavePayslipBody = Schemas["SavePayslipDto"];
/** 작성 대상의 만들 장 하나(GET /payslips/candidates segments) — 고용 형태가 바뀐 달은 구간마다 한 장이다(WHALEERP-821, PAY-25). */
export type PayslipSegment = Schemas["PayslipSegmentDto"];
/** 같은 달 다른 장(GET /payslips/:id siblings) — 나눈 장이면 자기 포함 기간 순, 아니면 []. */
export type PayslipSibling = Schemas["PayslipSiblingDto"];
/** 같은 달 장들의 합계(GET /payslips/:id splitTotals) — 나눈 장이면 siblings 합계, 아니면 null. */
export type PayslipSplitTotals = Schemas["PayslipSplitTotalsDto"];
/** [합계로 나눠 넣기] 정보(GET /payslips/:id deductionSplit) — 나눈 장이면 나눌 수 있는 항목 · 어긋남, 아니면 null. */
export type PayslipDeductionSplit = Schemas["PayslipDeductionSplitDto"];
/** 나눠 넣을 수 있는 항목 하나(deductionSplit.items). */
export type PayslipSplitItem = Schemas["PayslipSplitItemDto"];
/** [합계로 나눠 넣기] 본문 · 결과(POST /payslips/:id/split-deductions 생성 오퍼레이션) — 나누기 셈은 api 한 곳에서만 한다. 화면은 dryRun 결과를 보인다. */
type SplitDeductionsOperation = operations["PayslipsController_splitDeductions"];
export type SplitPayslipDeductionsBody = SplitDeductionsOperation["requestBody"]["content"]["application/json"];
export type SplitPayslipDeductionsResponse = SplitDeductionsOperation["responses"][200]["content"]["application/json"];

export const PAYSLIP_STATUSES: readonly PayslipStatus[] = ["DRAFTING", "REVIEWING", "CONFIRMED", "SENT"];

// ── 조회 조건 ──

export const PAGE_SIZES = [20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export interface PayslipListQuery {
  /** 급여 월 YYYY-MM */
  month: string;
  /**
   * 점포 조건은 직원 목록(StaffListQuery)과 같은 짝이다(상단 점포 범위 ↔ 목록 점포 필터): 목록에서 고른 점포(storeIds — 주소 storeIds=3,7),
   * 목록에서 비운 「전체」(storesCleared — 주소 storeIds=), 헤더 범위(scope — 주소 scope=ALL · DIRECT · FRANCHISE · STORE:12). 셋 다 없으면
   * 정해지지 않은 것이라 필터가 헤더 범위로 채운다.
   */
  storeIds: number[];
  storesCleared: boolean;
  scope: Scope | null;
  /** 직원명 검색어. 주면 본사 역할에게 가린 줄은 api 가 목록 · 상태 건수에서 뺀다 */
  staffName: string;
  statuses: PayslipStatus[];
  /**
   * 「분류 · 검토 대기만」 — 확인하지 않은 검토 사유가 남았거나 금액 미입력인 작성 중 · 검토 중 명세서만(금액 미입력은 api 가 공제 칸 ·
   * 종류 있는 상여 줄로 판정, WHALEERP-234 · 796 · 운영 정책 PAY-06). 검토 대기는 상태가 아니라 분류다
   */
  reviewPending: boolean;
  page: number;
  pageSize: PageSize;
}

/**
 * 목록 · 일괄 발송의 점포 조건 — 직원 목록(staffListApiSearch)과 같다. 고른 점포 · 점포 하나 범위면 storeIds, 직영 · 가맹 범위면 점포를 풀지
 * 않고 storeTypes(그 유형의 폐점 점포는 api 가 뺀다). 범위 「전체」 · 비운 「전체」 · 정해지지 않음은 조건 없음(업무 범위 전체).
 */
export function payslipStoreCondition(query: Pick<PayslipListQuery, "storeIds" | "storesCleared" | "scope">): { storeIds?: number[]; storeTypes?: ("DIRECT" | "FRANCHISE")[] } {
  if (query.storesCleared) return {};
  const storeIds = pickedStoreIdsOf(query);
  if (storeIds.length) return { storeIds };
  if (query.scope?.type === "DIRECT" || query.scope?.type === "FRANCHISE") return { storeTypes: [query.scope.type] };
  return {};
}

/**
 * GET /payslips 쿼리. 상태를 모두 골랐으면 status 를 뺀다(전체). 하나도 고르지 않았을 때도 빼고 부른다 — api 는 빈 값을 400 으로 막는다.
 * 그때 줄은 버리고 상태 건수만 쓴다(payslips-api.ts getPayslips). 점포 조건은 payslipStoreCondition.
 */
export function payslipListApiSearch(query: PayslipListQuery): string {
  const params = new URLSearchParams({ month: query.month });
  if (query.statuses.length > 0 && query.statuses.length !== PAYSLIP_STATUSES.length)
    params.set("status", PAYSLIP_STATUSES.filter((s) => query.statuses.includes(s)).join(","));
  const { storeIds, storeTypes } = payslipStoreCondition(query);
  if (storeIds) params.set("storeIds", storeIds.join(","));
  if (storeTypes) params.set("storeTypes", storeTypes.join(","));
  if (query.staffName) params.set("staffName", query.staffName);
  if (query.reviewPending) params.set("reviewPending", "true");
  params.set("page", String(query.page));
  params.set("pageSize", String(query.pageSize));
  return params.toString();
}

// ── 달 ──

/** today(YYYY-MM-DD)의 지난달 YYYY-MM. 급여명세서는 지난달 근무로 이번 달에 만든다 — 목록이 처음 여는 달이다. */
export function previousMonth(today: string): string {
  return shiftMonth(today.slice(0, 7), -1);
}

/** YYYY-MM 에서 n 달 뒤(음수면 앞). */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** 「2026년 8월」 */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}년 ${m}월`;
}

// ── 금액 ──

/** 「2,840,000」 */
export const formatAmount = (n: number) => n.toLocaleString("ko-KR");

/**
 * 입력칸 글자 → 원. 쉼표 · 공백을 지우고 숫자만이면 그 값, 비었으면 null(아직 넣지 않음), 그 밖은 NaN. negative 면 맨 앞 「-」 하나를
 * 받는다 — 정산 추가 공제 칸만(parseItemAmount, WHALEERP-826). 다른 칸의 「-」는 지금처럼 NaN
 */
export function parseAmount(text: string, negative = false): number | null {
  const digits = text.replace(/[,\s]/g, "");
  if (digits === "") return null;
  if (!(negative ? /^-?\d+$/ : /^\d+$/).test(digits)) return NaN;
  // 아주 긴 숫자는 Infinity — JSON 에서 null 이 되어 바뀜 스냅샷이 빈 칸과 같아지므로 잘못된 입력으로 본다(PR #336 재검사)
  const amount = Number(digits);
  // 「-0」은 0 — -0 은 0 과 같게 셈하지만 글자로 「-0」이 된다
  return Number.isFinite(amount) ? amount || 0 : NaN;
}

/**
 * 마이너스(돌려받는 환급분)를 받는 추가 공제 — 정산 7개만. 음수는 공제액계에 그대로 더하고, 공제액계가 0원보다 작으면 저장하지 않는다(api 400
 * NEGATIVE_DEDUCTION_TOTAL). 장기요양보험산정 · 퇴사자유보금 · 스톡옵션은 0 이상만(WHALEERP-826, S-LXEEFW · api REFUNDABLE_ITEM_CODES)
 */
export const REFUNDABLE_ITEM_CODES: ReadonlySet<string> = new Set([
  "YEAR_END_SETTLEMENT",
  "YEAR_END_INCOME_TAX",
  "YEAR_END_LOCAL_TAX",
  "HEALTH_INSURANCE_SETTLEMENT",
  "LONG_TERM_CARE_SETTLEMENT",
  "EMPLOYMENT_INSURANCE_SETTLEMENT",
  "NATIONAL_PENSION_SETTLEMENT",
]);
export const isRefundable = (item: Pick<PayslipItem, "itemCode">) => REFUNDABLE_ITEM_CODES.has(item.itemCode);

/** 줄의 입력칸 글자 → 원 — 정산 추가 공제 칸만 마이너스를 받는다(parseAmount) */
export const parseItemAmount = (item: Pick<PayslipItem, "itemCode">, text: string) => parseAmount(text, isRefundable(item));

/** 공제액계가 0원보다 작을 때 — api 400 NEGATIVE_DEDUCTION_TOTAL 과 같은 글자(WHALEERP-826) */
export const NEGATIVE_DEDUCTION_TOTAL_MESSAGE = "공제액계는 0원보다 작을 수 없습니다.";

/** 줄의 금액. 넣지 않았으면 null — 0 과 다르다(금액 미입력). */
export function itemAmount(item: Pick<PayslipItem, "adjustedAmount" | "calculatedAmount" | "isEntered">): number | null {
  if (!item.isEntered) return null;
  return item.adjustedAmount ?? item.calculatedAmount ?? 0;
}

/** 3.3% 원천징수를 켜면 소득세 · 지방소득세가 빠진다 — 3.3% 가 사업소득세 3% + 지방소득세 0.3% 라서다(okf/staff.md, PAY-03). */
const REPLACED_BY_WITHHOLDING = new Set(["INCOME_TAX", "LOCAL_INCOME_TAX"]);

/** 건강보험 · 국민연금 가입이면 보이는 기본 공제 — 장기요양보험은 건강보험료에 붙어 같이 간다(WHALEERP-756) */
const HEALTH_PENSION_ITEM_CODES = new Set(["NATIONAL_PENSION", "HEALTH_INSURANCE", "LONG_TERM_CARE_INSURANCE"]);
/** 고용보험 · 산재보험 가입이면 보이는 기본 공제 — 산재보험은 사업주만 내 명세서 줄이 없다(WHALEERP-756) */
const EMPLOYMENT_INJURY_ITEM_CODES = new Set(["EMPLOYMENT_INSURANCE"]);

/**
 * 명세서의 4대보험 가입 여부 — api 가 급여 기간에 효력이 있던 근로계약 중 하나라도 체크했으면 true 로 준다(GET /payslips/:id,
 * WHALEERP-756).
 */
export type PayslipInsurance = Pick<PayslipDetail, "isHealthPensionInsured" | "isEmploymentInjuryInsured">;

/**
 * 이 명세서에 보이는 줄. 지급 · 추가 공제는 있는 줄 그대로, 원천징수 둘은 3.3% 를 켰을 때만(그때 소득세 · 지방소득세는 뺀다).
 * 4대보험은 근로계약에서 가입했으면 보인다 — 건강보험 · 국민연금이면 국민연금 · 건강보험 · 장기요양보험, 고용보험 · 산재보험이면 고용보험
 * (WHALEERP-756, 2026-11-20 김지영). 미가입이면 저장된 금액이 비었거나(미입력) 0 원일 때만 숨는다 — 예전에 채워 확정한 0 아닌 금액이
 * 줄 없이 합계에만 남지 않게(2026-11-24 사용자 결정). 금액은 저장된 값(`itemAmount` — api 가 준 줄)이라 입력 중에 칸을 지워도 줄이
 * 사라지지 않고, 0 으로 저장하면 다음 화면에서 숨는다. 원천징수 스위치는 파트타이머에게만 있어 정직원은 소득세 · 지방소득세가 늘 보인다.
 * api(payslip-shared.ts isItemCodeShown) · 직원 앱(payslip-rules.ts)과 같은 규칙이다.
 */
export function isItemShown(
  item: Pick<PayslipItem, "itemCategory" | "itemCode" | "isEntered" | "adjustedAmount" | "calculatedAmount">,
  isWithholdingApplied: boolean,
  insurance: PayslipInsurance,
): boolean {
  if (item.itemCategory === "WITHHOLDING") return isWithholdingApplied;
  if (item.itemCategory !== "BASIC") return true;
  if (REPLACED_BY_WITHHOLDING.has(item.itemCode)) return !isWithholdingApplied;
  const amount = itemAmount(item);
  const filled = amount !== null && amount !== 0;
  // 가입 여부 칸이 없는 응답(api 를 앞 버전으로 되돌린 경우)은 숨기지 않는다 — 명시적으로 false 일 때만 미가입(PR pr-agent)
  if (HEALTH_PENSION_ITEM_CODES.has(item.itemCode)) return insurance.isHealthPensionInsured !== false || filled;
  if (EMPLOYMENT_INJURY_ITEM_CODES.has(item.itemCode)) return insurance.isEmploymentInjuryInsured !== false || filled;
  return true;
}

/**
 * 3.3% 스위치를 잠그는가 — 파트타이머 명세서인데 그 장 기간 근로계약이 4대보험(건강 · 국민연금 또는 고용 · 산재)에 가입했다. 근로소득이라 3.3%
 * (사업소득)를 켤 수 없다(WHALEERP-821, PAY-03). api 도 켠 저장을 400 · 확정을 422 WITHHOLDING_NOT_ALLOWED 로 막는다. 정직원은 스위치가 없다.
 */
export const isWithholdingLocked = (payslip: Pick<PayslipDetail, "employmentType"> & PayslipInsurance) =>
  payslip.employmentType === "PART_TIME" && (payslip.isHealthPensionInsured || payslip.isEmploymentInjuryInsured);

/** 3.3% 를 켤 수 없는 장의 안내(WHALEERP-821) — 잠긴 스위치 아래, 켜진 채 남은 옛 명세서도 같은 문장 */
export const WITHHOLDING_LOCKED_TEXT = "4대보험 가입 근로계약이라 근로소득으로 공제합니다(3.3% 원천징수를 적용할 수 없습니다).";
/**
 * needsSplit 의 위쪽 띠 — 장 기간에 고용 형태가 섞였거나(나눈다) 유일한 구간의 형태가 장 형태와 달라(형태를 맞춘다, api 결정 14) 확정할 수 없다.
 * 다시 계산이 어느 쪽인지 정하므로 두 경우를 한 문장으로 말한다(2026-12-11 사용자 결정)
 */
export const NEEDS_SPLIT_TEXT = "근로계약과 고용 형태가 맞지 않아 확정할 수 없습니다. [출퇴근으로 다시 계산]으로 계약에 맞춰 주세요(고용 형태가 바뀐 달이면 명세서를 나눕니다).";
/** needsSplit 일 때 요약 띠 「상태」 칸의 [확정] 막힘 안내 — 위 띠와 같은 뜻의 짧은 글자. 확정을 누르면 api 422 PAYSLIP_NEEDS_SPLIT 문장이 따로 온다 */
export const NEEDS_SPLIT_CONFIRM_TEXT = "근로계약과 고용 형태가 맞지 않습니다. [출퇴근으로 다시 계산]으로 맞춘 뒤 확정해 주세요.";
/** needsSplit 장의 다시 계산 확인 창 문장 */
export const NEEDS_SPLIT_RECALC_TEXT = "계약에 맞춰 다시 계산합니다. 고용 형태가 바뀐 달이면 명세서를 나눕니다.";

/**
 * 다시 계산 성공 토스트 — 같은 달 장 수(siblings 길이, 나누지 않은 장은 0)가 전보다 늘었으면 나눈 것, 늘지 않았는데 needsSplit 이었으면 형태만
 * 계약에 맞춘 것(api 결정 14), needsSplit 이 아니던 장은 지금처럼(2026-12-11 사용자 결정)
 */
export function recalcToastText(wasNeedsSplit: boolean, siblingsBefore: number, siblingsAfter: number): string {
  if (siblingsAfter > siblingsBefore) return "고용 형태별로 명세서를 나눴습니다.";
  return wasNeedsSplit ? "근로계약에 맞게 다시 계산했습니다." : "출퇴근으로 다시 계산했습니다.";
}

/**
 * [확정]을 끄는 까닭 — 저장된 값 기준. 나누지 않은 섞인 명세서(needsSplit, 422 PAYSLIP_NEEDS_SPLIT)면 "needsSplit", 3.3% 를 켤 수 없는 장인데 켜진 채
 * 저장돼 있으면(옛 명세서, 422 WITHHOLDING_NOT_ALLOWED) "withholding", 아니면 null. 확정 가능일 · 금액 미입력은 따로 본다.
 */
export function confirmBlockOf(
  payslip: Pick<PayslipDetail, "employmentType" | "needsSplit" | "isWithholdingApplied"> & PayslipInsurance,
): "needsSplit" | "withholding" | null {
  if (payslip.needsSplit) return "needsSplit";
  if (payslip.isWithholdingApplied && isWithholdingLocked(payslip)) return "withholding";
  return null;
}

// ── 고용 형태가 바뀐 달의 나눈 장(WHALEERP-821) ──

/** 「12/1」 — 앞 0 없이 */
const monthDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** 장 기간 「12/1 ~ 12/6」 */
export const segmentPeriodText = (start: string, end: string) => `${monthDay(start)} ~ ${monthDay(end)}`;

/**
 * 나눈 장 이름 「12월 · 파트타이머(12/1 ~ 12/6)」 — 메일 · PDF(api) · 직원 앱과 같은 글자다. 월 · 일은 0 을 채우지 않는다. 형태 한글은 화면이
 * GET /enums EmploymentType 으로 받아 넘긴다(정직원 · 파트타이머).
 */
export function splitLabel(start: string, end: string, employmentTypeLabel: string): string {
  return `${Number(start.slice(5, 7))}월 · ${employmentTypeLabel}(${segmentPeriodText(start, end)})`;
}

/** 작성 팝업에서 만들 장 — 「파트타이머 12/1 ~ 12/6 · 정직원 12/7 ~ 12/31, 2장」. 한 장이면 null(지금처럼 계약 유형만). */
export function segmentsText(segments: readonly PayslipSegment[], labelOf: (employmentType: PayslipSegment["employmentType"]) => string): string | null {
  if (segments.length < 2) return null;
  return `${segments.map((s) => `${labelOf(s.employmentType)} ${segmentPeriodText(s.periodStartDate, s.periodEndDate)}`).join(" · ")}, ${segments.length}장`;
}

/**
 * 공제 묶음 위 비율 안내 — 「이 달 공제는 장들의 과세 지급액 합계로 정해 비율로 나눕니다 · 이 장 1,000,000원 / 합계 3,000,000원(33.3%)」.
 * 합계가 0 이면 비율을 붙이지 않는다.
 */
export function splitShareText(taxable: number, total: number): string {
  const ratio = total > 0 ? `(${((taxable / total) * 100).toFixed(1)}%)` : "";
  return `이 달 공제는 장들의 과세 지급액 합계로 정해 비율로 나눕니다 · 이 장 ${formatAmount(taxable)}원 / 합계 ${formatAmount(total)}원${ratio}`;
}

/** 같은 달 묶음에 확정 · 발송한 장이 있는가 — 있으면 [합계로 나눠 넣기]를 끈다(api 409 SPLIT_SHEET_NOT_EDITABLE) */
export const hasLockedSibling = (siblings: readonly Pick<PayslipSibling, "status">[]) =>
  siblings.some((s) => s.status !== "DRAFTING" && s.status !== "REVIEWING");

/**
 * [발송] 확인 창의 「같은 달 N장을 함께 보냅니다.」 — api 상세 sendTogetherCount(결정 기록 18, 발송과 같은 판정)가 2 이상일 때만, 아니면 null.
 * 화면은 siblings 상태로 세지 않는다(모두 보낸 뒤 확정 취소 → 다시 확정하면 그 장만 간다).
 */
export const sendTogetherText = (sendTogetherCount: number): string | null =>
  sendTogetherCount >= 2 ? `같은 달 ${sendTogetherCount}장을 함께 보냅니다.` : null;

/**
 * 3.3% 스위치를 끄는가 — 고칠 수 없으면 늘 끈다. 4대보험 가입 근로계약이라 잠긴 장(isWithholdingLocked)은 꺼져 있으면 끄고(켤 수 없음), 켜진 채 남은
 * 옛 명세서는 끌 수 있게 둔다(끄기만, WHALEERP-821). checked 는 스위치의 지금 값이다.
 */
export const withholdingToggleDisabled = (editable: boolean, locked: boolean, checked: boolean) => !editable || (locked && !checked);

/**
 * [합계로 나눠 넣기] 창 입력 → 보낼 totals 와 잘못 친 칸 이름(WHALEERP-821). 항목 순서는 deductionSplit.items 순서, 빈 칸은 보내지 않고(그 항목 칸은 그대로),
 * 숫자가 아닌 칸은 totals 에서 빼고 이름을 invalid 에 모은다. 「0」은 0원으로 보낸다(모든 참여 장에 0). texts 는 payslipItemMasterId → 칸 글자.
 */
export function splitTotalsOf(
  items: readonly Pick<PayslipSplitItem, "payslipItemMasterId" | "itemName">[],
  texts: ReadonlyMap<number, string>,
): { totals: { payslipItemMasterId: number; amount: number }[]; invalid: string[] } {
  const totals: { payslipItemMasterId: number; amount: number }[] = [];
  const invalid: string[] = [];
  for (const item of items) {
    const amount = parseAmount(texts.get(item.payslipItemMasterId) ?? "");
    if (amount === null) continue;
    if (Number.isNaN(amount)) invalid.push(item.itemName);
    else totals.push({ payslipItemMasterId: item.payslipItemMasterId, amount });
  }
  return { totals, invalid };
}

type SplitTotalInput = { payslipItemMasterId: number; amount: number };
type SplitSheetInput = { payslipId: number; updatedAt: string };

/**
 * 미리 보기를 받은 입력의 열쇠 — 합계(totals)와 같은 달 장 목록(sheets 의 payslipId · updatedAt)을 함께 담는다. 둘 다 지금과 같아야 미리 본 결과를
 * 보이고 [넣기]를 연다 — 미리 본 뒤 다른 장이 저장되거나 장이 늘면(상세를 다시 받음) 다시 미리 봐야 한다.
 */
export const splitPreviewKey = (totals: readonly SplitTotalInput[], sheets: readonly SplitSheetInput[]) =>
  JSON.stringify({ totals, sheets: sheets.map((s) => [s.payslipId, s.updatedAt]) });

/** 미리 본 값이 지금 입력 · 장 목록과 같은가 — 미리 보기 뒤 한 칸이라도 바꾸거나 장이 바뀌면 다시 미리 봐야 한다 */
export const isSplitPreviewCurrent = (previewKey: string | null, totals: readonly SplitTotalInput[], sheets: readonly SplitSheetInput[]) =>
  previewKey !== null && previewKey === splitPreviewKey(totals, sheets);

/**
 * [합계로 나눠 넣기] 실패 가운데 같은 달 장이 그사이 바뀐 것 — 한 장이라도 updatedAt 이 다름(409 PAYSLIP_STALE) · 같은 달 장 목록이 바뀜(409
 * SPLIT_SHEETS_MISMATCH). 다시 불러와 미리 보기를 새로 하면 풀린다(WHALEERP-829). 확정 · 발송한 장이 생긴 409 SPLIT_SHEET_NOT_EDITABLE 은 아니다
 */
export const isSplitStale = (code: string | undefined) => code === "PAYSLIP_STALE" || code === "SPLIT_SHEETS_MISMATCH";

/** 같은 달 장이 그사이 바뀌어 넣지 못했을 때 창 안 안내 — api 문장(「이 급여명세서를 고쳤습니다」)은 여러 장을 한꺼번에 넣는 창에 맞지 않는다 */
export const SPLIT_STALE_TEXT =
  "같은 달 명세서가 그사이 바뀌었습니다. [다시 불러오기]로 새 값을 받아 미리 보기를 다시 확인한 뒤 [넣기]를 눌러 주세요.";

/** [넣기]를 끄는가 — 저장하지 않은 바뀜이 있거나, 잘못 친 칸이 있거나, 지금 입력으로 미리 보지 않았다 */
export const splitConfirmDisabled = (state: { dirty: boolean; invalid: readonly string[]; previewCurrent: boolean }) =>
  state.dirty || state.invalid.length > 0 || !state.previewCurrent;

/** 3.3% 를 켤 수 없는 장에 켜진 채 저장된 옛 명세서의 [확정] 막힘 안내(요약 띠 「상태」 칸) */
export const WITHHOLDING_CONFIRM_TEXT = "3.3% 원천징수를 끄고 임시저장한 뒤 확정해 주세요.";

/** 상여 급여 항목 코드 — 상여 줄은 종류마다 한 줄이고, 종류 있는 상여 줄은 금액이 비면 확정할 수 없다(옛 「상여」 줄은 세지 않음, WHALEERP-796 D9, PAY-21) */
export const BONUS_ITEM_CODE = "BONUS";
export const isBonusLine = (item: Pick<PayslipItem, "itemCode">) => item.itemCode === BONUS_ITEM_CODE;
/** 종류 있는 상여 줄 — 금액 미입력에 세는 상여 줄. 종류 없는 옛 「상여」 줄은 비어도 세지 않는다(D9, PAY-06 · PAY-21) */
export const isTypedBonusLine = (item: Pick<PayslipItem, "itemCode" | "bonusTypeCode">) => isBonusLine(item) && item.bonusTypeCode != null;

/**
 * 저장된 값으로 금액 미입력인 줄 — 넣지 않은 보이는 공제 칸(기본 · 추가 · 원천징수)과 넣지 않은 종류 있는 상여 줄(옛 「상여」 줄은 세지 않음). 상세 「금액 미입력」 사유 · [금액 칸으로 이동]이
 * 쓰고, api 의 확정 422 · 목록 검토 대기 판정(payslip-shared.ts)과 같은 식이다(WHALEERP-796).
 */
export function isAmountMissing(
  item: Pick<PayslipItem, "itemCategory" | "itemCode" | "bonusTypeCode" | "isEntered" | "adjustedAmount" | "calculatedAmount">,
  isWithholdingApplied: boolean,
  insurance: PayslipInsurance,
): boolean {
  if (item.isEntered) return false;
  return (item.itemCategory !== "EARNING" && isItemShown(item, isWithholdingApplied, insurance)) || isTypedBonusLine(item);
}

export interface PayslipTotals {
  gross: number;
  deduction: number;
  net: number;
  /** 보이는 공제 줄과 종류 있는 상여 줄(옛 「상여」 줄은 세지 않음) 가운데 아직 넣지 않은 칸 수. 하나라도 있으면 확정할 수 없다(PAY-02·03 · PAY-21) */
  blankAmounts: number;
}

/**
 * 지급 총액 · 공제 총액 · 실지급액. amounts 는 payslipItemId → 원(넣지 않았으면 null, 입력 중 값). 숨은 줄은 세지 않는다 — 숨는지는 items 의
 * 저장된 값으로 본다(isItemShown).
 */
export function payslipTotals(
  items: readonly Pick<PayslipItem, "payslipItemId" | "itemCategory" | "itemCode" | "bonusTypeCode" | "isEntered" | "adjustedAmount" | "calculatedAmount">[],
  amounts: ReadonlyMap<number, number | null>,
  isWithholdingApplied: boolean,
  insurance: PayslipInsurance,
): PayslipTotals {
  let gross = 0;
  let deduction = 0;
  let blankAmounts = 0;
  for (const item of items) {
    if (!isItemShown(item, isWithholdingApplied, insurance)) continue;
    const amount = amounts.get(item.payslipItemId) ?? null;
    // 잘못 친 금액(NaN)은 합계에 넣지 않고 빈 칸으로 센다 — 합계가 NaN 이 되지 않게(PR #373 재검사)
    const blank = amount === null || !Number.isFinite(amount);
    if (item.itemCategory === "EARNING") {
      if (!blank) gross += amount;
      // 종류 있는 상여 줄은 지급이지만 빈 칸이면 확정을 막는다 — 금액을 넣거나 줄을 뺀다. 옛 「상여」 줄은 세지 않음(WHALEERP-796 D9)
      if (isTypedBonusLine(item) && blank) blankAmounts += 1;
    } else if (blank) blankAmounts += 1;
    else deduction += amount;
  }
  return { gross, deduction, net: gross - deduction, blankAmounts };
}
