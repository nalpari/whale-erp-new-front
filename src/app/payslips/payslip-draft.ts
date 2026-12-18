// 급여명세서 작성 팝업(WHALEERP-226)의 칸 · 좁히기 · 결과 문구. node --test 가 이 파일을 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { PayslipBulkResult, PayslipCandidate } from "../../lib/payslips.ts";
import type { Cell } from "../staff-members/staff-row.ts";

/** 유효한 근로계약이 있고 이 달 명세서가 아직 없을 때만 고른다 — 나머지는 api 도 409 · 422 로 막는다. */
export const canDraft = (c: PayslipCandidate) => c.contractId !== null && c.payslipId === null;

/**
 * 그 직원에게 만들 장 수 — 고용 형태가 바뀐 달은 구간마다 한 장(segments, WHALEERP-821 · PAY-25), 아니면 한 장. 일괄 작성 확인 문구의 건수가 장 수다.
 * 구간이 없는 응답(계약 없음 · 칸이 없는 앞 버전 api)도 한 장으로 센다 — 고를 수 있는 줄(canDraft)만 센다.
 */
export function draftSheetCount(c: PayslipCandidate): number {
  // 고를 수 있는 줄(계약 있음)은 계약상 segments 가 한 줄 이상이다 — 비었으면 api 응답이 어긋난 것이라 남기고 한 장으로 센다
  if (canDraft(c) && !c.segments?.length) console.error("급여명세서 작성 대상에 segments 가 비었습니다", { staffMemberId: c.staffMemberId, contractId: c.contractId });
  return Math.max(1, c.segments?.length ?? 0);
}

/** 데모 pickRow — 유효는 그냥 글자, 계약 없음은 빨간 꼬리표(risk). */
export const contractCell = (c: PayslipCandidate): Cell =>
  c.contractId !== null ? { text: "유효", style: "muted" } : { text: "계약 없음", style: "badge-off" };

/**
 * 출퇴근 열 — 그 달 출퇴근 기록이 있으면 「기록 있음」 글자, 없으면 빨간 꼬리표 「출퇴근 누락」. 작성할 수 없는 줄(계약 없음 · 작성됨)은 「-」.
 * 누락이어도 작성은 된다(검토 사유 「출퇴근 누락」이 붙는다). 전엔 이름 옆에 붙어 그 줄만 이름이 밀렸다(2026-11-23 사용자 지정).
 */
export const attendanceCell = (c: PayslipCandidate): Cell =>
  !canDraft(c) ? { text: "-", style: "muted" } : c.hasAttendance ? { text: "기록 있음", style: "muted" } : { text: "출퇴근 누락", style: "badge-off" };

/** 데모 pickRow — 미작성은 그냥 글자, 작성됨은 회색 꼬리표(quiet). */
export const payslipCell = (c: PayslipCandidate): Cell =>
  c.payslipId !== null ? { text: "작성됨", style: "badge-neutral" } : { text: "미작성", style: "muted" };

/** 점포 선택지 — 작성 대상(관리 범위 직원)의 점포를 이름순으로 한 번씩. 본사 여부는 「[본사] 상호」 표시(storeOptionLabel)에 쓴다. */
export function candidateStores(items: readonly PayslipCandidate[]): { storeId: number; name: string; isHq: boolean }[] {
  const byId = new Map(items.map((c) => [c.storeId, { name: c.storeName, isHq: c.storeIsHq }]));
  return [...byId].map(([storeId, s]) => ({ storeId, ...s })).sort((a, b) => a.name.localeCompare(b.name, "ko") || a.storeId - b.storeId);
}

/** 점포(null 은 전체)와 이름 부분 일치로 좁힌다. */
export function filterCandidates(items: readonly PayslipCandidate[], storeId: number | null, name: string): PayslipCandidate[] {
  const q = name.trim();
  return items.filter((c) => (storeId === null || c.storeId === storeId) && (!q || c.staffName.includes(q)));
}

const SKIP_LABEL = { EXISTS: "이미 있음", NO_CONTRACT: "계약 없음" } as const;

/** 일괄 작성 결과 한 줄(토스트). 「2건 작성 (출퇴근 누락 1건) · 3건 건너뜀 (이미 있음 1 · 계약 없음 2)」. 작성 건수는 장 수(created 는 장마다 한 줄, WHALEERP-821), 건너뜀은 직원 수 */
export function bulkSummary({ created, skipped }: PayslipBulkResult): string {
  const missing = created.filter((c) => c.hasMissingAttendance).length;
  let text = `${created.length}건 작성${missing > 0 ? ` (출퇴근 누락 ${missing}건)` : ""}`;
  if (skipped.length > 0) {
    const reasons = (Object.keys(SKIP_LABEL) as (keyof typeof SKIP_LABEL)[])
      .map((reason) => [reason, skipped.filter((s) => s.reason === reason).length] as const)
      .filter(([, n]) => n > 0)
      .map(([reason, n]) => `${SKIP_LABEL[reason]} ${n}`);
    text += ` · ${skipped.length}건 건너뜀 (${reasons.join(" · ")})`;
  }
  return text;
}
