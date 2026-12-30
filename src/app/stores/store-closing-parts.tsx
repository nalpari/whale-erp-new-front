"use client";

import { useEffect, useEffectEvent } from "react";
import { ConfirmDialog, GuideNote, RoundLink } from "@/components/common";
import { openCheckInSearch } from "@/app/attendance-records/attendance-query";
import { useAccount, useCanOpen, useCurrentBp } from "@/components/site/session-gate";
import { WarnBand } from "@/components/site/side-parts";
import { bpPath } from "@/lib/bp-path";
import { kstToday } from "@/lib/staff-members";
import {
  CLOSING_COUNTS_UNKNOWN,
  closingBlockOf,
  closingCheckLines,
  closingPayslipText,
  closingResultLines,
  openCheckInsFor,
  type ClosingLine,
  type StoreClosingCounts,
  type StoreClosingResult,
} from "@/lib/store-closing";

// 점포 폐점의 막힘 · 확인 목록 · 결과 안내. 상세의 상태 변경 · 수정 화면의 폐점과 회원 탈퇴 패널이 같이 쓴다.
// 폐점은 퇴근하지 않은 출근만 막는다 — 근로계약은 막지 않고 대기 계약을 폐점이 닫는다(api 2026-11-04). 직원 알림은 없다.

/** 회색 안내 상자 — 상태 변경 팝업의 운영 · 폐점 조건과 같은 모양 */
const BOX = "rounded-[2px] border border-erp-panel-line bg-erp-thead-bg p-[16px]";

/** 줄 목록 — 설명(note)은 다음 줄에 작은 회색 글씨로 둔다(2026-11-05 사용자 지정, 전엔 「 — 설명」으로 이어 붙였다) */
function Lines({ lines, numbered = false }: { lines: ClosingLine[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className={`mt-[6px] space-y-[6px] pl-[18px] ${numbered ? "list-decimal" : "list-disc"}`}>
      {lines.map((line) => (
        <li key={line.key}>
          {line.text}
          {line.note && <span className="block text-[13px] text-erp-label">{line.note}</span>}
        </li>
      ))}
    </List>
  );
}

/**
 * 폐점 조건 — 「퇴근 기록이 없는 출근 N건」(가려진 직원 것 포함, 2026-11-05 「퇴근하지 않은 출근」에서 바꿈). 건수만 보인다 — api 는 직원 이름 · 시각을 주지 않는다.
 * 막혔으면 줄 오른쪽 끝에 그 점포의 출퇴근 현황을 새 탭으로 여는 [출퇴근 기록 보기]를 둔다(2026-12-30 사용자 지정 — 글자 밑줄만으로는 누를 곳으로 안 보였다).
 * 메뉴 조회 권한이 없거나 모두 이 역할에게 가려진 출근이면(openCheckInsFor) 열어도 볼 수 없어 두지 않는다. 가려진 출근이 있으면 누구에게 요청할지 상자 아래에 알린다 —
 * 그 출근은 출퇴근 현황에 나오지 않아 건수와 목록이 다르다.
 * onReturn — 막힌 동안 다른 탭에서 돌아오면 부른다. 새 탭에서 보정한 결과를 창을 다시 열지 않고 건수에 반영한다.
 * counts 가 없으면(이미 폐점 · 확인 실패 · 출근 말고 다른 이유로 막힘) 그리지 않는다.
 */
export function ClosingCondition({
  counts,
  storeId,
  onReturn,
}: {
  counts: Pick<StoreClosingCounts, "openCheckIns"> | null | undefined;
  storeId: number;
  onReturn?: () => void;
}) {
  const { bpCodeId } = useCurrentBp();
  const canOpen = useCanOpen("/attendance-records");
  const { roleTypeCode } = useAccount();
  const block = counts ? closingBlockOf(counts) : null;
  const blocked = block !== null;
  const handleReturn = useEffectEvent(() => {
    if (document.visibilityState === "visible") onReturn?.();
  });
  useEffect(() => {
    if (!blocked) return;
    const listener = () => handleReturn();
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  }, [blocked]);
  if (!counts) return null;
  const { visible, hidden } = openCheckInsFor(counts, roleTypeCode);
  return (
    <div className="flex flex-col gap-[10px]">
      <div className={BOX}>
        <p className="font-semibold">폐점 조건</p>
        <div className="mt-[6px] flex items-center justify-between gap-[12px]">
          <ul className="list-disc pl-[18px]">
            <li className={block ? "text-erp-off" : undefined}>
              퇴근 기록이 없는 출근 <b className="font-semibold">{(block?.count ?? 0).toLocaleString("ko-KR")}건</b>
            </li>
          </ul>
          {canOpen && visible > 0 && (
            <RoundLink newTab href={bpPath(bpCodeId, `/attendance-records${openCheckInSearch(storeId, kstToday())}`)}>
              출퇴근 기록 보기
            </RoundLink>
          )}
        </div>
      </div>
      {hidden > 0 && <GuideNote>가맹점포 출근이 포함되어 있습니다. 해당 점포의 가맹마스터에게 요청해 주세요.</GuideNote>}
    </div>
  );
}

/**
 * 폐점하면 함께 처리될 것 — 폐점 확인 창 안. 되돌릴 수 없는 결과(퇴직 · 계약 종료)라 빨간 안내 상자로 둔다(DESIGN.md 1팀 확인창).
 * 0건인 줄은 뺀다. 확정하지 않은 급여명세서는 처리하지 않으므로 상자 밖 회색 안내로 둔다. 체결 완료 계약 · 직원 알림 안내는 두지 않는다(2026-11-05 사용자 지정).
 * counts 가 없으면(확인 값을 받지 못함) 목록을 빼지 않고 무엇이 처리되는지만 같은 상자로 알린다.
 */
export function ClosingCheckList({ counts, payslipText = closingPayslipText }: { counts: StoreClosingCounts | null; payslipText?: (counts: StoreClosingCounts) => string | null }) {
  const lines = counts ? closingCheckLines(counts) : [];
  const payslip = counts ? payslipText(counts) : null;
  return (
    <div className="mt-[12px] flex flex-col gap-[6px]">
      {!counts ? (
        <WarnBand>{CLOSING_COUNTS_UNKNOWN}</WarnBand>
      ) : lines.length ? (
        <WarnBand>
          <p className="font-medium">폐점 시 다음 항목이 함께 처리됩니다.</p>
          {/* 확인 창은 번호를 매긴다(2026-11-05 사용자 지정) — 결과 창은 점 목록 그대로 */}
          <Lines lines={lines} numbered />
        </WarnBand>
      ) : (
        <p className={BOX}>함께 처리할 직원 · 근로계약이 없습니다.</p>
      )}
      {payslip && <p className="text-[13px] text-erp-label">{payslip}</p>}
    </div>
  );
}

/** 폐점 저장 결과 — 처리한 것이 있을 때만 연다(없으면 부르는 쪽이 토스트만 띄운다). [확인] 하나뿐이다 */
export function ClosingResultDialog({ result, onClose }: { result: StoreClosingResult | null; onClose: () => void }) {
  const lines = result ? closingResultLines(result.total) : [];
  return (
    <ConfirmDialog open={Boolean(result)} title="폐점했습니다." cancelLabel={null} wide onConfirm={onClose} onCancel={onClose}>
      <div className={BOX}>
        <p className="font-semibold">함께 처리한 것</p>
        <Lines lines={lines} />
      </div>
    </ConfirmDialog>
  );
}

/** 처리한 것이 있는 결과인가 — 없으면 결과 창 대신 토스트만 */
export const hasClosingResult = (result: StoreClosingResult | null | undefined): result is StoreClosingResult =>
  Boolean(result && closingResultLines(result.total).length);
