import Link from "next/link";
import { DataTable, RoundBox, type Column } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatAmount, segmentPeriodText, type PayslipSibling, type PayslipSplitTotals } from "@/lib/payslips";
import { CellView } from "../../staff-members/staff-table";
import { STATUS_STYLE } from "../payslip-row";

type Row = { kind: "sheet"; sibling: PayslipSibling } | { kind: "total"; totals: PayslipSplitTotals };

// 고용 형태가 바뀌어 나눈 달의 「같은 달 명세서」 상자(WHALEERP-821, PAY-25) — 장마다 기간 · 형태 · 상태 · 과세 지급액 · 지급 총액 · 공제 합계 ·
// 실지급액과 다른 장 링크, 맨 아래 장들의 합계 줄. 금액은 api 가 준 저장된 값이다(이 장의 저장하지 않은 입력은 반영되지 않는다).
// 지금 보는 장은 링크 없이 고른 줄 바탕으로 둔다.
export function SplitSiblings({
  payslipId,
  siblings,
  totals,
  hrefOf,
  employmentTypeLabels,
  statusLabels,
}: {
  payslipId: number;
  siblings: PayslipSibling[];
  totals: PayslipSplitTotals;
  /** 다른 장 상세 주소(탭 BP · 목록 조건을 붙인 것) */
  hrefOf: (payslipId: number) => string;
  employmentTypeLabels: EnumValue[];
  statusLabels: EnumValue[];
}) {
  const amount = (n: number) => `${formatAmount(n)}원`;
  const money = (pick: (v: PayslipSplitTotals) => number) => (r: Row) => amount(pick(r.kind === "sheet" ? r.sibling : r.totals));
  const columns: Column<Row>[] = [
    {
      header: "기간",
      width: "w-[120px]",
      // 합계 줄은 기간 · 형태 · 상태 세 칸을 합친다
      span: (r) => (r.kind === "total" ? 3 : undefined),
      cell: (r) => {
        if (r.kind === "total") return <span className="font-semibold">합계</span>;
        const text = segmentPeriodText(r.sibling.periodStartDate, r.sibling.periodEndDate);
        return r.sibling.payslipId === payslipId ? (
          <span aria-current="page" className="font-semibold">
            {text}
          </span>
        ) : (
          <Link href={hrefOf(r.sibling.payslipId)} className="text-erp-link hover:underline">
            {text}
          </Link>
        );
      },
    },
    { header: "고용형태", width: "w-[90px]", cell: (r) => (r.kind === "sheet" ? labelOf(employmentTypeLabels, r.sibling.employmentType) : null) },
    {
      header: "상태",
      width: "w-[90px]",
      cell: (r) => (r.kind === "sheet" ? <CellView cell={{ text: labelOf(statusLabels, r.sibling.status), style: STATUS_STYLE[r.sibling.status] }} /> : null),
    },
    { header: "과세 지급액", align: "right", divider: true, cell: money((v) => v.taxableGrossAmount) },
    { header: "지급 총액", align: "right", cell: money((v) => v.grossPayAmount) },
    { header: "공제 합계", align: "right", cell: money((v) => v.totalDeductionAmount) },
    { header: "실지급액", align: "right", cell: money((v) => v.netPayAmount) },
  ];
  const rows: Row[] = [...siblings.map((sibling) => ({ kind: "sheet" as const, sibling })), { kind: "total", totals }];
  return (
    <RoundBox title={`같은 달 명세서 ${siblings.length}장`}>
      <div className="pt-[12px]">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => (r.kind === "sheet" ? r.sibling.payslipId : "total")}
          rowState={(r) => (r.kind === "total" ? "group" : r.sibling.payslipId === payslipId ? "current" : undefined)}
        />
      </div>
    </RoundBox>
  );
}
