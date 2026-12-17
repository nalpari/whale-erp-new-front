import { ClampText } from "./clamp-text";
import { FoldableRoundBox } from "./foldable-round-box";
import { formatAmount } from "@/lib/payslips";
import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { Badge, PageBar, RoundBox, RoundEmpty, RoundLink, RoundRows } from "@/components/common";
import { authHeaders, deniedMessageOf, getEnum, request, screenPath } from "@/lib/api";
import { labelOf } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import { getPayslip } from "@/lib/payslips-api";
import { kstToday } from "@/lib/staff-members";
import { parsePayslipListQuery, payslipListHref, toPayslipListSearch } from "../payslip-list-query";
import { attendanceHref, deductionAnchor, detailReviewReasons, retirementCell, reviewBand, reviewDetailText } from "../payslip-row";
import { CellView } from "../../staff-members/staff-table";
import { payrollAccountDigits, payrollAccountRows } from "../../staff-members/[id]/contract-summary";
import { PayrollAccountValue } from "../../staff-members/[id]/payroll-account-value";
import { confirmBlockedUntil } from "./payslip-edit";
import { PayslipReview } from "./payslip-review";
import { SplitSiblings } from "./split-siblings";
import { workBreakdownRows } from "./work-breakdown";
import { PeekButton, PeekProvider, type PeekCard, type PeekKind } from "./contract-peek";
import { AttendancePeekContent } from "./attendance-peek-content";
import { getPeriodAttendance, type PeriodAttendance } from "@/lib/attendance-records-api";
import { ContractPeekContent, ContractPeekTitle } from "./contract-peek-content";
import type { ContractDetail, TaxFreeLimits } from "../../contracts/new/contract-form-model";

/**
 * 급여지급일 — 근로계약서의 임금지급일(당월 · 익월 + N일, 31은 말일)을 급여월에 맞춘 날짜. 그 달에 없는 날(2월 30일)은 말일로 당긴다.
 * 실제 송금일이 아니라 근로계약서상 날짜다(2026-12-11 통합테스트 사용자 지정). 계약을 받지 못했거나 임금지급일이 비었으면 null
 */
function contractPayDate(c: ContractDetail | null, month: string): string | null {
  if (!c || !c.payMonth || c.payDay === null || c.payDay === undefined) return null;
  const [y, m] = month.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + (c.payMonth === "NEXT_MONTH" ? 1 : 0), 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(Number(c.payDay), last);
  return `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** [근로계약 보기] 팝업에 쓸 근로계약 상세 — 받지 못하면(권한 · 오류) null 이고 지금처럼 근로계약 상세로 옮기는 링크를 둔다 */
async function loadContract(contractId: number): Promise<ContractDetail | null> {
  try {
    return await request<ContractDetail>(`/contracts/${contractId}`, { headers: await authHeaders() });
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

/** [출퇴근 기록 보기] 미니창에 쓸 이 직원의 산정 기간 출퇴근 — 받지 못하면(권한 · 오류) null 이고 지금처럼 출퇴근 현황으로 옮기는 링크를 둔다 */
async function loadAttendance(p: { storeId: number; staffMemberId: number; attendanceStartDate: string; attendanceEndDate: string }): Promise<PeriodAttendance["items"] | null> {
  try {
    // 이 직원 · 이 점포만 받는다 — 점포 직원 전원의 한 달치를 받아 거르지 않게(2026-12-11 통합테스트 리뷰, 직원 상세 요약과 같은 조회)
    const res = await getPeriodAttendance(
      new URLSearchParams({ storeIds: String(p.storeId), staffMemberId: String(p.staffMemberId) }),
      p.attendanceStartDate,
      p.attendanceEndDate,
    );
    return res.items.filter((i) => i.staffMemberId === p.staffMemberId);
  } catch (error) {
    unstable_rethrow(error);
    if (deniedMessageOf(error) === null) console.error("[payslips] 출퇴근 기록 조회 실패", error);
    return null;
  }
}

/**
 * 식대 · 자가운전보조금 월 비과세 상한(공통코드 TAX_FREE_LIMIT, WHALEERP-817) — 두 칸의 입력 상한. 수정 권한이 없거나(403) 받지 못하면
 * null 로 막지 않는다(저장하면 api 가 같은 값으로 다시 본다)
 */
async function loadTaxFreeLimits(): Promise<TaxFreeLimits | null> {
  try {
    return await request<TaxFreeLimits>("/payslips/tax-free-limits", { headers: await authHeaders() });
  } catch (error) {
    unstable_rethrow(error);
    // 권한 거절(수정 권한 없음 403 등)은 고칠 수 없는 화면이라 조용히 둔다. 그 밖의 실패는 상한이 조용히 빠지므로 남긴다
    if (deniedMessageOf(error) === null) console.error("[payslips] 비과세 상한 조회 실패", error);
    return null;
  }
}

export const metadata: Metadata = {
  title: "급여명세서 관리 · Whale ERP",
};

// 급여명세서 검토. 데모 docs/demo/staff/payrolls-detail.html(원본 src/pages/staff/payrolls-detail.mjs)의 틀 — 머리(임시저장 ·
// 확정 · 발송 · 목록) + 경고 띠, 7:5 두 단(왼쪽 지급 내역, 오른쪽 검토 대상 항목 · 급여 산정 기준 · 처리 이력 · 발송 이력). 데이터는 GET /payslips/:id(getPayslip)이고
// 상태 · 사유 · 처리 구분 한글은 GET /enums 로 받는다. 없는 명세서 · 관리 범위 밖 · 가린 명세서 · 이상한 id 는 404 다.
export default async function PayslipDetailPage({ params, searchParams }: PageProps<"/payslips/[payslipId]">) {
  const [payslip, reasonLabels, logTypes, contractStatuses, channels, results, payslipStatuses, employmentTypes] = await Promise.all([
    getPayslip((await params).payslipId),
    getEnum("PayslipReviewReason"),
    getEnum("PayslipLogType"),
    getEnum("ContractStatus"),
    getEnum("PayslipDispatchChannel"),
    getEnum("DispatchResult"),
    getEnum("PayslipStatus"),
    getEnum("EmploymentType"),
  ]);
  // 주휴 까닭 한글(일자별 근무 내역, WHALEERP-794)은 표가 있을 때만 받는다 — 요일은 근로계약 팝업도 써서 늘 받는다
  // [출퇴근 기록 보기] 미니창 — 출퇴근을 읽은 기간(없으면 급여 기간)의 이 직원 기록
  const attendanceFrom = payslip ? payslip.attendanceStartDate || payslip.periodStartDate : "";
  const attendanceTo = payslip ? payslip.attendanceEndDate || payslip.periodEndDate : "";
  const [contractDetail, weekdays, taxFreeLimits, holidayStatuses, attendanceItems, attendanceStatuses] = payslip
    ? await Promise.all([
        loadContract(payslip.contract.contractId),
        getEnum("Weekday"),
        loadTaxFreeLimits(),
        payslip.workBreakdown ? getEnum("PayslipWeeklyHolidayStatus") : [],
        loadAttendance({ storeId: payslip.storeId, staffMemberId: payslip.staffMemberId, attendanceStartDate: attendanceFrom, attendanceEndDate: attendanceTo }),
        getEnum("AttendanceDayStatus"),
      ])
    : [null, [], null, [], null, []];
  if (!payslip) notFound();
  // 일자별 근무 내역(WHALEERP-794) — 파트타이머 명세서에 저장된 내역이 있을 때만
  const { workBreakdown } = payslip;
  const work = workBreakdown
    ? {
        // 급여월 1일 ~ 말일의 모든 날짜를 보인다(근무하지 않은 날은 「-」)
        rows: workBreakdownRows(
          workBreakdown,
          { weekday: (v) => labelOf(weekdays, v), holidayStatus: (v) => labelOf(holidayStatuses, v) },
          { start: payslip.periodStartDate, end: payslip.periodEndDate },
        ),
      }
    : null;
  // 링크는 옛 경로에 탭 BP 를 붙여 그린다(WHALEERP-637). 근로계약도 탭 BP 주소 화면이다
  const at = await screenPath();
  const today = kstToday();
  const search = await searchParams;
  const listHref = at(payslipListHref(search, today));
  // 나눈 장이면 같은 달 다른 장으로 가는 링크 — 목록 조건을 그대로 붙여 다른 장에서도 「목록」이 같은 조건으로 돌아온다(WHALEERP-821)
  const listSearch = toPayslipListSearch(parsePayslipListQuery(search, today));
  // 나눈 장이면 splitTotals · deductionSplit · siblings 가 늘 있다(계약) — 빠졌으면 api 응답이 어긋난 것이라 남긴다(상자 · 나눠 넣기는 그리지 않는다)
  if (payslip.isSplit && (!payslip.splitTotals || !payslip.deductionSplit || !payslip.siblings?.length))
    console.error("[payslips] 나눈 장인데 같은 달 정보가 비었습니다", {
      payslipId: payslip.payslipId,
      missingSplitTotals: !payslip.splitTotals,
      missingDeductionSplit: !payslip.deductionSplit,
      siblingCount: payslip.siblings?.length ?? 0,
    });
  const siblingsCard =
    payslip.isSplit && payslip.splitTotals && payslip.siblings.length > 0 ? (
      <SplitSiblings
        payslipId={payslip.payslipId}
        siblings={payslip.siblings}
        totals={payslip.splitTotals}
        hrefOf={(id) => at(`/payslips/${id}${listSearch}`)}
        employmentTypeLabels={employmentTypes}
        statusLabels={payslipStatuses}
      />
    ) : null;
  const reasonOf = (value: string) => labelOf(reasonLabels, value);
  // 금액 미입력은 사유 줄로 저장되지 않아 저장된 공제 칸 · 종류 있는 상여 줄로 판정해 더한다 — 목록의 검토 대기 사유와 같다(PAY-06, WHALEERP-796).
  const reviewReasons = detailReviewReasons(payslip);
  const { contract } = payslip;
  // [근로계약 보기] — 지금 화면 위 팝업으로 이 명세서를 계산한 근로계약 값을 보인다. 계약을 받지 못했으면 지금처럼 근로계약 상세로 옮긴다(2026-12-07 사용자 지정)
  const contractHref = at(`/contracts/${contract.contractId}`);
  const contractLink = contractDetail ? <PeekButton kind="contract">근로계약 보기</PeekButton> : <RoundLink href={contractHref}>근로계약 보기</RoundLink>;
  // [출퇴근 기록 보기]도 같은 미니창으로 산정 기간 출퇴근을 보인다. 받지 못했으면 지금처럼 출퇴근 현황으로 옮긴다(2026-12-11 통합테스트 사용자 지정)
  const attendanceLink = attendanceItems ? <PeekButton kind="attendance">출퇴근 기록 보기</PeekButton> : <RoundLink href={at(attendanceHref(payslip))}>출퇴근 기록 보기</RoundLink>;

  // 오른쪽 상자는 모두 둥근 확인 상자(RoundBox — 8px · #c9d1de, 제목 15px 600) — 근로계약 상세와 같은 모양. 건수는 제목 줄 오른쪽 끝, 이동은 줄 오른쪽 끝
  // 점선 알약 링크(RoundLink). 왼쪽 입력 칸(회색 제목 줄 상자)과 모양으로 가른다(2026-11-19 사용자 지정, DESIGN.md 「상세 화면 틀」)
  const sameAttendance = payslip.attendanceStartDate === payslip.periodStartDate && payslip.attendanceEndDate === payslip.periodEndDate;
  const retirement = retirementCell(payslip.retiredDate, today);
  const aside = (
    <>
      <section className="min-w-0">
        {/* 「검토 사유」 — 표 대신 둥근 테두리(8px) 큰 상자에 사유마다 한 덩어리: 사유 이름(600) · 오른쪽 할 일 링크, 아래 내용(회색).
            왜 검토가 필요한지만 보이면 되는데 열 이름 줄 · 칸이 무거웠다(2026-11-19 사용자 지정). 위 띠는 건수 한 줄, 내용은 여기에만 */}
        <RoundBox title="검토 사유" action={reviewReasons.length > 0 && <span className="text-[14px] font-semibold text-erp-off">{reviewReasons.length}건</span>}>
          {reviewReasons.length === 0 ? (
            <RoundEmpty>검토 사유가 없습니다.</RoundEmpty>
          ) : (
            <ul className="flex flex-col">
              {reviewReasons.map((r) => (
                <li key={r.payslipReviewReasonId} className="flex flex-col gap-[4px] border-t border-erp-divider py-[12px] last:pb-0">
                  <span className="flex items-center gap-[8px]">
                    <span className="flex-1 text-[14px] font-semibold text-erp-ink">{reasonOf(r.reviewReason)}</span>
                    {r.reviewReason === "DEDUCTION_MISSING" ? (
                      <RoundLink href={deductionAnchor(payslip)}>금액 칸으로 이동</RoundLink>
                    ) : r.reviewReason === "CONTRACT_CHANGED" ? (
                      contractLink
                    ) : (
                      attendanceLink
                    )}
                  </span>
                  {r.detail && <span className="text-[14px] leading-[1.6] whitespace-pre-line text-erp-label">{reviewDetailText(r.detail, payslip.attendanceStartDate || payslip.periodStartDate)}</span>}
                </li>
              ))}
            </ul>
          )}
        </RoundBox>
      </section>
      {/* 「급여 산정 기준」도 「검토 사유」와 같은 둥근 테두리(8px) 큰 상자 — 제목 줄 오른쪽 끝에 [출퇴근 기록 보기], 아래 줄마다 「이름 | 값」을 옅은 선으로 나눈다
          (2026-11-19 사용자 지정, 전엔 회색 제목 줄 상세 표). 출퇴근 기간은 왼쪽 급여 기간과 같으면 두지 않는다 */}
      {/* [출퇴근 기록 보기]는 두지 않는다 — 「검토 사유」 줄마다 같은 링크가 있다(2026-11-19 사용자 지정) */}
      <RoundBox title="급여 산정 기준">
        <RoundRows
          rows={[
            // 순서: 산정기간(· 출퇴근기간) → 통상시급 → 근로계약, 이름은 띄우지 않는다 — 「급여기간」은 지급 기간으로 읽혀 노무 용어 「(임금) 산정기간」으로(2026-11-19 사용자 지정)
            // 급여 기간도 여기에 — 왼쪽 「지급」 제목 줄에도 있지만 산정 기준으로 함께 보인다(2026-11-19 사용자 지정)
            // 기간 뒤에 「출퇴근 기록 보기」 글자 링크 — 검토 사유에 출퇴근 사유가 없어도 출퇴근 기록으로 갈 길이 늘 있게(근로계약 줄의 「· 근로계약 보기」와 같은 모양, 2026-11-19 사용자 지정)
            {
              label: "산정기간",
              value: (
                // 버튼은 줄 오른쪽 끝 — 「검토 사유」의 할 일 버튼과 같은 자리(2026-11-19 사용자 지정)
                <span className="flex items-center gap-[8px]">
                  <span className="flex-1">
                    {payslip.periodStartDate} ~ {payslip.periodEndDate.slice(5)}
                  </span>
                  {attendanceLink}
                </span>
              ),
            },
            ...(sameAttendance ? [] : [{ label: "출퇴근기간", value: `${payslip.attendanceStartDate} ~ ${payslip.attendanceEndDate.slice(5)}` }]),
            // 퇴직일 — 퇴직한 달 마지막 급여면 산정기간 · 확정 가능일(퇴직 다음 날)이 퇴직일에 걸린다. 퇴직일이 없으면 줄을 두지 않는다(WHALEERP-764)
            ...(retirement ? [{ label: "퇴직일", value: <CellView cell={retirement} /> }] : []),
            // 근로계약 급여액은 고용형태와 상관없이 시급이다(2026-10-12) — 정직원 기본급은 시급 × 월 기본시간. 이름은 세무사 사무실 급여명세서 용어
            // 「통상시급」(2026-11-19 사용자 지정 — 위 요약 띠에 올렸다가 다시 여기로)
            { label: "통상시급", value: contract.wageAmount === null ? "-" : `${formatAmount(contract.wageAmount)} 원` },
            {
              label: "근로계약",
              value: (
                // 「상태 · [근로계약 보기]」 — 내부 번호(「근로계약 #30」)는 고객이 다른 화면에서 찾을 수 없는 숫자라 뺐다(2026-11-06 사용자 지정)
                <span className="flex items-center gap-[8px]">
                  <span className="flex-1">{contract.status ? labelOf(contractStatuses, contract.status) : "-"}</span>
                  {contractLink}
                </span>
              ),
            },
            // 급여 계좌 — 급여를 보내는 화면에서 바로 복사하게(2026-11-30 사용자 지정). 직원 상세 근로계약 칸과 같은 규칙 · 모양이다 — 볼 수 없으면
            // (본사 역할의 가맹 직원, canViewPayrollAccount) 줄이 없고, 풀 수 없으면 회색 안내, 계좌가 보이면 뒤에 복사 아이콘(숫자만)
            ...payrollAccountRows(payslip).map((r) => ({ ...r, value: <PayrollAccountValue text={r.value} digits={payrollAccountDigits(payslip.payrollAccount)} /> })),
            // 집계 근로시간 · 근무스케줄 기준 시간은 api 에 칸이 없어 두지 않는다
          ]}
        />
      </RoundBox>
      {/* 처리 이력 · 발송 이력도 같은 둥근 큰 상자 — 오른쪽은 확인할 것(검토 사유 · 산정 기준 · 이력), 왼쪽은 입력 칸(회색 제목 줄 상자)으로 모양을 가른다
          (2026-11-19 사용자 지정). 줄마다 위에 「구분 · 일시」, 아래 「내용 · 처리자」 — 표의 열 이름 줄 없이 읽힌다 */}
      {/* 제목은 무엇의 이력인지 드러나게 「급여명세서 수정 및 처리내역」(2026-11-19 사용자 지정, 전엔 「처리 이력」) */}
      {/* 접기 · 펼치기 — 처리내역이 길어 오른쪽 단을 밀었다(2026-12-11 통합테스트 사용자 지정) */}
      <FoldableRoundBox title="급여명세서 수정 및 처리내역">
        {payslip.logs.length === 0 ? (
          <RoundEmpty>수정 · 처리 내역이 없습니다.</RoundEmpty>
        ) : (
          // 줄마다 왼쪽 수정내역, 오른쪽 「수정자 ┃ 처리일시」 — 누가 언제 무엇을 했는지 한 줄로 읽힌다. 열 이름 줄은 두지 않는다(2026-11-19 사용자 지정).
          // 구분(수정 · 확정 · 발송 · 초안 생성)은 굵은 글자 · 꼬리표로 따로 두지 않는다 — 요약 글자에 이미 들어 있다. 요약이 없으면 구분 이름을 글자로
          <div className="flex flex-col text-[14px]">
            <ul className="flex flex-col">
              {payslip.logs.map((l) => (
                <li key={l.payslipLogId} className="flex items-start gap-[12px] border-t border-erp-divider py-[12px] first:border-t-0 last:pb-0">
                  <ClampText text={l.summary?.trim() || labelOf(logTypes, l.logType)} />
                  <span className="flex shrink-0 items-center gap-[8px] leading-[1.6] text-erp-label">
                    <span className="max-w-[100px] truncate">{l.changedByName ?? "-"}</span>
                    {/* #d9d9d9 — DESIGN.md 값 구분선, Figma 전용 색이라 토큰이 없다 */}
                    <span aria-hidden className="h-[11px] w-px bg-[#d9d9d9]" />
                    <span className="tabular-nums">{formatDateTime(l.changedAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </FoldableRoundBox>
      {/* 발송은 채널마다 한 줄 — 성공 · 실패를 따로 본다(WHALEERP-236). 처리 이력과 같이 최근 것이 위 */}
      <RoundBox title="발송 이력">
        {payslip.dispatches.length === 0 ? (
          <RoundEmpty>발송 이력이 없습니다.</RoundEmpty>
        ) : (
          <ul className="flex flex-col">
            {[...payslip.dispatches].reverse().map((d) => (
              <li key={d.payslipDispatchId} className="flex items-center gap-[8px] border-t border-erp-divider py-[12px] text-[14px] last:pb-0">
                <span className="font-semibold text-erp-ink">{labelOf(channels, d.channel)}</span>
                <Badge tone={d.status === "SUCCEEDED" ? "on" : "off"}>{labelOf(results, d.status)}</Badge>
                <span className="flex-1" />
                <span className="shrink-0 text-erp-label tabular-nums">{formatDateTime(d.sentAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </RoundBox>
    </>
  );

  const page = (
    <>
      <PageBar title="급여명세서 관리" />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-[24px]">
        <div className="flex flex-1 flex-col gap-[24px] rounded-[4px] border border-erp-panel-line bg-white p-[24px]">
          <PayslipReview
            // 저장 · 확정 뒤 다시 받은 값으로 화면 상태(금액 칸 · 스위치)를 새로 세운다
            key={payslip.updatedAt}
            payslip={payslip}
            band={reviewBand(reviewReasons, confirmBlockedUntil(payslip.confirmableFrom, today))}
            listHref={listHref}
            today={today}
            statusLabel={payslip.status ? labelOf(payslipStatuses, payslip.status) : "-"}
            employmentTypeLabel={labelOf(employmentTypes, payslip.employmentType)}
            employmentTypeLabels={employmentTypes}
            siblingsCard={siblingsCard}
            workBreakdown={work}
            payDate={contractPayDate(contractDetail, payslip.periodStartDate.slice(0, 7))}
            taxFreeLimits={taxFreeLimits}
            aside={aside}
          />
        </div>
      </div>
    </>
  );
  // 카드는 한 장 — [근로계약 보기] · [출퇴근 기록 보기] 버튼이 같은 카드에 무엇을 보일지 고른다(리뷰 — 버튼마다 카드를 두면 겹쳤다)
  const cards: Partial<Record<PeekKind, PeekCard>> = {};
  if (contractDetail)
    cards.contract = {
      title: <ContractPeekTitle c={contractDetail} statuses={contractStatuses} />,
      content: (
        <ContractPeekContent
          c={contractDetail}
          labels={{ employmentType: employmentTypes, contractStatus: contractStatuses, weekday: weekdays }}
          contractChanged={reviewReasons.some((r) => r.reviewReason === "CONTRACT_CHANGED")}
          // api 는 고용형태가 섞이거나 시급 없는 계약이 있으면 기본급 · 주휴 · 연장을 모두 비운다 — 셋 다 비었을 때만 「계산되지 않음」(기본급만 빈 달과 가른다, 리뷰)
          calculated={["BASE_PAY", "WEEKLY_HOLIDAY_PAY", "OVERTIME_PAY"].some((code) => payslip.items.find((i) => i.itemCode === code)?.calculatedAmount != null)}
        />
      ),
      href: contractHref,
      hrefLabel: "근로계약 상세로 이동",
      pillLabel: "근로계약 크게 보기",
    };
  if (attendanceItems)
    cards.attendance = {
      title: `출퇴근 기록 · ${payslip.staffName}`,
      content: <AttendancePeekContent from={attendanceFrom} to={attendanceTo} items={attendanceItems} labels={{ weekday: weekdays, status: attendanceStatuses }} />,
      href: at(attendanceHref(payslip)),
      hrefLabel: "출퇴근 현황으로 이동",
      pillLabel: "출퇴근 기록 크게 보기",
    };
  return Object.keys(cards).length ? <PeekProvider cards={cards}>{page}</PeekProvider> : page;
}
