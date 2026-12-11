// node --test src/app/payslips/payslip-draft.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PayslipBulkResult, PayslipCandidate } from "../../lib/payslips.ts";
import { attendanceCell, bulkSummary, canDraft, candidateStores, contractCell, draftSheetCount, filterCandidates, payslipCell } from "./payslip-draft.ts";

const candidate = (over: Partial<PayslipCandidate> = {}): PayslipCandidate => ({
  staffMemberId: 30,
  staffName: "서지안",
  storeId: 5,
  storeName: "모리커피 서초점",
  storeIsHq: false,
  employmentType: "PART_TIME",
  contractId: 7,
  payslipId: null,
  hasAttendance: true,
  retiredDate: null,
  segments: [{ employmentType: "PART_TIME", periodStartDate: "2026-12-01", periodEndDate: "2026-12-31", contractId: 7 }],
  ...over,
});

test("고를 수 있는 줄 — 유효한 계약이 있고 이 달 명세서가 아직 없을 때만", () => {
  assert.equal(canDraft(candidate()), true);
  assert.equal(canDraft(candidate({ contractId: null })), false);
  assert.equal(canDraft(candidate({ payslipId: 55 })), false);
});

test("칸 — 근로계약 유효 · 계약 없음(빨간 꼬리표), 명세서 미작성 · 작성됨(회색 꼬리표)", () => {
  assert.deepEqual(contractCell(candidate()), { text: "유효", style: "muted" });
  assert.deepEqual(contractCell(candidate({ contractId: null })), { text: "계약 없음", style: "badge-off" });
  assert.deepEqual(payslipCell(candidate()), { text: "미작성", style: "muted" });
  assert.deepEqual(payslipCell(candidate({ payslipId: 55 })), { text: "작성됨", style: "badge-neutral" });
});

const items = [
  candidate(),
  candidate({ staffMemberId: 31, staffName: "하준서", storeId: 6, storeName: "온기식당 판교점", storeIsHq: true }),
  candidate({ staffMemberId: 32, staffName: "서하은", storeId: 6, storeName: "온기식당 판교점", storeIsHq: true }),
];

test("점포 선택지 — 작성 대상의 점포를 이름순으로 한 번씩", () => {
  assert.deepEqual(candidateStores([...items].reverse()), [
    { storeId: 5, name: "모리커피 서초점", isHq: false },
    { storeId: 6, name: "온기식당 판교점", isHq: true },
  ]);
});

test("좁히기 — 점포(null 은 전체)와 이름 부분 일치(앞뒤 공백 무시)", () => {
  const ids = (list: PayslipCandidate[]) => list.map((c) => c.staffMemberId);
  assert.deepEqual(ids(filterCandidates(items, null, "")), [30, 31, 32]);
  assert.deepEqual(ids(filterCandidates(items, 6, "")), [31, 32]);
  assert.deepEqual(ids(filterCandidates(items, null, " 서 ")), [30, 31, 32]);
  assert.deepEqual(ids(filterCandidates(items, 6, "하은")), [32]);
});

type Created = PayslipBulkResult["created"][number];
const created = (over: Pick<Created, "payslipId" | "staffMemberId" | "staffName" | "hasMissingAttendance">): Created => ({
  employmentType: "PART_TIME",
  periodStartDate: "2026-12-01",
  periodEndDate: "2026-12-31",
  isSplit: false,
  ...over,
});

test("일괄 작성 결과 한 줄 — 만든 수 · 건너뛴 수와 사유, 출퇴근 누락", () => {
  assert.equal(
    bulkSummary({
      created: [
        created({ payslipId: 1, staffMemberId: 1, staffName: "a", hasMissingAttendance: true }),
        created({ payslipId: 2, staffMemberId: 2, staffName: "b", hasMissingAttendance: false }),
      ],
      skipped: [
        { staffMemberId: 3, staffName: "c", reason: "EXISTS" },
        { staffMemberId: 4, staffName: "d", reason: "NO_CONTRACT" },
        { staffMemberId: 5, staffName: "e", reason: "NO_CONTRACT" },
      ],
    }),
    "2건 작성 (출퇴근 누락 1건) · 3건 건너뜀 (이미 있음 1 · 계약 없음 2)",
  );
  assert.equal(
    bulkSummary({ created: [created({ payslipId: 1, staffMemberId: 1, staffName: "a", hasMissingAttendance: false })], skipped: [] }),
    "1건 작성",
  );
  assert.equal(bulkSummary({ created: [], skipped: [{ staffMemberId: 3, staffName: "c", reason: "EXISTS" }] }), "0건 작성 · 1건 건너뜀 (이미 있음 1)");
});

test("출퇴근 열 — 기록 있음 · 출퇴근 누락(빨간 꼬리표), 작성할 수 없는 줄은 「-」", () => {
  assert.deepEqual(attendanceCell(candidate()), { text: "기록 있음", style: "muted" });
  assert.deepEqual(attendanceCell(candidate({ hasAttendance: false })), { text: "출퇴근 누락", style: "badge-off" });
  assert.deepEqual(attendanceCell(candidate({ contractId: null, hasAttendance: false })), { text: "-", style: "muted" });
  assert.deepEqual(attendanceCell(candidate({ payslipId: 9, hasAttendance: false })), { text: "-", style: "muted" });
});

test("만들 장 수 — 고용 형태가 바뀐 직원은 구간마다 한 장, 구간이 없거나 하나면 한 장(WHALEERP-821)", () => {
  assert.equal(draftSheetCount(candidate()), 1);
  assert.equal(draftSheetCount(candidate({ segments: [] })), 1);
  assert.equal(
    draftSheetCount(
      candidate({
        segments: [
          { employmentType: "PART_TIME", periodStartDate: "2026-12-01", periodEndDate: "2026-12-06", contractId: 7 },
          { employmentType: "FULL_TIME", periodStartDate: "2026-12-07", periodEndDate: "2026-12-31", contractId: 8 },
        ],
      }),
    ),
    2,
  );
});

test("일괄 작성 결과 — 한 직원이 두 장이면 작성 건수는 장 수", () => {
  assert.equal(
    bulkSummary({
      created: [
        created({ payslipId: 1, staffMemberId: 1, staffName: "a", hasMissingAttendance: false }),
        created({ payslipId: 2, staffMemberId: 1, staffName: "a", hasMissingAttendance: false }),
      ],
      skipped: [],
    }),
    "2건 작성",
  );
});
