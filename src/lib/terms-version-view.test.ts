// node --test src/lib/terms-version-view.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  agreementKindOf,
  agreementPlan,
  daysBetween,
  defaultEffectiveDate,
  fieldOfMessage,
  idParam,
  isReagreementLocked,
  isStaleStateMessage,
  noticeWarning,
  pickType,
  pickVersion,
  scheduledTagText,
  scheduleLine,
  supersededVersion,
  termsHref,
  typeVersionText,
  validateTermsForm,
  type TermsForm,
} from "./terms-version-view.ts";

const TODAY = "2026-12-03";

const type = (code: string, extra: object = {}) => ({ termsTypeCode: code, label: code, activeVersion: null, scheduledVersion: null, versionCount: 0, nextVersion: "v1.0", ...extra });
const version = (termsVersionId: number, v: string, effectiveDate: string, state: "ACTIVE" | "SCHEDULED" | "PAST" = "PAST") => ({
  termsVersionId,
  termsTypeCode: "TERMS_SERVICE",
  version: v,
  title: "이용약관",
  effectiveDate,
  state,
  isReagreementRequired: false,
  createdAt: "2026-10-19T01:12:00.000Z",
  createdByName: null,
  updatedAt: null,
  updatedByName: null,
});

test("termsHref — 유형 · 버전을 주소에 싣고, 없으면 뺀다", () => {
  assert.equal(termsHref({}), "/terms-versions");
  assert.equal(termsHref({ type: "TERMS_SERVICE" }), "/terms-versions?type=TERMS_SERVICE");
  assert.equal(termsHref({ type: "LOCATION", id: 7 }), "/terms-versions?type=LOCATION&id=7");
});

test("idParam — 양의 정수만 받는다", () => {
  assert.equal(idParam("12"), 12);
  assert.equal(idParam(["3", "4"]), 3);
  for (const raw of [undefined, "", "0", "-1", "1.5", "abc", "1234567890"]) assert.equal(idParam(raw), undefined, String(raw));
});

test("pickType — 목록에 있는 유형, 아니면 첫 유형", () => {
  const types = [type("TERMS_SERVICE"), type("LOCATION")];
  assert.equal(pickType(types, "LOCATION")?.termsTypeCode, "LOCATION");
  assert.equal(pickType(types, "NOPE")?.termsTypeCode, "TERMS_SERVICE");
  assert.equal(pickType(types, undefined)?.termsTypeCode, "TERMS_SERVICE");
  assert.equal(pickType([], "LOCATION"), undefined);
});

test("pickVersion — 주소 id, 없으면 적용 중, 그것도 없으면 맨 위", () => {
  const list = [version(3, "v1.2", "2026-12-20", "SCHEDULED"), version(2, "v1.1", "2026-11-01", "ACTIVE"), version(1, "v1.0", "2026-10-01")];
  assert.equal(pickVersion(list, 1)?.termsVersionId, 1);
  assert.equal(pickVersion(list, 99)?.termsVersionId, 2);
  assert.equal(pickVersion(list, undefined)?.termsVersionId, 2);
  assert.equal(pickVersion([list[0], list[2]], undefined)?.termsVersionId, 3);
  assert.equal(pickVersion([], 1), undefined);
});

test("typeVersionText · scheduledTagText — 유형 줄 글자", () => {
  const brief = (v: string, d: string) => ({ termsVersionId: 1, version: v, effectiveDate: d });
  assert.deepEqual(typeVersionText(type("A", { activeVersion: brief("v1.0", "2026-10-01"), versionCount: 1 })), { version: "v1.0", text: "적용 중" });
  assert.deepEqual(typeVersionText(type("A", { versionCount: 2 })), { text: "적용 버전 없음" });
  assert.deepEqual(typeVersionText(type("A")), { text: "등록된 약관 없음" });
  assert.equal(scheduledTagText(type("A", { scheduledVersion: brief("v1.1", "2026-12-15") })), "v1.1 시행 예정 12-15");
  assert.equal(scheduledTagText(type("A")), null);
});

test("addDays · daysBetween — 달 · 해를 넘긴다", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-03", "2026-12-15"), 12);
  assert.equal(daysBetween("2026-12-15", "2026-12-03"), -12);
});

test("defaultEffectiveDate — 오늘 + 30일과 가장 늦은 시행일 다음 날 가운데 늦은 것", () => {
  assert.equal(defaultEffectiveDate(TODAY, []), "2027-01-02");
  assert.equal(defaultEffectiveDate(TODAY, [{ effectiveDate: "2026-10-01" }]), "2027-01-02");
  assert.equal(defaultEffectiveDate(TODAY, [{ effectiveDate: "2027-02-01" }, { effectiveDate: "2026-10-01" }]), "2027-02-02");
});

test("noticeWarning — 시행일까지 7일이 안 남았을 때만", () => {
  assert.match(noticeWarning(TODAY, "2026-12-09") ?? "", /6일 남았습니다/);
  assert.equal(noticeWarning(TODAY, "2026-12-10"), null);
  assert.equal(noticeWarning(TODAY, TODAY), null);
  assert.equal(noticeWarning(TODAY, ""), null);
});

const FORM: TermsForm = { version: "v1.2", title: "이용약관", effectiveDate: "2027-01-10", content: "## 제1조", isReagreementRequired: false };
const LIST = [version(2, "v1.1", "2026-12-20", "SCHEDULED"), version(1, "v1.0", "2026-10-01", "ACTIVE")];

test("validateTermsForm — 통과", () => {
  assert.deepEqual(validateTermsForm(FORM, { today: TODAY, versions: LIST }), {});
});

test("validateTermsForm — api 와 같은 문구", () => {
  const errors = validateTermsForm({ version: "", title: " ", effectiveDate: "", content: "  ", isReagreementRequired: false }, { today: TODAY, versions: LIST });
  assert.deepEqual(errors, { version: "버전을 입력해 주세요.", title: "제목을 입력해 주세요.", effectiveDate: "시행일을 선택해 주세요.", content: "본문을 입력해 주세요." });
  assert.equal(validateTermsForm({ ...FORM, version: "1.2" }, { today: TODAY, versions: LIST }).version, "v1.1 처럼 입력해 주세요.");
  assert.equal(validateTermsForm({ ...FORM, version: "v1.1" }, { today: TODAY, versions: LIST }).version, "이미 있는 버전입니다.");
  // 하한은 api 가 준 다음 번호 — 지운 v1.5 가 있으면 다음 번호는 v1.6 이고, 목록에 없는 번호를 말하지 않는다
  assert.equal(validateTermsForm({ ...FORM, version: "v1.3" }, { today: TODAY, versions: LIST, nextVersion: "v1.6" }).version, "버전은 v1.6 이상으로 입력해 주세요.");
  assert.equal(validateTermsForm({ ...FORM, version: "v1.6" }, { today: TODAY, versions: LIST, nextVersion: "v1.6" }).version, undefined);
  assert.equal(validateTermsForm({ ...FORM, version: "v1.10" }, { today: TODAY, versions: LIST, nextVersion: "v1.6" }).version, undefined);
  assert.equal(validateTermsForm({ ...FORM, version: "v1.0" }, { today: TODAY, versions: [LIST[0]], nextVersion: "v1.2" }).version, "버전은 v1.2 이상으로 입력해 주세요.");
  // 목록에 보이는 번호면 같은 번호 문구가 먼저다
  assert.equal(validateTermsForm({ ...FORM, version: "v1.1" }, { today: TODAY, versions: LIST, nextVersion: "v1.6" }).version, "이미 있는 버전입니다.");
  assert.equal(validateTermsForm({ ...FORM, title: "가".repeat(101) }, { today: TODAY, versions: LIST }).title, "제목은 100자까지 입력할 수 있습니다.");
  assert.equal(validateTermsForm({ ...FORM, content: "가".repeat(100_001) }, { today: TODAY, versions: LIST }).content, "본문은 100,000자까지 입력할 수 있습니다.");
  assert.equal(validateTermsForm({ ...FORM, content: ` ${"가".repeat(100_000)} ` }, { today: TODAY, versions: LIST }).content, undefined);
  assert.equal(validateTermsForm({ ...FORM, effectiveDate: TODAY },{ today: TODAY, versions: LIST }).effectiveDate, "시행일은 내일 이후로 선택해 주세요.");
  assert.equal(
    validateTermsForm({ ...FORM, effectiveDate: "2026-12-20" }, { today: TODAY, versions: LIST }).effectiveDate,
    "시행일은 v1.1 시행일(2026-12-20) 뒤로 선택해 주세요.",
  );
});

test("validateTermsForm — 수정은 버전을 보지 않고 자기 시행일은 빼고 본다", () => {
  const edit = { ...FORM, version: "", effectiveDate: "2026-12-18" };
  assert.deepEqual(validateTermsForm(edit, { today: TODAY, versions: LIST, editingId: 2 }), {});
});

test("fieldOfMessage — api 문구를 칸으로", () => {
  assert.equal(fieldOfMessage("이미 있는 버전입니다."), "version");
  assert.equal(fieldOfMessage("v1.1 처럼 입력해 주세요."), "version");
  assert.equal(fieldOfMessage("버전은 v1.1 보다 높게 입력해 주세요."), "version");
  assert.equal(fieldOfMessage("위치정보 약관은 새 버전이 시행되면 모든 직원에게 다시 동의받습니다 — 재동의를 켜 주세요."), null);
  assert.equal(fieldOfMessage("제목은 100자까지 입력할 수 있습니다."), "title");
  assert.equal(fieldOfMessage("시행일은 v1.1 시행일(2026-12-20) 뒤로 선택해 주세요."), "effectiveDate");
  assert.equal(fieldOfMessage("본문을 입력해 주세요."), "content");
  assert.equal(fieldOfMessage("약관 유형을 찾을 수 없습니다."), null);
  assert.equal(fieldOfMessage("시행 예정 버전만 고칠 수 있습니다."), null);
});

test("isStaleStateMessage — 409 상태 문구", () => {
  assert.equal(isStaleStateMessage("시행 예정 버전만 고칠 수 있습니다."), true);
  assert.equal(isStaleStateMessage("시행 예정 버전만 지울 수 있습니다."), true);
  assert.equal(isStaleStateMessage("이미 있는 버전입니다."), false);
});

test("agreementKindOf — 관리자 · 직원 · 위치정보", () => {
  assert.equal(agreementKindOf("TERMS_SERVICE"), "admin");
  assert.equal(agreementKindOf("PRIVACY_COLLECT"), "admin");
  assert.equal(agreementKindOf("STAFF_TERMS_SERVICE"), "staff");
  assert.equal(agreementKindOf("STAFF_PRIVACY"), "staff");
  assert.equal(agreementKindOf("MARKETING"), "staff");
  assert.equal(agreementKindOf("LOCATION"), "location");
});

test("scheduleLine · agreementPlan — 시행 예정 안내", () => {
  assert.equal(scheduleLine(TODAY, "2026-12-15", "v1.0"), "2026-12-15 0시 · 12일 뒤 · v1.0 버전은 지난 버전이 됩니다");
  assert.equal(scheduleLine(TODAY, "2026-12-15", undefined), "2026-12-15 0시 · 12일 뒤");
  assert.equal(agreementPlan(false).name, "간주 동의");
  assert.equal(agreementPlan(true).name, "재동의");
});

test("supersededVersion — 시행일이 앞선 버전 가운데 가장 늦은 것(적용 중이 아닐 수 있다)", () => {
  const list = [version(3, "v1.2", "2026-12-30", "SCHEDULED"), version(2, "v1.1", "2026-12-15", "SCHEDULED"), version(1, "v1.0", "2026-10-01", "ACTIVE")];
  assert.equal(supersededVersion(list, "2026-12-30"), "v1.1");
  assert.equal(supersededVersion(list, "2026-12-15"), "v1.0");
  assert.equal(supersededVersion(list, "2026-10-01"), undefined);
});

test("isReagreementLocked — 위치정보만 재동의를 끌 수 없다", () => {
  assert.equal(isReagreementLocked("LOCATION"), true);
  for (const code of ["TERMS_SERVICE", "PRIVACY_COLLECT", "STAFF_TERMS_SERVICE", "STAFF_PRIVACY", "MARKETING"]) assert.equal(isReagreementLocked(code), false, code);
});
