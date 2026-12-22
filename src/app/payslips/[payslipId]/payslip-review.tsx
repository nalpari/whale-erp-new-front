"use client";

import { TipBody } from "@/app/contracts/contract-tips";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, GuideNote, HelpTip, SummaryStrip, Checkbox, ConfirmDialog, DataTable, RowButton, Tag, TextField, Toggle, useAction, useToast } from "@/components/common";
import { usePagePermission } from "@/components/site/session-gate";
import { FloatingCard } from "@/components/site/floating-card";
import {
  BONUS_ITEM_CODE,
  confirmBlockOf,
  formatAmount,
  hasLockedSibling,
  isBonusLine,
  isItemShown,
  isWithholdingLocked,
  monthLabel,
  itemAmount,
  NEEDS_SPLIT_CONFIRM_TEXT,
  NEEDS_SPLIT_RECALC_TEXT,
  NEEDS_SPLIT_TEXT,
  isRefundable,
  NEGATIVE_DEDUCTION_TOTAL_MESSAGE,
  parseAmount,
  parseItemAmount,
  payslipTotals,
  recalcToastText,
  sendTogetherText,
  splitLabel,
  splitShareText,
  WITHHOLDING_CONFIRM_TEXT,
  WITHHOLDING_LOCKED_TEXT,
  withholdingToggleDisabled,
  type PayslipAdditionalItem,
  type PayslipBonusTypes,
  type PayslipDetail,
  type PayslipItem,
} from "@/lib/payslips";
import { earningFormula, earningHelp, retirementCell, sortDeductions, STATUS_STYLE } from "../payslip-row";
import type { TaxFreeLimits } from "@/app/contracts/new/contract-form-model";
import type { EnumValue } from "@/lib/enums";
import {
  cancelPayslipConfirmation,
  recalculatePayslip,
  confirmPayslip,
  getAdditionalItems,
  getBonusTypes,
  getPreviousValues,
  resendPayslip,
  savePayslip,
  sendPayslip,
  type EditFailure,
} from "./actions";
import {
  addAdditionalLine,
  addBonusLine,
  applyPrevious,
  applyWithholdingTaxes,
  BUSINESS_INCOME_TAX,
  localTaxOf,
  withholdingTaxes,
  BUSINESS_LOCAL_INCOME_TAX,
  blockedRecheck,
  confirmBlockedUntil,
  editSnapshot,
  hasHours,
  HOURS_INPUT,
  hoursTextOf,
  loadedHoursAmount,
  missingHours,
  nextRecheckMs,
  notHalfHours,
  overHours,
  overTaxFreeLimitAmount,
  parseHours,
  RECHECK_FIRST_MS,
  removeLine,
  saveItems,
} from "./payslip-edit";
import { exactFormula, WORK_TABLE_SUM, workHoursText, type WorkBreakdownRow } from "./work-breakdown";
import { hasKeptSplit, SplitDeductionsDialog } from "./split-deductions-dialog";
import { StoreNameWithType } from "@/components/site/store-type-tag";
import { CellView } from "../../staff-members/staff-table";

// 급여명세서 검토의 머리(임시저장 · 확정 · 발송 · 목록)와 왼쪽 「지급 내역」. 데모 docs/demo/staff/payrolls-detail.html(원본
// src/pages/staff/payrolls-detail.mjs)과 목업 docs/mockup/staff/payrolls-detail.html 의 3.3% 원천징수 칸을 옮겼다.
// 데이터는 GET /payslips/:id 이고, 임시저장 · 지난 명세서 불러오기 · 항목 추가(WHALEERP-228)와 확정 · 확정 취소(WHALEERP-230)는
// server action(actions.ts)으로 api 를 부른다. 확정이면 「발송」, 발송 완료면 「재발송」(확인창을 거친다, WHALEERP-231 · 237). 금액 칸 · 두 스위치 · 붙인 추가 공제는 임시저장해야 남고, 합계와 빨간 띠가 따라 바뀐다.
// 성공하면 router.refresh() 로 상세를 다시 받는다 — page 가 updatedAt 을 key 로 줘 화면 상태도 새 값으로 다시 선다.
// 기본급 · 주휴수당 · 연장근로수당은 api 가 근로계약 · 출퇴근 기록으로 계산한다(WHALEERP-227). 「출퇴근으로 다시 계산」은 확인창을 거쳐
// POST /payslips/:id/recalculate 를 부르고(고친 값은 버린다), 가산 스위치는 임시저장 때 api 가 그 값으로 다시 계산한다.
// 경고 띠의 「출퇴근 기록 확인」은 출·퇴근 현황 조회(보정이 필요한 기록)를 그 점포 · 직원 · 급여 기간으로 연다.
// 고칠 수 있는 것은 작성 중 · 검토 중이고 수정 권한이 있을 때뿐이다 — 확정 · 발송 완료는 읽기만 하고 「확정 취소」와 「발송」 · 「재발송」만 둔다(okf/staff.md 급여).
// 상여는 「지급 항목」의 [지급 항목 추가]로 명세서 BP 의 상여 종류를 골라 종류마다 한 줄씩 붙이고 [빼기]로 뗀다 — 빈 종류 있는 상여 줄은 빈 공제 칸처럼 확정을 막는다(옛 「상여」 줄은 세지 않음, D9)(WHALEERP-796).

type Dialog = "save" | "confirm" | "cancel" | "send" | "resend" | "load" | "add" | "bonus" | "recalc" | "split";

const HELP = "text-[12px] leading-[1.5] text-erp-muted";
/** 가산 스위치 도움말 — 근로계약서 툴팁(TipBody)과 같은 모양: 굵은 제목 · 아래 옅은 선, 가운뎃점 항목, 맨 아래 근거(2026-12-07 사용자 지정) */
const PREMIUM_TIP = {
  title: "상시 근로자 5인 이상 사업장",
  items: [
    "연장 · 야간 · 휴일근로에 통상시급의 50%를 더해 지급해야 합니다(휴일근로 8시간 초과분은 100%).",
    "5인 미만 사업장은 가산하지 않아도 됩니다. 근로계약서는 가산수당을 적용한 금액으로 작성되지만, 상시 근로자 5인 미만인 달에는 가산하지 않을 수 있습니다.",
    "상시 근로자 수는 대표자를 빼고 정직원 · 파트타이머 · 일용직을 모두 포함한 지난 1개월 평균입니다.",
  ],
  source: "※ 근로기준법 제56조, 시행령 제7조의2 · 별표 1",
};
/** 3.3% 원천징수 스위치 옆 도움말 — 가산 스위치 도움말과 같은 모양(TipBody) */
const WITHHOLDING_TIP = {
  title: "3.3% 원천징수",
  items: [
    "3.3% 원천징수를 적용하면 [소득세]와 [지방소득세] 대신 [사업소득세 3%]와 [지방소득세 0.3%]가 공제됩니다.",
    "4대보험 공제는 기존과 동일하게 유지됩니다.",
    "3.3%는 비과세 항목을 포함한 지급액계에 매깁니다.",
  ],
  source: "※ 소득세법 제129조(원천징수세율) — 지방소득세는 소득세의 10%",
};
/** api 가 계산하는 지급 항목(CALCULATED_ITEM_CODES) */
const SYSTEM_CALCULATED = new Set(["BASE_PAY", "WEEKLY_HOLIDAY_PAY", "OVERTIME_PAY"]);
const textOf = (amount: number | null) => (amount === null ? "" : formatAmount(amount));

/** 금액 한 줄 — 표 한 줄처럼 왼쪽 항목 이름(아래 계산식 · 안내), 오른쪽 금액 칸. 야간 · 휴일근로수당은 금액 앞에 근무시간 칸. */
function AmountField({
  label,
  value,
  help,
  formula: isFormula = false,
  hours,
  readOnly,
  onChange,
  onRemove,
  reset,
  negative = false,
}: {
  label: string;
  value: string;
  help: string;
  /** 계산해 채우는 칸을 사장님이 고쳤을 때 — 이름 아래 「직접 입력 · 계산값 N」과 [되돌리기](누르면 계산값으로 돌아가 다시 따라 바뀐다) */
  reset?: { amount: number; onClick: () => void };
  /** 도움말이 api 의 계산식(calculationText)이다(WHALEERP-755) */
  formula?: boolean;
  /** 금액 앞 근무시간 칸(시간 글자) — 야간 · 휴일근로수당(WHALEERP-755) */
  hours?: { value: string; onChange: (text: string) => void };
  readOnly: boolean;
  onChange: (text: string) => void;
  /** 붙인 추가 공제 · 상여 줄을 뗀다(고칠 수 있을 때만) */
  onRemove?: () => void;
  /** 맨 앞 「-」를 받는다 — 정산 추가 공제 칸(환급, WHALEERP-826) */
  negative?: boolean;
}) {
  const invalid = Number.isNaN(parseAmount(value, negative));
  // 칸 아래 글자 정리(2026-11-19 사용자 지정) — 「직접 입력」은 칸 안 안내와, 「비과세」는 묶음 제목 「지급 · 비과세」와 같은 말이라 두지 않는다.
  // 계산값(출퇴근 기록으로 api 가 셈한 값)과 api 의 한 줄 계산식은 근로계약서 작성의 계산식처럼 둥근 꺾은선 · 황토 글자(#956013)로 보인다
  // 비과세는 지급 항목 한 목록에 섞여 이름 아래 「비과세」를 보인다(2026-12-11 통합테스트 사용자 지정 — 전엔 묶음 제목과 같은 말이라 뺐다)
  const shownHelp = help === "직접 입력" ? "" : help;
  const formula = isFormula || shownHelp.includes("계산값");
  return (
    // 지급 · 공제를 좌우 두 칸으로 나눈 뒤 칸을 표 한 줄처럼 — 위에서 아래로 쌓이고 금액 칸이 오른쪽 같은 세로선에 선다(2026-12-11 통합테스트 사용자 지정,
    // 전엔 이름 위 · 칸 아래인 칸을 한 줄 세 칸으로 놓았다). 줄 높이는 표 줄 46px, 아래 표 선
    <div className="flex min-h-[46px] items-center gap-[8px] border-b border-erp-thead-line py-[6px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span className="flex items-baseline gap-[6px]">
          <span className="whitespace-nowrap text-[14px] font-medium text-erp-ink">{label}</span>
          {/* 붙인 추가 공제 · 상여의 [빼기]는 이름 바로 뒤 — 어느 줄 것인지 헷갈리지 않고, 금액 칸 세로선을 흐트리지 않는다 */}
          {onRemove && (
            <button
              type="button"
              aria-label={`${label} 빼기`}
              className="shrink-0 cursor-pointer text-[13px] font-medium text-erp-link hover:underline"
              onClick={onRemove}
            >
              빼기
            </button>
          )}
        </span>
        {/* 고친 칸은 계산식 대신 「직접 입력 · 계산값 N」 — 색이 아니라 글자로 가른다(2026-12-11 통합테스트 사용자 지정) */}
        {reset ? (
          <span className="flex items-baseline gap-[6px]">
            <span className={HELP}>직접 입력 · 계산값 {formatAmount(reset.amount)}</span>
            {!readOnly && (
              <button
                type="button"
                aria-label={`${label} 계산값으로 되돌리기`}
                className="shrink-0 cursor-pointer text-[13px] font-medium text-erp-link hover:underline"
                onClick={reset.onClick}
              >
                되돌리기
              </button>
            )}
          </span>
        ) : shownHelp &&
          (formula ? (
            <span className="flex items-start gap-[4px] text-[12px] leading-[1.5] text-[#956013]">
              <span aria-hidden className="mt-[2px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-[#956013]" />
              {shownHelp}
            </span>
          ) : (
            <span className={HELP}>{shownHelp}</span>
          ))}
      </div>
      {/* 근무시간 칸(52px · 「100.5」까지 보이게 안쪽 여백을 줄였다, 뒤에 단위 「h」, 0.5시간 단위) — 임금명세서에 시간 수를 함께 적어야 한다(WHALEERP-755). 저장 때 분으로 보낸다.
          금액이 있는데 비우면 api 가 막는다 */}
      {hours && (
        <span className="flex shrink-0 items-center gap-[4px]">
          <span className="w-[52px] [&_input]:pl-[6px] [&_input]:pr-[8px] [&_input]:text-right">
            <TextField
              value={hours.value}
              inputMode="decimal"
              placeholder={readOnly ? undefined : "시간"}
              readOnly={readOnly}
              aria-label={`${label} 근무시간(시간)`}
              onChange={(e) => {
                const text = e.target.value.trim();
                if (HOURS_INPUT.test(text)) hours.onChange(text);
              }}
            />
          </span>
          <span aria-hidden className="text-[14px] text-erp-label">
            h
          </span>
        </span>
      )}
      {/* 금액은 오른쪽 정렬 — 표 금액 열처럼 자릿수가 맞는다(2026-12-11 통합테스트 사용자 지정) */}
      <span className="w-[104px] shrink-0 [&_input]:pr-[10px] [&_input]:text-right">
        <TextField
          value={value}
          inputMode="numeric"
          placeholder={readOnly ? undefined : "직접 입력"}
          readOnly={readOnly}
          aria-label={label}
          aria-invalid={invalid || undefined}
          // 숫자와 쉼표만 받는다(화면 설계 공통 기준 1번 — 저장 때 칸 오류가 생기지 않게, WHALEERP-633). 붙여 넣은 「원」 · 「₩」 · 공백은 떼고, 그 밖의
          // 글자가 섞인 입력은 통째로 받지 않는다 — 글자만 지우면 「1,000.50」이 「100050」처럼 다른 금액이 된다. 맨 앞 「-」 하나는 모든 칸이 받는다 —
          // 버리면 「-50000」을 칠 때 「50,000」이 남아 부호가 뒤집힌다. 정산 칸이 아니면 잘못된 입력(aria-invalid)으로 두고 저장을 막는다(WHALEERP-826)
          onChange={(e) => {
            const text = e.target.value.replace(/[\s원₩]/g, "");
            if (/^-?[\d,]*$/.test(text)) onChange(text);
          }}
          // 다 친 뒤에 쉼표를 넣는다 — 치는 중에 넣으면 커서가 끝으로 튄다
          onBlur={(e) => {
            const amount = parseAmount(e.target.value, negative);
            if (amount !== null && !Number.isNaN(amount)) onChange(formatAmount(amount));
          }}
        />
      </span>
    </div>
  );
}

/** 읽기 전용 합계 줄 — 금액 줄(AmountField)과 같은 자리 · 높이에 이름 아래 계산식, 오른쪽 금액(칸 없이 글자, 칸 안 글자와 같은 오른쪽 여백). */
function SumRow({ label, formula, amount }: { label: string; formula: string; amount: string }) {
  return (
    <div className="flex min-h-[46px] items-center gap-[8px] border-b border-erp-thead-line py-[6px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span className="whitespace-nowrap text-[14px] font-medium text-erp-ink">{label}</span>
        {formula && (
          <span className="flex items-start gap-[4px] text-[12px] leading-[1.5] text-[#956013]">
            <span aria-hidden className="mt-[2px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-[#956013]" />
            {formula}
          </span>
        )}
      </div>
      <span className="w-[104px] shrink-0 px-[11px] text-right text-[14px] font-semibold text-erp-ink tabular-nums">{amount.replace(/ 원$/, "")}</span>
    </div>
  );
}

/** 금액 줄 묶음 — 표처럼 위에 표 선을 긋고 줄을 아래로 쌓는다. */
function Rows({ children }: { children: ReactNode[] }) {
  if (!children.flat().length) return null;
  return <div className="flex flex-col [&>div:last-child]:border-b-0">{children}</div>;
}

/** 경고 띠(데모 band). risk 면 빨강 바탕, warn(검토가 필요한 띠)이면 연한 노랑 바탕 · 황토 글자 — 게시일 꼬리표 · 근태 지각과 같은 노랑(2026-11-23 사용자 지정, 전엔 회색 바탕). */
export function Band({
  title,
  desc,
  actions,
  risk,
  warn,
  inline,
}: {
  title: string;
  desc?: string;
  actions?: ReactNode;
  risk?: boolean;
  /** 제목 앞에 경고 삼각형 — 검토가 필요한 띠(2026-11-19 사용자 지정) */
  warn?: boolean;
  /** 본문이 할 일 한 문장뿐이면 제목 뒤에 이어 한 줄로(2026-11-19 사용자 지정) */
  inline?: boolean;
}) {
  return (
    <div
      role={risk ? "alert" : undefined}
      className={`flex min-h-[46px] items-center gap-[12px] rounded-[2px] border px-[16px] py-[12px] ${risk ? "border-erp-off bg-erp-off-bg" : warn ? "border-[#e8a33d]/50 bg-[#fff6e5]" : "border-erp-panel-line bg-erp-thead-bg"}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
        <p className={`flex items-center gap-[6px] text-[14px] font-semibold ${risk ? "text-erp-off" : warn ? "text-[#956013]" : "text-erp-ink"}`}>
          {warn && (
            // 삼각형 느낌표 — 지각과 같은 노랑(#e8a33d, 토큰 없음 · 근태 요약 막대와 같은 값). 막는 것이 아니라 살펴보라는 뜻이라 빨강 대신 노랑
            <svg aria-hidden viewBox="0 0 20 20" className="size-[18px] shrink-0">
              <path d="M10 2.5 18.5 17h-17L10 2.5Z" fill="#e8a33d" stroke="#e8a33d" strokeWidth="1.2" strokeLinejoin="round" />
              <path d="M10 8v4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="10" cy="14.4" r="1" fill="#fff" />
            </svg>
          )}
          {title}
          {inline && desc && <span className="font-normal">{desc}</span>}
        </p>
        {!inline && desc && <p className={`text-[14px] leading-[1.6] ${risk ? "text-erp-off" : warn ? "text-[#956013]" : "text-erp-ink"}`}>{desc}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-[6px]">{actions}</div>}
    </div>
  );
}

/** 일자별 근무 내역의 소계 줄(주간 소계 · 주휴 수당 · 급여 소계 등)은 시간 · 시급 · 금액도 굵게(2026-12-11 통합테스트 사용자 지정) */
// 합계 줄 글자 굵기 — 한 달 합계의 항목 줄(기본급 · 연장근로수당 · 주휴수당)은 500, 급여 소계 · 주간 소계는 600. 다 600 이면 한 덩어리로 보여
// 급여 소계가 눈에 띄지 않았다(2026-12-11 통합테스트 사용자 지정)
const summaryWeight = (r: WorkBreakdownRow) => (r.key.startsWith("month/") ? "font-medium" : "font-semibold");
const bold = (r: WorkBreakdownRow, text: string) => (r.kind === "summary" && text ? <span className={summaryWeight(r)}>{text}</span> : text);

/** 일자별 근무 내역이 대신 보이는 지급 항목 */
const WORK_BREAKDOWN_ITEMS = new Set(["BASE_PAY", "WEEKLY_HOLIDAY_PAY"]);
// 지급 항목 중 늘 펼쳐 두지 않고 [지급 항목 추가]로 붙이는 수당 — 기본급 · 주휴수당 · 연장근로수당 · 비과세만 늘 보이고, 이것들은 금액 · 시간을 넣었거나
// 붙인 것만 줄로 보인다. 추가근로수당은 정해진 뜻 없이 사장님이 쓰는 칸이다(2026-12-11 통합테스트 사용자 지정). 정직원도 같다(같은 날 사용자 지정 —
// 전엔 파트타이머만, 정직원은 수당 칸을 모두 미리 펼쳐 두었다)
const ADDABLE_EARNINGS = ["EXTRA_WORK_PAY", "NIGHT_WORK_PAY", "HOLIDAY_WORK_PAY", "ANNUAL_LEAVE_PAY"];
const OPTIONAL_EARNINGS = new Set(ADDABLE_EARNINGS);

type PreviewLine = { key: number; name: string; amount: number };
/** 명세서 「계산 방법」 표 한 줄 — 항목 · 산출식 · 금액 */
type CalculationRow = { key: number; name: string; formula: string; amount: number };

const previewWon = (n: number) => `${formatAmount(n)} 원`;

/**
 * [미리보기] — 직원이 받는 명세서를 일반 급여명세서 표처럼 그린다. 지급 항목 | 공제 항목을 한 표에 나란히 두어 머리 · 항목 줄 · 지급액계 · 공제액계 ·
 * 실지급액이 늘 같은 줄에서 시작하고 끝난다 — 줄 수가 적은 쪽은 빈 칸(2026-12-11 통합테스트 사용자 지정 — 전엔 합계 세 줄뿐이었다).
 * 금액은 오른쪽 정렬 · 「원」, 지금 칸의 값(저장 전 값)이다
 */
function PayslipPreview({
  title,
  sub,
  earnings,
  deductions,
  totals,
  workTable,
  calculationRows,
}: {
  title: string;
  sub: string;
  earnings: PreviewLine[];
  deductions: PreviewLine[];
  totals: { gross: number; deduction: number; net: number };
  /** 파트타이머의 일자별 근무 내역 표(없으면 null) — 지급 · 공제 표 위 */
  workTable?: ReactNode;
  /** 「계산 방법」 표 줄 — 지급 · 공제 표 아래(근로기준법 시행령 제27조의2) */
  calculationRows: CalculationRow[];
}) {
  const rows = Math.max(earnings.length, deductions.length, 1);
  // 검토 화면 지급 · 공제 상자와 같은 색 — 바깥 연회청(erp-brand-soft) 테두리, 머리 · 합계 줄 표 머리 바탕에 #c9d1de 선, 실지급액은 짙은 줄(erp-nav) 흰 글자(2026-12-11 통합테스트 사용자 지정)
  const cell = "h-[34px] border border-[#c9d1de] px-[10px]";
  // 항목 줄 사이는 가로선 없이 세로선만 — 머리 아래 · 합계 위에만 가로선(2026-12-11 통합테스트 사용자 지정)
  // 항목 줄은 26px 로 촘촘히 — 32px 는 줄 사이가 멀었다(2026-12-11 통합테스트 사용자 지정)
  const body = "h-[26px] border-x border-[#c9d1de] px-[10px]";
  // 항목 이름과 금액 사이 세로선은 두지 않는다 — 지급 | 공제 가운데 선만(2026-12-11 통합테스트 사용자 지정)
  const name = `${body} border-r-0 text-left text-erp-label`;
  const amount = `${cell} border-l-0 text-right tabular-nums`;
  const bodyAmount = `${body} border-l-0 text-right tabular-nums`;
  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-col gap-[4px]">
        <p className="text-[15px] font-semibold text-erp-ink">{title}</p>
        <p className="text-[13px] text-erp-label">{sub}</p>
      </div>
      {workTable && (
        <div className="flex flex-col gap-[8px]">
          <p className="text-[14px] font-semibold text-erp-ink">일자별 근무 내역</p>
          {workTable}
        </div>
      )}
      <div className="overflow-hidden rounded-[4px] border border-erp-brand-soft [&_tr>*:first-child]:border-l-0 [&_tr>*:last-child]:border-r-0 [&_thead_tr>*]:border-t-0 [&_tfoot_tr:last-child>*]:border-b-0">
      <table className="w-full table-fixed border-collapse text-[14px] text-erp-ink">
        <colgroup>
          <col />
          <col className="w-[130px]" />
          <col />
          <col className="w-[130px]" />
        </colgroup>
        <thead>
          <tr className="bg-erp-subtle font-semibold">
            <th scope="colgroup" colSpan={2} className={`${cell} text-center`}>
              지급 항목
            </th>
            <th scope="colgroup" colSpan={2} className={`${cell} text-center`}>
              공제 항목
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td className={name}>{earnings[i]?.name}</td>
              <td className={bodyAmount}>{earnings[i] && previewWon(earnings[i].amount)}</td>
              <td className={name}>{deductions[i]?.name}</td>
              <td className={bodyAmount}>{deductions[i] && previewWon(deductions[i].amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="font-semibold">
          <tr className="bg-erp-thead-bg">
            <th scope="row" className={`${cell} border-r-0 text-left`}>
              지급액계
            </th>
            <td className={amount}>{previewWon(totals.gross)}</td>
            <th scope="row" className={`${cell} border-r-0 text-left`}>
              공제액계
            </th>
            <td className={amount}>{previewWon(totals.deduction)}</td>
          </tr>
          <tr className="bg-erp-nav text-white">
            <th scope="row" colSpan={3} className="h-[46px] border border-erp-nav px-[10px] text-left text-[15px]">
              실지급액
            </th>
            <td className="h-[46px] border border-erp-nav px-[10px] text-right text-[18px] tabular-nums">{previewWon(totals.net)}</td>
          </tr>
        </tfoot>
      </table>
      </div>
      {/* 계산 방법 — 지급 · 공제 표보다 한 단계 가볍게: 옅은 바깥 선(표 선 색) · 머리는 바탕 없이 13px 회색 + 아래 선 하나, 줄 사이 가로선 없이 26px 줄 ·
          13px(2026-12-11 통합테스트 사용자 지정 — 지급 · 공제 표와 같은 진한 선 · 34px 줄은 너무 강조돼 보였다). 항목(150) · 산출식(남는 폭) · 금액(130) */}
      {calculationRows.length > 0 && (
        // 영역을 통으로 흐린 회색(표 머리 바탕 #f8f9fb, 두 바탕 규칙의 둘째 색) 상자로 감싼다 — 지급 · 공제 표와 갈리고 참고 영역으로 읽힌다(2026-12-11 통합테스트 사용자 지정)
        // 상자 테두리는 표 선 색(#e9edf5) 1px, 제목 앞에 당구장 표시 「※」(같은 날 사용자 지정)
        <div className="flex flex-col gap-[6px] rounded-[4px] border border-erp-thead-line bg-erp-thead-bg px-[16px] py-[12px]">
          <p className="text-[14px] font-semibold text-erp-ink">※ 계산 방법</p>
          <table className="w-full table-fixed border-collapse rounded-[4px] text-[13px] text-erp-ink">
            <colgroup>
              <col className="w-[150px]" />
              <col />
              <col className="w-[130px]" />
            </colgroup>
            <thead>
              <tr className="h-[28px] border-b border-erp-button-line text-erp-label">
                <th scope="col" className="px-[10px] text-left font-medium">
                  항목
                </th>
                <th scope="col" className="px-[10px] text-left font-medium">
                  산출식
                </th>
                <th scope="col" className="px-[10px] text-right font-medium">
                  금액
                </th>
              </tr>
            </thead>
            <tbody className="[&>tr:first-child>td]:pt-[4px]">
              {calculationRows.map((r) => (
                <tr key={r.key} className="h-[24px]">
                  <td className="px-[10px] text-left text-erp-label">{r.name}</td>
                  <td className="px-[10px] text-left tabular-nums">{r.formula}</td>
                  <td className="px-[10px] text-right tabular-nums">{previewWon(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 파트타이머 [항목 추가] 팝업 목록의 열 — 항목(남는 폭) · 구분(꼬리표) · 상태(「추가됨」)
const ADD_ROW_GRID = "grid grid-cols-[minmax(0,1fr)_64px_64px] items-center gap-[8px] px-[12px]";
/** 공제 항목 추가 팝업 — 구분 열 없이 항목 · 상태 */
const ADD_ROW_GRID_DEDUCTION = "grid grid-cols-[minmax(0,1fr)_64px] items-center gap-[8px] px-[12px]";

/** 파트타이머 [항목 추가] 팝업의 한 줄 — 체크 상자 · 이름 | 구분 꼬리표 | 「추가됨」. 이미 붙인 줄은 체크 · 잠금(공제 항목 추가 팝업과 같다) */
function AddRow({ label, kind, added, checked, onChange }: { label: string; kind?: "수당" | "상여"; added: boolean; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <li className={`${kind ? ADD_ROW_GRID : ADD_ROW_GRID_DEDUCTION} h-[42px] border-b border-erp-divider last:border-b-0`}>
      <span className="min-w-0">
        <Checkbox label={label} checked={checked} disabled={added} onChange={(e) => onChange(e.target.checked)} />
      </span>
      {kind && (
        <span className="text-center">
          {/* 수당 · 상여는 글자 · 선은 같고 바탕만 가른다 — 수당 회색 · 상여 연한 파랑(점포 유형 꼬리표 「직영 · 가맹」과 같은 방식, 2026-12-11 통합테스트 사용자 지정) */}
          <span
            className={`inline-block rounded-[2px] border border-erp-thead-line px-[4px] py-px text-[14px] font-medium whitespace-nowrap text-erp-sub ${kind === "상여" ? "bg-erp-on-bg" : "bg-erp-thead-bg"}`}
          >
            {kind}
          </span>
        </span>
      )}
      <span className="text-center text-[13px] font-medium text-erp-label">{added ? "추가됨" : ""}</span>
    </li>
  );
}

/**
 * 지급 · 공제 한 칸 — 제목 줄(52px, 오른쪽 끝 계산 설정 스위치), 금액 줄 목록, 맨 아래 묶음 합계 줄(지급액계 · 공제액계). 동작 버튼은 상자 위 한 줄에 모았다
 * (2026-12-11 통합테스트 사용자 지정 — 전엔 회색 제목 줄 합계 · 몸통 도구 줄)
 */
function GroupBox({
  id,
  title,
  total,
  tools,
  notice,
  totalLabel,
  operator,
  children,
}: {
  /** 합계 줄 왼쪽 끝(두 칸 사이 세로선) 위 셈 기호 — 공제 칸에 「−」 */
  operator?: string;
  /** 맨 아래 합계 줄 이름 — 「지급액계」 · 「공제액계」 */
  totalLabel: string;
  /** 「검토 사유」의 「금액 칸으로 이동」이 가리키는 자리 */
  id?: string;
  title: string;
  /** 묶음 합계 — 맨 아래 합계 줄 */
  total?: number;
  /** 제목 줄 오른쪽 끝 — 계산 설정 스위치 */
  tools?: ReactNode;
  /** 버튼 줄 아래 안내(3.3% 를 켰는데 4대보험 가입 직원) */
  notice?: ReactNode;
  children: ReactNode;
}) {
  return (
    // 지급 · 공제는 좌우 두 카드 — 흰 바탕 · 패널 선 · 4px, 제목 줄 오른쪽 [항목 추가], 도구 줄(스위치 · 불러오기), 줄 목록, 맨 아래 합계 띠(지급액계 · 공제액계).
    // 아이콘은 두지 않는다(2026-12-11 통합테스트 사용자 지정 시안). 테두리 · 제목 줄 아래 선은 확인 상자(RoundBox)와 같은 #c9d1de — 패널 선은 흐렸다(같은 날 사용자 지정)
    <section id={id} className="flex min-w-0 flex-1 scroll-mt-[24px] flex-col bg-white">
      {/* 제목 줄 — 제목 · 계산 설정 스위치(5인 이상 사업장 · 3.3% 원천징수)(2026-12-11 통합테스트 사용자 지정) */}
      <div className="flex min-h-[52px] items-center gap-x-[12px] border-b border-[#c9d1de] bg-erp-thead-bg px-[16px] py-[8px]">
        <h3 className="shrink-0 text-[15px] font-semibold text-erp-ink">{title}</h3>
        {/* 스위치는 제목 줄 오른쪽 끝 — 두 칸 스위치가 같은 자리에 선다(2026-12-11 통합테스트 사용자 지정) */}
        {tools && <span className="ml-auto flex min-w-0 items-center">{tools}</span>}
      </div>
      {notice && <div className="border-b border-erp-divider px-[16px] py-[10px]">{notice}</div>}
      <div className="flex flex-1 flex-col px-[16px]">
        {children}
      </div>
      {/* 맨 아래 묶음 합계(지급액계 · 공제액계) — 두 칸 높이가 같아 같은 높이에 서고, 바로 아래 실지급액 줄과 「지급 − 공제 = 실지급액」으로 읽힌다(2026-12-11 통합테스트 사용자 지정 — 제목 줄 합계는 뺐다) */}
      {total !== undefined && (
        <div className="relative flex min-h-[46px] items-center gap-[8px] border-t border-[#c9d1de] bg-erp-thead-bg px-[16px]">
          {/* 두 칸 합계 사이 세로선 위 셈 기호(−) — 지급액계 − 공제액계 = 실지급액으로 읽힌다(2026-12-11 통합테스트 사용자 지정, 예전 합계 띠의 22px 흰 동그라미와 같은 모양) */}
          {operator && (
            <span
              aria-hidden
              className="absolute top-1/2 left-0 z-[1] grid size-[22px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[#c9d1de] bg-white text-[14px] leading-none text-erp-label"
            >
              {operator}
            </span>
          )}
          <span className="flex-1 text-[14px] font-semibold text-erp-ink">{totalLabel}</span>
          <span className="whitespace-nowrap text-[15px] font-semibold text-erp-ink tabular-nums">
            {formatAmount(total)}
            <span className="ml-[4px] text-[14px] font-normal text-erp-label">원</span>
          </span>
        </div>
      )}
    </section>
  );
}

/** 묶음 제목 줄(데모 sectionHead). */
export function SectionHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-[6px]">
      <h2 className="flex-1 text-[18px] font-semibold text-erp-ink">{title}</h2>
      {children}
    </div>
  );
}

/**
 * 다시 계산 · 저장 · 불러오기 뒤 스크롤 자리 — 확인창이 닫히며 포커스를 연 버튼으로 돌려 스크롤이 튀고, 새 데이터로 검토 화면을 통째로 다시 그려(key=updatedAt)
 * 한 번 더 흔들렸다(2026-12-11 통합테스트 사용자 지정). 누르기 전 스크롤 상자들의 위치를 적어 두고, 확인창이 닫힌 뒤 · 다시 그린 뒤 그 자리로 돌린다.
 * 스크롤 상자는 레이아웃 쪽이라 다시 그려도 같은 요소다.
 */
let keptScroll: [HTMLElement, number][] | null = null;
// [출퇴근으로 다시 계산] 뒤 다시 그릴 때 3.3% 두 칸을 모두 셈한 값으로 — api 는 3.3% 를 다시 셈하지 않아 저장된 값이 바뀌기 전 지급액계로 남아 있다.
// 다시 불러온 명세서 id 로 둔다 — 다시 그려지기 전에 다른 명세서로 옮기면 그 명세서의 직접 고친 값을 덮지 않게(2026-12-11 통합테스트 리뷰)
let taxRecalculatedFor: number | null = null;

/** 가산 스위치를 바꿨을 때 연장근로수당 — api repriceOvertime 과 같은 식: 날마다 연장 분 × 시급 × 배율(1.5 · 1) 반올림, 앞 달 근무 연장 가산은 켤 때 주마다 분 × 시급 × 0.5 반올림 */
function repricedOvertime(b: NonNullable<PayslipDetail["workBreakdown"]>, premium: boolean): number {
  const [numerator, denominator] = premium ? [3, 2] : [1, 1];
  return b.weeks.reduce(
    (total, w) =>
      total +
      w.days.reduce((t, d) => t + Math.round((d.overtimeMinutes * d.hourlyWage * numerator) / (60 * denominator)), 0) +
      (w.priorMonthOvertimeMinutes > 0 && w.priorMonthOvertimeHourlyWage !== null
        ? Math.round((w.priorMonthOvertimeMinutes * w.priorMonthOvertimeHourlyWage * (numerator - denominator)) / (60 * denominator))
        : 0),
    0,
  );
}
const scrollBoxesOf = (el: HTMLElement | null) => {
  const out: HTMLElement[] = [];
  for (let n = el?.parentElement ?? null; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight) out.push(n);
  return out;
};
const restoreScroll = () => keptScroll?.forEach(([box, top]) => (box.scrollTop = top));

export function PayslipReview({
  payslip,
  band,
  listHref,
  today,
  statusLabel,
  employmentTypeLabel,
  employmentTypeLabels,
  workBreakdown,
  payDate,
  taxFreeLimits,
  siblingsCard,
  aside,
}: {
  payslip: PayslipDetail;
  /** 위쪽 경고 띠(reviewBand). 없으면 null */
  band: { title: string; desc: string; inline: boolean } | null;
  listHref: string;
  /** 오늘(한국 날짜) — 서버가 정해 넘긴다. 화면에서 다시 재면 서버 렌더와 날짜가 어긋날 수 있다 */
  today: string;
  /** 상태 한글(GET /enums PayslipStatus) — 제목 아래 줄의 상태 배지 */
  statusLabel: string;
  /** 고용형태 한글(GET /enums EmploymentType) — 제목 아래 줄 */
  employmentTypeLabel: string;
  /** 고용형태 한글 목록 — [합계로 나눠 넣기] 창의 장 이름(WHALEERP-821) */
  employmentTypeLabels: EnumValue[];
  /** 나눈 장이면 「같은 달 명세서」 상자(page 가 다른 장 링크와 함께 그린다, WHALEERP-821), 아니면 null */
  siblingsCard: ReactNode;
  /**
   * 일자별 근무 내역 표 줄과 아래 안내(WHALEERP-794) — page 가 상세의 workBreakdown 과 GET /enums 로 만든다. null 이면 표가 없다(정직원 · 미계산 · 옛 명세서).
   * 가산 스위치 저장 · 다시 계산 뒤에는 router.refresh() 로 받은 새 상세의 값이 온다 — 화면에서 다시 셈하지 않는다
   */
  workBreakdown: { rows: WorkBreakdownRow[] } | null;
  /** 급여지급일(YYYY-MM-DD) — 근로계약서 임금지급일로 page 가 셈한다. 모르면 null */
  payDate: string | null;
  /** 식대 · 자가운전보조금 월 비과세 상한(공통코드, WHALEERP-817) — 두 칸이 넘는 값을 받지 않는다. 받지 못했으면 null(막지 않는다) */
  taxFreeLimits: TaxFreeLimits | null;
  /** 오른쪽 단(검토 대상 항목 · 급여 산정 기준 · 처리 이력) */
  aside: ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const saveDraft = useAction(savePayslip, { overlay: false });
  const loadPrevious = useAction(getPreviousValues, { overlay: false });
  const loadAdditionalItems = useAction(getAdditionalItems, { overlay: false });
  const loadBonusTypes = useAction(getBonusTypes, { overlay: false });
  const confirmOne = useAction(confirmPayslip, { overlay: false });
  const recalculate = useAction(recalculatePayslip, { overlay: false });
  const cancelConfirmation = useAction(cancelPayslipConfirmation, { overlay: false });
  const sendOne = useAction(sendPayslip, { overlay: false });
  const resendOne = useAction(resendPayslip, { overlay: false });
  const canUpdate = usePagePermission().update;
  const editable = canUpdate && (payslip.status === "DRAFTING" || payslip.status === "REVIEWING");
  const isPartTime = payslip.employmentType === "PART_TIME";
  const month = payslip.periodStartDate.slice(0, 7);
  // 급여 기간이 끝나기 전(퇴직 · 계약 종료면 그다음 날 전)에는 [확정]을 막고 그날을 알린다(WHALEERP-690)
  const blockedUntil = confirmBlockedUntil(payslip.confirmableFrom, today);
  const retirement = retirementCell(payslip.retiredDate, today);
  // 나누지 않은 섞인 명세서(needsSplit) · 3.3% 를 켤 수 없는 장에 켜진 채 저장된 옛 명세서는 [확정]을 끈다(WHALEERP-821, api 422 와 같은 판정)
  const confirmBlock = confirmBlockOf(payslip);
  // 4대보험 가입 근로계약의 파트타이머 장은 3.3% 를 켤 수 없다 — 꺼진 채 잠그고, 켜진 채 남은 옛 명세서는 끌 수만 있다(WHALEERP-821, PAY-03)
  const withholdingLocked = isWithholdingLocked(payslip);
  // 나눈 장의 이름 「12월 · 파트타이머(12/1 ~ 12/6)」(WHALEERP-821)
  const sheetLabel = payslip.isSplit ? splitLabel(payslip.periodStartDate, payslip.periodEndDate, employmentTypeLabel) : null;
  const { deductionSplit } = payslip;
  const splitLocked = deductionSplit ? hasLockedSibling(payslip.siblings) : false;
  // [발송] 확인 창 「같은 달 N장을 함께 보냅니다」 — api 상세 sendTogetherCount(결정 기록 18)가 2 이상일 때만, siblings 상태로 세지 않는다
  const sendTogether = sendTogetherText(payslip.sendTogetherCount);

  // [합계로 나눠 넣기] 창이 실패 · 다시 불러오기로 상세를 다시 받던 중이면(page 가 updatedAt 을 key 로 줘 이 화면이 새로 선다) 창을 연 채로 시작한다(WHALEERP-829)
  // 나눌 수 없게 된 장이면(버튼이 막히는 때) 실패 문장이 있을 때만 연다
  const [dialog, setDialog] = useState<Dialog | null>(() =>
    deductionSplit && hasKeptSplit(payslip.payslipId, deductionSplit.items.length > 0 && !splitLocked) ? "split" : null,
  );
  const [failure, setFailure] = useState<EditFailure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();
  const open = (next: Dialog) => {
    setFailure(null);
    setDialog(next);
  };
  const close = () => {
    if (!busy) setDialog(null);
  };
  const [premium, setPremium] = useState(payslip.isPremiumApplied);
  const [withholding, setWithholding] = useState(payslip.isWithholdingApplied);
  const [items, setItems] = useState(payslip.items);
  const [rawTexts, setTexts] = useState(() => new Map(payslip.items.map((i) => [i.payslipItemId, textOf(itemAmount(i))])));
  // 3.3% 원천징수 두 칸(사업소득세 · 지방소득세)은 화면이 지급액계로 셈해 채운다(2026-12-11 통합테스트 사용자 지정 — api 는 아직 계산하지 않는다).
  // 사장님이 이 화면에서 직접 고친 칸만 manualTax 에 두고 그대로 둔다. 칸을 비우면 다시 셈한 값을 따른다.
  // 열 때는 모두 셈한 값으로 채운다 — 저장된 값이 지급액이 바뀌기 전 값이면 그대로 남아 지급액을 고쳐도 따라 바뀌지 않았다(2026-12-11 통합테스트 사용자 지정)
  const amountsOf = (m: ReadonlyMap<number, string>) => new Map(items.map((i) => [i.payslipItemId, parseItemAmount(i, m.get(i.payslipItemId) ?? "")]));
  // 저장된 3.3% 값이 저장된 지급액계로 셈한 값과 다르면 사장님이 직접 고쳐 저장한 칸이다 — 열 때 그 칸은 그대로 둔다. 전엔 열 때 모두 셈한 값으로 채워
  // 직접 고쳐 저장한 값이 다시 열면 사라졌다(2026-12-11 통합테스트 사용자 지정). [출퇴근으로 다시 계산] 바로 뒤에는 모두 셈한 값으로(taxRecalculated)
  const [manualTax, setManualTax] = useState<ReadonlySet<number>>(() => {
    if (taxRecalculatedFor === payslip.payslipId || !payslip.isWithholdingApplied) return new Set();
    const saved = new Map(payslip.items.map((i) => [i.payslipItemId, itemAmount(i)]));
    const { income } = withholdingTaxes(payslipTotals(payslip.items, saved, payslip.isWithholdingApplied, payslip).gross);
    const incomeLine = payslip.items.find((i) => i.itemCode === BUSINESS_INCOME_TAX);
    const localLine = payslip.items.find((i) => i.itemCode === BUSINESS_LOCAL_INCOME_TAX);
    const savedIncome = incomeLine ? saved.get(incomeLine.payslipItemId) : null;
    const savedLocal = localLine ? saved.get(localLine.payslipItemId) : null;
    const manual = new Set<number>();
    if (incomeLine && savedIncome != null && savedIncome !== income) manual.add(incomeLine.payslipItemId);
    if (localLine && savedLocal != null && savedIncome != null && savedLocal !== localTaxOf(savedIncome)) manual.add(localLine.payslipItemId);
    return manual;
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  // 5인 이상 스위치를 바꾸면 연장근로수당을 화면에서 바로 새 배율로 보인다(2026-12-11 통합테스트 사용자 지정 — 전엔 임시저장해야 바뀌어 스위치가 듣지 않는 것 같았다).
  // 계산값 그대로인 칸만(직접 고친 값은 api 처럼 지킨다) · 일자별 근무 내역이 있으면 api 와 같은 식(repricedOvertime — 계산값 × 배율 비는 앞 달 근무 연장 가산이
  // 섞이면 틀렸다, 2026-12-11 통합테스트 리뷰), 없으면(정직원) 저장된 계산값 × 새 배율 ÷ 저장 배율. 저장할 때는 저장된 금액을 보내 api 가 날마다 반올림해 다시 셈하게 한다
  // (화면 값을 보내면 api 가 고친 값으로 본다). 칸을 고치면 이 미리 셈을 그만둔다
  const overtimeLine = payslip.items.find((i) => i.itemCode === "OVERTIME_PAY");
  const overtimePendingPreview =
    overtimeLine &&
    premium !== payslip.isPremiumApplied &&
    overtimeLine.calculatedAmount !== null &&
    // 칸이 계산값과 같으면 고치지 않은 것 — 저장된 고친 값(adjustedAmount)이 있어도 [되돌리기]로 계산값에 맞췄으면 새 배율을 따른다(2026-12-11 통합테스트)
    parseAmount(rawTexts.get(overtimeLine.payslipItemId) ?? "") === overtimeLine.calculatedAmount
      ? payslip.workBreakdown
        ? repricedOvertime(payslip.workBreakdown, premium)
        : Math.round((overtimeLine.calculatedAmount * (premium ? 3 : 2)) / (payslip.isPremiumApplied ? 3 : 2))
      : null;
  const shownRaw =
    overtimeLine && overtimePendingPreview !== null ? new Map(rawTexts).set(overtimeLine.payslipItemId, formatAmount(overtimePendingPreview)) : rawTexts;
  const texts = withholding
    ? applyWithholdingTaxes(items, shownRaw, manualTax, payslipTotals(items, amountsOf(shownRaw), withholding, payslip).gross)
    : shownRaw;
  const setText = (id: number, text: string) => {
    const line = items.find((i) => i.payslipItemId === id);
    if (line && (line.itemCode === BUSINESS_INCOME_TAX || line.itemCode === BUSINESS_LOCAL_INCOME_TAX))
      setManualTax((m) => {
        const n = new Set(m);
        if (text.trim() === "") n.delete(id);
        else n.add(id);
        return n;
      });
    setTexts((m) => new Map(m).set(id, text));
  };
  // 야간 · 휴일근로수당의 근무시간 칸(시간 글자, WHALEERP-755)
  const [hours, setHours] = useState(() => new Map(payslip.items.filter(hasHours).map((i) => [i.payslipItemId, hoursTextOf(i.workMinutes)])));
  // 저장하지 않은 바뀜 — 확정은 저장된 값으로 하므로 먼저 임시저장하게 한다
  const snapshot = (lines: PayslipItem[], values: Map<number, string>, p: boolean, w: boolean, h: Map<number, string>) =>
    editSnapshot(lines, values, h, p, w);
  // 저장된 값 기준 — 3.3% 칸을 화면이 새로 셈해 채웠으면 저장하지 않은 바뀜으로 본다
  const [saved] = useState(() => snapshot(items, rawTexts, premium, withholding, hours));
  const dirty = snapshot(items, texts, premium, withholding, hours) !== saved;
  // [출퇴근으로 다시 계산] 바로 뒤에 다시 그린 화면인지 — 그렇다면 셈한 3.3% 두 칸을 곧바로 임시저장한다(아래 save 뒤 effect).
  // api 는 다시 계산할 때 3.3% 줄을 셈하지 않아 옛 세액이 남는다 — 저장하지 않고 나갔다 다시 열면 그 옛 세액이 직접 고친 값으로 보이고
  // 바뀐 것이 없어 [확정]이 열려 틀린 세액으로 확정될 수 있었다(2026-12-16 통합테스트 리뷰)
  const taxSavePending = useRef(taxRecalculatedFor === payslip.payslipId && payslip.isWithholdingApplied);
  // [확정]이 막혀 있으면 확정 가능일이 된 뒤 화면을 새로 받아 서버가 새 날짜(today)로 다시 판정하게 한다 — 열어 둔 채 그날이 와도 풀리게(WHALEERP-690).
  // 브라우저의 한국 날짜가 확정 가능일에 닿았을 때만 새로 받는다(그 전 자정에는 받지 않는다, blockedRecheck). 받았는데도 막혀 있으면(PC 시계가 빠름)
  // 1분에서 두 배씩 늘려 30분 간격까지 다시 본다 — 시계가 며칠 빨라도 자주 받지 않게. 풀리면 blockedUntil 이 null 이 되어 멈춘다.
  // 화면 · 창으로 돌아왔을 때는 볼 때가 지났으면(잠자기로 타이머가 밀림) 바로 본다 — 이벤트가 둘 와도 한 번, 간격은 그대로. 처음 열 때는 바로 받지 않는다.
  // 저장하지 않은 입력이 있으면 미룬다 — 그사이 다른 사람이 저장했으면 새로 받을 때 입력이 사라질 수 있다(확정도 어차피 저장 뒤에만 된다).
  const rootRef = useRef<HTMLDivElement>(null);
  // 새 데이터로 다시 그려졌으면 누르기 전 스크롤 자리로 — 그리기 전에 돌려 화면이 움직여 보이지 않게
  useLayoutEffect(() => {
    taxRecalculatedFor = null;
    if (!keptScroll) return;
    restoreScroll();
    keptScroll = null;
  }, []);
  useEffect(() => {
    if (blockedUntil === null || dirty) return;
    let timer: ReturnType<typeof setTimeout>;
    let retryMs = RECHECK_FIRST_MS;
    let dueAt = 0;
    const schedule = (delayMs: number) => {
      clearTimeout(timer);
      dueAt = Date.now() + delayMs;
      timer = setTimeout(check, delayMs);
    };
    const check = () => {
      const plan = blockedRecheck(blockedUntil, new Date(), retryMs);
      if (plan.refresh) {
        router.refresh();
        retryMs = nextRecheckMs(retryMs);
      } else retryMs = RECHECK_FIRST_MS;
      schedule(plan.delayMs);
    };
    const handleReturn = () => {
      if (document.visibilityState === "visible" && Date.now() >= dueAt) check();
    };
    // 방금 서버가 그린 화면이라 처음에는 받지 않고 다음 볼 때를 잡는다
    const first = blockedRecheck(blockedUntil, new Date(), retryMs);
    schedule(first.refresh ? retryMs : first.delayMs);
    document.addEventListener("visibilitychange", handleReturn);
    window.addEventListener("focus", handleReturn);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleReturn);
      window.removeEventListener("focus", handleReturn);
    };
  }, [blockedUntil, dirty, router]);

  // 4대보험 줄은 근로계약의 가입 체크대로만(api 가 상세에 준 가입 여부, WHALEERP-756) — 보이지 않는 줄은 합계 · 빈 칸에서도 세지 않는다
  const totals = payslipTotals(items, amountsOf(texts), withholding, payslip);
  const shown = items.filter((i) => isItemShown(i, withholding, payslip));
  // 미리보기 줄 — 지금 칸의 금액(저장 전 값)으로, 0 원 · 빈 칸은 직원 명세서처럼 뺀다(2026-12-11 통합테스트 사용자 지정)
  const previewLines = (list: readonly PayslipItem[]) =>
    list.flatMap((i) => {
      const amount = parseItemAmount(i, texts.get(i.payslipItemId) ?? "");
      // 3.3% 원천징수(사업소득)에는 비과세가 없어 「(비과세)」를 붙이지 않는다(2026-12-11 통합테스트 리뷰)
      return amount === null || Number.isNaN(amount) || amount === 0 ? [] : [{ key: i.payslipItemId, name: i.itemName + (i.isTaxFree && !withholding ? "(비과세)" : ""), amount }];
    });
  // 야간 · 휴일근로수당 근무시간 칸의 지금 값(분) — 도움말이 저장된 「2.0시간」 대신 지금 입력을 따르게(PR #336 재검사)
  // [지급 항목 추가]로 붙인 수당 줄(payslipItemId) — 금액 · 시간이 없어도 보인다
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  const hasValue = (item: PayslipItem) =>
    (parseAmount(texts.get(item.payslipItemId) ?? "") ?? 0) !== 0 || (hasHours(item) && (parseHours(hours.get(item.payslipItemId) ?? "") ?? 0) > 0);
  const isOptionalEarning = (item: PayslipItem) => OPTIONAL_EARNINGS.has(item.itemCode);
  const isEarningShown = (item: PayslipItem) => !isOptionalEarning(item) || revealed.has(item.payslipItemId) || hasValue(item);
  const removeOptionalEarning = (item: PayslipItem) => {
    setText(item.payslipItemId, "");
    if (hasHours(item)) setHours((m) => new Map(m).set(item.payslipItemId, ""));
    setRevealed((r) => {
      const n = new Set(r);
      n.delete(item.payslipItemId);
      return n;
    });
  };
  const hoursOf = (item: PayslipItem) => (hasHours(item) ? parseHours(hours.get(item.payslipItemId) ?? "") : undefined);
  const formulaOf = (item: PayslipItem) => earningFormula(item, premium, payslip.isPremiumApplied, hoursOf(item));
  // 금액이 있는데 근무시간이 빈 야간 · 휴일근로수당 — 금액 미입력처럼 확정 전에 막는다(api 422 WORK_HOURS_MISSING 과 같은 판정)
  const hoursMissing = missingHours(items, texts, hours);
  const overLimit = (itemCode: string, amount: number | null) => overTaxFreeLimitAmount(itemCode, amount, taxFreeLimits);
  // 2단계 — api 가 셈한 기본급 · 주휴수당 · 연장근로수당(calculatedAmount)과 칸 값이 다르면 「직접 입력 · 계산값 N」 + [되돌리기].
  // 되돌리면 칸에 계산값을 넣는다 — 임시저장 때 api 가 계산값과 같은 금액은 고친 값(adjustedAmount)을 비워 다시 계산을 따르게 한다(nextValue)(2026-12-11 통합테스트 사용자 지정)
  // 표 맨 아래 한 달 합계 줄은 지급 항목 칸 값을 따른다 — 연장근로수당 등을 직접 고쳐 저장해도 표가 계산값으로 남아 아래와 달랐다(2026-12-11 통합테스트 사용자 지정).
  // 고친 줄은 금액만 칸 값으로(까닭은 지급 항목 칸에 「직접 입력 · 계산값 N」), 급여 소계는 세 줄의 합. 날 · 주 줄은 출퇴근으로 셈한 그대로다
  const MONTH_ITEM: Record<string, string> = { "month/work": "BASE_PAY", "month/overtime": "OVERTIME_PAY", "month/holiday": "WEEKLY_HOLIDAY_PAY" };
  const breakdownRows = (() => {
    if (!workBreakdown) return [];
    const won = (n: number) => `${formatAmount(n)} 원`;
    let changed = false;
    let total = 0;
    const rows = workBreakdown.rows.map((r) => {
      const code = MONTH_ITEM[r.key];
      if (!code) return r;
      const item = items.find((i) => i.itemCode === code);
      const now = item ? parseAmount(texts.get(item.payslipItemId) ?? "") : null;
      const calculated = Number(r.amount.replace(/[^\d]/g, "")) || 0;
      if (now === null || Number.isNaN(now) || now === calculated) {
        total += calculated;
        return r;
      }
      changed = true;
      total += now;
      return { ...r, amount: won(now) };
    });
    return changed ? rows.map((r) => (r.key === "total" ? { ...r, amount: won(total) } : r)) : rows;
  })();
  // 일자별 근무 내역 표 — 검토 화면과 미리보기가 같은 표를 쓴다(직원 명세서 PDF 에도 이 표가 들어간다, 2026-12-11 통합테스트 사용자 지정)
  const workBreakdownTable = workBreakdown && (
    <div className="overflow-hidden rounded-[4px] border border-erp-brand-soft [&_table]:border-x-0 [&_tbody>tr:last-child]:border-b-0 [&_tbody>tr:last-child>td]:border-b-0 [&_td:first-child]:border-l-0 [&_td:last-child]:border-r-0 [&_thead>tr]:border-t-0">
      <DataTable
        dense
        headVariant="subtle"
        columns={[
          {
            header: "날짜",
            // 날짜 · 요일 · 비고는 글자에 맞는 고정 폭, 남는 폭은 근무시간 · 시급 · 금액이 나눠 갖는다(2026-12-11 통합테스트 사용자 지정)
            width: "w-[110px]",
            // 한 달 합계 묶음(기본급 · 연장근로수당 · 주휴수당 · 급여 소계)은 날짜 · 요일 · 비고 세 칸을 합쳐 이름을 가운데 — 합계라 비고 칸 경계가 필요 없다.
            // 고친 까닭(직접 입력 · 계산값)은 표에 두지 않는다 — 아래 지급 항목 칸에 있다(2026-12-11 통합테스트 사용자 지정). 주 소계 줄은 두 칸(비고에 까닭이 있다)
            span: (r: WorkBreakdownRow) => (r.kind !== "summary" ? undefined : r.key === "total" || r.key.startsWith("month/") ? 3 : 2),
            cell: (r: WorkBreakdownRow) =>
              r.kind === "summary" ? (
                <span className={summaryWeight(r)}>{r.label}</span>
              ) : (
                r.date
              ),
          },
          { header: "요일", width: "w-[60px]", divider: true, cell: (r: WorkBreakdownRow) => r.weekday },
          // 비고 — 연장근로 · 다른 달 명세서에 포함 · 주휴를 주지 않은 까닭. 13px 회색으로 값과 가른다(2026-12-11 통합테스트 사용자 지정 — 전엔 근무시간 뒤 괄호 · 이름 옆 작은 글자)
          { header: "비고", width: "w-[140px]", align: "left", divider: true, cell: (r: WorkBreakdownRow) => r.note && <span className="text-[13px] text-erp-label">{r.note}</span> },
          { header: "근무시간", align: "right", divider: true, cell: (r: WorkBreakdownRow) => bold(r, r.hours) },
          // 합치는 줄(주간 소계 · 주간 소계(주휴 포함) · 급여 소계)은 시급을 비운다 — 연장 1.5배 · 주휴가 섞이면 「시간 × 시급」이 금액과 맞지 않는다.
            // 연장근로수당 줄도 시급 없이 둔다(2026-12-11 통합테스트 사용자 지정).
            // 줄 데이터의 wage 는 그대로 두어 지급 항목 기본급 · 주휴수당 계산식이 쓴다
            { header: "시급", align: "right", divider: true, cell: (r: WorkBreakdownRow) => (r.key === "total" || r.key.endsWith("/subtotal") || r.key.endsWith("/total") ? "" : bold(r, r.wage)) },
          { header: "금액", align: "right", divider: true, cell: (r: WorkBreakdownRow) => bold(r, r.amount) },
        ]}
        // 표 맨 아래 한 달 합계(기본급 · 연장근로수당 · 주휴수당 · 급여 소계)까지 둔다 — 빼 보았다가 표 안에서 한 달 합계를 보는 게 낫다고 되돌렸다(2026-12-11 통합테스트 사용자 지정)
        rows={breakdownRows}
        rowKey={(r) => r.key}
        // 소계 줄은 옅은 회색, 주 끝(주간 소계(주휴 포함))은 한 단계 짙게, 한 달 합계 묶음은 표 선 색 바탕(2026-12-11 통합테스트 사용자 지정)
        rowState={(r) =>
          r.kind !== "summary"
            ? undefined
            : r.key === "month/work"
              ? "grandTotalStart"
              : r.key === "total"
                ? "grandTotal"
                : r.key.startsWith("month/")
                  ? "grandTotalMid"
                  : r.key.endsWith("/total")
                    ? "groupStrong"
                    : "group"
        }
      />
    </div>
  );
  const systemReset = (item: PayslipItem) => {
    if (!SYSTEM_CALCULATED.has(item.itemCode) || item.calculatedAmount === null) return undefined;
    if (item.payslipItemId === overtimeLine?.payslipItemId && overtimePendingPreview !== null) return undefined;
    const now = parseAmount(texts.get(item.payslipItemId) ?? "");
    if (now === null || Number.isNaN(now) || now === item.calculatedAmount) return undefined;
    const calculated = item.calculatedAmount;
    // 5인 이상 스위치를 바꾸고 저장 전이면 연장근로수당의 계산값도 새 배율로 보인다 — 「원래 맞는 금액」을 묻는 자리라 바뀐 배율 기준이어야 한다(2026-12-11 통합테스트 사용자 지정).
    // [되돌리기]는 저장된 계산값을 넣는다 — 그러면 위 미리 셈(overtimePendingPreview)이 새 배율 금액을 보인다. 그 금액과 같게 같은 식으로 센다(2026-12-11 통합테스트 리뷰)
    const amount =
      item.itemCode === "OVERTIME_PAY" && premium !== payslip.isPremiumApplied
        ? payslip.workBreakdown
          ? repricedOvertime(payslip.workBreakdown, premium)
          : Math.round((calculated * (premium ? 3 : 2)) / (payslip.isPremiumApplied ? 3 : 2))
        : calculated;
    return { amount, onClick: () => setText(item.payslipItemId, formatAmount(calculated)) };
  };
  const field = (item: PayslipItem, help: string, isFormula = false, reset?: { amount: number; onClick: () => void }) => (
    <AmountField
      key={item.payslipItemId}
      label={item.itemName}
      value={texts.get(item.payslipItemId) ?? ""}
      negative={isRefundable(item)}
      help={help}
      formula={isFormula || (formulaOf(item) !== null && help.includes(formulaOf(item)!))}
      reset={reset ?? systemReset(item)}
      hours={
        hasHours(item)
          ? { value: hours.get(item.payslipItemId) ?? "", onChange: (text) => setHours((m) => new Map(m).set(item.payslipItemId, text)) }
          : undefined
      }
      // 정직원 주휴수당은 기본급(시급 × 월 기본시간, 주휴 포함)에 들어 있어 따로 넣으면 두 번 준다 — 읽기 전용(2026-12-07 사용자 지정).
      // 단 api 가 계산한 명세서(「기본급에 포함」, calculatedAmount 0)만 — 고용형태가 바뀐 달은 api 가 계산하지 않고 직접 입력을 바라므로 연다(ip-code-review)
      // 이 변경 전에 넣어 둔 값(adjustedAmount)이 남은 명세서는 열어 지울 수 있게 한다(ip-code-review)
      readOnly={!editable || (!isPartTime && item.itemCode === "WEEKLY_HOLIDAY_PAY" && item.calculatedAmount !== null && item.adjustedAmount === null)}
      onChange={(text) => {
        // 식대 · 자가운전보조금은 비과세 상한을 넘는 값을 받지 않는다 — 안내 없이 칸이 그대로다(WHALEERP-817, 2026-12-09 사용자 지정)
        if (overLimit(item.itemCode, parseAmount(text))) return;
        setText(item.payslipItemId, text);
      }}
      // 상여 줄(종류 줄 · 옛 「상여」 줄)도 추가 공제처럼 같은 자리의 [빼기]로 뗀다(WHALEERP-796)
      // [지급 항목 추가]로 붙인 수당(추가근로 · 야간 · 휴일근로 · 연차수당)은 줄이 늘 있어 떼지 않고 금액 · 시간을 비워 숨긴다
      onRemove={
        !editable
          ? undefined
          : item.itemCategory === "ADDITIONAL" || isBonusLine(item)
            ? () => setItems((l) => removeLine(l, item.payslipItemId))
            : isOptionalEarning(item)
              ? () => removeOptionalEarning(item)
              : undefined
      }
    />
  );
  const earnings = shown.filter((i) => i.itemCategory === "EARNING");
  const taxFreeEarnings = earnings.filter((i) => i.isTaxFree);
  // 3.3% 원천징수(사업소득)에는 비과세가 없어 「지급 항목(비과세)」 묶음을 숨긴다 — 4대보험 가입 여부가 아니라 소득 구분으로 가른다.
  // 이미 금액이 든 칸이 있으면 숨기지 않고 비과세가 적용되지 않는다고 알린다(2026-12-11 통합테스트 사용자 지정)
  const taxFreeFilled = taxFreeEarnings.some((i) => (parseAmount(texts.get(i.payslipItemId) ?? "") ?? 0) !== 0);
  const showTaxFree = !(isPartTime && withholding) || taxFreeFilled;
  // 공제(4대보험 · 세금)는 4대보험 다음 세금 순서(sortDeductions)
  const basicDeductions = sortDeductions(shown.filter((i) => i.itemCategory === "BASIC" || i.itemCategory === "WITHHOLDING"));
  const additionalDeductions = shown.filter((i) => i.itemCategory === "ADDITIONAL");
  // 3.3% 두 칸은 이름 아래 황토 꺾은선 계산식 — 기본급 · 주휴수당 줄과 같은 모양(2026-12-11 통합테스트 사용자 지정). 지방소득세는 지금 사업소득세 칸 값의 10%
  const incomeTaxLine = items.find((i) => i.itemCode === BUSINESS_INCOME_TAX);
  const incomeTaxNow = incomeTaxLine ? parseAmount(texts.get(incomeTaxLine.payslipItemId) ?? "") : null;
  const deductionHelp = (item: PayslipItem) =>
    item.itemCode === BUSINESS_INCOME_TAX
      ? `${formatAmount(totals.gross)} × 3%`
      : item.itemCode === BUSINESS_LOCAL_INCOME_TAX
        ? incomeTaxNow === null || Number.isNaN(incomeTaxNow)
          ? ""
          : `${formatAmount(incomeTaxNow)} × 10%`
        : isRefundable(item)
          ? "환급은 마이너스(-)로 입력합니다."
          : "직접 입력";
  // 연장근로수당 식을 기본급 · 주휴수당 줄과 같은 모양(「2 h × 10,500 원 × 1배」)으로 — api 식 「2.0시간 × 10,500원 × 1배」와 글자 모양이 달랐다(2026-12-11 통합테스트 사용자 지정).
  // 일자별 표가 있고 한 달 시급이 하나 · 칸이 계산값과 같을 때만. 시급이 둘 이상이면 api 식, 칸을 고쳤으면 「직접 입력 · 계산값 N 되돌리기」(systemReset)
  // 시간 · 시급 · 배율을 곱한 값이 금액과 꼭 같을 때만 식, 아니면(앞 달 근무 연장 가산 · 날마다 반올림) 「일자별 근무 내역 합계」(exactFormula, 2026-12-11 통합테스트 리뷰)
  const overtimeFormula = (amount: number, isPremium: boolean) => {
    const calculation = workBreakdown?.rows.find((r) => r.key === "month/overtime")?.calculation;
    return calculation ? (exactFormula(calculation.minutes, calculation.wage, amount, isPremium ? 1.5 : 1) ?? WORK_TABLE_SUM) : null;
  };
  const overtimeShort = (item: PayslipItem) => {
    // 저장된 고친 값(adjustedAmount)이 있어도 칸을 계산값으로 되돌렸으면 이 식 — 저장된 「직접 입력 · 고침」 글자가 남지 않게
    if (item.itemCode !== "OVERTIME_PAY" || !item.workMinutes || payslip.isPremiumApplied === null || item.calculatedAmount === null) return null;
    if (parseAmount(texts.get(item.payslipItemId) ?? "") !== item.calculatedAmount) return null;
    return overtimeFormula(item.calculatedAmount, payslip.isPremiumApplied);
  };
  // 가산을 바꿔도 지키는 연장근로수당 — api 와 같은 기준: 지금 칸 값이 저장된 금액과 다르거나(이번에 고침) 앞서 고쳐 둔 값이 있다. 저장된 값만 보면
  // 저장 전에 칸을 고쳤을 때 안내와 결과가 어긋난다(PR #137 리뷰).
  // 아래 계산 방법 줄(calculationRows — 그리는 중에 바로 셈한다)이 overtimePending 으로 읽으니 그보다 위에 둔다 — 아래에 두면 스위치를 바꾸자마자 화면이 깨졌다(PR #386 리뷰)
  const overtimeItem = payslip.items.find((i) => i.itemCode === "OVERTIME_PAY");
  const overtimeText = overtimeItem ? parseAmount(rawTexts.get(overtimeItem.payslipItemId) ?? "") : null;
  const keptOvertime =
    overtimeItem && overtimeText !== null && !Number.isNaN(overtimeText) && overtimeText !== overtimeItem.calculatedAmount
      ? overtimeText
      : null;
  const overtimePending = (item: PayslipItem) => {
    if (keptOvertime !== null) return "직접 고친 금액이라 임시저장해도 그대로 둡니다";
    return (overtimePendingPreview !== null ? overtimeFormula(overtimePendingPreview, premium) : null) ?? `${workHoursText(item.workMinutes ?? 0)} × ${premium ? "1.5배" : "1배"}`;
  };
  const isTaxFormula = (item: PayslipItem) => item.itemCategory === "WITHHOLDING" && deductionHelp(item) !== "";
  // 3.3% 칸을 사장님이 고쳐 계산값과 다르면 「직접 입력 · 계산값 N」 + [되돌리기](기본급 · 주휴 · 연장은 systemReset)
  const taxComputed = (item: PayslipItem) =>
    item.itemCode === BUSINESS_INCOME_TAX
      ? withholdingTaxes(totals.gross).income
      : incomeTaxNow === null || Number.isNaN(incomeTaxNow)
        ? null
        : localTaxOf(incomeTaxNow);
  // 명세서 「계산 방법」 표 — 근로기준법 시행령 제27조의2(항목별 계산방법 · 연장 · 야간 · 휴일근로 시간 수). 미리보기 · 직원 앱 · PDF 가 같은 줄이다(2026-12-11 통합테스트 사용자 지정).
  // 시스템 계산 항목은 식, 사장님이 고친 금액 · 직접 입력하는 야간 · 휴일근로수당은 시간 + 「사업장 지급 금액」(공제는 「사업장 공제 금액」) — 「직접 입력」은 직원이 알아듣기 어려웠다.
  // 상여 · 비과세 수당 · 4대보험처럼 식이 없는 줄은 두지 않는다
  const calculationRows = (() => {
    const out: CalculationRow[] = [];
    const now = (i: PayslipItem) => parseAmount(texts.get(i.payslipItemId) ?? "");
    const month = (key: string) => workBreakdown?.rows.find((r) => r.key === key);
    const paid = (minutes: number | null | undefined) => (minutes ? `${workHoursText(minutes)} · 사업장 지급 금액` : "사업장 지급 금액");
    for (const i of earnings) {
      const amount = now(i);
      if (amount === null || Number.isNaN(amount) || amount === 0) continue;
      let formula: string | null = null;
      if (i.itemCode === "BASE_PAY" || i.itemCode === "WEEKLY_HOLIDAY_PAY") {
        const r = month(i.itemCode === "BASE_PAY" ? "month/work" : "month/holiday");
        formula =
          amount !== i.calculatedAmount
            ? "사업장 지급 금액"
            : r?.calculation
              ? (exactFormula(r.calculation.minutes, r.calculation.wage, amount) ?? WORK_TABLE_SUM)
              : i.calculationText;
      } else if (i.itemCode === "OVERTIME_PAY") {
        formula =
          i.payslipItemId === overtimeLine?.payslipItemId && overtimePendingPreview !== null
            ? overtimePending(i)
            : (overtimeShort(i) ?? (amount === i.calculatedAmount ? i.calculationText : paid(i.workMinutes)));
      } else if (hasHours(i)) {
        const h = parseHours(hours.get(i.payslipItemId) ?? "");
        formula = paid(h === null || Number.isNaN(h) ? null : h);
      }
      if (formula) out.push({ key: i.payslipItemId, name: i.itemName, formula, amount });
    }
    for (const i of basicDeductions) {
      if (i.itemCategory !== "WITHHOLDING" || !withholding) continue;
      const amount = now(i);
      if (amount === null || Number.isNaN(amount) || amount === 0) continue;
      const formula = manualTax.has(i.payslipItemId) && amount !== taxComputed(i) ? "사업장 공제 금액" : deductionHelp(i);
      if (formula) out.push({ key: i.payslipItemId, name: i.itemName, formula, amount });
    }
    return out;
  })();
  const taxReset = (item: PayslipItem) => {
    if (!withholding || !manualTax.has(item.payslipItemId)) return undefined;
    const computed = taxComputed(item);
    if (computed === null || parseAmount(texts.get(item.payslipItemId) ?? "") === computed) return undefined;
    return {
      amount: computed,
      onClick: () =>
        setManualTax((m) => {
          const n = new Set(m);
          n.delete(item.payslipItemId);
          return n;
        }),
    };
  };

  // 끄면 연장근로수당을 가산 없이 1배로 계산한다(PAY-05). 금액은 임시저장 때 api 가 그 값으로 다시 계산한다 — 칸을 고치지 않았으면 새 계산값을 따르고,
  // 앞서 직접 고쳐 둔 연장근로수당은 그대로 두고 계산값만 바꾼다(PR #159 리뷰). 저장하기 전에는 칸이 저장된 가산 값의 금액이다. 도움말은 지금
  // 스위치를 따른다 — 저장된 연장근로수당 식(「× 1.5배」)은 맞지 않아 보이지 않고 「계산값」 글자를 쓴다(PR #336 리뷰). 다시 계산은 토스트로 알린다.
  // 바꾼 뒤 무엇이 바뀌는지는 토스트로 알린다 — 지급 상자 안에 안내 줄을 띄우니 스위치를 누를 때마다 틀이 들썩였다(2026-11-19 사용자 지정).
  // 저장된 값으로 되돌린 경우는 알리지 않는다
  const togglePremium = (on: boolean) => {
    setPremium(on);
    if (on === payslip.isPremiumApplied) return;
    const times = on ? "1.5배" : "가산 없이 1배";
    toast(
      keptOvertime !== null
        ? `임시저장하면 연장근로수당 계산값을 ${times}로 다시 계산합니다. 직접 고친 연장근로수당(${formatAmount(keptOvertime)}원)은 그대로 둡니다.`
        : `임시저장하면 연장근로수당을 ${times}로 다시 계산합니다.`,
    );
  };

  /** api 를 부르고, 성공하면 확인창을 닫고 알린 뒤 상세를 다시 받는다. 실패하면 확인창에 남기고(onFail 이 있으면 부르고), 결과를 모르면 상세도 다시 받는다. */
  // done 은 토스트 글자 — 성공 결과로 정하는 경우(다시 계산)는 함수로 받는다
  const run = <R extends { ok: true }>(call: () => Promise<R | EditFailure>, done: string | ((result: R) => string), onFail?: () => void) =>
    startBusy(async () => {
      const result = await callAction(call);
      if (!result.ok) {
        setFailure(result);
        onFail?.();
        if (result.unknown) router.refresh();
        return;
      }
      keptScroll = scrollBoxesOf(rootRef.current).map((box) => [box, box.scrollTop]);
      setDialog(null);
      setNotice(null);
      toast(typeof done === "string" ? done : done(result));
      // 확인창이 닫힌 뒤(포커스가 돌아가며 튄 자리) 바로 되돌린다 — 다시 그린 뒤에도 아래 useLayoutEffect 가 한 번 더 돌린다
      requestAnimationFrame(restoreScroll);
      // 바뀐 것이 없어 다시 그리지 않으면 남은 자리를 버린다 — 다른 명세서를 열 때 엉뚱하게 돌리지 않게
      setTimeout(() => (keptScroll = null), 3000);
      router.refresh();
    });
  const save = (done = "임시저장했습니다.") => {
    const { items: amounts, invalid } = saveItems(
      items,
      // 미리 셈한 연장근로수당은 빈 값(null)으로 보낸다 — api 는 null 을 「계산값을 따른다」로 받아 고친 값을 비우고 새 배율로 셈한다.
      // 계산값과 같은 금액을 보내면 앞서 고친 값이 있던 줄은 api 가 그 금액을 고친 값으로 남겼다
      overtimeLine && overtimePendingPreview !== null ? new Map(texts).set(overtimeLine.payslipItemId, "") : texts,
      hours,
    );
    if (invalid.length > 0) return setFailure({ ok: false, message: `숫자만 넣어 주세요: ${invalid.join(", ")}` });
    // 정산 환급(음수)이 공제보다 크면 api 400 과 같은 글자로 먼저 막는다(WHALEERP-826)
    if (totals.deduction < 0) return setFailure({ ok: false, message: NEGATIVE_DEDUCTION_TOTAL_MESSAGE });
    // 금액이 있는데 근무시간이 비었거나 0 이면 api 400 과 같은 문구로 먼저 막는다(재영 리뷰)
    if (hoursMissing.length > 0)
      return setFailure({ ok: false, message: `야간 · 휴일근로수당은 근무시간을 함께 입력해 주세요: ${hoursMissing.join(", ")}` });
    const half = notHalfHours(items, hours);
    if (half.length > 0) return setFailure({ ok: false, message: `근무시간은 0.5시간 단위로 넣어 주세요: ${half.join(", ")}` });
    const over = overHours(items, hours);
    if (over.length > 0) return setFailure({ ok: false, message: `근무시간은 744시간까지 넣을 수 있습니다: ${over.join(", ")}` });
    run(
      () =>
        saveDraft(payslip.payslipId, {
          updatedAt: payslip.updatedAt,
          isPremiumApplied: premium,
          isWithholdingApplied: isPartTime && withholding,
          items: amounts,
        }),
      done,
      // 실패하면 받아 둔 상여 종류 목록을 비워, 다음 [지급 항목 추가] · 불러오기가 다시 받아 사용 중지된 종류를 다시 붙이지 않게 한다 — 이미 붙인 줄은 빼야 저장된다(WHALEERP-796)
      () => setBonusTypes(null),
    );
  };

  // [지급 항목 추가] — 명세서 BP 의 사용 중인 상여 종류(GET /payslips/:id/bonus-types). 처음 열 때 받아 두고 불러오기도 같은 목록을 쓴다(WHALEERP-796)
  const [bonusTypes, setBonusTypes] = useState<PayslipBonusTypes | null>(null);
  // 체크한 상여 종류 코드 — 공제 항목 추가 팝업과 같은 체크 목록
  const [bonusAdding, setBonusAdding] = useState<string[]>([]);
  // [지급 항목 추가] 팝업에서 체크한 수당 줄(payslipItemId)
  const [earningAdding, setEarningAdding] = useState<number[]>([]);
  useEffect(() => {
    if (!taxSavePending.current) return;
    taxSavePending.current = false;
    // 그린 뒤 한 박자 미뤄 부른다 — 저장 검사가 실패하면 상태를 바꾸므로 effect 안에서 바로 부르지 않는다
    if (dirty) setTimeout(() => save("출퇴근 기록으로 다시 계산하고 3.3% 세액을 저장했습니다."));
  });
  const addableEarnings = ADDABLE_EARNINGS.flatMap((code) => shown.filter((i) => i.itemCategory === "EARNING" && i.itemCode === code));
  const isBonusAdded = (code: string) => items.some((i) => isBonusLine(i) && i.bonusTypeCode === code);
  // 받아 둔 목록을 다시 쓸지 — 비었거나 없으면 다시 받는다(상여 추가 · 불러오기 같은 기준)
  const hasBonusTypes = !!bonusTypes?.items.length;
  const openBonus = () => {
    open("bonus");
    setBonusAdding([]);
    setEarningAdding([]);
    fetchBonusTypes();
  };
  // 받아 둔 목록이 비어 있으면 다시 받는다 — 빈 목록 안내대로 다른 탭에서 상여 종류를 등록하고 다시 열면 고를 수 있게. 받는 동안은 처음 열 때와 같은 로딩 · 실패 표시
  const fetchBonusTypes = () => {
    if (hasBonusTypes) return;
    setBonusTypes(null);
    startBusy(async () => {
      const result = await callAction(() => loadBonusTypes(payslip.payslipId));
      if (!result.ok) return setFailure(result);
      setBonusTypes(result.bonusTypes);
    });
  };
  const addBonus = () => {
    if (earningAdding.length) setRevealed((r) => new Set([...r, ...earningAdding]));
    const picked = bonusTypes ? bonusTypes.items.filter((t) => bonusAdding.includes(t.bonusTypeCode) && !isBonusAdded(t.bonusTypeCode)) : [];
    if (bonusTypes && picked.length) attachBonuses(bonusTypes, picked);
    setEarningAdding([]);
    // 붙이면 팝업을 닫는다 — 공제 항목 추가와 같다(2026-12-09 사용자 결정). 다시 열면 붙인 종류는 체크 · 잠금 「추가됨」으로 보인다
    setBonusAdding([]);
    setDialog(null);
  };
  const attachBonuses = (types: PayslipBonusTypes, picked: PayslipBonusTypes["items"]) => {
    let next: readonly PayslipItem[] = items;
    const added: PayslipItem[] = [];
    for (const t of picked) {
      const result = addBonusLine(next, types.payslipItemMasterId, t);
      next = result.lines;
      if (result.added) added.push(result.added);
    }
    // 새 줄은 빈 칸으로 — 뗀 상여 줄의 임시 id 가 다시 쓰여도 그 줄에 쳐 둔 금액이 따라오지 않게
    setItems([...next]);
    setTexts((m) => {
      const n = new Map(m);
      for (const l of added) n.set(l.payslipItemId, "");
      return n;
    });
  };


  const load = () =>
    startBusy(async () => {
      // 지난 명세서의 상여 줄은 지금 BP 의 사용 중인 종류만 가져오므로 상여 종류 목록도 함께 받는다(WHALEERP-796) — [지급 항목 추가]에서 받은 목록이 있으면 그것을 쓰고, 비었으면 다시 받는다
      const [result, types] = await Promise.all([
        callAction(() => loadPrevious(payslip.payslipId)),
        hasBonusTypes ? null : callAction(() => loadBonusTypes(payslip.payslipId)),
      ]);
      if (!result.ok) return setFailure(result);
      // 받은 상여 종류는 지난 명세서가 없어 일찍 끝나도 남긴다 — [지급 항목 추가]를 열 때 다시 요청하지 않게(빈 목록이면 다시 받는다)
      if (types?.ok) setBonusTypes(types.bonusTypes);
      // 없으면 확인창을 닫고 토스트로 알린다(WHALEERP-689) — 창 안에 남기면 할 수 있는 일이 없다
      if (!result.previous) {
        setDialog(null);
        return toast("불러올 지난 명세서가 없습니다.");
      }
      // 상여 종류 받기가 실패해도 지난 명세서에 종류 있는 상여 줄이 없으면 목록 없이(null) 계속한다 — 있을 때만 실패를 보이고 멈춘다
      if (types && !types.ok && result.previous.items.some((p) => p.itemCode === BONUS_ITEM_CODE && p.bonusTypeCode != null)) return setFailure(types);
      const currentTypes = types ? (types.ok ? types.bonusTypes : null) : bonusTypes;
      // 가입하지 않아 숨은 4대보험 줄(3.3% 와 관계없이 숨는 줄)은 채우지 않는다 — 지난 명세서(가입 체크 전)의 금액이 보이지 않는 칸에 들어가
      // 저장하면 줄이 갑자기 나타나고 합계가 바뀐다(WHALEERP-756)
      const hidden = new Set(items.filter((i) => !isItemShown(i, true, payslip) && !isItemShown(i, false, payslip)).map((i) => i.payslipItemMasterId));
      // 비과세 상한을 넘는 지난 값(상한 전에 넣은 식대 · 자가운전보조금)은 칸이 받지 않는 값이라 채우지 않는다(WHALEERP-817)
      const next = applyPrevious(
        items,
        rawTexts,
        {
          ...result.previous,
          items: result.previous.items.filter((p) => !hidden.has(p.payslipItemMasterId) && !overLimit(p.itemCode, p.amount)),
        },
        currentTypes,
      );
      setItems(next.lines);
      setTexts(next.texts);
      // 지난 명세서 값을 불러오면 3.3% 두 칸도 이 달 지급액계로 다시 셈한다 — 지난 달 3.3% 금액을 직접 고친 값으로 남기지 않는다
      setManualTax(new Set());
      setDialog(null);
      setNotice(
        `${result.previous.periodStartDate.slice(0, 7)} 명세서의 값 ${next.filled}칸을 불러왔습니다. 임시저장해야 남습니다.` +
          (loadedHoursAmount(result.previous) ? " 야간 · 휴일근로수당 시간은 이 달 값을 넣어 주세요." : ""),
      );
    });

  const [addable, setAddable] = useState<PayslipAdditionalItem[] | null>(null);
  // 체크한 항목 id — 드롭다운으로 하나씩 고르던 것을 체크 목록으로 바꿔 한 번에 여러 개를 붙인다(2026-11-19 사용자 지정, 브라우저 기본 드롭다운
  // 목록이 팝업 밖으로 튀어나와 어색했다)
  const [adding, setAdding] = useState<number[]>([]);
  const remaining = (addable ?? []).filter((a) => !items.some((i) => i.payslipItemMasterId === a.payslipItemMasterId));
  const openAdd = () => {
    open("add");
    setAdding([]);
    if (addable) return;
    startBusy(async () => {
      const result = await callAction(loadAdditionalItems);
      if (!result.ok) return setFailure(result);
      setAddable(result.items);
    });
  };
  const add = () => {
    const masters = remaining.filter((a) => adding.includes(a.payslipItemMasterId));
    if (!masters.length) return;
    setItems((l) => masters.reduce((list, master) => addAdditionalLine(list, master), l));
    // 붙이면 팝업을 닫는다(2026-12-09 사용자 결정, 11-19 「닫지 않고 이어 붙이기」를 되돌림). 다시 열면 붙인 항목은 체크 · 잠금 「추가됨」으로 보인다
    setAdding([]);
    setDialog(null);
  };

  const failureText = failure && (
    <p role="alert" className="mt-[8px] font-semibold text-erp-off">
      {failure.message}
    </p>
  );

  // 제목 줄 · 맨 아래 줄이 같은 버튼 묶음 — 맨 아래는 지급 · 공제 · 이력까지 길어 끝까지 보고 다시 올라가야 했다(2026-12-02 사용자 지정, 근로계약 상세와 같다)
  const actionGroup = (
    <span className="flex gap-[6px]">
        {/* [급여명세서 미리보기]는 버튼 묶음 맨 앞 — 저장 · 확정 전에 직원이 받을 모양을 보고 누르게(2026-12-11 통합테스트 사용자 지정 — 전엔 지급 · 공제 상자 아래) */}
        <Button variant="off" onClick={() => setPreviewOpen(true)}>
          급여명세서 미리보기
        </Button>
        {editable && (
          <>
            <Button variant="soft" onClick={() => open("save")}>
              임시저장
            </Button>
            <Button disabled={blockedUntil !== null || confirmBlock !== null} onClick={() => open("confirm")}>
              확정
            </Button>
          </>
        )}
        {canUpdate && (payslip.status === "CONFIRMED" || payslip.status === "SENT") && (
          <>
            <Button variant="soft" onClick={() => open("cancel")}>
              확정 취소
            </Button>
            {payslip.status === "CONFIRMED" ? (
              <Button onClick={() => open("send")}>발송</Button>
            ) : (
              <Button onClick={() => open("resend")}>재발송</Button>
            )}
          </>
        )}
        <Button href={listHref}>
          목록
        </Button>
    </span>
  );

  return (
    <>
      <div ref={rootRef} className="flex flex-col gap-[12px]">
        {/* 제목 줄은 「급여명세서 상세」와 버튼만. 직원 · 고용형태 · 급여월 · 근무지 · 상태는 아래 둥근 띠(8px · #c9d1de, 오른쪽 상자와 같은 테두리)에
            칸마다 이름(13px 회색) 위 · 값(15px 600) 아래로 나란히 둔다 — 한 줄 글자로는 강조가 약했다(2026-11-19 사용자 지정) */}
        <SectionHead
          title={sheetLabel ? `급여명세서 상세 · ${sheetLabel}` : "급여명세서 상세"}
        >
          {/* 버튼은 한 덩어리로 모은다 — 전엔 임시저장과 확정 사이에 회색 글자가 끼어 버튼이 떨어져 보였다(2026-11-19 사용자 지정). 확정을 막는 이유는
              요약 띠 「상태」 칸에 둔다 — 버튼 묶음 안에 두니 제목이 버튼보다 내려앉고 글자가 요약 띠에 겹쳤다 */}
          {actionGroup}
        </SectionHead>
        <SummaryStrip cells={[
            // 세무사 사무실 급여명세서의 인적사항 줄처럼 「성명」(2026-11-19 사용자 지정, 통상시급은 오른쪽 「급여 산정 기준」에 둔다). 근로일수 · 근로시간(법정 기재 사항, 근로기준법 시행령
            // 제27조의2)은 api 가 아직 주지 않아 칸을 두지 않는다 — 3팀 요청
            // 퇴직일이 있으면 이름 옆에 「퇴직 YYYY-MM-DD」 · 「퇴직 예정 YYYY-MM-DD」 — 퇴직한 달 마지막 급여(14일 안 청산)인지 가른다(WHALEERP-764)
            {
              label: "성명",
              value: (
                <span className="flex items-center gap-[8px]">
                  <span className="text-[15px] font-semibold text-erp-ink">{payslip.staffName}</span>
                  {retirement && <CellView cell={retirement} />}
                </span>
              ),
            },
            // 고용형태 — 정직원 · 파트타이머에 따라 계산 · 공제(3.3%)가 달라 머리에 함께 보인다
            { label: "고용형태", value: <span className="text-[15px] font-semibold text-erp-ink">{employmentTypeLabel}</span> },
            { label: "급여월", value: <span className="text-[15px] font-semibold text-erp-ink">{monthLabel(month)}</span> },
            // 급여지급일은 근로계약서 임금지급일로 셈한 날짜 — 실제 송금일이 아니라서 옆에 그렇다고 적는다(2026-12-11 통합테스트 사용자 지정)
            ...(payDate
              ? [
                  {
                    label: "급여지급일",
                    value: (
                      <span className="flex items-baseline gap-[6px]">
                        <span className="text-[15px] font-semibold text-erp-ink">{payDate}</span>
                        <span className="text-[12px] font-medium text-erp-label">근로계약서상 날짜</span>
                      </span>
                    ),
                  },
                ]
              : []),
            {
              label: "근무지",
              value: (
                <span className="text-[15px] font-semibold text-erp-ink">
                  <StoreNameWithType storeId={payslip.storeId} name={payslip.storeName} isHq={payslip.storeIsHq} />
                </span>
              ),
            },
            // 확정을 막는 날짜는 상태 칸에 배지와 함께 — 제목 줄 아래 따로 한 줄을 두니 버튼과 요약 띠 사이가 벌어지고 어디 말인지 떨어져 보였다(2026-11-19 사용자 지정)
            ...(payslip.status
              ? [
                  {
                    label: "상태",
                    value: (
                      <span className="flex items-center gap-[8px]">
                        <CellView cell={{ text: statusLabel, style: STATUS_STYLE[payslip.status] }} />
                        {editable && blockedUntil && <span className="text-[13px] font-medium text-erp-off">{blockedUntil}부터 확정할 수 있습니다.</span>}
                        {/* 나누지 않은 섞인 명세서는 [확정]을 끄는 까닭도 여기에(WHALEERP-821, 2026-12-11 사용자 결정) — 제목 줄 버튼 옆에 두면 제목이 내려앉는다 */}
                        {editable && confirmBlock === "needsSplit" && <span className="text-[13px] font-medium text-erp-off">{NEEDS_SPLIT_CONFIRM_TEXT}</span>}
                        {editable && confirmBlock === "withholding" && <span className="text-[13px] font-medium text-erp-off">{WITHHOLDING_CONFIRM_TEXT}</span>}
                      </span>
                    ),
                  },
                ]
              : []),
          ]} />
        {band && (
          <Band
            warn
            inline={band.inline}
            title={band.title}
            desc={band.desc}
            // [출퇴근 기록 확인]은 뺐다 — 오른쪽 「검토 사유」 줄마다 할 일 링크(출퇴근 기록 보기 등)가 있다(2026-11-19 사용자 지정)
          />
        )}
        {/* 근로계약과 고용 형태가 맞지 않는 명세서(섞였는데 아직 나누지 않음 · 유일 구간의 형태가 다름) — 다시 계산이 나누거나 맞춘다(WHALEERP-821) */}
        {payslip.needsSplit && <Band risk title={NEEDS_SPLIT_TEXT} />}
        {notice && <Band title={notice} />}
        {siblingsCard}
      </div>

      <div className="grid grid-cols-[7fr_5fr] items-start gap-[24px]">
        {/* 묶음 사이는 오른쪽 칸과 같은 24px(2026-11-19 사용자 지정). 묶음을 상자로 감싸지 않으니 사이에 표 선 색 가로선을 두고 선 아래도 24px(2026-12-11 통합테스트 사용자 지정) */}
        <section className="flex min-w-0 flex-col gap-[24px] [&>section+section]:border-t [&>section+section]:border-erp-thead-line [&>section+section]:pt-[24px]">
          {/* 「일자별 근무 내역」 — 파트타이머 명세서의 기본급 · 연장근로수당 · 주휴수당 근거(S-DOVWAR). 지급 항목 위, 근로계약 소정근로시간 표 모양(시간 · 시급 · 금액
              오른쪽 정렬, 합계 줄은 머리 바탕 · 굵은 이름이 날짜 · 요일 두 칸을 합친다). 주 머리 줄은 두지 않는다 — 주는 주간 소계 줄로 갈린다 */}
          {workBreakdown && (
            <section className="flex min-w-0 flex-col gap-[8px]">
              {/* 제목은 상자로 감싸지 않고 표 위에 둔다 — TO-DO 상세 「직원별 상태」와 같은 15px 600 글자 제목(2026-12-11 통합테스트 사용자 지정) */}
              <h3 className="text-[15px] font-semibold text-erp-ink">일자별 근무 내역</h3>
              {/* 열 이름 줄은 회색 바탕 · 굵은 먹색 글자(subtle — 2026-12-11 통합테스트 사용자 지정).
                  바깥 테두리는 아래 지급 · 공제 상자와 같은 연회청(erp-brand-soft) — 표의 옅은 바깥 선을 지우고 감싸는 쪽이 긋는다, 안쪽 줄 선은 그대로(같은 날 사용자 지정) */}
              {workBreakdownTable}
              {/* 표 아래 「계산값 기준 내역이며 고친 금액과 다를 수 있습니다」 안내는 두지 않는다 — 고친 칸은 지급 항목에서 「직접 입력 · 계산값 N」으로 보인다(2026-12-11 통합테스트 사용자 지정) */}
            </section>
          )}
          {/* 지급 · 공제는 일자별 근무 내역 아래에서 좌우 두 칸 — 종이 급여명세서처럼 주는 것과 떼는 것을 맞대 보고, 한 줄 세 칸 그리드가 칸 수에 따라 들쭉날쭉했다(2026-12-11 통합테스트 사용자 지정).
              두 칸은 카드라 위 표와의 가로선 없이 24px 만 둔다(2026-12-11 통합테스트 사용자 지정). 카드 높이를 같게 늘려 합계 띠가 같은 높이에 선다 */}
          {/* 실지급액은 지급 · 공제 두 칸 아래 한 줄 — 칸을 고친 뒤 시선이 내려간 자리에서 결과를 보고, 제목 줄 지급 · 공제 합계 → 실지급액 순서로 읽힌다(2026-12-11 통합테스트 사용자 지정 — 위에 두었다가 다시 아래로).
              실지급액 줄과 지급 · 공제 두 칸을 한 상자(#c9d1de)로 감싸고 두 칸 사이는 세로선(같은 날 사용자 지정 — 두 카드를 합쳤다). 실지급액 줄 바탕은 표 머리 바탕. 계산식은 두지 않는다 — 바로 위 두 칸 합계 줄과 같은 숫자였다(2026-12-11 통합테스트 사용자 지정) */}
          {/* 두 불러오기는 지급 · 공제 상자 바로 위 오른쪽 끝 — 둘 다 상자 전체(출퇴근: 근무 · 주휴 · 연장, 지난 명세서: 지급 · 공제)를 다시 채우고, 일자별 표가 없는
              정직원 명세서에서도 같은 자리다(2026-12-11 통합테스트 사용자 지정 — 전엔 칸마다 버튼 줄) */}
          {editable && (
            // [지급 항목 추가] · [공제 항목 추가]도 불러오기 두 버튼과 한 줄에 — 칸 안 맨 아래에 두면 목록 길이에 따라 줄이 어긋나고 길면 화면 밖이었다(2026-12-11 통합테스트 사용자 지정)
            // 위 표 · 아래 상자와 간격을 같게 12px — 위만 24px 였다(2026-12-11 통합테스트 사용자 지정)
            <div className="-my-[12px] flex justify-end gap-[6px]">
              <RowButton onClick={openBonus}>지급 항목 추가</RowButton>
              <RowButton onClick={openAdd}>공제 항목 추가</RowButton>
              {/* 나눈 장이면 같은 달 장들의 공제를 그달 합계로 나눠 넣는다(WHALEERP-821). 나눌 항목이 없거나 묶음에 확정 · 발송 장이 있으면 끈다 */}
              {deductionSplit && (
                <RowButton disabled={deductionSplit.items.length === 0 || splitLocked} onClick={() => open("split")}>
                  합계로 나눠 넣기
                </RowButton>
              )}
              <RowButton onClick={() => open("recalc")}>출퇴근으로 다시 계산</RowButton>
              <RowButton onClick={() => open("load")}>지난 명세서에서 불러오기</RowButton>
            </div>
          )}
          <div className="flex flex-col overflow-hidden rounded-[4px] border border-erp-brand-soft bg-white">
          <div className="grid grid-cols-2">
          <div className="flex min-w-0 flex-col">
          {/* 「지급」 상자 도구 줄에 가산수당 스위치와 오른쪽 끝 [출퇴근으로 다시 계산]을 모은다 — 위에 따로 도구 줄을 두니
              왼쪽 첫 상자가 오른쪽 「검토 대상 항목」보다 아래에서 시작했다(2026-11-19 사용자 지정, 두 칸 첫 상자 시작선을 맞춤) */}
          <GroupBox
            // 「금액 미입력」이 상여 줄뿐일 때 [금액 칸으로 이동]이 오는 자리(WHALEERP-796)
            id="earnings"
            // 묶음 이름은 직원 근무 앱 급여명세서(「지급 항목」 · 「공제 항목」 · 「지급 합계」 · 「공제 합계」 · 「실지급액」)와 같은 말에, 일반 급여명세서처럼
            // 과세 · 비과세 / 기본 · 추가를 괄호로 가른다 — 사장님 화면과 직원이 받는 명세서가 같은 말이 되게(2026-11-19 사용자 지정)
            title="지급 항목"
            totalLabel="지급액계"
            // 비과세도 한 목록이라 묶음 합계가 곧 지급액계(2026-12-11 통합테스트 사용자 지정)
            total={totals.gross}
            tools={
              // 가산을 끈 달은 스위치 아래 안내 — 직원에게 가는 명세서에도 같은 문장을 보이는 것은 3팀 몫(api · 직원 앱 · PDF, 2026-12-08 사용자 결정)
              <>
                {/* 법 용어 「가산수당」 + 켜는 때(근로기준법 제56조는 상시근로자 5인 이상 사업장에만 적용) — 「가산 적용」만으로는 무엇을 더하는지 알기 어려웠다.
                    이름은 「상시 근로자 5인 이상」으로 시작한다(근로계약서는 가산 기준으로 쓰고 5인 미만인 달은 여기서 끈다)(2026-12-07 사용자 지정)
                    도움말 상자를 스위치 왼쪽 끝에 맞춘다(alignGroup) — 아이콘에서 시작하면 오른쪽으로 치우쳤다(2026-11-19 사용자 지정) */}
                <span role="group" aria-label="가산수당 적용" className="flex items-center gap-[6px]">
                  <Toggle label="5인 이상 사업장" checked={premium} disabled={!editable} onChange={(e) => togglePremium(e.target.checked)} />
                  {/* 상시근로자 수 세는 법 — 5인 이상인지 사장님이 스스로 가를 수 있게(2026-11-19 사용자 지정) */}
                  {/* 눌러 열고 [×]로 닫는다 · 말은 근로계약서 사업장 규모와 같게(「5인 이상 · 5인 미만」, 「근무」 대신 법 용어 「근로」, 2026-12-07 사용자 지정) */}
                  <HelpTip
                    floating
                    sticky
                    alignGroup
                    label="5인 이상 사업장 도움말"
                    // 뜻 덩어리마다 줄을 바꾸고 묶음 사이는 한 줄 띄운다(2026-11-19 사용자 지정) — HelpTip 은 글 안의 줄바꿈을 그대로 보인다
                    text={<TipBody {...PREMIUM_TIP} />}
                  />
                </span>
              </>
            }
            // 수당(추가근로 · 야간근로 · 휴일근로 · 연차수당)과 상여를 한 팝업 [지급 항목 추가]에서 붙인다 — 정직원 · 파트타이머 같다(2026-12-11 통합테스트 사용자 지정)
          >
            {/* 5인 미만 · 기본급 안내는 두지 않는다 — 스위치 이름과 위 「일자별 근무 내역」이 같은 말을 하고, 안내가 너무 많았다(2026-12-11 통합테스트 사용자 지정) */}
            {/* 수당 줄과 상여 줄은 줄을 바꿔 가른다 — 한 줄에 섞이면 어느 것이 상여인지 몰랐다(2026-12-11 통합테스트 사용자 지정) */}
            {(() => {
              // 일자별 근무 내역이 있는 명세서(파트타이머)는 기본급 · 주휴수당 칸을 두지 않는다 — 출퇴근 기록으로만 정한다(틀리면 출퇴근 보정 → [출퇴근으로 다시 계산]).
              // 대신 일자별 근무 내역의 달 합계(기본급 · 주휴수당)를 맨 위에 읽기 전용 줄로 둬 지급 합계가 어디서 왔는지 이 묶음 안에서 보인다(급여 소계는 둘을 더한 값이라 두지 않는다).
              // 수당 다음에 상여를 한 목록으로 — 「상여」 머리 줄은 두지 않는다(항목 이름으로 갈린다)(2026-12-11 통합테스트 사용자 지정)
              const shownEarnings = earnings.filter((i) => !i.isTaxFree && !(workBreakdown && WORK_BREAKDOWN_ITEMS.has(i.itemCode)) && isEarningShown(i));
              const lines = [...shownEarnings.filter((i) => !isBonusLine(i)), ...shownEarnings.filter(isBonusLine)];
              // 금액은 고친 값을 반영한 표 줄(breakdownRows) — 지급액계와 같은 값(2026-12-11 통합테스트 리뷰)
              const totals = breakdownRows.filter((r) => r.key === "month/work" || r.key === "month/holiday");
              return (
                <Rows>
                  {totals.map((r) => {
                    // 표 달 합계 줄(기본급 · 주휴수당)을 그대로 — 표가 지급 항목과 같은 이름 · 시간으로 나뉘었다(2026-12-11 통합테스트 사용자 지정).
                    // 식은 시간 × 시급이 금액과 꼭 같을 때만, 아니면 시간만(exactFormula)
                    const amount = Number(r.amount.replace(/[^\d]/g, "")) || 0;
                    const formula = (r.calculation && exactFormula(r.calculation.minutes, r.calculation.wage, amount)) ?? r.hours;
                    return <SumRow key={r.key} label={r.label} formula={formula} amount={formatAmount(amount)} />;
                  })}
                  {lines.map((i) =>
                    // 5인 이상 스위치를 바꾸고 아직 저장하지 않았으면 연장근로수당 아래에 저장 뒤 계산을 미리 말한다 — 「계산값」 한 단어로는 왜 금액이 그대로인지 몰랐다(2026-12-11 통합테스트 사용자 지정)
                    i.itemCode === "OVERTIME_PAY" && premium !== payslip.isPremiumApplied && i.workMinutes
                      ? field(i, overtimePending(i), true)
                      : overtimeShort(i)
                        ? field(i, overtimeShort(i)!, true)
                        : field(
                      i,
                      // 출퇴근에서 넘긴 시간이 없는 연장근로수당은 「0.0시간 × …」 식을 두지 않는다(2026-12-11 통합테스트 사용자 지정)
                      i.itemCode === "OVERTIME_PAY" && !i.workMinutes && !hasValue(i) ? "" : earningHelp(i, premium, payslip.isPremiumApplied, hoursOf(i)),
                    ),
                  )}
                  {/* 비과세(식대 · 자가운전보조금 · 육아수당)도 따로 묶지 않고 상여 다음에 이어 선다 — 이름 아래 「비과세」(2026-12-11 통합테스트 사용자 지정).
                      3.3% 원천징수를 켜고 비과세 칸이 모두 비면 두지 않는다(showTaxFree) */}
                  {showTaxFree && isPartTime && withholding && (
                    <div key="tax-free-note" className="border-b border-erp-thead-line py-[10px]">
                      <GuideNote risk>3.3% 원천징수는 사업소득이라 비과세를 적용하지 않습니다. 금액은 지급액계에 더해 3.3%를 매깁니다.</GuideNote>
                    </div>
                  )}
                  {showTaxFree && taxFreeEarnings.map((i) => field(i, earningHelp(i, premium, payslip.isPremiumApplied, hoursOf(i))))}
                </Rows>
              );
            })()}
          </GroupBox>
          </div>
          <div className="flex min-w-0 flex-col border-l border-[#c9d1de]">
          <GroupBox
            id="deduction-basic"
            // 기본 공제와 [항목 추가]로 붙인 추가 공제를 한 목록으로 — 붙이면 소득세 · 지방소득세 줄 아래에 이어 선다. 묶음 이름은 왼쪽 「지급 항목」과 짝(2026-12-11 통합테스트 사용자 지정)
            title="공제 항목"
            totalLabel="공제액계"
            operator="−"
            total={totals.deduction}
            // [항목 추가](추가 공제)는 공제 쪽 첫 제목 줄 — 왼쪽 지급 항목의 [항목 추가]와 같은 높이에 선다(2026-12-11 통합테스트 사용자 지정)
            // 3.3% 는 지급이 아니라 떼는 돈이라 공제 제목 줄에 둔다 — 지급 제목 줄에 있으면 켰을 때 바뀌는 칸(공제)과 떨어져 있었다. 이름은 소득 구분이
            // 드러나게 「사업소득 3.3% 원천징수」(2026-11-19 사용자 지정). 파트타이머 명세서에만 선다(PAY-03)
            tools={
              isPartTime && (
                // 안내는 가산 스위치처럼 옆 도움말 i 툴팁 — 좁은 카드에서 스위치 아래 두 줄이 길었다(2026-12-11 통합테스트 사용자 지정, 전엔 스위치 아래 둥근 꺾은선 글자)
                <span role="group" aria-label="3.3% 원천징수" className="flex items-center gap-[6px]">
                  <Toggle label="3.3% 원천징수 적용" checked={withholding} disabled={withholdingToggleDisabled(editable, withholdingLocked, withholding)} onChange={(e) => {
                      // 껐다 다시 켜도 직접 고친 칸은 그대로 — 전엔 다시 켜면 모두 셈한 값으로 채워 저장한 값이 사라졌다(2026-12-11 통합테스트 사용자 지정). 셈한 값은 [되돌리기]로
                      setWithholding(e.target.checked);
                    }}
                  />
                  <HelpTip floating sticky alignGroup label="3.3% 원천징수 도움말" text={<TipBody {...WITHHOLDING_TIP} />} />
                </span>
              )
            }
            // 4대보험 가입 근로계약이면 3.3% 를 켤 수 없다 — 꺼져 있으면 스위치를 잠그고, 켜진 채 남은 옛 명세서는 끌 수만 있고 [확정]도 꺼진다(WHALEERP-821, PAY-03).
            // 나눈 장의 공제 안내 — 비율(이 장 / 합계 과세 지급액), 버튼이 꺼진 까닭, 나눈 뒤 지급액이 바뀌어 어긋남(막지 않음)(WHALEERP-821)
            notice={
              ((isPartTime && withholdingLocked) || (deductionSplit && payslip.splitTotals)) && (
                <div className="flex flex-col gap-[6px]">
                  {isPartTime && withholdingLocked && <GuideNote risk={withholding}>{WITHHOLDING_LOCKED_TEXT}</GuideNote>}
                  {deductionSplit && payslip.splitTotals && (
                    <>
                      <GuideNote>{splitShareText(payslip.taxableGrossAmount, payslip.splitTotals.taxableGrossAmount)}</GuideNote>
                      {editable && splitLocked && <GuideNote>같은 달 명세서 가운데 확정 · 발송한 장이 있습니다. 확정 취소 뒤 다시 나눠 넣어 주세요.</GuideNote>}
                      {editable && !splitLocked && deductionSplit.items.length === 0 && <GuideNote>나눠 넣을 공제가 없습니다.</GuideNote>}
                      {deductionSplit.isStale && <GuideNote risk>과세 지급액 비율과 공제가 어긋났습니다. [합계로 나눠 넣기]로 다시 나눠 주세요.</GuideNote>}
                    </>
                  )}
                </div>
              )
            }
          >
            <Rows>
              {basicDeductions.map((i) => field(i, deductionHelp(i), isTaxFormula(i), taxReset(i)))}
              {/* 검토 사유 「공제 칸으로 이동」이 추가 공제만 가리킬 때의 자리(payslip-row deductionAnchor) — 추가 공제 첫 줄 바로 위 */}
              {additionalDeductions.length > 0 && <span key="deduction-additional" id="deduction-additional" className="block scroll-mt-[24px]" />}
              {additionalDeductions.map((i) => field(i, deductionHelp(i)))}
            </Rows>
          </GroupBox>
          </div>
          </div>
          {/* 실지급액 줄은 짙은 메뉴 줄 색(erp-nav #282f37) 바탕 · 흰 글자 — 명세서의 결론이라 가장 또렷하게. 회청(erp-brand) 바탕은 흰 글자 대비가 4.45:1 ·
              계산식(흰 80%) 3.49:1 로 흐렸다 — 짙은 바탕은 13.5:1 · 9.2:1(2026-12-11 통합테스트 사용자 지정) */}
          <div className="flex min-h-[56px] items-center gap-[16px] bg-erp-nav px-[16px] text-white">
            <span className="flex-1 text-[15px] font-semibold">실지급액</span>
            <span className="text-[18px] font-semibold tabular-nums">{formatAmount(totals.net)}원</span>
          </div>
          </div>
          {(payslip.status === "DRAFTING" || payslip.status === "REVIEWING") && totals.blankAmounts > 0 && (
            <Band
              risk
              // 빈 종류 있는 상여 줄도 센다(옛 「상여」 줄은 세지 않음, D9) — 금액을 넣거나 줄을 빼야 확정할 수 있다(WHALEERP-796, 2026-11-19 사용자 지정 문구를 넓힘).
              // 작성 중 · 검토 중일 때만(권한과 무관 — 검토 사유와 같은 기준)
              title={`입력하지 않은 공제 항목 · 상여 줄이 ${totals.blankAmounts}개 있습니다.`}
              desc="금액을 넣거나(공제 대상이 아니면 0) 상여 줄을 빼야 확정할 수 있습니다."
            />
          )}
        </section>
        <div className="flex min-w-0 flex-col gap-[24px]">{aside}</div>
      </div>
      {/* 맨 아래에도 위 제목 줄과 같은 버튼 묶음(2026-12-02 사용자 지정) */}
      <div className="mt-[24px] flex justify-end">{actionGroup}</div>

      <ConfirmDialog open={dialog === "save"} title="급여명세서를 임시저장하시겠습니까?" confirmLabel="임시저장" busy={busy} onConfirm={() => save()} onCancel={close}>
        급여명세서의 상태는 변경되지 않으며, 수정한 내용은 처리내역에 기록됩니다.
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "confirm"}
        title="급여명세서를 확정하시겠습니까?"
        confirmLabel="확정"
        busy={busy}
        confirmDisabled={dirty || totals.blankAmounts > 0 || hoursMissing.length > 0}
        onConfirm={() => run(() => confirmOne(payslip.payslipId, payslip.updatedAt), "확정되었습니다.")}
        onCancel={close}
      >
        {/* 확인창 문구는 한두 문장으로 — 확정 취소 · 발송 방법까지 늘어놓아 읽기 어려웠다(2026-12-11 통합테스트 사용자 지정) */}
        {/* 문장마다 줄을 바꾼다(2026-12-11 통합테스트 사용자 지정) */}
        {(dirty
          ? ["저장하지 않은 내용이 있습니다.", "임시저장한 뒤 확정해 주세요."]
          : totals.blankAmounts > 0
            ? ["금액을 입력하지 않은 공제 항목 · 상여가 있습니다.", "공제하지 않으면 0을 입력하거나 줄을 빼 주세요."]
            : hoursMissing.length > 0
              ? [`근무시간을 입력해 주세요: ${hoursMissing.join(", ")}`]
              : ["확정하면 수정할 수 없습니다.", "수정하려면 [확정 취소]를 눌러 주세요.", ...(band ? ["검토 사유는 확인한 것으로 처리됩니다."] : [])]
        ).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "recalc"}
        title="출퇴근으로 다시 계산하시겠습니까?"
        confirmLabel="다시 계산"
        busy={busy}
        // needsSplit 장은 다시 계산이 나누거나 형태를 계약에 맞춘다 — 응답의 같은 달 장 수가 늘었는지로 토스트를 가른다(WHALEERP-821)
        onConfirm={() =>
          run(
            async () => {
              const result = await recalculate(payslip.payslipId, payslip.updatedAt);
              if (result.ok) taxRecalculatedFor = payslip.payslipId;
              return result;
            },
            (result) => recalcToastText(payslip.needsSplit, payslip.siblings?.length ?? 0, result.siblingCount),
          )
        }
        onCancel={close}
      >
        {/* 무엇을 하는지 · 무엇이 사라지는지를 문단으로 나눈다(2026-11-19 사용자 지정) */}
        <p>
          {payslip.periodStartDate} ~ {payslip.periodEndDate.slice(5)} 출퇴근 기록으로 기본급 · 주휴수당 · 연장근로수당을 다시 계산합니다.
        </p>
        <p>직접 수정한 금액과 저장하지 않은 내용은 사라집니다.</p>
        {payslip.needsSplit && <p>{NEEDS_SPLIT_RECALC_TEXT}</p>}
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "cancel"}
        title="급여명세서 확정을 취소하시겠습니까?"
        confirmLabel="확정 취소"
        busy={busy}
        onConfirm={() => run(() => cancelConfirmation(payslip.payslipId, payslip.updatedAt), "확정을 취소했습니다.")}
        onCancel={close}
      >
        {/* 다시 보내면 api 가 재발송 템플릿(EMAIL · PUSH_PAYSLIP_RESENT)을 쓴다 — 「처음 발송과 같은 문구」는 사실과 달라 고쳤다(2026-11-23 사용자 지정) */}
        {/* 확인창 문구는 한두 문장으로(2026-12-11 통합테스트 사용자 지정) */}
        {payslip.status === "SENT" ? (
          <>
            <p>확정을 취소하면 급여명세서를 다시 수정할 수 있습니다.</p>
            <p>다시 발송하기 전까지 직원 근무 앱에 금액이 보이지 않습니다.</p>
          </>
        ) : (
          <p>확정을 취소하면 급여명세서를 다시 수정할 수 있습니다.</p>
        )}
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "send"}
        title="급여명세서를 발송하시겠습니까?"
        confirmLabel="발송"
        busy={busy}
        onConfirm={() => run(() => sendOne(payslip.payslipId, payslip.updatedAt), "발송했습니다.")}
        onCancel={close}
      >
        {/* 누구에게 · 어디서 받는지를 나눠 말한다 — 「직원 근무 앱 계정 이메일로」는 무엇을 가리키는지 읽기 어려웠다(2026-12-11 통합테스트 사용자 지정). 실제 앱 푸시는 아직 없다(api #261) */}
        <p><strong className="font-semibold">{payslip.staffName}</strong> 님에게 급여명세서를 발송합니다.</p>
        <p><strong className="font-semibold">{payslip.staffName}</strong> 님은 직원 근무 앱과 이메일로 급여명세서를 확인할 수 있습니다.</p>
        {/* 함께 보낼 장 수는 api 상세 sendTogetherCount(결정 기록 18) — 덜 확정이면 api 422 문장이 아래 뜬다(WHALEERP-821) */}
        {sendTogether !== null && <p className="font-semibold">{sendTogether}</p>}
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "resend"}
        title="급여명세서를 다시 발송하시겠습니까?"
        confirmLabel="재발송"
        busy={busy}
        onConfirm={() => run(() => resendOne(payslip.payslipId, payslip.updatedAt), "다시 발송했습니다.")}
        onCancel={close}
      >
        {/* 재발송은 재발송 템플릿(EMAIL · PUSH_PAYSLIP_RESENT)으로 간다 — 「문구는 처음 발송과 같습니다」는 사실과 달라 고쳤다(2026-11-23 사용자 지정) */}
        <p><strong className="font-semibold">{payslip.staffName}</strong> 님에게 급여명세서를 다시 발송합니다.</p>
        <p><strong className="font-semibold">{payslip.staffName}</strong> 님은 직원 근무 앱과 이메일로 급여명세서를 확인할 수 있습니다.</p>
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "load"} title="지난 명세서의 값을 불러오시겠습니까?" confirmLabel="불러오기" busy={busy} onConfirm={load} onCancel={close}>
        <p>지난 명세서의 공제 항목과 직접 입력한 지급 금액을 불러옵니다.</p>
        <p>임시저장해야 반영됩니다.</p>
        {failureText}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === "add"}
        title="공제 항목 추가"
        confirmLabel="추가"
        busy={busy}
        confirmDisabled={!adding.length}
        cancelLabel="닫기"
        onConfirm={add}
        onCancel={close}
      >
        {/* 지급 항목 추가 팝업과 같은 표 — 머리 줄(항목 · 상태)에 줄마다 체크 상자 · 「추가됨」(2026-12-11 통합테스트 사용자 지정).
            [추가] 뒤 팝업을 닫고, 붙인 항목은 다시 열면 체크 · 잠금 + 「추가됨」(2026-12-09 사용자 결정) */}
        <div className="flex w-[400px] max-w-full flex-col">
          {!addable ? (
            !failure && <p className="py-[12px] text-[14px] text-erp-muted">불러오는 중입니다.</p>
          ) : addable.length === 0 ? (
            <p className="py-[12px] text-[14px] text-erp-muted">추가할 수 있는 공제 항목이 없습니다.</p>
          ) : (
            <ul aria-label="추가 공제 항목" className="max-h-[420px] overflow-y-auto rounded-[2px] border border-erp-thead-line">
              <li aria-hidden className={`${ADD_ROW_GRID_DEDUCTION} sticky top-0 h-[36px] border-b border-erp-thead-line bg-erp-thead-bg text-[13px] font-medium text-erp-thead-text`}>
                <span className="pl-[28px]">항목</span>
                <span className="text-center">상태</span>
              </li>
              {addable.map((a) => {
                const isAdded = !remaining.includes(a);
                return (
                  <AddRow
                    key={a.payslipItemMasterId}
                    label={a.name}
                    added={isAdded}
                    checked={isAdded || adding.includes(a.payslipItemMasterId)}
                    onChange={(on) => setAdding((ids) => (on ? [...ids, a.payslipItemMasterId] : ids.filter((id) => id !== a.payslipItemMasterId)))}
                  />
                );
              })}
            </ul>
          )}
        </div>
        {failureText}
      </ConfirmDialog>
      {/* [지급 항목 추가] — 공제 항목 추가 팝업과 같은 모양: 붙인 항목은 체크 · 잠금 「추가됨」, [추가] 뒤 닫는다(WHALEERP-796, 2026-12-09 사용자 결정).
          정직원도 파트타이머와 같은 버튼 이름 · 같은 표(항목 · 구분 · 상태)다 — 목록은 추가근로 · 야간 · 휴일 · 연차수당과 상여(2026-12-11 통합테스트 사용자 지정, 전엔 「상여 추가」 · 상여만) */}
      <ConfirmDialog
        open={dialog === "bonus"}
        title="지급 항목 추가"
        confirmLabel="추가"
        busy={busy}
        confirmDisabled={!bonusAdding.length && !earningAdding.length}
        cancelLabel="닫기"
        onConfirm={addBonus}
        onCancel={close}
      >
        {/* 수당 · 상여를 한 목록에 두고 줄마다 [수당] · [상여] 꼬리표로 가른다 — 두 목록으로 나누면 묶음 이름이 팝업 제목과 겹쳐 보였다.
            상여의 출처는 목록 아래 「상여: 공통코드 그룹 [BONUS_TYPE]」(2026-12-11 통합테스트 사용자 지정) */}
          <div className="flex w-[400px] max-w-full flex-col gap-[8px]">
            <ul aria-label="추가할 항목" className="max-h-[420px] overflow-y-auto rounded-[2px] border border-erp-thead-line">
              {/* 표처럼 열을 맞춘다 — 항목 · 구분 · 상태. 이름 길이에 따라 꼬리표가 들쑥날쑥했다(2026-12-11 통합테스트 사용자 지정) */}
              <li aria-hidden className={`${ADD_ROW_GRID} sticky top-0 h-[36px] border-b border-erp-thead-line bg-erp-thead-bg text-[13px] font-medium text-erp-thead-text`}>
                <span className="pl-[28px]">항목</span>
                <span className="text-center">구분</span>
                <span className="text-center">상태</span>
              </li>
              {addableEarnings.map((i) => {
                const isAdded = isEarningShown(i);
                return (
                  <AddRow
                    key={i.payslipItemId}
                    label={i.itemName}
                    kind="수당"
                    added={isAdded}
                    checked={isAdded || earningAdding.includes(i.payslipItemId)}
                    onChange={(on) => setEarningAdding((ids) => (on ? [...ids, i.payslipItemId] : ids.filter((id) => id !== i.payslipItemId)))}
                  />
                );
              })}
              {bonusTypes?.items.map((t) => {
                const isAdded = isBonusAdded(t.bonusTypeCode);
                return (
                  <AddRow
                    key={t.bonusTypeCode}
                    label={t.name}
                    kind="상여"
                    added={isAdded}
                    checked={isAdded || bonusAdding.includes(t.bonusTypeCode)}
                    onChange={(on) => setBonusAdding((codes) => (on ? [...codes, t.bonusTypeCode] : codes.filter((c) => c !== t.bonusTypeCode)))}
                  />
                );
              })}
            </ul>
            {!bonusTypes ? (
              !failure && <p className="text-[13px] text-erp-muted">상여 종류를 불러오는 중입니다.</p>
            ) : bonusTypes.items.length === 0 ? (
              <p className={HELP}>등록된 상여 종류가 없습니다. 공통코드의 「상여 종류」에서 등록하면 여기서 선택할 수 있습니다.</p>
            ) : null}
            <p className="flex items-center gap-[6px] text-[13px] font-medium text-erp-label">
              상여: 공통코드 그룹 <Tag>BONUS_TYPE</Tag>
            </p>
          </div>
        {failureText}
      </ConfirmDialog>
      {deductionSplit && (
        <SplitDeductionsDialog
          open={dialog === "split"}
          payslip={payslip}
          deductionSplit={deductionSplit}
          dirty={dirty}
          employmentTypeLabels={employmentTypeLabels}
          onClose={close}
        />
      )}
      {/* 미리보기는 바탕을 막지 않는 떠 있는 카드 — 근로계약 보기와 같은 FloatingCard. 끌어 옮기고 [작게 보기]로 접으며, 띄운 채 칸을 고치면 바로 따라 바뀐다
          (2026-12-11 통합테스트 사용자 지정 — 전엔 바탕을 막는 확인창이라 칸과 나란히 볼 수 없었다) */}
      <FloatingCard
        open={previewOpen}
        title="급여명세서 미리보기"
        pillLabel="급여명세서 미리보기"
        foldLabel="작게 보기"
        width={760}
        onClose={() => setPreviewOpen(false)}
      >
        <PayslipPreview
          // 나눈 장은 제목에 형태 · 기간(PAY-25) — PDF 제목과 같다
          title={`${payslip.staffName} · ${Number(month.slice(0, 4))}년 ${sheetLabel ?? `${Number(month.slice(5, 7))}월`} 급여명세서`}
          sub={`${payslip.storeName} · 산정 기간 ${payslip.periodStartDate} ~ ${payslip.periodEndDate}`}
          earnings={previewLines(earnings)}
          deductions={previewLines([...basicDeductions, ...shown.filter((i) => i.itemCategory === "ADDITIONAL")])}
          totals={totals}
          workTable={workBreakdownTable}
          calculationRows={calculationRows}
        />
      </FloatingCard>
    </>
  );
}

/** server action 호출 자체가 끊기면(앞단 504 · 배포 중 재시작 · 네트워크) 오류 화면 대신 확인창에 결과 모름으로 남긴다 — 입력하던 값을 지키려고. */
async function callAction<T extends { ok: boolean }>(call: () => Promise<T>): Promise<T | EditFailure> {
  try {
    return await call();
  } catch (error) {
    unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
    console.error("급여명세서 action 호출이 끊겼습니다", error);
    return { ok: false, unknown: true, message: "결과를 확인하지 못했습니다. 화면을 새로고침해 확인해 주세요." };
  }
}
