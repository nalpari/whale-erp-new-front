// 근로계약서 작성 템플릿(WHALEERP-816)의 순수 로직 — 폼 → 템플릿 본문, 템플릿 → 폼, 저장 전 검사.
// 테스트: node --test src/app/contracts/new/contract-template-model.test.ts

import type { components } from "../../../lib/api-types.generated";
import {
  baseHoursOf,
  fieldProblems,
  hoursText,
  initialForm,
  moneyText,
  toBody,
  toHourMinute,
  underFifteenOf,
  type ContractForm,
  type DayTimes,
  type Problem,
  type ProblemField,
} from "./contract-form-model.ts";
import type { StoreOption } from "./load-form-data";

/** POST · PUT /contracts/templates 본문. 빠진 칸은 api 가 비우므로(덮어쓰기) 템플릿 칸은 모두 싣는다 */
export type ContractTemplateBody = components["schemas"]["SaveContractTemplateDto"];
/** GET /contracts/templates/:id — 불러오기가 폼에 채우는 값 */
export type ContractTemplateDetail = components["schemas"]["ContractTemplateDetailDto"];
/** GET /contracts/templates — 근무지별 묶음(근무지 없는 묶음이 맨 앞, 그다음 점포 이름순, 묶음 안은 이름순) */
export type ContractTemplateGroup = components["schemas"]["ContractTemplateGroupDto"];
export type ContractTemplateSummary = components["schemas"]["ContractTemplateSummaryDto"];

/** 템플릿 이름 상한 — api 와 같다 */
export const TEMPLATE_NAME_MAX = 50;

/**
 * 템플릿에 담는 칸의 오류만 — 임시저장 검사(형식 · 범위)에서 당사자(이름 · 번호 · 생년월일 · 성별) · 기간 · 근무지 · 직무 필수 · 종이 계약 파일 ·
 * 수습 기간 조건(계약 기간) · 수습 중 시급(최저임금)은 뺀다. 템플릿은 당사자 · 기간을 담지 않고, 최저임금 · 주휴일 · 수습 조건은 계약을 저장할 때 본다.
 * 근무요일 · 주휴일은 임시저장 검사에서 필수만 보는 칸이라 넣지 않는다 — 근무요일 없는 템플릿도 저장된다(api 도 받는다)
 */
const TEMPLATE_FIELDS: ReadonlySet<ProblemField> = new Set<ProblemField>(["work", "rest", "schedule", "wage", "allowances", "hours", "payDay", "probationRate"]);

export const templateProblems = (f: ContractForm): Problem[] => fieldProblems(f, true).filter((p) => TEMPLATE_FIELDS.has(p.field));

/**
 * 지금 폼을 템플릿 본문으로. 계약 본문(toBody 임시저장)과 같은 규칙으로 바꾸고(근무 요일은 월~일, 주휴일은 근무로 정해진 요일, 수당 · 월 근로시간 ·
 * 수습은 정직원만), 당사자 · 기간 · 월 기본시간(근무로 다시 계산하는 읽기 전용 칸) · 계약 방식은 싣지 않는다. 비운 칸은 null 로 보내 덮어쓰기가 그 칸을 비운다
 */
export function templateBodyOf(f: ContractForm, name: string): ContractTemplateBody {
  const b = toBody(f, true);
  return {
    name: name.normalize("NFC").trim(),
    storeId: f.storeId ? Number(f.storeId) : null,
    workLocation: b.workLocation ?? null,
    employmentType: f.employmentType,
    jobTitle: f.jobTitle.trim() || null,
    workDays: b.workDays ?? [],
    weeklyHoliday: b.weeklyHoliday ?? null,
    wageAmount: b.wageAmount ?? null,
    mealAllowanceAmount: b.mealAllowanceAmount ?? null,
    carAllowanceAmount: b.carAllowanceAmount ?? null,
    childcareAllowanceAmount: b.childcareAllowanceAmount ?? null,
    monthlyOvertimeHours: b.monthlyOvertimeHours ?? null,
    baseNightHours: b.baseNightHours ?? null,
    payMonth: f.payMonth,
    payDay: b.payDay ?? null,
    payMethod: f.payMethod,
    probationMonths: b.probationMonths ?? null,
    probationWageReductionRate: b.probationWageReductionRate ?? null,
    annualLeaveTerms: b.annualLeaveTerms ?? null,
    severancePayTerms: b.severancePayTerms ?? null,
    isHealthPensionInsured: f.isHealthPensionInsured,
    isEmploymentInjuryInsured: f.isEmploymentInjuryInsured,
  };
}

/**
 * 템플릿을 폼에 반영한다. 당사자(이름 · 번호 · 생년월일 · 성별 · 외국인) · 계약 기간 · 계약 방식은 덮지 않고, 그 밖의 템플릿 칸은 템플릿 값으로 바꾼다
 * (비운 칸은 비우고, 늘 값이 있는 칸 — 고용 형태 · 지급 월 · 지급 방식 · 근무시간 — 은 처음 값). 근무지는 템플릿에 있고 지금 고를 수 있을 때만 바꾸고,
 * 고를 수 없으면(맡지 않은 · 운영 중이 아닌 점포) 근무지 · 근무 장소를 지금 값 그대로 두고 storeKept 로 알린다. 근무지 없는 템플릿은 지금 근무지를 둔다.
 * 정직원 월 기본시간은 반영한 근무로 다시 계산한다(읽기 전용 칸). 새 계약의 연차 · 퇴직금 자동 문구 기준(autoTerms)은 반영한 근무로 맞춰, 템플릿 문구가
 * 곧바로 자동 문구로 바뀌지 않게 한다
 */
export function withTemplate(f: ContractForm, t: ContractTemplateDetail, stores: readonly StoreOption[]): { form: ContractForm; storeKept: boolean } {
  const base = initialForm();
  const employmentType = t.employmentType ?? base.employmentType;
  const first = t.workDays[0];
  const timesFrom = (w: ContractTemplateDetail["workDays"][number]): DayTimes => ({
    work: { start: toHourMinute(w.startTime), end: toHourMinute(w.endTime) },
    rest: w.breakStartTime && w.breakEndTime ? { start: toHourMinute(w.breakStartTime), end: toHourMinute(w.breakEndTime) } : base.rest,
  });
  const storeKept = t.storeId !== null && !stores.some((s) => s.storeId === t.storeId);
  const applied: ContractForm = {
    ...f,
    employmentType,
    jobTitle: t.jobTitle ?? "",
    wage: moneyText(t.wageAmount),
    days: t.workDays.map((w) => w.weekday),
    work: first ? timesFrom(first).work : base.work,
    rest: first ? timesFrom(first).rest : base.rest,
    dayTimes: employmentType === "PART_TIME" ? Object.fromEntries(t.workDays.map((w) => [w.weekday, timesFrom(w)])) : {},
    weeklyHoliday: t.weeklyHoliday ?? "",
    payMonth: t.payMonth ?? base.payMonth,
    payDay: t.payDay === null ? "" : String(t.payDay),
    payMethod: t.payMethod ?? base.payMethod,
    isHealthPensionInsured: t.isHealthPensionInsured ?? false,
    isEmploymentInjuryInsured: t.isEmploymentInjuryInsured ?? false,
    mealAllowance: moneyText(t.mealAllowanceAmount),
    carAllowance: moneyText(t.carAllowanceAmount),
    childcareAllowance: moneyText(t.childcareAllowanceAmount),
    monthlyOvertimeHours: hoursText(t.monthlyOvertimeHours),
    baseNightHours: hoursText(t.baseNightHours),
    annualLeaveTerms: t.annualLeaveTerms ?? "",
    severancePayTerms: t.severancePayTerms ?? "",
    probation: t.probationMonths != null,
    probationMonths: t.probationMonths === 1 || t.probationMonths === 2 ? (String(t.probationMonths) as "1" | "2") : "3",
    probationRate: t.probationWageReductionRate == null ? base.probationRate : String(t.probationWageReductionRate),
  };
  // 근무 장소 — 템플릿 값 그대로, 비었으면 근무지명. 근무지를 바꾸지 못하면 둘 다 지금 값(applied 가 f 에서 이어받았다).
  // withStore 를 쓰면 템플릿 장소가 지금 점포명과 같을 때 자동으로 채운 값으로 보고 새 점포명으로 바꿨다(PR-Agent)
  const storeId = t.storeId === null ? f.storeId : String(t.storeId);
  const placed = storeKept
    ? applied
    : { ...applied, storeId, workLocation: t.workLocation || (stores.find((s) => String(s.storeId) === storeId)?.name ?? "") };
  const withHours = { ...placed, baseHours: baseHoursOf(placed) };
  return {
    form: { ...withHours, autoTerms: f.autoTerms ? { under15: underFifteenOf(withHours) ?? f.autoTerms.under15 } : undefined },
    storeKept,
  };
}

/** 409 본문이 이름 겹침(CONTRACT_TEMPLATE_NAME_TAKEN)이면 겹친 템플릿 ID(볼 수 없으면 null), 아니면 undefined */
export function nameTakenOf(body: unknown): { contractTemplateId: number | null } | undefined {
  const b = body as { code?: unknown; contractTemplateId?: unknown } | null;
  if (b?.code !== "CONTRACT_TEMPLATE_NAME_TAKEN") return undefined;
  return { contractTemplateId: typeof b.contractTemplateId === "number" ? b.contractTemplateId : null };
}

/** 묶음 제목 — 근무지 없는 묶음은 「근무지 없음」 */
export const groupTitleOf = (g: Pick<ContractTemplateGroup, "storeId" | "storeName">) => (g.storeId === null ? "근무지 없음" : (g.storeName ?? "점포"));
