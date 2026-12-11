// node --test src/app/contracts/new/contract-template-model.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { initialForm, toBody, UNDER_15_ANNUAL_LEAVE_TERMS, type ContractForm } from "./contract-form-model.ts";
import { groupTitleOf, nameTakenOf, templateBodyOf, templateProblems, withTemplate, type ContractTemplateDetail } from "./contract-template-model.ts";

const STORES = [
  { storeId: 1, name: "강남점" },
  { storeId: 2, name: "역삼점" },
];

const person = (f: ContractForm): ContractForm => ({
  ...f,
  name: "홍길동",
  phone: "010-1234-5678",
  birthDate: "1990-01-01",
  gender: "MALE",
  isForeigner: true,
  startDate: "2026-12-10",
  endDate: "2027-12-09",
  contractMethod: "PAPER",
});

const template = (patch: Partial<ContractTemplateDetail> = {}): ContractTemplateDetail => ({
  contractTemplateId: 7,
  name: "평일 오픈",
  modifiedAt: "2026-12-08T00:00:00.000Z",
  modifiedBy: "관리자",
  storeId: 2,
  storeName: "역삼점",
  workLocation: null,
  employmentType: "PART_TIME",
  jobTitle: "홀 서빙",
  wageAmount: 11000,
  workDays: [
    { weekday: "MON", startTime: "10:00", endTime: "15:00", breakStartTime: "12:00", breakEndTime: "12:30" },
    { weekday: "WED", startTime: "11:00", endTime: "14:00", breakStartTime: null, breakEndTime: null },
  ],
  weeklyHoliday: null,
  mealAllowanceAmount: null,
  carAllowanceAmount: null,
  childcareAllowanceAmount: null,
  monthlyOvertimeHours: null,
  baseNightHours: null,
  payMonth: "CURRENT_MONTH",
  payDay: 25,
  payMethod: "CASH",
  probationMonths: null,
  probationWageReductionRate: null,
  annualLeaveTerms: null,
  severancePayTerms: "퇴직금 문구",
  isHealthPensionInsured: true,
  isEmploymentInjuryInsured: null,
  ...patch,
});

test("templateBodyOf: 당사자 · 기간 · 월 기본시간 · 계약 방식은 싣지 않고, 비운 칸은 null 로 싣는다", () => {
  const f = { ...person(initialForm("1")), workLocation: "강남점", jobTitle: " 주방 ", wage: "12,000", payDay: "" };
  const body = templateBodyOf(f, " 주방 정직원 ");
  assert.equal(body.name, "주방 정직원");
  assert.equal(body.storeId, 1);
  assert.equal(body.jobTitle, "주방");
  assert.equal(body.wageAmount, 12000);
  assert.equal(body.payDay, null);
  assert.equal(body.mealAllowanceAmount, null);
  assert.equal(body.probationMonths, null);
  assert.equal(body.workDays?.length, 5);
  assert.equal(body.weeklyHoliday, "SUN");
  for (const key of ["phone", "birthDate", "gender", "isForeigner", "startDate", "endDate", "baseHours", "contractMethod"]) assert.ok(!(key in body), key);
});

test("templateBodyOf: 근무지 · 직무를 비우면 null, 근무 요일이 없으면 빈 목록", () => {
  const body = templateBodyOf({ ...initialForm(), days: [] }, "빈 템플릿");
  assert.equal(body.storeId, null);
  assert.equal(body.workLocation, null);
  assert.equal(body.jobTitle, null);
  assert.deepEqual(body.workDays, []);
  assert.equal(body.weeklyHoliday, null);
});

test("templateBodyOf: 파트타이머는 수당 · 월 근로시간 · 수습을 싣지 않는다(계약 본문과 같다)", () => {
  const f: ContractForm = { ...initialForm("1"), employmentType: "PART_TIME", mealAllowance: "100,000", monthlyOvertimeHours: "10", probation: true };
  const body = templateBodyOf(f, "파트");
  assert.equal(body.mealAllowanceAmount, null);
  assert.equal(body.monthlyOvertimeHours, null);
  assert.equal(body.probationMonths, null);
  assert.equal(toBody(f, true).mealAllowanceAmount, undefined);
});

test("withTemplate: 당사자 · 기간 · 계약 방식은 그대로, 템플릿 칸은 템플릿 값으로", () => {
  const f = person({ ...initialForm("1"), mealAllowance: "100,000", jobTitle: "주방" });
  const { form, storeKept } = withTemplate(f, template(), STORES);
  assert.equal(storeKept, false);
  for (const key of ["name", "phone", "birthDate", "gender", "isForeigner", "startDate", "endDate", "contractMethod"] as const) assert.equal(form[key], f[key], key);
  assert.equal(form.storeId, "2");
  assert.equal(form.workLocation, "역삼점");
  assert.equal(form.employmentType, "PART_TIME");
  assert.equal(form.jobTitle, "홀 서빙");
  assert.equal(form.wage, "11,000");
  assert.deepEqual(form.days, ["MON", "WED"]);
  assert.deepEqual(form.work, { start: { hour: "10", minute: "00" }, end: { hour: "15", minute: "00" } });
  assert.deepEqual(form.dayTimes.WED?.work, { start: { hour: "11", minute: "00" }, end: { hour: "14", minute: "00" } });
  // 휴게 없는 요일은 휴게 없음으로 — 처음 값 12~13 을 채우지 않는다(WHALEERP-824)
  assert.equal(form.dayTimes.WED?.rest, null);
  assert.equal(form.mealAllowance, "");
  assert.equal(form.payMonth, "CURRENT_MONTH");
  assert.equal(form.payDay, "25");
  assert.equal(form.payMethod, "CASH");
  assert.equal(form.annualLeaveTerms, "");
  assert.equal(form.severancePayTerms, "퇴직금 문구");
  assert.equal(form.isHealthPensionInsured, true);
  assert.equal(form.isEmploymentInjuryInsured, false);
  assert.equal(form.probation, false);
});

test("withTemplate: 고를 수 없는 근무지면 근무지 · 근무 장소를 그대로 두고 알린다", () => {
  const f = { ...initialForm("1"), workLocation: "강남점 2층" };
  const { form, storeKept } = withTemplate(f, template({ storeId: 99, storeName: "폐점", workLocation: "폐점 1층" }), STORES);
  assert.equal(storeKept, true);
  assert.equal(form.storeId, "1");
  assert.equal(form.workLocation, "강남점 2층");
  assert.equal(form.jobTitle, "홀 서빙");
});

test("withTemplate: 근무지 없는 템플릿은 지금 근무지를 두고, 근무 장소는 템플릿 값(비었으면 근무지명)", () => {
  const f = { ...initialForm("1"), workLocation: "" };
  assert.equal(withTemplate(f, template({ storeId: null, storeName: null, workLocation: "본사 3층" }), STORES).form.workLocation, "본사 3층");
  const { form, storeKept } = withTemplate(f, template({ storeId: null, storeName: null }), STORES);
  assert.equal(storeKept, false);
  assert.equal(form.storeId, "1");
  assert.equal(form.workLocation, "강남점");
});

test("withTemplate: 템플릿 근무 장소가 지금 점포명과 같아도 그대로 둔다", () => {
  const f = { ...initialForm("1"), workLocation: "강남점" };
  const { form } = withTemplate(f, template({ storeId: 2, storeName: "역삼점", workLocation: "강남점" }), STORES);
  assert.equal(form.storeId, "2");
  assert.equal(form.workLocation, "강남점");
});

test("withTemplate: 정직원 월 기본시간을 반영한 근무로 다시 계산하고 수습을 연다", () => {
  const t = template({
    employmentType: "FULL_TIME",
    workDays: ["MON", "TUE", "WED", "THU", "FRI"].map((weekday) => ({ weekday: weekday as "MON", startTime: "09:00", endTime: "18:00", breakStartTime: "12:00", breakEndTime: "13:00" })),
    probationMonths: 2,
    probationWageReductionRate: 5,
    monthlyOvertimeHours: 10.5,
  });
  const { form } = withTemplate({ ...initialForm("1"), baseHours: "1" }, t, STORES);
  assert.equal(form.baseHours, "209");
  assert.equal(form.monthlyOvertimeHours, "10.5");
  assert.deepEqual(form.dayTimes, {});
  assert.equal(form.probation, true);
  assert.equal(form.probationMonths, "2");
  assert.equal(form.probationRate, "5");
});

test("withTemplate: 새 계약의 자동 문구 기준은 반영한 근무로 맞춘다 — 템플릿 문구가 곧바로 바뀌지 않게", () => {
  // 템플릿은 주 7.5시간(15시간 미만)이고 문구는 직접 쓴 값
  const { form } = withTemplate(initialForm("1"), template({ annualLeaveTerms: "직접 쓴 문구" }), STORES);
  assert.deepEqual(form.autoTerms, { under15: true });
  assert.equal(form.annualLeaveTerms, "직접 쓴 문구");
  // 다시 연 계약(autoTerms 없음)은 그대로 없다
  assert.equal(withTemplate({ ...initialForm("1"), autoTerms: undefined }, template(), STORES).form.autoTerms, undefined);
  assert.notEqual(form.annualLeaveTerms, UNDER_15_ANNUAL_LEAVE_TERMS);
});

test("templateProblems: 템플릿 칸의 형식 오류만 — 당사자 · 근무지 · 직무 필수는 보지 않는다", () => {
  assert.deepEqual(templateProblems(initialForm()), []);
  const bad: ContractForm = { ...initialForm(), payDay: "40", work: { start: { hour: "18", minute: "00" }, end: { hour: "09", minute: "00" } } };
  assert.deepEqual(new Set(templateProblems(bad).map((p) => p.field)), new Set(["work", "rest", "payDay"]));
});

test("nameTakenOf: 이름 겹침 409 만 · ID 가 없으면 null", () => {
  assert.deepEqual(nameTakenOf({ code: "CONTRACT_TEMPLATE_NAME_TAKEN", contractTemplateId: 3 }), { contractTemplateId: 3 });
  assert.deepEqual(nameTakenOf({ code: "CONTRACT_TEMPLATE_NAME_TAKEN", contractTemplateId: null }), { contractTemplateId: null });
  assert.equal(nameTakenOf({ code: "OTHER" }), undefined);
  assert.equal(nameTakenOf(null), undefined);
});

test("groupTitleOf: 근무지 없는 묶음", () => {
  assert.equal(groupTitleOf({ storeId: null, storeName: null }), "근무지 없음");
  assert.equal(groupTitleOf({ storeId: 2, storeName: "역삼점" }), "역삼점");
});
