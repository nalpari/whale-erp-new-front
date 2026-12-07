// node --test "src/app/contracts/[contractId]/detail-format.test.ts"
import assert from "node:assert/strict";
import { test } from "node:test";
import { insuranceText, kstDateTime, partTimeRows, payDayText, probationText, processRows, TAX_PROFILE_UNAVAILABLE, taxProfileAccountDigits, taxProfileTexts, weeklyHoursOf, workDayLines } from "./detail-format.ts";
import type { ContractDetail } from "../new/contract-form-model.ts";

const label = (d: string) => ({ MON: "월", TUE: "화", WED: "수", THU: "목", FRI: "금", SAT: "토", SUN: "일" })[d] ?? d;
const day = (weekday: "MON" | "TUE" | "WED", s: string, e: string, rest = true) => ({
  weekday,
  startTime: s,
  endTime: e,
  breakStartTime: rest ? "12:00" : null,
  breakEndTime: rest ? "13:00" : null,
});

test("주 소정근로시간은 휴게를 뺀 합이다", () => {
  assert.equal(weeklyHoursOf([day("MON", "09:00", "18:00"), day("TUE", "09:00", "18:00")]), 16);
  assert.equal(weeklyHoursOf([day("MON", "09:00", "13:30", false)]), 4.5);
  assert.equal(weeklyHoursOf([]), 0);
});

test("같은 시각인 요일끼리 한 줄로 묶는다", () => {
  assert.deepEqual(workDayLines([day("MON", "09:00", "18:00"), day("TUE", "09:00", "18:00"), day("WED", "10:00", "14:00", false)], label), [
    "월·화 09:00-18:00 · 휴게 12:00-13:00",
    "수 10:00-14:00",
  ]);
});

test("임금지급일 · 4대보험 표기", () => {
  assert.equal(payDayText("익월", 10), "익월 10일");
  assert.equal(payDayText("당월", 31), "당월 말일");
  assert.equal(payDayText(null, null), "-");
  assert.equal(insuranceText(true, true), "건강보험 · 국민연금, 고용보험 · 산재보험");
  assert.equal(insuranceText(false, false), "가입 안 함");
  assert.equal(insuranceText(null, null), "-");
});

test("이력 시각은 한국 시간", () => {
  assert.equal(kstDateTime("2026-10-12T15:30:00.000Z"), "2026-10-13 00:30");
});

test("수습 표기 — 없음 · 기간과 감액률 · 수습 중 시급", () => {
  assert.equal(probationText(null, null, 11200), "없음");
  assert.equal(probationText(3, 10, 11200), "3개월 · 감액 10% (수습 중 시급 10,080원)");
  assert.equal(probationText(1, 0, null), "1개월 · 감액 0%");
});

test("partTimeRows — 요일마다 저장한 시각 · 시간 · 소계를 보이고 소계 · 주휴수당 · 주급 · 월급여 줄을 붙인다", () => {
  const detail = {
    wageAmount: 10000,
    workDays: [day("MON", "09:00", "18:00"), day("TUE", "09:00", "13:00", false), day("WED", "10:00", "16:00")],
  } as unknown as ContractDetail;
  const rows = partTimeRows(detail, label);
  assert.deepEqual(rows.slice(0, 3), [
    { key: "MON", label: "월", start: "09:00", end: "18:00", restStart: "12:00", restEnd: "13:00", hours: "8 h", wage: "10,000 원", amount: "80,000 원" },
    { key: "TUE", label: "화", start: "09:00", end: "13:00", restStart: "-", restEnd: "-", hours: "4 h", wage: "10,000 원", amount: "40,000 원" },
    { key: "WED", label: "수", start: "10:00", end: "16:00", restStart: "12:00", restEnd: "13:00", hours: "5 h", wage: "10,000 원", amount: "50,000 원" },
  ]);
  // 근무하지 않는 요일
  assert.deepEqual(rows[3], { key: "THU", label: "목", start: "-", end: "-", restStart: "-", restEnd: "-", amount: "-" });
  // 주 17시간 → 주휴 3.4시간(÷5) · 34,000, 주급 204,000, 월급여 × 4.345
  assert.deepEqual(rows.slice(7), [
    { key: "work", label: "기본급(1주)", hours: "17 h", wage: "10,000 원", amount: "170,000 원" },
    { key: "holiday", label: "주휴수당(1주)", hours: "3.4 h", wage: "10,000 원", amount: "34,000 원" },
    { key: "weekly", label: "예상 주급(세전)", amount: "204,000 원" },
    { key: "monthly", label: "예상 월급(세전)", amount: "886,380 원" },
  ]);
});

test("partTimeRows — 주 15시간 미만이면 주휴수당이 없고, 시급이 비면 금액은 0 · 시급 칸은 「-」", () => {
  const rows = partTimeRows({ wageAmount: null, workDays: [day("MON", "09:00", "13:00", false)] } as unknown as ContractDetail, label);
  assert.equal(rows[0].wage, "-");
  assert.deepEqual(rows.find((r) => r.key === "holiday"), { key: "holiday", label: "주휴수당(1주)", hours: "0 h", wage: "-", amount: "0 원" });
});

// 발송 · 처리 정보(WHALEERP-155 · 328). 시각은 한국 시간
const sent = {
  status: "PENDING_SIGNATURE",
  contractMethod: "ELECTRONIC",
  firstSentAt: "2026-10-20T01:00:00.000Z",
  lastSentAt: "2026-10-20T01:00:00.000Z",
  signDeadlineAt: "2026-11-19T01:00:00.000Z",
  lastProcessedAt: "2026-10-20T01:00:00.000Z",
  resendCount: 0,
  correctionReason: null,
  registeredAt: null,
  registeredBy: null,
  modifiedAt: "2026-10-20T01:00:00.000Z",
  modifiedBy: "김관리",
} as const;

test("전자계약은 발송일 · 서명 기한을 보이고, 재발송했으면 횟수와 마지막 발송을 더한다", () => {
  assert.deepEqual(processRows(sent), [
    { label: "최초 발송일", value: "2026-10-20 10:00" },
    { label: "서명 기한", value: "2026-11-19 10:00" },
    { label: "최종수정", value: "-", muted: true },
  ]);
  assert.deepEqual(processRows({ ...sent, resendCount: 2, lastSentAt: "2026-10-22T03:30:00.000Z" })[1], {
    label: "재발송",
    value: "2회 · 마지막 2026-10-22 12:30",
  });
});

test("최종수정은 관리자가 고치거나 보낸 일시 · 사람이다 — 전자 · 종이 계약 모두, 없으면 「-」(WHALEERP-699)", () => {
  const paper = { ...sent, contractMethod: "PAPER", status: "SIGNED", registeredAt: "2026-10-20T01:00:00.000Z", registeredBy: "김관리" } as const;
  assert.deepEqual(
    processRows({ ...paper, modifiedAt: "2026-10-21T05:10:00.000Z", modifiedBy: "이수정" }).find((r) => r.label === "최종수정"),
    { label: "최종수정", value: "2026-10-21 14:10", by: "이수정" },
  );
  assert.deepEqual(processRows({ ...sent, modifiedAt: null, modifiedBy: null }).find((r) => r.label === "최종수정"), { label: "최종수정", value: "-", muted: true });
  // 관리자 이름을 모르면(지운 계정 · 배포 전 기록) 일시만
  assert.deepEqual(processRows({ ...sent, modifiedAt: "2026-10-21T05:10:00.000Z", modifiedBy: null }).find((r) => r.label === "최종수정"), {
    label: "최종수정",
    value: "2026-10-21 14:10",
  });
});

test("등록(종이) · 첫 발송(전자) 뒤 고친 적이 없으면 최종수정은 「-」 — 1초 넘게 다를 때만 보인다(1팀 wasUpdated, front #286 리뷰)", () => {
  const row = (c: Parameters<typeof processRows>[0]) => processRows(c).find((r) => r.label === "최종수정");
  const dash = { label: "최종수정", value: "-", muted: true };
  // 전자계약: 등록하며 보냈거나 보낸 뒤 그대로 — 첫 발송과 같은 때(1초 안 포함)
  assert.deepEqual(row(sent), dash);
  assert.deepEqual(row({ ...sent, modifiedAt: "2026-10-20T01:00:00.900Z" }), dash);
  // 재발송 · 근로자 정보 수정 등으로 뒤에 고쳤으면 보인다
  assert.deepEqual(row({ ...sent, modifiedAt: "2026-10-22T03:30:00.000Z" }), { label: "최종수정", value: "2026-10-22 12:30", by: "김관리" });
  // 종이 계약: 등록일과 같으면 「-」
  const paper = { ...sent, contractMethod: "PAPER", status: "SIGNED", firstSentAt: null, registeredAt: "2026-10-20T01:00:00.000Z", registeredBy: "김관리" } as const;
  assert.deepEqual(row(paper), dash);
  // 아직 보내지 않은 전자계약은 견줄 때가 없어 그대로 보인다
  assert.deepEqual(row({ ...sent, status: "DRAFT", firstSentAt: null }), { label: "최종수정", value: "2026-10-20 10:00", by: "김관리" });
});

test("서명 기한은 서명을 기다리는 동안과 만료만 — 서명 완료 · 종료는 보이지 않는다", () => {
  const labels = processRows({ ...sent, status: "SIGNED" }).map((r) => r.label);
  assert.ok(!labels.includes("서명 기한"));
  assert.ok(processRows({ ...sent, status: "PENDING_SEND" }).some((r) => r.label === "서명 기한"));
  assert.ok(processRows({ ...sent, status: "EXPIRED" }).some((r) => r.label === "서명 기한"));
});

test("재발송 횟수가 있어도 마지막 발송 일시가 없으면 재발송 줄을 두지 않는다", () => {
  const labels = processRows({ ...sent, resendCount: 1, lastSentAt: null }).map((r) => r.label);
  assert.ok(!labels.includes("재발송"));
});

test("수정 요청된 계약은 수정 요청 사유를 보인다 — 직원이 쓴 글이라 줄이 늘어나고, 없으면 「-」(WHALEERP-635)", () => {
  assert.deepEqual(processRows({ ...sent, status: "CORRECTION_REQUESTED", correctionReason: "시급이 안내받은 금액과 다릅니다" }).at(-1), {
    label: "수정 요청 사유",
    value: "시급이 안내받은 금액과 다릅니다",
    multiline: true,
  });
  assert.deepEqual(processRows({ ...sent, status: "CORRECTION_REQUESTED", correctionReason: null }).at(-1), {
    label: "수정 요청 사유",
    value: "-",
    multiline: true,
  });
});

test("수정 요청이 아니면 사유가 남아 있어도(고쳐 다시 보냄) 수정 요청 사유 줄이 없고, 거부 사유 줄은 어느 상태에도 없다", () => {
  const statuses = ["DRAFT", "PENDING_SEND", "PENDING_SIGNATURE", "SIGNED", "REJECTED", "EXPIRED", "ENDED"] as const;
  for (const status of statuses) {
    const labels = processRows({ ...sent, status, correctionReason: "시급이 다릅니다" }).map((r) => r.label);
    assert.ok(!labels.includes("수정 요청 사유"), status);
    assert.ok(!labels.includes("거부 사유"), status);
  }
  assert.ok(!processRows({ ...sent, status: "CORRECTION_REQUESTED" }).some((r) => r.label === "거부 사유"));
});

test("종이 계약은 발송 칸 대신 등록일 · 등록 관리자를 보인다", () => {
  assert.deepEqual(
    processRows({
      ...sent,
      status: "SIGNED",
      contractMethod: "PAPER",
      firstSentAt: null,
      lastSentAt: null,
      signDeadlineAt: null,
      registeredAt: "2026-10-15T03:00:00.000Z",
      registeredBy: "김관리",
      lastProcessedAt: "2026-10-15T03:00:00.000Z",
      modifiedAt: "2026-10-15T03:00:00.000Z",
    }),
    [
      { label: "등록일", value: "2026-10-15 12:00" },
      { label: "등록 관리자", value: "김관리" },
      { label: "최종수정", value: "-", muted: true },
    ],
  );
});

test("보낸 적 없는 임시저장은 최종수정만 — 상태 변경일은 두지 않는다(이력 표 맨 윗줄과 같다)", () => {
  const draft = { ...sent, status: "DRAFT", firstSentAt: null, lastSentAt: null, signDeadlineAt: null } as const;
  assert.deepEqual(processRows(draft), [{ label: "최종수정", value: "2026-10-20 10:00", by: "김관리" }]);
  assert.deepEqual(processRows({ ...draft, lastProcessedAt: null }), [{ label: "최종수정", value: "2026-10-20 10:00", by: "김관리" }]);
});

test("신고 정보 — 가린 주민등록번호와 「은행이름 계좌번호」(WHALEERP-155)", () => {
  assert.deepEqual(taxProfileTexts({ status: "OK", rrnMasked: "900101-1******", bankName: "KB국민은행", accountNumber: "12345678901234" }), {
    rrn: "900101-1******",
    account: "KB국민은행 12345678901234",
  });
});

test("신고 정보 — OK 인데 빈 칸이 있으면 그 칸만 「-」(「은행 null」을 만들지 않는다)", () => {
  assert.deepEqual(taxProfileTexts({ status: "OK", rrnMasked: "900101-1******", bankName: "KB국민은행", accountNumber: null }), {
    rrn: "900101-1******",
    account: "-",
  });
  assert.deepEqual(taxProfileTexts({ status: "OK", rrnMasked: null, bankName: "KB국민은행", accountNumber: "12345678901234" }), {
    rrn: "-",
    account: "KB국민은행 12345678901234",
  });
  assert.deepEqual(taxProfileTexts({ status: "OK", rrnMasked: "", bankName: "KB국민은행", accountNumber: "" }), { rrn: "-", account: "-" });
});

test("신고 정보 — 미입력 · 본사 역할의 가맹 직원 조회 · 칸 없는 옛 응답은 「-」", () => {
  const empty = { rrnMasked: null, bankName: null, accountNumber: null };
  for (const t of [{ status: "NONE", ...empty } as const, { status: "HIDDEN", ...empty } as const, undefined])
    assert.deepEqual(taxProfileTexts(t), { rrn: "-", account: "-" });
});

test("신고 정보 — 풀 수 없으면 두 칸 모두 실패 문구", () => {
  assert.deepEqual(taxProfileTexts({ status: "UNAVAILABLE", rrnMasked: null, bankName: null, accountNumber: null }), {
    rrn: TAX_PROFILE_UNAVAILABLE,
    account: TAX_PROFILE_UNAVAILABLE,
  });
});

test("급여 계좌 복사 값 — 계좌가 보일 때(OK)만 숫자, 그 밖은 null(2026-11-30)", () => {
  assert.equal(taxProfileAccountDigits({ status: "OK", rrnMasked: "900101-1******", bankName: "KB국민은행", accountNumber: "1234-5678-901234" }), "12345678901234");
  assert.equal(taxProfileAccountDigits({ status: "OK", rrnMasked: null, bankName: null, accountNumber: "12345678901234" }), null);
  const empty = { rrnMasked: null, bankName: null, accountNumber: null };
  for (const t of [{ status: "NONE", ...empty } as const, { status: "HIDDEN", ...empty } as const, { status: "UNAVAILABLE", ...empty } as const, undefined])
    assert.equal(taxProfileAccountDigits(t), null);
});
