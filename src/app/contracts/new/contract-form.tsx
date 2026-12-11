"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { INSURANCE_TIP, NIGHT_TIP, OVERTIME_TIP, SumLabel, TipBody } from "../contract-tips";
import { Blocked, Button, Checkbox, ConfirmDialog, DataTable, DateField, FieldMessage, FormGroup, FormRow, GuideIcon, GuideNote, HelpTip, Select, Textarea, TextField, useAction, useToast } from "@/components/common";
import { FieldErrors, useInvalid } from "../field-errors";
import { useCurrentBp } from "@/components/site/session-gate";
import { fetchSameOrigin } from "@/lib/bff";
import { bpPath } from "@/lib/bp-path";
import { labelOf, type EnumValue } from "@/lib/enums";
import { branchStores, storeOptionLabel } from "@/lib/store-scope";
import { callSave, SAVE_CALL_LOST, SAVE_UNKNOWN_NEW } from "../[contractId]/send-model";
import { SAVED_COOKIE_MAX_AGE, backHrefOf, listAfterNewContract, listAfterSave, savedCookieOf, savedKindOf, withBack } from "../contract-list";
import { createContract, updateContract } from "./actions";
import { useContractTemplates } from "./contract-templates";
import {
  formatHours,
  GENDERS,
  formatPhone,
  formatWage,
  fullTimePay,
  initialForm,
  replaceOutcome,
  stillCorrecting,
  replaceConfirmBody,
  fieldProblems,
  isMinor,
  monthlyHours,
  monthlyWage,
  paperFileAccept,
  paperFileError,
  paperFileTypesOf,
  partTimePay,
  type MinimumWage,
  keepWithinTaxFreeLimits,
  overTaxFreeLimit,
  type TaxFreeLimits,
  probationWage,
  problemsByField,
  shownProblems,
  type ProblemField,
  timesOf,
  toBody,
  withNoRest,
  weeklyHolidayOf,
  weeklyHours,
  hasDayDifference,
  initialStoreIdOf,
  WEEKDAYS,
  withEmploymentType,
  withSchedule,
  editableForm,
  weeklyHoursOverLimit,
  WEEKS_PER_MONTH,
  partTimeRowFormula,
  withStore,
  type ContractForm as Form,
  withAutoFields,
  UNDER_15_ANNUAL_LEAVE_TERMS,
  UNDER_15_SEVERANCE_PAY_TERMS,
  type CreateContractBody,
  type DayTimes,
  type HourField,
  type HourMinute,
  type InProgressContract,
  type SaveResult,
  type TimeSpan,
  type Weekday,
} from "./contract-form-model";
import { PAY_SUMMARY_KEYS } from "../[contractId]/detail-format";
import { DeleteDraftButton } from "../[contractId]/delete-button";
import { ContractPermission } from "../contract-permission";
import { InProgressBoxes, OtherNameNote } from "./in-progress-boxes";

export interface ContractFormLabels {
  employmentType: EnumValue[];
  weekday: EnumValue[];
  payMonth: EnumValue[];
  payMethod: EnumValue[];
  gender: EnumValue[];
  /** 대체할지 물을 때 진행 중 계약의 상태 이름 */
  contractStatus: EnumValue[];
  contractMethod: EnumValue[];
  /** 첨부 파일 형식(PDF · JPG · PNG) — 날인본 파일 선택 창 · 안내 */
  attachmentFileType: EnumValue[];
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
// 월 근로시간 칸 — 폼 키와 화면 이름(현업 요구사항, 2026-10-12 재영)
const HOURS_FIELDS: [HourField, string][] = [
  ["baseHours", "월 기본시간(기본급)"],
  ["monthlyOvertimeHours", "월 고정 연장근로"],
  ["baseNightHours", "월 야간근로(기본시간 내)"],
];
// 칸 아래 안내 — 빈 값 회색(erp-muted #999)은 흐려 느낌표 아이콘과 같은 회청(erp-brand #6b7988)으로 진하게(2026-11-16 사용자 지정)
const HELP = "text-[12px] leading-[1.5] text-erp-brand";

/** 선택 카드 아래 한 줄 설명 — 시작 가이드 근로계약서 작성 안내와 같은 뜻을 카드에 맞게 짧게(2026-11-16 사용자 지정) */
const EMPLOYMENT_DESC = { FULL_TIME: "월급/연봉 기준으로 급여 계산", PART_TIME: "근무시간에 따라 시급으로 급여 계산" } as const;
// 계좌는 관리자가 입력하지 않는다 — 직원이 앱에서 서명할 때 신고 정보(은행 · 급여 계좌)로 넣는다(api StaffTaxProfile, 2026-11-16 사용자 지정)
const PAY_METHOD_DESC = { ACCOUNT: "직원이 앱에서 계좌 입력", CASH: "매장에서 직접 현금 지급" } as const;
const PROBATION_DESC = { NONE: "수습기간 없이 계약한 시급 적용", APPLY: "최대 3개월 · 최저시급의 90% 이상 적용" } as const;
const METHOD_DESC = { ELECTRONIC: "직원전용 앱으로 발송 · 직원이 직접 서명", PAPER: "서명된 계약서 첨부 · 별도 발송 없음" } as const;

/** 큰 체크 카드 — ChoiceCards 와 같은 모양(키보드 포커스는 바깥 2px 선 — 고른 카드는 테두리가 이미 회청이라 테두리로는 보이지 않았다, 리뷰 반영)에 제목 앞 16px 체크 표시(테두리는 처음부터 회청 — 입력칸 선 색은 흐려 고를 수 있는지 안 보였다, 고르면 회청 바탕 · 흰 체크). 여러 개를 함께 고를 때(4대보험) */
function CheckCard({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="group relative flex cursor-pointer items-center justify-center gap-[8px] rounded-[4px] border border-erp-panel-line bg-white px-[18px] py-[12px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-erp-brand">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="flex size-[16px] items-center justify-center rounded-[2px] border border-erp-brand bg-white text-white group-has-[:checked]:border-erp-brand group-has-[:checked]:bg-erp-brand">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 5.2l2 2 4-4.4" />
        </svg>
      </span>
      <b className="text-[15px] font-semibold text-erp-ink">{label}</b>
    </label>
  );
}

/**
 * 카드는 relative — 숨긴 라디오 · 체크 상자(sr-only, absolute)가 카드 안에 머물러야 한다(위 CheckCard 도 같다). 아니면 카드를 눌러 포커스가 갈 때 브라우저가 멀리 놓인 라디오를 보이려고
 * 스크롤이 막힌 바깥 틀(h-[100dvh] overflow-y-hidden)까지 밀어 올려 화면 아래가 하얗게 비었다(2026-11-16 사용자 발견).
 * 큰 선택 카드(라디오) — TO-DO 등록(todo-form ChoiceCards) · 점포 등록 점포유형 카드와 같은 모양. TO-DO 쪽과 다른 점: 설명 글자는 이 화면 안내와 같은 회청(erp-brand),
 * 고를 수 없는 카드(disabled), 아이콘 없음 — 두 벌을 공통 컴포넌트로 올리는 것은 1팀 · 3팀과 맞춘 뒤에 한다. 고르면 선이 브랜드색, 바탕이 두 번째 바탕색으로 바뀐다.
 * 선 두께는 바뀌지 않는다. 고를 수 없는 카드(수정 요청의 종이 계약)는 흐리게 둔다
 */
function ChoiceCards<T extends string>({
  name,
  items,
  value,
  onChange,
}: {
  name: string;
  items: { value: T; title: string; desc?: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    // 이름은 감싸는 Group(role=group)이 단다 — 여기에도 달면 같은 이름이 두 번 읽힌다
    // 카드 사이 18px — 반 칸을 18px 로 나눠 직원 정보 4등분 칸(18px 간격)과 세로선이 맞는다(2026-11-19 사용자 지정)
    <div role="radiogroup" className="grid grid-cols-2 gap-[18px]">
      {items.map((item) => (
        <label
          key={item.value}
          className="relative flex cursor-pointer flex-col items-center gap-[2px] rounded-[4px] border border-erp-panel-line bg-white px-[18px] py-[10px] text-center transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40 has-[:disabled]:hover:border-erp-panel-line has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-erp-brand"
        >
          <input type="radio" name={name} className="sr-only" checked={value === item.value} disabled={item.disabled} onChange={() => onChange(item.value)} />
          <b className="text-[15px] font-semibold text-erp-ink">{item.title}</b>
          {/* 설명은 칸 아래 안내와 같은 회청(erp-brand, 느낌표 아이콘 색) — 라벨 회색은 흐렸다(2026-11-16 사용자 지정) */}
          {item.desc && <span className="text-[13px] text-erp-brand">{item.desc}</span>}
        </label>
      ))}
    </div>
  );
}
const LABEL = "truncate text-[14px] font-medium text-erp-label";

const won = (n: number | null) => (n === null ? "-" : n.toLocaleString("ko-KR"));
// 파트타이머 소정근로시간 표의 시급 · 소계 칸은 「15,000 원」처럼 단위를 붙인다(2026-11-19 사용자 지정)
const wonUnit = (n: number | null) => (n === null ? "-" : `${n.toLocaleString("ko-KR")} 원`);
const hoursLabel = (n: number | null) => (n === null ? "" : String(Number(n.toFixed(2))));
// 소정근로시간 표의 근로시간 칸은 「8 h」처럼 단위를 붙인다 — 위 근무시간 · 휴게시간 상자와 같다(2026-11-19 사용자 지정)
const hoursUnit = (n: number | null) => (n === null ? "" : `${hoursLabel(n)} h`);

// 셈해서 보이는 칸(현업 견본의 회색 칸). 입력칸과 같은 높이로 오른쪽에 붙인다.
function Calc({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return <span className={`block rounded-[2px] bg-erp-thead-bg px-[10px] text-right leading-[34px] ${strong ? "font-semibold" : ""}`}>{children}</span>;
}

// 표 위 제목과 표. 급여 표가 둘씩 나란히 선다.
// 표(급여 항목 · 비과세)는 칸이 많아 입력마다 빨갛게 하지 않고 표 아래 오류만 보인다
function PayTable({ title, errors, children }: { title: string; errors?: string[]; children: ReactNode }) {
  const errorId = useId();
  return (
    <div data-invalid={errors?.length ? true : undefined} className="flex min-w-px flex-1 flex-col gap-[8px]">
      <span className={LABEL}>{title}</span>
      {children}
      <FieldErrors id={errorId} errors={errors} />
    </div>
  );
}

// tip — 줄 이름 옆 도움말 i(월 고정 연장근로, 2026-12-07 사용자 지정)
type PayRow = { key: string; label: string; tip?: ReactNode; cells?: ReactNode[]; hours?: ReactNode; wage?: ReactNode; amount: ReactNode };

// 제목(라벨) 옆 짧은 설명 — 계산식 · 범위처럼 칸을 읽는 데 필요한 것만 둔다. 입력칸 아래에는 오류와 느낌표 안내(help · helpIcon)가 온다
function Hint({ children, mark = false }: { children: ReactNode; mark?: boolean }) {
  // 좁은 칸(3등분)에서 잘리지 않게 줄바꿈한다 — 말줄임이면 계산식 뒤쪽을 볼 방법이 없다(PR #239 리뷰)
  // mark — 계산식(월급 · 연봉)은 형광펜으로 칠한다. 시작 가이드 형광펜과 같은 연한 노랑(#fff6e5 바탕 · #956013 글자, 2026-11-16 사용자 지정)
  if (mark) return <span className="min-w-px break-keep rounded-[2px] bg-[#fff6e5] px-[4px] text-[12px] leading-[18px] text-[#956013]">{children}</span>;
  return <span className="min-w-px break-keep text-[12px] leading-[18px] text-erp-muted">{children}</span>;
}

// 라벨 · 입력 · 도움말 한 칸. 공통 Field 는 라벨이 글자뿐이라 필수 표시(*)를 달 수 없어 여기서 묶는다.
// 필수 표시 색 #e93737 은 DESIGN.md 의 「위험」 한 번 쓰는 색이다(데모 biz-form REQ 와 같다).
function Item({
  label,
  required,
  hint,
  hintMark,
  help,
  helpIcon,
  tip,
  note,
  formula,
  width,
  errors,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  /** 칸 이름 옆 hint 를 형광펜으로 — 계산식(월급 · 연봉, 2026-11-16 사용자 지정) */
  hintMark?: boolean;
  help?: string;
  /** 칸 아래 안내 앞에 느낌표(GuideIcon) — 놓치면 저장이 막히거나 계약 내용이 바뀌는 안내(2026-11-16 사용자 지정) */
  helpIcon?: boolean;
  /** 칸 이름 옆 도움말 i(HelpTip floating) — 마우스를 올리면 뜨는 설명(연차휴가 · 퇴직금을 줘야 하는 경우, 2026-12-03 사용자 지정) */
  tip?: ReactNode;
  /** 칸 아래 둥근 꺾은선 + 안내 — 위 칸에서 이어진 설명(비워 두면 계약서에 들어가는 문장, 2026-12-03 사용자 지정). 계산식(formula)과 모양은 같고 색은 안내 색 */
  note?: string;
  /** 칸 아래 안내가 그 칸 값의 계산식이다 — 앞에 둥근 꺾은선을 붙여 위 칸에서 이어진 설명으로 보인다(2026-11-19 사용자 지정) */
  formula?: boolean;
  width?: string;
  errors?: string[];
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const invalid = !!errors?.length;
  // PaperFile 이 파일 칸 오류에 `${id}-error` 를 쓴다 — 겹치면 이 훅이 그 속성을 지운다(front #170 code-review)
  useInvalid(box, `${id}-errors`, invalid);
  return (
    <div ref={box} data-invalid={invalid || undefined} className={`flex flex-col gap-[8px] ${width ?? "min-w-px flex-1"}`}>
      {/* 칸 이름과 옆 안내(형광펜 계산식 · 느낌표 안내)를 가운데로 맞춘다 — 기준선 맞춤은 바탕 · 아이콘이 있으면 위아래로 어긋나 보였다. 줄 높이는 안내가 있든 없든 18px — 안내 있는 칸만 입력칸이 2px 내려가 옆 칸과 어긋났다(2026-11-16 사용자 지정) */}
      <span className="flex min-h-[18px] items-center gap-[8px]">
        <label htmlFor={id} className="shrink-0 text-[14px] font-medium text-erp-label">
          {label}
          {required && (
            <>
              {" "}
              <span aria-hidden className="text-[#e93737]">
                *
              </span>
              <span className="sr-only">(필수)</span>
            </>
          )}
        </label>
        {tip && <HelpTip label={`${label} 도움말`} text={tip} floating />}
        {hint && <Hint mark={hintMark}>{hint}</Hint>}
      </span>
      {children(id)}
      <FieldErrors id={`${id}-errors`} errors={errors} />
      {note && (
        <span className={`flex items-start gap-[4px] break-keep ${HELP}`}>
          {/* 부드러운 꺾은선 — 계산식 줄과 같은 모양(왼쪽 · 아래 1px, 아래 왼쪽 모서리만 둥글게), 색은 안내 글자색 */}
          <span aria-hidden className="mt-[2px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-current" />
          {note}
        </span>
      )}
      {help &&
        (formula ? (
          // 계산식 글자 · 꺾은선은 진한 황토색(#956013) — 전에 계산식에 쓰던 노란 형광펜의 글자색이라 「계산식」 뜻이 이어진다. 토큰이 없어 쓰는 자리에 적는다(2026-11-19 사용자 지정)
          // 계산식은 한 줄 — 칸보다 길면 옆으로 넘어가도 된다(수습 중 시급, 2026-11-19 사용자 지정)
          <span className={`flex items-start gap-[4px] whitespace-nowrap ${HELP} text-[#956013]!`}>
            {/* 부드러운 꺾은선 — 왼쪽 · 아래 1px 선에 아래 왼쪽 모서리만 둥글게 */}
            <span aria-hidden className="mt-[2px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-[#956013]" />
            {help}
          </span>
        ) : helpIcon ? (
          // 12px · 줄 높이 18px 첫 줄 가운데에 아이콘(14px)을 맞춘다
          <span className={`flex items-start gap-[6px] whitespace-pre-line ${HELP}`}>
            <span className="mt-[2px] flex">
              <GuideIcon />
            </span>
            {help}
          </span>
        ) : (
          <span className={`whitespace-pre-line ${HELP}`}>{help}</span>
        ))}
    </div>
  );
}

// 종이 계약 날인본 한 칸 — 고른 파일 이름(읽기 전용) + 「파일 선택」(숨은 file 입력). 고른 뒤에는 파일명 칸 맨 오른쪽에 밑줄 친 링크 파랑 글자 [빼기] —
// 첨부 목록(AttachmentField) · 급여명세서 검토의 [빼기]와 같은 모양(2026-11-16 사용자 지정, 전엔 칸 오른쪽 회색 Off 버튼).
// 1팀 공통 컴포넌트에 파일 칸이 없어 여기 둔다. 형식 · 크기가 맞지 않으면 칸 아래 이유를 보이고 파일을 받지 않는다.
function PaperFile({ id, label, file, error, accept, onPick }: { id: string; label: string; file: File | null; error?: string; accept: string; onPick: (file: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLSpanElement>(null);
  return (
    <span data-invalid={error ? true : undefined} className="flex flex-col gap-[6px]">
      <span className="flex gap-[6px]">
        {file ? (
          // 읽기 전용 칸과 같은 껍데기(#f8f9fb 바탕) 안에 파일명 · [빼기]를 나란히 — 입력칸 안에는 버튼을 둘 수 없어 상자로 그린다
          // 입력칸이 아니라 label 이 이름을 붙이지 못한다 — 묶음(role=group)에 칸 이름 · 파일명을 직접 단다(리뷰 반영)
          <span
            id={id}
            role="group"
            aria-label={`${label} 파일 ${file.name}`}
            aria-describedby={error ? `${id}-error` : undefined}
            className="flex h-[34px] min-w-0 flex-1 items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-erp-thead-bg px-[10px] text-[14px] text-erp-ink"
          >
            <span className="min-w-0 flex-1 truncate" title={file.name}>
              {file.name}
            </span>
            <button type="button" aria-label={`${label} 파일 빼기`} className="shrink-0 cursor-pointer text-erp-link underline"
              onClick={() => {
                onPick(undefined);
                // [빼기]가 사라지며 포커스가 body 로 빠지지 않게 [파일 선택]으로 옮긴다(리뷰 반영)
                requestAnimationFrame(() => pickRef.current?.querySelector("button")?.focus());
              }}
            >
              빼기
            </button>
          </span>
        ) : (
          <TextField
            id={id}
            readOnly
            value=""
            placeholder="파일을 첨부해 주세요."
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        )}
        <span ref={pickRef} className="flex shrink-0">
          <Button variant="soft" onClick={() => input.current?.click()}>
            파일 선택
          </Button>
        </span>
      </span>
      <FieldMessage id={`${id}-error`} message={error} />
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        aria-label={`${label} 파일`}
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = ""; // 같은 파일을 다시 골라도 onChange 가 오게
        }}
      />
    </span>
  );
}

// 입력이 여럿인 칸(라디오 · 요일 · 시각). <label> 하나로 묶을 수 없어 group 으로 둔다.
function Group({
  label,
  required,
  hint,
  hintIcon,
  aside,
  children,
  errors,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  /** 칸 이름 옆 안내 앞에 느낌표 — 칸 아래 안내(helpIcon)와 같은 회청 글자(2026-11-16 사용자 지정, 수습 여부) */
  hintIcon?: boolean;
  /** 칸 이름 줄 오른쪽 끝에 두는 것 — 휴게시간의 「휴게 없음」 체크(WHALEERP-824) */
  aside?: ReactNode;
  children: ReactNode;
  errors?: string[];
}) {
  const errorId = useId();
  const box = useRef<HTMLDivElement>(null);
  const invalid = !!errors?.length;
  // 묶음 안 입력(라디오 · 시각 고르기) 모두에 aria-invalid · aria-describedby
  useInvalid(box, errorId, invalid, true);
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-invalid={invalid || undefined}
      className="flex min-w-px flex-1 flex-col gap-[8px]"
    >
      {/* 칸 이름과 옆 안내(형광펜 계산식 · 느낌표 안내)를 가운데로 맞춘다 — 기준선 맞춤은 바탕 · 아이콘이 있으면 위아래로 어긋나 보였다(2026-11-16 사용자 지정) */}
      <span className="flex min-h-[18px] items-center gap-[8px]">
        <span className="shrink-0 text-[14px] font-medium text-erp-label">
          {label}
          {required && (
            <>
              {" "}
              <span aria-hidden className="text-[#e93737]">
                *
              </span>
              <span className="sr-only">(필수)</span>
            </>
          )}
        </span>
        {hint &&
          (hintIcon ? (
            <span className="flex min-w-px items-center gap-[6px] text-[12px] leading-[18px] text-erp-brand">
              <GuideIcon />
              {hint}
            </span>
          ) : (
            <Hint>{hint}</Hint>
          ))}
        {/* 체크 상자(20px)가 칸 이름 줄(18px)을 늘려 옆 칸보다 내려앉지 않게 줄 높이에 맞춘다(리뷰 반영) */}
        {aside && <span className="ml-auto flex h-[18px] shrink-0 items-center">{aside}</span>}
      </span>
      {children}
      <FieldErrors id={errorId} errors={errors} />
    </div>
  );
}

// 시각 하나를 고르는 칸 — 「09:00」 · 「09:30」(운영 정책 CTR-20 30분 단위). 시 · 분 두 칸에 「시 · 분」 글자를 붙이던 것을 한 칸으로 줄여
// 근무시간 · 휴게시간 묶음이 근무요일 단추 줄(34px × 7)과 같은 폭이 되게 했다 — 네 칸이 넓게 늘어나 묶음이 갈려 보이지 않았다(2026-11-19 사용자 지정)
const TIME_OPTIONS = HOURS.flatMap((h) => [`${h}:00`, `${h}:30`]);
// compact — 소정근로시간 표 칸 안에서는 칸을 채우지 않고 96px 로 가운데에 둔다(넓은 칸에서 드롭다운이 너무 길었다, 2026-11-19 사용자 지정)
function TimePick({
  value,
  onChange,
  label,
  compact = false,
  disabled = false,
}: {
  value: HourMinute;
  onChange: (v: HourMinute) => void;
  label: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  return (
    <span className={compact ? "inline-block w-[96px] text-left align-middle" : "min-w-px flex-1"}>
      <Select
        aria-label={label}
        disabled={disabled}
        value={`${value.hour}:${value.minute}`}
        onChange={(e) => {
          const [hour, minute] = e.target.value.split(":");
          onChange({ hour, minute: minute as HourMinute["minute"] });
        }}
      >
        {TIME_OPTIONS.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </Select>
    </span>
  );
}

/** 시작 ~ 끝의 시간 길이(시간). 자정을 넘기지 않는다 — 끝이 시작보다 이르면 0, 모델의 하루 시간(dailyHours)과 같게(리뷰 반영) */
function spanHours(v: TimeSpan): number {
  const m = (t: HourMinute) => Number(t.hour) * 60 + Number(t.minute);
  return Math.max(0, m(v.end) - m(v.start)) / 60;
}

// 고른 값의 길이를 끝에 「9 h」로 보인다 — 근무 · 휴게가 몇 시간인지 바로 보이게. 셈한 값이라 주급 · 월급처럼 읽기 전용 바탕 상자에 두고,
// 그만큼 드롭다운이 줄어든다(2026-11-19 사용자 지정). none 이면 「휴게 없음」 — 고른 시각을 흐리게 막고 길이는 0 h(WHALEERP-824)
function SpanPick({ value, onChange, label, none = false }: { value: TimeSpan; onChange: (v: TimeSpan) => void; label: string; none?: boolean }) {
  const hours = none ? 0 : spanHours(value);
  return (
    // 시작 · 끝 드롭다운과 시간 상자는 비슷한 폭(1 : 1 : 0.7) — 시간 상자만 작으면 눈에 덜 띄었다. 셋을 똑같이 나누면 1260 창에서 드롭다운의 「09:00」이 잘려 상자를 조금 줄였다(2026-11-19 사용자 지정)
    <span className="flex w-full items-center gap-[8px] text-[14px] text-erp-ink">
      <TimePick label={`${label} 시작`} value={value.start} onChange={(start) => onChange({ ...value, start })} disabled={none} />~
      <TimePick label={`${label} 끝`} value={value.end} onChange={(end) => onChange({ ...value, end })} disabled={none} />
      <span className="relative flex h-[34px] min-w-px flex-[0.7] items-center rounded-[2px] border border-erp-field-line bg-erp-thead-bg pl-[10px] text-erp-ink tabular-nums">
        {/* 화면은 「9 h」, 화면 읽기는 「근무시간 9시간」 — 역할 없는 span 의 aria-label 은 읽히지 않는다(리뷰 반영) */}
        <span aria-hidden>{hoursLabel(hours)} h</span>
        <span className="sr-only">{`${label} ${hoursLabel(hours)}시간`}</span>
      </span>
    </span>
  );
}

function Band({ title, desc, risk }: { title: string; desc?: ReactNode; risk?: boolean }) {
  return (
    <div
      role={risk ? "alert" : undefined}
      className={`flex flex-col gap-[4px] rounded-[2px] border px-[16px] py-[12px] ${risk ? "border-erp-off bg-erp-off-bg" : "border-erp-panel-line bg-erp-thead-bg"}`}
    >
      <p className={`text-[14px] font-semibold ${risk ? "text-erp-off" : "text-erp-ink"}`}>{title}</p>
      {desc && <div className={`text-[14px] leading-[1.6] ${risk ? "text-erp-off" : "text-erp-ink"}`}>{desc}</div>}
    </div>
  );
}

export function ContractForm({
  stores,
  labels,
  signedIn,
  contractId,
  initial,
  deleteButton,
  correction = false,
  previousContractId,
  previousStartDate,
  minimumWage,
  taxFreeLimits,
  back: initialBack = "/contracts",
  cancelHref,
  listStoreId,
}: {
  stores: { storeId: number; name: string; isHq?: boolean }[];
  labels: ContractFormLabels;
  signedIn: boolean;
  /** 있으면 임시저장 이어 쓰기 — PUT 으로 저장한다 */
  contractId?: number;
  initial?: Form;
  /** 이어 쓰기 화면의 임시저장 삭제. [목록]과 [임시저장] 사이에 선다 */
  deleteButton?: ReactNode;
  /**
   * 직원이 수정을 요청한 계약(수정 요청, WHALEERP-125 · 126)을 고친다. 임시저장 · 종이 계약은 없고, 저장하면 곧바로 서명
   * 대기로 다시 보낸다(2026-10-19 재영, api 가 같은 것을 다시 본다).
   */
  correction?: boolean;
  /**
   * 재계약의 직전 계약(WHALEERP-156) — 저장 본문에 싣는다. 근무지 · 휴대전화번호는 직전 계약과 같아야 해(api 가 다시 본다) 바꾸지
   * 않는다.
   */
  previousContractId?: number;
  /** 재계약의 직전 계약 시작일 — 새 계약 시작일은 그 다음 날부터다(api 가 400 으로 다시 본다) */
  previousStartDate?: string;
  /** 지금 최저임금(공통코드, WHALEERP-595) — 시급 도움말 · 수습 중 시급을 본다. 받지 못했으면 null */
  minimumWage: MinimumWage | null;
  /** 지금 식대 · 자가운전보조금 비과세 상한(공통코드, WHALEERP-817) — 두 칸이 넘는 값을 받지 않는다. 받지 못했으면 null(막지 않는다) */
  taxFreeLimits: TaxFreeLimits | null;
  /** 돌아갈 목록 주소(?back=) — 저장 뒤(그리고 cancelHref 가 없을 때 취소) 같은 조건의 목록으로 간다 */
  back?: string;
  /** [취소]가 돌아갈 옛 경로(들어온 화면, cancelHrefOf — WHALEERP-683). 없으면 돌아갈 목록(back)이다 */
  cancelHref?: string;
  /** 근로계약 목록에서 하나만 걸어 둔 점포 — 새 작성이면 근무지를 미리 채운다(initialStoreIdOf) */
  listStoreId?: number;
}) {
  // 근무지가 하나뿐이면 미리 고르고(TO-DO 작성과 같다) 근무 장소도 그 근무지명으로 채운다. 본사 점포(권한 · 매칭이 있으면 선택지에 함께 오는 점포)는 세지 않는다 —
  // 매장이 하나뿐인 BP 도 본사 때문에 둘이 되어 미리 고르지 않게 되었다(본사 점포 설계, 2026-11-17)
  const branches = branchStores(stores);
  // 이어 쓰기 · 재계약 · 수정 요청도 근무 장소가 비어 있으면 소속 근무지 이름으로 채워 연다 — 근무 장소를 비워 저장한 계약(2026-11-10 자동 채움 전
  // 계약 · 관리자가 지운 계약)은 api 가 발송 · 서명 때 점포명을 넣어 칸이 빈 채라 재계약 화면에서 빈 칸으로 보였다(2026-12-04 사용자 지정).
  // 고쳐 쓴 장소는 그대로다(withStore 와 같은 규칙)
  const [form, setFormRaw] = useState<Form>(() =>
    // 이어 쓰기 · 수정 요청 고치기는 저장된 월 기본시간으로 열고, 비었거나 형식이 틀리면 근무로 계산한 값을 채운다(읽기 전용 칸, WHALEERP-804).
    // 재계약은 renewalFromDetail 이 이미 계산값으로 채워 여기서 그대로 지난다
    initial ? withStore(editableForm(initial), initial.storeId, stores) : withStore(initialForm(), initialStoreIdOf(branches, stores, listStoreId), stores),
  );
  // 「휴게 없음」을 풀면 되돌릴 휴게 시각 — 휴게 없음이 되기 직전 값, 없으면 처음 값 12~13(WHALEERP-824).
  // 체크뿐 아니라 템플릿 불러오기로 휴게 없음이 되어도 직전 값을 잃지 않게, 휴게 값이 바뀔 때마다 남긴다(리뷰 반영)
  const [lastRest, setLastRest] = useState<TimeSpan>(() => form.rest ?? (initialForm().rest as TimeSpan));
  if (form.rest && form.rest !== lastRest) setLastRest(form.rest);
  // 「휴게 없음」(위 칸 · 표 요일)을 켜기 직전의 요일별 휴게 — 끄면 이 값으로 되돌려, 켰다 끄기만 해도 요일 휴게가 바뀌지 않게(PR-Agent 지적)
  const [dayRests, setDayRests] = useState<Partial<Record<Weekday, TimeSpan | null>>>({});
  // 고칠 때마다 주 15시간 미만 · 이상이 바뀌면 연차 · 퇴직금 기본 문구를 맞춘다 — 직전 조건의 자동 문구일 때만(withAutoFields, 2026-12-07 사용자 지정 · ip-code-review)
  const setForm = (update: Form | ((f: Form) => Form)) =>
    setFormRaw((prev) => withAutoFields(typeof update === "function" ? update(prev) : update));
  // 저장을 한 번 누른 뒤부터 막는 이유를 보인다. 처음부터 빨간 줄을 띄우지 않는다.
  const router = useRouter();
  const toast = useToast();
  // 새 계약을 처음 임시저장하면 받은 ID — 화면을 다시 그리지 않고(종이 계약 파일 · 스크롤 · 숨긴 칸 값이 그대로) 이 ID 로 이어 쓰기가 된다.
  // 주소만 이어 쓰기로 바꿔(history.replaceState) 새로고침하면 이어 쓰기 화면으로 열린다(2026-12-02 사용자 지정 ①안)
  const [savedId, setSavedId] = useState<number | undefined>(undefined);
  const draftId = contractId ?? savedId;
  // 돌아갈 목록 — 임시저장할 때마다 저장한 근무지로 다시 정한다: 걸어 둔 점포(여럿이어도) 안이면 그대로, 밖이면 점포 조건을 「전체」로 푼다
  // (listAfterSave — 이어 쓰기 · 수정 저장과 같은 규칙, 2026-12-03 사용자 지정). 화면 상태로 두어야 이어서 [서명 요청] · 종이 계약 · [목록] ·
  // [삭제]가 같은 목록으로 간다 — 주소만 바꾸면 처음 목록 조건을 그대로 써 방금 계약이 목록에 안 보였다(ip-code-review)
  const [back, setBack] = useState(initialBack);
  // 처음 임시저장 뒤 주소만 이어 쓰기로 바꿨으므로, 다른 화면에 갔다가 브라우저 뒤로 오면 Next 가 그때의 새 작성 화면을 그 주소에 다시 그릴 수 있다 —
  // 그대로 두면 빈 새 작성으로 다시 저장해 방금 임시저장을 대체 · 삭제하게 된다. 새 작성 화면인데 주소가 이어 쓰기면 그 주소로 다시 불러온다(리뷰 반영)
  useEffect(() => {
    if (contractId === undefined && /\/contracts\/\d+\/edit$/.test(window.location.pathname)) window.location.reload();
  }, [contractId]);
  // 화면 주소 · 종이 계약 창구는 탭 BP 를 붙인다 — proxy 가 그 BP 를 api 에 싣는다. back 은 옛 경로(목록 쿼리)다
  const bp = useCurrentBp().bpCodeId;
  const at = (path: string) => bpPath(bp, path);
  const [serverError, setServerError] = useState("");
  const [saving, startSaving] = useTransition();
  const mounted = useRef(true);
  // 지금 폼 — 덮개 없는 임시저장 중에 칸을 고치면 그 값은 이번 저장에 들어가지 않는다. 끝났을 때 견줘 다시 저장하라고 알린다(리뷰)
  const latestForm = useRef(form);
  useEffect(() => {
    latestForm.current = form;
  }, [form]);
  // StrictMode 는 effect 를 한 번 걷었다 다시 붙이므로 붙을 때 true 로 되돌린다
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // [서명 요청] · [수정 저장] · [종이 계약 등록]은 화면 전체 딤으로 감싼다 — 고쳐 쓰기(correction)는 「수정중」, 새 계약 · 이어 쓰기(임시저장한 계약) ·
  // 종이 계약 등록은 「등록중」. [임시저장]은 아래 createDraft · updateDraft 로 덮개 없이 보낸다
  const create = useAction(createContract, { kind: "create" });
  const update = useAction(updateContract, { kind: correction ? "update" : "create" });
  // 임시저장은 덮개(「등록중」) 없이 보낸다 — 화면에 머물러 이어 쓰는 저장이라 끝나면 토스트 「임시저장되었습니다.」만 띄운다(2026-12-04 사용자 지정).
  // 저장하는 동안 버튼은 그대로 막힌다(saving)
  const createDraft = useAction(createContract, { overlay: false });
  const updateDraft = useAction(updateContract, { overlay: false });
  const postPaper = useAction(async (data: FormData) => {
    // 로그인 만료(401)면 fetchSameOrigin 이 「로그인 만료」 팝업을 띄우고 돌아오지 않는다
    const res = await fetchSameOrigin(at("/contracts/paper"), { method: "POST", body: data });
    return { status: res.status, body: await res.json().catch(() => null) };
  }, { kind: "create" });
  const [locked, setLocked] = useState(false);
  // 저장하지 못하면 화면을 옮긴다 — 화면이 막았으면 첫 오류 칸으로, api 가 막았으면 안내(폼 맨 아래)로. 위쪽 버튼을 누르면 안내가
  // 화면 밖에 떠 제자리인 것처럼 보였다. 같은 이유로 다시 실패해도 옮기도록 횟수로 센다.
  // nearest — 안내는 폼 맨 끝이라 center 로는 본문 스크롤이 끝나도 못 미쳐, 남은 만큼 바깥 틀(AdminFrame 의 overflow-y-hidden
  // 상자)까지 밀어 올려 화면 아래가 빈 공간으로 남았다. nearest 는 본문 안에서 보일 만큼만 옮긴다.
  const failureRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const scheduleErrorId = useId();
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (!failures) return;
    const target = failureRef.current ?? formRef.current?.querySelector("[data-invalid]");
    target?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [failures]);
  const fail = (message: string) => {
    setServerError(message);
    setFailures((n) => n + 1);
  };
  /** [목록] 확인창 — 누르면 저장하지 않고 나간다고 한 번 알린다(WHALEERP-674) */
  const [leaving, setLeaving] = useState(false);
  // 같은 점포에 진행 중 계약이 있어 저장하지 못했을 때 — 대체를 확인받아 같은 본문에 그 목록을 실어 다시 보낸다.
  // paper 면 종이 계약 등록(날인본과 함께)이었다. correcting 이면 종이 계약이 기간이 겹치는 체결 완료와 부딪혀(SIGNED_CONTRACT_OVERLAP)
  // 「잘못 올린 계약 바로잡기」를 묻는다 — 확인하면 correctSignedContracts 를 켜 체결 완료도 대체한다(WHALEERP-156).
  const [replace, setReplace] = useState<{ body: CreateContractBody; list: InProgressContract[]; paper: boolean; correcting: boolean } | null>(null);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  // 근무지를 고르면 근무 장소를 그 근무지명으로 채운다(고쳐 쓴 장소는 둔다)
  const pickStore = (storeId: string) => setForm((f) => withStore(f, storeId, stores));
  // 종이 계약 날인본(CTR-23). 근로계약서는 필수, 따로 날인한 임금계약서는 선택. 고르는 순간 형식 · 크기를 먼저 본다(api 가 내용으로 다시 본다).
  const [files, setFiles] = useState<{ employment: File | null; wage: File | null }>({ employment: null, wage: null });
  const [fileErrors, setFileErrors] = useState<{ employment?: string; wage?: string }>({});
  const paperTypes = paperFileTypesOf(labels.attachmentFileType.map((v) => v.value));
  const paper = form.contractMethod === "PAPER";
  const pickFile = (key: "employment" | "wage", file: File | undefined) => {
    const error = file ? paperFileError(file, paperTypes) : null;
    setFileErrors((e) => ({ ...e, [key]: error ?? undefined }));
    setFiles((f) => ({ ...f, [key]: file && !error ? file : null }));
  };

  // 막는 이유는 마지막으로 누른 저장 방식 기준으로 보인다.
  const [lastTemporary, setLastTemporary] = useState(false);
  // 칸 아래 오류는 저장을 누른 때 오류가 난 칸에만 보이고, 고치는 동안 다시 본다 — 고쳐지면 사라지고, 새 칸 오류는 다음 저장 때 보인다
  // (칠 때마다 role="alert" 가 새로 울리지 않게, front #170 code-review)
  const [errorFields, setErrorFields] = useState<ReadonlySet<ProblemField> | null>(null);
  const errs: Partial<Record<ProblemField, string[]>> = errorFields
    ? shownProblems(problemsByField(fieldProblems(form, lastTemporary, files.employment !== null, previousStartDate, minimumWage)), errorFields)
    : {};
  const minor = isMinor(form);
  // 지금 최저임금(계약 시작일과 상관없이) — 받지 못했거나 공통코드를 쓸 수 없으면 금액 없이 보인다
  const hourlyMinimum = minimumWage?.hourlyWage ?? null;
  const holiday = weeklyHolidayOf(form);
  const dayLabel = (d: Weekday) => labelOf(labels.weekday, d);

  // 임시저장(DRAFT)은 직원 칸과 근무지만 있으면 되고, 서명 요청(발송 대기)은 다 채워야 한다(근로계약은 키만 NOT NULL).
  const save = (temporary: boolean) => {
    setLastTemporary(temporary);
    setServerError("");
    const found = fieldProblems(form, temporary, files.employment !== null, previousStartDate, minimumWage);
    setErrorFields(found.length ? new Set(found.map((p) => p.field)) : null);
    if (found.length) {
      setFailures((n) => n + 1);
      return;
    }
    // 종이 계약 등록은 날인본과 함께 보낸다. 임시저장은 종이 계약이어도 파일 없이 JSON 으로 둔다.
    // 직전 계약은 처음 저장(POST)에만 싣는다 — 이어 쓰기(PUT)는 계약에 남은 직전 계약을 api 가 그대로 쓴다(front #135 code-review)
    const body = (b: CreateContractBody): CreateContractBody => (previousContractId && !draftId ? { ...b, previousContractId } : b);
    if (paper && !temporary) sendPaper(body(toBody(form)));
    else send(body(toBody(form, temporary)));
  };

  const send = (body: CreateContractBody) => {
    const sentForm = form;
    return startSaving(async () => {
      // 임시저장은 결과(draftSaved)로 돌아오고, 그 밖에 성공하면 액션이 그 계약 상세로 보낸다 — 그 밖에 돌아왔다면 실패다.
      // 액션의 redirect(성공 · 보내기 실패)는 callSave 가 다시 던져 그 목적지로 간다
      const quiet = body.isTemporarySave === true;
      const result = await callSave(
        () => (draftId ? (quiet ? updateDraft : update)(draftId, body, back) : (quiet ? createDraft : create)(body, back)),
        unstable_rethrow,
      );
      if (result === SAVE_CALL_LOST) {
        // 서버 액션 호출 자체가 끊겼다(앞단 504 · 배포 중 재시작 · 네트워크) — 저장 = 발송이라 이미 저장 · 발송됐을 수 있다.
        // 이어 쓰기는 상세로 옮겨 알리고, 새 계약은 같은 폼으로 다시 저장하지 못하게 막는다(front #50 재리뷰).
        if (draftId) {
          // 덮개 없는 임시저장 중에 다른 화면으로 떠났으면 끌고 오지 않는다(리뷰)
          if (mounted.current) router.replace(at(withBack(`/contracts/${draftId}?send=unknown`, back)));
          return;
        }
        setLocked(true);
        fail(SAVE_UNKNOWN_NEW);
        return;
      }
      // 임시저장은 이 화면에 머물고 토스트로 알린다. 새 계약이면 주소를 이어 쓰기로 바꿔 다음 임시저장이 같은 계약을 고친다(2026-12-02 사용자 지정)
      if (result.draftSaved) {
        setReplace(null);
        toast(latestForm.current === sentForm ? "임시저장되었습니다." : "임시저장되었습니다. 저장하는 동안 고친 내용은 한 번 더 저장해 주세요.");
        const saved = form.storeId ? Number(form.storeId) : null;
        // 새 계약은 점포를 걸지 않은 목록(헤더 · 직영 · 가맹 범위)이면 늘 「전체」로 푼다 — 이어 쓰기는 지금처럼 listAfterSave
        const list = contractId ? listAfterSave(initialBack, saved) : listAfterNewContract(initialBack, saved);
        setBack(list);
        if (!contractId) {
          setSavedId(result.draftSaved.contractId);
          // 저장하는 사이 뒤로 가기 등으로 이 화면을 떠났으면 주소를 건드리지 않는다 — 다른 화면 주소를 이어 쓰기로 바꿨다(리뷰)
          if (mounted.current) window.history.replaceState(null, "", at(withBack(`/contracts/${result.draftSaved.contractId}/edit`, list)));
        }
        return;
      }
      if (result.inProgress) {
        setReplace({ body, list: result.inProgress, paper: false, correcting: false });
        return;
      }
      setReplace(null);
      // 결과를 받지 못했다 — 저장 · 발송됐을 수 있어 이 폼으로는 다시 저장하지 않는다(front #50 리뷰)
      if (result.locked) setLocked(true);
      fail(result.error);
    });
  };

  // 종이 계약 등록 — 날인본이 10MB 까지라 서버 액션(6MB 한도) 대신 라우트 핸들러(/contracts/paper)로 보낸다.
  const sendPaper = (body: CreateContractBody) =>
    startSaving(async () => {
      const data = new FormData();
      data.set("data", JSON.stringify(body));
      if (files.employment) data.set("employmentContract", files.employment);
      if (files.wage) data.set("wageContract", files.wage);
      if (draftId) data.set("contractId", String(draftId));
      let result: SaveResult & { ok?: boolean; contractId?: number | null; status?: string | null; draftAction?: string | null; sendFailed?: string; unknown?: boolean };
      try {
        const res = await postPaper(data);
        // 라우트는 결과를 200 으로 싣고, 5xx 로 답하는 것은 api 발송 설정 없음 503({ error })뿐이다. 그 밖의 5xx(앞단 502 · 504 — 본문이 JSON 이어도)는
        // 라우트가 등록을 마쳤을 수 있어 결과 모름이다 — 등록 = 초대 발송이라 다시 등록하면 두 번 간다(PR-Agent)
        // 라우트가 확인한 발송 설정 없음(refusal)만 — 앞단이 같은 모양의 503 을 줘도 결과 모름으로(PR-Agent)
        const refusal = res.status === 503 && (res.body as { refusal?: unknown } | null)?.refusal === true;
        result = (res.status >= 500 && !refusal ? { error: "", unknown: true } : (res.body ?? { error: `요청이 실패했습니다 (HTTP ${res.status})` })) as typeof result;
      } catch {
        // 호출 자체가 끊겼다 — 등록됐을 수 있다(서버 액션 저장의 SAVE_CALL_LOST 와 같다)
        result = { error: "", unknown: true };
      }
      // 결과를 모른다 — 이어 쓰기는 그 상세로 옮겨 알리고, 새 계약은 같은 폼으로 다시 등록하지 못하게 막는다(서버 액션 저장과 같다, front 리뷰)
      if (result.unknown) {
        if (draftId) {
          // 업로드 중 다른 화면으로 떠났으면 끌고 오지 않는다(서버 액션 저장과 같다)
          if (mounted.current) router.replace(at(withBack(`/contracts/${draftId}?send=unknown`, back)));
          return;
        }
        setLocked(true);
        fail(SAVE_UNKNOWN_NEW);
        return;
      }
      if (result.ok) {
        // 저장 뒤 안내는 서버 액션과 같이 저장 응답으로 고른다(종이 계약 등록이면 체결 완료 — 쿠키 savedCookieOf, WHALEERP-132)
        const kind = savedKindOf(result);
        if (kind) document.cookie = `${savedCookieOf(bp)}=${kind}; path=/; max-age=${SAVED_COOKIE_MAX_AGE}; samesite=lax`;
        // 등록한 계약 상세로(2026-12-02 사용자 지정, 전엔 목록). 계약 ID 를 받지 못한 옛 응답이면 목록으로
        const list = draftId ? listAfterSave(back, body.storeId) : listAfterNewContract(back, body.storeId);
        router.push(at(result.contractId ? withBack(`/contracts/${result.contractId}`, list) : list));
        return;
      }
      // 등록은 됐는데 가입 초대 알림톡이 나가지 못했다(WHALEERP-803) — 그 계약 상세가 까닭과 [가입 초대 재발송]을 보인다
      if (result.sendFailed) {
        const list = draftId ? listAfterSave(back, body.storeId) : listAfterNewContract(back, body.storeId);
        // 업로드 중 다른 화면으로 떠났으면 끌고 오지 않는다(결과 모름 분기와 같다)
        if (mounted.current) router.push(at(withBack(result.sendFailed, list)));
        return;
      }
      // 기간이 겹치는 체결 완료(SIGNED_CONTRACT_OVERLAP)면 바로잡기를 묻는다. 재계약은 api 가 RENEWAL_SIGNED_OVERLAP 으로 막기만 해
      // signedOverlap 이 없고 아래 fail 이 그 문장을 보인다 — 재계약에 바로잡기를 묻지 않게 한 번 더 막는다(front #135 code-review)
      if (result.signedOverlap && !body.previousContractId) {
        setReplace({ body, list: result.signedOverlap, paper: true, correcting: true });
        return;
      }
      // 바로잡기로 다시 보냈는데 그사이 대체할 목록이 바뀌었으면 api 가 지금 목록으로 다시 묻는다 — 바로잡기 문구는 목록에 체결
      // 완료가 있을 때만 보이고(진행 중 계약만이면 대체 문구, front #135 code-review), 그때는 본문에서 바로잡기도 뺀다 — 문구와 본문이
      // 한 판정을 따른다(front #135 재리뷰)
      if (result.inProgress) {
        const correcting = stillCorrecting(body, result.inProgress);
        setReplace({ body, list: result.inProgress, paper: true, correcting });
        return;
      }
      setReplace(null);
      fail(result.error);
    });

  // 요일을 켜고 끄면 그 요일의 표 시간은 위 근무시간 · 휴게시간으로 돌아간다(데모 확인 2026-10-15).
  const toggleDay = (d: Weekday) =>
    setForm((f) => {
      const dayTimes = { ...f.dayTimes };
      delete dayTimes[d];
      return withSchedule(f, { days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d], dayTimes });
    });
  // 위 근무시간 · 휴게시간을 바꾸면 켜진 요일을 모두 그 값으로 다시 채운다 — 표에서 요일별로 고친 시간은 덮어쓴다.
  // 근무를 바꾸면 정직원 월 기본시간을 다시 계산한다(withSchedule)
  // 주 15시간 미만 문구가 들어 있으면 칸 아래 안내도 「실제 시간이 기준」으로 — 본문과 안내가 따로 놀지 않게 문구를 본다(2026-12-07 사용자 지정, 리뷰)
  const underFifteenAnnual = form.annualLeaveTerms === UNDER_15_ANNUAL_LEAVE_TERMS;
  const underFifteenSeverance = form.severancePayTerms === UNDER_15_SEVERANCE_PAY_TERMS;
  const setTop = <K extends "work" | "rest">(key: K, value: Form[K]) => setForm((f) => withSchedule(f, { [key]: value, dayTimes: {} }));
  // 「휴게 없음」 체크 — 켜면 휴게를 비우고(null, 휴게 시각을 보내지 않는다), 끄면 직전에 고른 시각으로 되돌린다(WHALEERP-824)
  // 요일별로 고친 근무시간은 그대로 두고 휴게만 모든 요일에 맞춘다 — 휴게만 바꿨는데 근무시간 · 급여가 바뀌지 않게(PR-Agent 지적)
  const setNoRest = (none: boolean) => {
    if (none) setDayRests(Object.fromEntries(Object.entries(form.dayTimes).map(([d, t]) => [d, t.rest])));
    setForm((f) => (none ? withNoRest(f, null) : withNoRest(f, lastRest, dayRests)));
  };
  // 표 요일의 「휴게 없음」 — 풀면 그 요일의 직전 휴게, 없으면 위 휴게시간(위도 없음이면 직전 시각)
  const setDayNoRest = (d: Weekday, none: boolean, current: TimeSpan | null) => {
    if (none) setDayRests((m) => ({ ...m, [d]: current }));
    setDay(d, "rest", none ? null : (dayRests[d] ?? form.rest ?? lastRest));
  };
  // 파트타이머 표에서 한 요일의 시간을 고친다
  const setDay = <K extends keyof DayTimes>(d: Weekday, key: K, value: DayTimes[K]) =>
    setForm((f) => withSchedule(f, { dayTimes: { ...f.dayTimes, [d]: { ...timesOf(f, d), [key]: value } } }));

  // 월급은 저장하지 않고 고용 형태별 급여 표로 셈해 보인다(현업 엑셀 견본, 2026-10-13).
  const monthly = monthlyWage(form);
  const fullPay = fullTimePay(form);
  const overLimit = weeklyHoursOverLimit(form);
  const partPay = partTimePay(form);
  const wageNumber = Number(form.wage.replace(/\D/g, "")) || 0;
  const partTime = form.employmentType === "PART_TIME";
  const dayDifferent = hasDayDifference(form);

  // 소정근로시간 표. 파트타이머면 같은 표에 근무시간 · 시급 · 소계 열과 주휴수당 · 주급 · 월급여 줄을 붙이고,
  // 근무하는 요일의 근무 시작 · 근무 종료 · 휴게는 위 근무시간과 같은 시 · 분 상자로 요일마다 고친다(데모 확인 2026-10-15).
  const hourRows: PayRow[] = WEEKDAYS.map((d, i) => {
    const on = form.days.includes(d);
    const t = timesOf(form, d);
    // 휴게 없음(null)인 요일은 휴게 시작 · 종료 모두 「-」. 파트타이머는 요일마다 [휴게 없음]을 켜고 끈다 — 끄면 위 휴게시간(휴게 없음이면 직전 시각)으로
    // 채운다. 「월 3 h 휴게 없음 · 토 9 h 휴게 1 h」처럼 요일마다 다른 계약을 만들고 고칠 수 있게(WHALEERP-824 code-review, 2026-12-11 사용자 결정)
    const noRest = on ? (
      <span className="inline-flex justify-center">
        <Checkbox label={<span className="sr-only">{`${dayLabel(d)}요일 휴게 없음`}</span>} checked={t.rest === null} onChange={(e) => setDayNoRest(d, e.target.checked, t.rest)} />
      </span>
    ) : (
      "-"
    );
    const text = (v: HourMinute | undefined) => (on && v ? `${v.hour}:${v.minute}` : "-");
    const pick = (key: keyof DayTimes, end: "start" | "end", what: string) => {
      const span = t[key];
      return on && span ? (
        <TimePick compact label={`${dayLabel(d)}요일 ${what}`} value={span[end]} onChange={(v) => setDay(d, key, { ...span, [end]: v })} />
      ) : (
        "-"
      );
    };
    const day = partPay.days[i];
    return {
      key: d,
      label: dayLabel(d),
      cells: partTime
        ? [pick("work", "start", "근무 시작"), pick("work", "end", "근무 종료"), pick("rest", "start", "휴게 시작"), pick("rest", "end", "휴게 종료"), noRest]
        : [text(t.work.start), text(t.work.end), text(t.rest?.start), text(t.rest?.end)],
      hours: hoursUnit(day.hours),
      wage: on ? wonUnit(wageNumber) : "-",
      amount: wonUnit(day.amount),
    };
  });
  const scheduleRows: PayRow[] = partTime
    ? [
        ...hourRows,
        { key: "work", label: "기본급(1주)", hours: <b>{hoursUnit(partPay.workHours)}</b>, wage: wageNumber ? wonUnit(wageNumber) : "-", amount: <b>{wonUnit(partPay.workPay)}</b> },
        { key: "holiday", label: "주휴수당(1주)", hours: hoursUnit(partPay.holidayHours), wage: wageNumber ? wonUnit(wageNumber) : "-", amount: wonUnit(partPay.holidayPay) },
        { key: "weekly", label: "예상 주급(세전)", amount: <b>{wonUnit(partPay.weekly)}</b> },
        { key: "monthly", label: "예상 월급(세전)", amount: <b>{wonUnit(partPay.monthly)}</b> },
      ]
    : hourRows;
  const cell = (i: number) => (r: PayRow) => r.cells?.[i];
  // 비과세 항목 · 급여 항목 표의 합계 줄은 소정근로시간 표 합계 줄(소계 · 주휴수당 · 주급 · 월급여)과 같이 줄 바탕(group) · 굵은 이름으로 가른다(2026-12-04 사용자 지정)
  const sumRowState = (r: PayRow) => (r.key === "sum" ? ("group" as const) : undefined);
  const sumLabel = (r: PayRow) =>
    r.key === "sum" ? (
      <span className="font-semibold">{r.label}</span>
    ) : r.tip ? (
      <span className="flex items-center gap-[6px]">
        {r.label}
        <HelpTip label={`${r.label} 도움말`} text={r.tip} floating sticky />
      </span>
    ) : (
      r.label
    );
  // 육아수당은 자녀 1명당 한도라 상한이 없다
  const taxFreeLimitOf = { mealAllowance: taxFreeLimits?.mealAllowanceAmount, carAllowance: taxFreeLimits?.carAllowanceAmount, childcareAllowance: null };
  const money = (key: "mealAllowance" | "carAllowance" | "childcareAllowance", label: string, placeholder: string) => (
    // 금액은 오른쪽 정렬 — 아래 합계 칸(Calc, 오른쪽 여백 10px)과 숫자 끝을 맞춘다(2026-12-04 사용자 지정). 공통 입력칸은 손대지 않고 감싸는 쪽이 정한다
    <span className="block [&_input]:pr-[10px] [&_input]:text-right">
      <TextField
        aria-label={label}
        value={form[key]}
        inputMode="numeric"
        placeholder={placeholder}
        onChange={(e) => {
          const value = formatWage(e.target.value);
          // 식대 · 자가운전보조금은 비과세 상한을 넘는 값을 받지 않는다 — 안내 없이 칸이 그대로다(WHALEERP-817, 2026-12-09 사용자 지정)
          if (overTaxFreeLimit(value, taxFreeLimitOf[key])) return;
          set(key, value);
        }}
      />
    </span>
  );
  // 식대 · 자가운전보조금 예시는 지금 상한(공통코드) — 운영자가 바꾸면 예시도 따라간다(PR-Agent). 모르면 200,000
  const limitExample = (limit: number | null | undefined) => `예: ${(limit ?? 200000).toLocaleString("ko-KR")}`;
  const taxFreeRows: PayRow[] = [
    // 세 수당의 비과세 한도(월 20만 원)를 「예: 200,000」 플레이스홀더로 보인다(입력한 값처럼 보이지 않게 「예:」 — 직무 칸과 같다) — 값은 채우지 않는다(2026-12-04 사용자 지정). 식대는 소득세법 제12조 제3호 러목,
    // 자가운전보조금은 시행령 제12조 제3호, 육아수당(6세 이하 자녀 보육수당)은 소득세법 제12조 제3호 머목 — 2024년부터 월 10만 → 20만 원, 2026년부터 자녀 1명당 20만 원
    { key: "meal", label: "식대", amount: money("mealAllowance", "식대", limitExample(taxFreeLimitOf.mealAllowance)) },
    { key: "car", label: "자가운전보조금", amount: money("carAllowance", "자가운전보조금", limitExample(taxFreeLimitOf.carAllowance)) },
    // 육아수당은 자녀 1명당 한도라 상한을 두지 않고, 월 고정 연장근로처럼 i 를 눌러 한도를 안내한다(WHALEERP-817, 2026-12-09 사용자 지정)
    { key: "child", label: "육아수당", tip: "육아수당은 6세 이하 자녀 1명당 월 200,000원까지 비과세입니다.", amount: money("childcareAllowance", "육아수당", "예: 200,000") },
    { key: "sum", label: "비과세 합계", amount: <Calc strong>{won(fullPay.taxFree)}</Calc> },
  ];
  const payRows: PayRow[] = [
    ...HOURS_FIELDS.map(([key, label], i): PayRow => ({
      key,
      label,
      tip: key === "monthlyOvertimeHours" ? OVERTIME_TIP : key === "baseNightHours" ? NIGHT_TIP : undefined,
      // 월 기본시간은 근무로 계산한 값만 쓴다 — 읽기 전용(WHALEERP-804, 2026-12-07 사용자 결정)
      hours:
        key === "baseHours" ? (
          <TextField aria-label={`${label} 시간`} value={form[key]} readOnly placeholder="-" />
        ) : (
          <TextField aria-label={`${label} 시간`} value={form[key]} inputMode="decimal" placeholder="0" onChange={(e) => set(key, formatHours(e.target.value))} />
        ),
      amount: <Calc>{won(fullPay.items[i].amount)}</Calc>,
    })),
    { key: "sum", label: "합계", amount: <Calc strong>{won(fullPay.payTotal)}</Calc> },
  ];

  const blocked = saving || !signedIn || minor || locked;
  // 근로계약서 작성 템플릿(WHALEERP-816) — 저장은 늘, 불러오기는 새로 쓰기 · 이어 쓰기(재계약 임시저장 이어 쓰기 포함, 2026-12-08 사용자 결정)만.
  // 재계약 새 작성은 직전 계약 값으로 채우는 화면이고, 수정 요청은 직원이 본 계약을 고친다. 재계약은 근무지가 잠겨 있어 지금 근무지만 고를 수 있는 것으로 넘긴다 —
  // 템플릿 근무지가 다르면 근무지 · 근무 장소를 그대로 두고 알린다(withTemplate 의 storeKept)
  // 템플릿 칸 오류는 임시저장 검사와 같은 자리(칸 아래)에 보인다
  const templates = useContractTemplates({
    form,
    stores: previousContractId === undefined ? stores : stores.filter((s) => String(s.storeId) === form.storeId),
    employmentTypes: labels.employmentType,
    canLoad: !correction && (previousContractId === undefined || contractId !== undefined),
    // 템플릿은 직원 정보를 담지 않아 만 19세 미만(minor)이어도 막지 않는다(리뷰)
    disabled: saving || !signedIn || locked,
    apply: (next) => setForm((f) => keepWithinTaxFreeLimits(f, next(f), taxFreeLimits)),
    showProblems: (found) => {
      setLastTemporary(true);
      setServerError("");
      setErrorFields(new Set(found.map((p) => p.field)));
      setFailures((n) => n + 1);
    },
  });
  const saveButtons = (
    <>
      {!correction && (
        <Button variant="soft" onClick={() => save(true)} disabled={blocked}>
          {saving && lastTemporary ? "저장 중" : "임시저장"}
        </Button>
      )}
      <Button onClick={() => save(false)} disabled={blocked}>
        {/* 누른 버튼만 「저장 중」 — 임시저장은 덮개가 없어 옆 [서명 요청] 글자가 바뀌면 그걸 누른 것처럼 보였다(리뷰) */}
        {saving && !lastTemporary ? "저장 중" : correction ? "수정 저장" : paper ? "종이 계약 등록" : "서명 요청"}
      </Button>
    </>
  );

  // 위 제목 줄과 맨 아래 줄이 같은 버튼 묶음 — [목록] (임시저장 삭제) [임시저장] [서명 요청](2026-11-19 사용자 지정, 전엔 아래 줄에 취소 · 삭제가 없었다. [취소]는 2026-12-02 [목록]으로)
  const actionButtons = (
    <>
      {/* 하는 일이 「작성 화면을 나가 목록으로」라 [목록] — 전엔 [취소]. 색은 옅은 회색(off): 이 화면에서 눈에 띌 버튼은 [서명 요청] 하나라
          「[목록]은 늘 Primary」 규칙의 예외로 둔다(2026-12-02 사용자 지정, DESIGN.md) */}
      {/* 저장하는 동안은 [목록] · [삭제]도 막는다 — 임시저장은 덮개가 없어(2026-12-04) 그 사이 화면을 떠나면 저장이 끝난 뒤 주소 바꾸기 ·
          토스트가 다른 화면 위에서 돌고, 이어 쓰기는 저장과 삭제가 겹쳤다(리뷰). 브라우저 뒤로 가기는 막지 못해 주소 바꾸기만 mounted 로 건너뛴다(토스트는 뜬다) */}
      <Button variant="off" onClick={() => setLeaving(true)} disabled={saving}>
        목록
      </Button>
      {/* 처음 임시저장한 새 계약도 그 자리에서 [삭제]가 생긴다 — 이어 쓰기 화면과 같은 권한 · 버튼. 바깥에서 받은 deleteButton 에는 disabled 를 줄 수 없어 두 경우 모두 감싸서(inert · 흐림 40%) 막고, 버튼이 없으면 자리도 두지 않는다(empty:hidden — 버튼 사이 6px) */}
      <span inert={saving} className={`flex empty:hidden ${saving ? "opacity-40" : ""}`}>
        {deleteButton ?? (savedId !== undefined && (
          <ContractPermission action="delete">
            <DeleteDraftButton contractId={savedId} back={back} cancelLabel="계속 작성" />
          </ContractPermission>
        ))}
      </span>
      {templates.buttons}
      {saveButtons}
    </>
  );

  // 요일별 소정근로시간 표 — 정직원은 시간만 보여 「근무 조건」에, 파트타이머는 소계 · 주휴수당 · 예상 주급 · 월급까지 있어 「임금」에 둔다(2026-12-07 사용자 지정)
  const scheduleTable = (
    <div className="flex flex-col gap-[8px]">
      <div className="flex items-center gap-[8px]">
        <span className="text-[14px] font-medium text-erp-label">소정근로시간</span>
        <span className="text-[14px] text-erp-label">
          주 <b className="font-semibold text-erp-ink">{Number(weeklyHours(form).toFixed(1))}</b> 시간
        </span>
      </div>
      <DataTable
        columns={[
          // 소계 · 주휴수당 · 주급 · 월급여 줄 이름은 굵게(가운데 그대로) — 요일 줄과 갈린다(2026-11-19 사용자 지정)
          {
            header: "요일",
            width: "w-[80px]", // 요일 칸은 「주휴수당」(굵게)이 들어가는 만큼만(2026-11-19 사용자 지정)
            // 합계 줄은 요일 ~ 휴게 종료 다섯 칸을 합쳐 제목을 가운데에 — 좁은 요일 칸에 갇히고 옆 네 칸이 비어 휑했다(2026-12-02 사용자 지정)
            // 파트타이머는 휴게 없음 열이 더해져 여섯 칸(합계 줄은 파트타이머에만 있다)
            span: (r: PayRow) => (PAY_SUMMARY_KEYS.has(r.key) ? 6 : undefined),
            // 합계 줄 이름 뒤에 작은 계산식(주휴수당 · 예상 주급 · 월급, 2026-12-07 사용자 지정)
            cell: (r: PayRow) => (PAY_SUMMARY_KEYS.has(r.key) ? <SumLabel label={r.label} formula={partTimeRowFormula(r.key, partPay.workHours)} /> : r.label),
          },
          { header: "근무 시작", width: partTime ? ("w-[130px]" as const) : undefined, divider: true, cell: cell(0) },
          { header: "근무 종료", width: partTime ? ("w-[130px]" as const) : undefined, cell: cell(1) },
          // 묶음(요일 / 근무 / 휴게 / 근로시간 · 금액) 사이에만 세로줄을 긋는다 — 정직원 표(요일 / 근무 / 휴게)도 같다(2026-11-19 사용자 지정)
          // 파트타이머는 휴게 묶음 앞에 요일별 「휴게 없음」 체크 열(WHALEERP-824)
          ...(partTime ? [{ header: "휴게 없음", width: "w-[90px]" as const, align: "center" as const, divider: true, cell: cell(4) }] : []),
          { header: "휴게 시작", width: partTime ? ("w-[130px]" as const) : undefined, divider: !partTime, cell: cell(2) },
          { header: "휴게 종료", width: partTime ? ("w-[130px]" as const) : undefined, cell: cell(3) },
          ...(partTime
            ? [
                // 근로시간 · 시급 · 소계는 오른쪽 정렬, 폭은 근로시간 < 시급 < 소계 — 시각 네 열은 드롭다운(96px)이 들어가는 130px 로 고정(2026-11-19 사용자 지정)
                { header: "근로시간", width: "w-[140px]" as const, align: "right" as const, divider: true, cell: (r: PayRow) => r.hours },
                // 금액 열(시급 · 소계)은 오른쪽 정렬 — 자릿수가 맞아 비교하기 쉽다(2026-11-19 사용자 지정)
                { header: "시급", width: "w-[180px]" as const, align: "right" as const, cell: (r: PayRow) => r.wage },
                // 소계도 폭을 둔다 — 남는 폭을 혼자 가져가면 넓은 창(1920)에서 소계 열만 길어져 금액이 표 오른쪽 끝으로 멀어졌다. 모든 열에 폭이 있으면
                // 넓은 창에서 같은 비율로 늘어난다(DESIGN.md Tables 「열 폭」, 2026-11-19 사용자 지정)
                { header: "소계", width: "w-[200px]" as const, align: "right" as const, cell: (r: PayRow) => r.amount },
              ]
            : []),
        ]}
        rows={scheduleRows}
        rowKey={(r) => r.key}
        // 요일 줄 아래 합계 줄(소계 · 주휴수당 · 주급 · 월급여)은 표 머리 바탕을 깔아 요일 줄과 가른다(2026-11-19 사용자 지정)
        rowState={(r) => (PAY_SUMMARY_KEYS.has(r.key) ? "group" : undefined)}
      />
      {errs.schedule && (
        <div data-invalid>
          <FieldErrors id={scheduleErrorId} errors={errs.schedule} />
        </div>
      )}
    </div>
  );

  return (
    // 막힌 입력칸(주휴일 등)은 이 화면에서만 회색 바탕이다(데모 확인 2026-10-15). 공통 FIELD 는 읽기 전용만 회색이라 1팀 화면은 그대로다.
    <div ref={formRef} className="flex flex-col gap-[12px] [&_:is(select,input:not([type=radio],[type=checkbox])):disabled]:bg-erp-thead-bg">
      {/* 제목과 버튼은 세로 가운데로 맞춘다 — 아래 맞춤(items-end)이면 18px 제목이 34px 버튼보다 아래로 처져 보였다(2026-11-19 사용자 지정) */}
      <div className="flex items-center gap-[6px]">
        <h2 className="flex-1 text-[18px] font-semibold text-erp-ink">근로계약서</h2>
        {actionButtons}
      </div>
      {/* 직원 초대로 들어와도 제목이 「근로계약서 초안 작성」이라 초대가 어떻게 되는지 안 보였다 — 무엇을 누르면 무엇이 가는지 한 줄로(2026-11-19 사용자 지정).
          전자계약이면 새로 쓰기 · 이어 쓰기 · 재계약 모두 — [서명 요청]은 늘 직원 휴대전화번호로 알림톡을 보낸다(2026-12-07 사용자 지정, 전엔 새 직원만).
          종이 계약은 새 직원일 때만 — 등록하면 가입 전 직원에게 가입 초대가 간다(WHALEERP-803, CTR-23 — 계약은 서명 완료로 남고 직원은 가입 뒤 날인 없이
          신고 정보 입력으로 넘어간다). 재계약은 이미 가입한 직원이라 보내지 않는다. 수정 요청은 버튼이 [수정 저장]이라 아래 버튼 줄 안내가 따로 말한다.
          문구는 「가입 초대」 대신 「휴대전화번호로 알림」 — 이미 가입한 직원은 가입 초대가 아니라 서명 요청 알림톡을 받아서다(2026-12-07 사용자 지정) */}
      {!correction && (!paper || previousContractId === undefined) && <GuideNote>
          {paper ? (
            <>
              [종이 계약 등록]을 하면 앱에 가입하지 않은 직원의 <u>휴대전화번호로 가입 초대가 발송</u>됩니다.
            </>
          ) : (
            <>
              근로계약서 작성 후 [서명 요청]을 하면 <u>직원 휴대전화번호로 알림이 발송</u>됩니다.
            </>
          )}
        </GuideNote>}

      {/* 묶음 사이 32px · 묶음 안 줄 사이 24px(2026-11-19 사용자 지정 정리안) */}
      <div className="flex flex-col gap-[32px]">
        {!signedIn && <Band risk title="로그인이 필요합니다." desc="관리자 로그인이 생기면 근무지를 선택하고 저장할 수 있습니다." />}

        <FormGroup roomy title="직원 정보">
          {/* 사람 먼저 — 첫 줄 이름 · 휴대전화번호 · 생년월일 · 성별(가입 때 본인 대조에 쓰는 한 묶음), 둘째 줄 소속 근무지 · 직무(아래 계약 방식 · 조건과 이어진다).
              18px 간격 4등분이라 아래 고용 형태 · 계약 방식 카드와 세로선이 맞는다(2026-11-19 사용자 지정) */}
          <div className="grid grid-cols-4 gap-[18px]">
            <Item label="이름" required errors={errs.name}>
              {(id) => <TextField id={id} value={form.name} maxLength={50} onChange={(e) => set("name", e.target.value)} />}
            </Item>
            <Item label="휴대전화번호" required errors={errs.phone}>
              {(id) => (
                <TextField
                  id={id}
                  value={form.phone}
                  inputMode="tel"
                  placeholder="010-0000-0000"
                  maxLength={13}
                  disabled={previousContractId !== undefined}
                  onChange={(e) => set("phone", formatPhone(e.target.value))}
                />
              )}
            </Item>
            {/* 만 19세 미만이면 저장 버튼이 막히므로 그 이유를 칸 바로 아래 빨간 문구로 보인다 — 맨 아래 띠를 뺀 뒤 이유가 사라졌다(리뷰 반영, 2026-11-19) */}
            <Item
              label="생년월일"
              required
              helpIcon
              help="만 19세 미만은 등록할 수 없습니다."
              // 저장 검사(fieldProblems)도 만 19세 문구를 넣으므로 그 문구는 빼고 붙인다 — 같은 뜻이 두 줄 뜨지 않게(PR #315 code-review)
              errors={minor ? ["계약 시작일 기준 만 19세 미만이라 등록할 수 없습니다.", ...(errs.birthDate ?? []).filter((m) => !m.includes("19세"))] : errs.birthDate}
            >
              {() => <DateField aria-label="생년월일" autoHyphen value={form.birthDate} onChange={(v) => set("birthDate", v)} />}
            </Item>
            {/* 성별 · 외국인 여부 — 직원이 가입하며 넣는 값과 이름 · 번호 · 생년월일과 함께 대조해 본인만 날인한다(WHALEERP-125) */}
            <div className="flex min-w-px flex-1">
              <div className="flex w-full min-w-px">
                <Group label="성별" required errors={errs.gender}>
                  {/* 남 · 여는 고용 형태와 같은 카드 모양 선택(작게 — 입력칸과 같은 34px · 64px 폭 · 설명 없음, 칸을 채우면 너무 길었다. 사이는 다른 선택 카드와 같은 18px). 고르면 회청 테두리 · 두 번째 바탕(2026-11-19 사용자 지정) */}
                  <div className="flex min-h-[34px] items-center gap-[18px]">
                    {/* 이름은 바깥 Group(role=group, 「성별」)이 단다 — 안쪽에도 달면 두 번 읽힌다(리뷰 반영) */}
                    <div role="radiogroup" className="flex gap-[18px]">
                      {GENDERS.map((v) => (
                        <label
                          key={v}
                          className="relative flex h-[34px] w-[64px] cursor-pointer items-center justify-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] font-medium text-erp-ink transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-erp-brand"
                        >
                          {/* 숨긴 라디오는 카드 안(relative)에 둔다 — 밖에 놓이면 누를 때 바깥 틀이 밀렸다(ChoiceCards 주석) */}
                          <input type="radio" name="gender" className="sr-only" checked={form.gender === v} onChange={() => set("gender", v)} />
                          {labelOf(labels.gender, v)}
                        </label>
                      ))}
                    </div>
                    {/* 외국인은 성별과 다른 항목이라 카드에서 18px 뗀다 */}
                    <span className="flex shrink-0">
                      <Checkbox label="외국인" checked={form.isForeigner} onChange={(e) => set("isForeigner", e.target.checked)} />
                    </span>
                  </div>
                  {/* 취업할 수 없는 체류자격의 외국인을 고용하면 사업주가 처벌된다(출입국관리법 제18조 · 제94조) — 체크하면 확인을 안내한다(2026-12-07 사용자 지정) */}
                  {form.isForeigner && (
                    <span className={`flex items-start gap-[6px] break-keep ${HELP}`}>
                      <span className="mt-[2px] flex">
                        <GuideIcon />
                      </span>
                      취업이 가능한 체류자격(비자)인지 확인해 주세요.
                    </span>
                  )}
                </Group>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-[18px]">
            <Item label="소속 근무지" required errors={errs.storeId}>
              {(id) => (
                // 수정 요청은 이미 보낸 계약이라 근무지를 바꾸지 않는다 — 다른 근무지는 새 근로계약서로(api #58). 재계약도 직전 계약의 근무지다
                <Select id={id} value={form.storeId} disabled={correction || previousContractId !== undefined} onChange={(e) => pickStore(e.target.value)}>
                  <option value="">선택</option>
                  {stores.map((s) => (
                    <option key={s.storeId} value={s.storeId}>
                      {storeOptionLabel(s)}
                    </option>
                  ))}
                </Select>
              )}
            </Item>
            {/* 근무 장소는 소속 근무지 바로 옆 — 실제로 일하는 곳이 소속 근무지와 다를 때만 고치는 칸이라 둘을 나란히 본다. 순서는 표준근로계약서
                「근무 장소 → 업무의 내용」과 같다(2026-12-02 사용자 지정, 전엔 근로 조건 맨 아래). 폭은 한 칸 — 두 칸은 너무 길었다(2026-12-02 사용자 지정).
                칸 안 글자는 한 칸에 들어가게 짧게 — 언제 고치는지는 칸 아래 안내가 말한다.
                플레이스홀더는 비워 두면 계약서에 들어갈 값 그대로 — 고른 소속 근무지 이름(api 가 발송 · 서명 때 점포명을 넣는다), 근무지를 고르기 전엔
                「소속 근무지와 같음」(2026-12-04 사용자 지정 — 전엔 「비우면 소속 근무지명」이라 어색했다) */}
            <Item label="근무 장소" helpIcon help="실제 근무 장소가 소속 근무지와 다를 때만 입력합니다.">
              {(id) => (
                <TextField
                  id={id}
                  value={form.workLocation}
                  maxLength={200}
                  placeholder={stores.find((s) => String(s.storeId) === form.storeId)?.name ?? "소속 근무지와 같음"}
                  onChange={(e) => set("workLocation", e.target.value)}
                />
              )}
            </Item>
            {/* 직무 칸은 윗줄 「외국인」 글자 끝까지 늘린다(2026-12-07 사용자 지정). 셋째 칸 폭 + 칸 사이 18px + 성별 묶음(남 · 여 카드 · 외국인) 폭 —
                성별 묶음 폭은 보이지 않는 같은 모양(aria-hidden)을 셋째 트랙에 두어 글꼴이 바뀌어도 끝이 맞는다 */}
            <div className="col-span-2 grid grid-cols-[calc((100%-18px)/2)_18px_auto_minmax(0,1fr)]">
              <div className="col-[1/4] row-start-1 flex min-w-px">
                <Item label="직무" required errors={errs.jobTitle}>
                  {(id) => <TextField id={id} value={form.jobTitle} maxLength={50} placeholder="예: 매니저, 평일오전알바" onChange={(e) => set("jobTitle", e.target.value)} />}
                </Item>
              </div>
              <div aria-hidden className="invisible col-[3] row-start-1 flex h-0 gap-[18px] text-[14px]">
                <span className="w-[64px] shrink-0" />
                <span className="w-[64px] shrink-0" />
                <span className="flex shrink-0 items-center gap-[8px] whitespace-nowrap">
                  <span className="size-[20px] shrink-0" />
                  외국인
                </span>
              </div>
            </div>
          </div>
          {/* 기재사항 · 주민등록번호는 받지 않는다(WHALEERP-132). 가입 값은 계약서에 채우지 않고 날인 전 본인 대조에만 쓴다(2026-10-23, WHALEERP-130) */}
        </FormGroup>

        <FormGroup roomy title="계약 방식">
          {/* 계약 방식 → (종이면) 파일 첨부 → 고용 형태 순서 — 계약 방식은 맨 위 초대 안내와 이어지고, 고용 형태는 그에 따라 바뀌는 아래 계약 조건
              (월급 · 연봉 / 주급 · 시급 표 · 수습)과 붙는다(2026-11-19 사용자 지정). 카드는 TO-DO 등록의 큰 선택 카드(ChoiceCards)와 같은 모양, 폭은 왼쪽 반 칸.
              종이 계약 안내 문구(라벨 옆)는 뺐다 — 카드 설명 「서명된 계약서 첨부 · 별도 발송 없음」이 같은 말이다(2026-11-16 사용자 지정) */}
          {/* 묶음 제목이 곧 칸 이름이라 안쪽 칸 이름(Group label)은 두지 않는다 — 제목 아래 같은 말이 또 서 있었다(2026-12-07 사용자 지정).
              화면 낭독기용 이름은 감싸는 role=group 의 aria-label 이 단다 */}
          <div role="group" aria-label="계약 방식" className="grid grid-cols-2 gap-[18px]">
            {/* flex 로 감싸면 카드가 글자 폭으로 줄었다 — grid 로 감싸 바깥 칸 폭을 채운다. 카드 한 장이 윗줄 이름 · 휴대전화번호 칸과 같은 폭 · 시작선(2026-12-07 사용자 지정) */}
            <div className="grid">
              <ChoiceCards
                name="contractMethod"
                value={form.contractMethod}
                onChange={(v) => set("contractMethod", v)}
                items={(["ELECTRONIC", "PAPER"] as const).map((v) => ({ value: v, title: labelOf(labels.contractMethod, v), desc: METHOD_DESC[v], disabled: correction && v === "PAPER" }))}
              />
            </div>
          </div>
          {/* 종이 계약 날인본(CTR-23, 데모 contracts-new 의 파일 칸). 근로계약서는 필수, 임금계약서는 따로 작성한 경우만 */}
          {paper && (
            // 종이 계약 파일 칸 — 4등분 칸 하나씩(근로계약서 · 임금계약서가 정직원 · 파트타이머 카드 아래, 두 칸은 너무 길었다 — 2026-11-19 사용자 지정)
            <div className="grid grid-cols-4 gap-[18px]">
              {/* 파일 안내는 공지 · 문의 · 시설물 문서 첨부와 같은 말투(「… 파일을 1개 첨부할 수 있습니다. (10MB 이하)」, 2026-11-16 사용자 지정) */}
              <Item label="근로계약서" required helpIcon help={`근로계약 당사자 모두가 서명한 근로계약서를 첨부해 주세요.
${paperTypes.join(", ")} 파일을 1개 첨부할 수 있습니다. (10MB 이하)`}>
                {(id) => <PaperFile id={id} label="근로계약서" file={files.employment} error={fileErrors.employment ?? errs.employmentFile?.[0]} accept={paperFileAccept(paperTypes)} onPick={(f) => pickFile("employment", f)} />}
              </Item>
              <Item label="임금계약서" helpIcon help={`별도로 작성한 임금계약서가 있는 경우 첨부해 주세요.
${paperTypes.join(", ")} 파일을 1개 첨부할 수 있습니다. (10MB 이하)`}>
                {(id) => <PaperFile id={id} label="임금계약서" file={files.wage} error={fileErrors.wage} accept={paperFileAccept(paperTypes)} onPick={(f) => pickFile("wage", f)} />}
              </Item>
            </div>
          )}
        </FormGroup>

        {/* 고용 형태는 계약 방식과 따로 묶음 — 한 묶음(제목 「계약 방식」)에 둘이 있어 제목이 절반만 말했다(2026-12-07 사용자 지정) */}
        <FormGroup roomy title="고용 형태">
          <div role="group" aria-label="고용 형태" className="grid grid-cols-2 gap-[18px]">
            {/* flex 로 감싸면 카드가 글자 폭으로 줄었다 — grid 로 감싸 바깥 칸 폭을 채운다. 카드 한 장이 윗줄 이름 · 휴대전화번호 칸과 같은 폭 · 시작선(2026-12-07 사용자 지정) */}
            <div className="grid">
              <ChoiceCards
                name="employmentType"
                value={form.employmentType}
                onChange={(v) => setForm((f) => withEmploymentType(f, v))}
                items={(["FULL_TIME", "PART_TIME"] as const).map((v) => ({ value: v, title: labelOf(labels.employmentType, v), desc: EMPLOYMENT_DESC[v] }))}
              />
            </div>
          </div>
        </FormGroup>

        {/* 근무 조건 → 임금 두 묶음 — 사장님이 생각하는 순서(언제 · 몇 시에 → 얼마를 → 언제 · 어떻게 주나)이고, 표준근로계약서도 근로시간 → 임금 순서다.
            전엔 「근로 조건」 한 묶음에서 임금지급일 · 지급 방식이 시급보다 먼저 나왔다(2026-12-07 사용자 지정) */}
        {/* 줄마다 옅은 선으로 갈라 가로 한 줄을 한 묶음으로 읽게 한다 — 줄끼리 붙어 정신없었다(2026-12-02 사용자 지정) */}
        <FormGroup roomy divided title="근무 조건">
          <div className="grid grid-cols-4 gap-[18px]">
            <Item label="계약 시작일" required help={previousStartDate ? `재계약은 직전 계약 시작일(${previousStartDate}) 다음 날부터` : undefined} errors={errs.startDate}>
              {() => <DateField aria-label="계약 시작일" autoHyphen value={form.startDate} onChange={(v) => set("startDate", v)} />}
            </Item>
            <Item label="계약 종료일" helpIcon help="종료일을 비우면 기간의 정함이 없는 계약입니다." errors={errs.endDate}>
              {() => <DateField aria-label="계약 종료일" autoHyphen value={form.endDate} onChange={(v) => set("endDate", v)} />}
            </Item>
          </div>
          {/* 요일 → 시간 → 주 합계 한 줄, 그 아래 주휴일 — 주휴일은 주 15시간 이상일 때만 정해져 시간 다음에 둔다. 위에 두면 시간을 넣기 전엔
              모두 막혀 보였다(2026-12-07 사용자 지정) */}
          <div className="grid grid-cols-4 gap-[18px]">
            <Group label="근무요일" errors={errs.days}>
              <span className="flex gap-[6px]">
                {/* 요일 단추는 34px 정사각형 카드 — 성별 · 고용 형태와 같은 테두리 모양(고르면 회청 테두리 · 옅은 바탕)에 오른쪽 위 작은 체크를 붙여
                    여러 개를 고르는 칸임을 보인다(2026-11-19 사용자 지정 B안). 체크는 칸 밖으로 5px 나오지만 줄 높이는 그대로 둔다 — 옆 근무시간 칸과 같은 높이에 서게 */}
                {WEEKDAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={form.days.includes(d)}
                    onClick={() => toggleDay(d)}
                    className="relative grid size-[34px] shrink-0 place-items-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] text-erp-ink transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand aria-pressed:border-erp-brand aria-pressed:bg-erp-thead-bg aria-pressed:font-medium"
                  >
                    {dayLabel(d)}
                    {form.days.includes(d) && (
                      <span aria-hidden className="absolute -top-[5px] -right-[5px] grid size-[12px] place-items-center rounded-full bg-erp-brand">
                        <svg width="8" height="8" viewBox="0 0 8 8">
                          <path d="M1.5 4.2 3.3 6 6.5 2.3" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    )}
                  </button>
                ))}
              </span>
            </Group>
            <Group label="근무시간" errors={errs.work}>
              <SpanPick label="근무시간" value={form.work} onChange={(v) => setTop("work", v)} />
              {/* 표에서 요일마다 다르게 고쳤으면 위 칸은 일부 요일 값뿐이다 — 위 칸만 보고 모든 요일이 같다고 읽지 않게(2026-12-03 사용자 지정) */}
              {dayDifferent && (
                <span className={`flex items-start gap-[6px] break-keep ${HELP}`}>
                  <span className="mt-[2px] flex">
                    <GuideIcon />
                  </span>
                  <span>요일마다 시간이 다릅니다. 아래 소정근로시간 표를 확인해 주세요.</span>
                </span>
              )}
            </Group>
            <Group label="휴게시간" errors={errs.rest} aside={<Checkbox label="휴게 없음" checked={form.rest === null} onChange={(e) => setNoRest(e.target.checked)} />}>
              <SpanPick label="휴게시간" value={form.rest ?? lastRest} none={form.rest === null} onChange={(v) => setTop("rest", v)} />
              {/* 법정 휴게시간(근로기준법 제54조)은 작성할 때 참고만 — 검사 · 막기는 하지 않는다(2026-11-19 사용자 지정).
                  빠뜨리면 법 위반이라 다른 칸 아래 안내처럼 느낌표를 붙인다(2026-12-02 사용자 지정) */}
              <span className={`flex items-start gap-[6px] break-keep ${HELP}`}>
                <span className="mt-[2px] flex">
                  <GuideIcon />
                </span>
                <span className="whitespace-pre-line">{`1일 근로 4시간인 경우 최소 30분 이상,
8시간인 경우 최소 60분 부여해야 합니다.`}</span>
              </span>
            </Group>
            {/* 셋째 칸 — 고른 근무요일 · 시간의 주 합계. 아래 주급 · 월급처럼 자동으로 셈해 읽기 전용 칸에 둔다(2026-11-19 사용자 지정) */}
            {/* 식은 요일마다 시간이 같든 다르든 맞게 「요일별 … 의 합」 — 「근무요일 × (근무시간 − 휴게시간)」은 표에서 요일마다 고치면 칸 값과 어긋났다(2026-12-03 사용자 지정) */}
            <Item label="주 소정근로시간" formula help="요일별 (근무시간 − 휴게시간)의 합">
              {(id) => <TextField id={id} readOnly value={`${Number(weeklyHours(form).toFixed(1))} 시간`} />}
            </Item>
          </div>
          <div className="grid grid-cols-4 gap-[18px]">
            {/* 주휴일은 특정 요일로 정해 계약서 휴일 조항에 적는다(노무사 확인 2026-10-14, 질문 4). 근무요일과 같은 요일 칸으로 하나만 고르고, 근무요일은
                흐리게 막아 마우스를 올리면 이유를 띄운다(막힌 버튼 규칙 — 드롭다운 안의 막힌 줄은 눌러도 왜 안 되는지 보이지 않았다, 2026-12-02 사용자 지정).
                주 15시간 미만이면 주휴일이 없어 모두 막는다 */}
            <Group label="주휴일" required={holiday !== null} errors={errs.weeklyHoliday}>
              {/* 하나만 고르는 칸이라 radiogroup · radio(aria-checked) — 화면 낭독기가 「7개 중 하나 선택」으로 읽는다(리뷰 반영) */}
              <span role="radiogroup" aria-label="주휴일" className="flex gap-[6px]">
                {WEEKDAYS.map((d) => {
                  const reason = holiday === null ? "주 15시간 미만이면 주휴일이 없습니다." : form.days.includes(d) ? "근무요일은 주휴일로 선택할 수 없습니다." : undefined;
                  const picked = holiday === d;
                  return (
                    <Blocked key={d} reason={reason} floating place="bottom">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={picked}
                        disabled={reason !== undefined}
                        onClick={() => set("weeklyHoliday", d)}
                        className="relative grid size-[34px] shrink-0 place-items-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] text-erp-ink transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand disabled:pointer-events-none disabled:opacity-40 aria-checked:border-erp-brand aria-checked:bg-erp-thead-bg aria-checked:font-medium"
                      >
                        {dayLabel(d)}
                        {picked && (
                          <span aria-hidden className="absolute -top-[5px] -right-[5px] grid size-[12px] place-items-center rounded-full bg-erp-brand">
                            <svg width="8" height="8" viewBox="0 0 8 8">
                              <path d="M1.5 4.2 3.3 6 6.5 2.3" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                        )}
                      </button>
                    </Blocked>
                  );
                })}
              </span>
              {/* 칸 아래 느낌표 안내 — 근무 장소 · 계약 종료일과 같은 모양 */}
              <span className={`flex items-start gap-[6px] break-keep ${HELP}`}>
                <span className="mt-[2px] flex">
                  <GuideIcon />
                </span>
                <span className="whitespace-pre-line">{`근무하지 않는 요일 중 하루를 선택합니다.
해당 요일은 근무하지 않아도 주휴수당을 지급합니다.`}</span>
              </span>
            </Group>
          </div>
          {!partTime && scheduleTable}
        </FormGroup>

        <FormGroup roomy divided title="임금">
          {/* 급여 표 — 흰 칸은 입력, 회색 칸은 셈한 값이다(현업 엑셀 견본, 2026-10-13). */}
          {/* 시급 · 월급 · 연봉 한 줄이 소정근로시간 표 위에 있다(데모 확인 2026-10-15). 생년월일 · 근무요일 줄처럼 3등분한다(파트타이머는 시급 · 주급 · 월급 · 연봉 4등분, 2026-11-16 사용자 지정 — 전엔 셋째 칸을 비웠다). 시급은 고용 형태와 상관없이 한 칸이다(2026-10-12 재영). */}
          <div className="grid grid-cols-4 gap-[18px]">
            <Item label="시급" required errors={errs.wage}>
              {(id) => (
                <TextField
                  id={id}
                  value={form.wage}
                  inputMode="numeric"
                  placeholder={hourlyMinimum ? `최저임금 ${hourlyMinimum.toLocaleString("ko-KR")}원 이상` : "최저임금 이상"}
                  onChange={(e) => set("wage", formatWage(e.target.value))}
                  />
              )}
            </Item>
            {/* 계산식은 칸 아래 안내 한 줄(전엔 칸 이름 옆 형광펜, 2026-11-19 정리안). 파트타이머는 주급 · 월급 · 연봉 세 칸 — 정직원과 같이 연봉까지 보인다(보이기만, 저장하지 않는다, 2026-11-16 사용자 지정) */}
            {partTime && (
              <Item label="예상 주급(세전)" formula help="시급 × 주간 유급시간">
                {(id) => (
                  <TextField id={id} readOnly value={monthly === null ? "" : won(partPay.weekly)} />
                )}
              </Item>
            )}
            <Item label="예상 월급(세전)" formula help={partTime ? "주급 × 4.345주" : "급여 항목 합계 + 비과세 항목 합계"}>
              {(id) => (
                  <TextField id={id} readOnly value={monthly === null ? "" : won(monthly)} />
                )}
            </Item>
            <Item label="예상 연봉(세전)" formula help="월급 × 12개월">
              {(id) => (
                  <TextField id={id} readOnly value={monthly === null ? "" : won(partTime ? partPay.monthly * 12 : fullPay.annual)} />
                )}
            </Item>
          </div>
          {partTime && scheduleTable}
          {!partTime && (
            // 표와 아래 월급 · 연봉 줄은 한 묶음 — 근로 조건 줄 가로선(divided)이 둘 사이를 가르지 않게 감싸고 칸 아래 안내처럼 8px 로 붙인다
            <div className="flex flex-col gap-[8px]">
              <FormRow>
                <PayTable title="비과세 항목" errors={errs.allowances}>
                  <DataTable
                    columns={[
                      { header: "항목", align: "left", cell: sumLabel },
                      { header: "금액", cell: (r: PayRow) => r.amount },
                    ]}
                    rows={taxFreeRows}
                    rowKey={(r) => r.key}
                    rowState={sumRowState}
                  />
                </PayTable>
                <PayTable title="급여 항목" errors={errs.hours}>
                  <DataTable
                    columns={[
                      { header: "항목", align: "left", cell: sumLabel },
                      { header: "시간", width: "w-[110px]", cell: (r: PayRow) => r.hours },
                      { header: "금액", cell: (r: PayRow) => r.amount },
                    ]}
                    rows={payRows}
                    rowKey={(r) => r.key}
                    rowState={sumRowState}
                  />
                  {/* 월 기본시간은 하루 8시간 · 주 40시간까지만 센다(WHALEERP-799) — 넘는 시간은 월 고정 연장근로 칸에 넣으라고 알린다. 월 환산은 그 칸과 같은 30분 단위 */}
                  {overLimit > 0 && (
                    <span className={`mt-[6px] flex items-start gap-[6px] break-keep ${HELP}`}>
                      <span className="mt-[2px] flex">
                        <GuideIcon />
                      </span>
                      <span>{`월 기본시간 자동 계산은 하루 8시간 · 주 40시간까지만 넣습니다. 넘는 주 ${Number(overLimit.toFixed(1))}시간(월 약 ${Math.round(overLimit * WEEKS_PER_MONTH * 2) / 2}시간)은 연장근로입니다. 월 고정 연장근로에는 월급에 미리 넣기로 한 시간만 입력하고, 일한 만큼 따로 주려면 비워 두세요.`}</span>
                    </span>
                  )}
                </PayTable>
              </FormRow>
              {/* 두 표 바로 아래 월급 · 연봉 한 줄 — 표에서 값을 바꿀 때 위 시급 · 월급 · 연봉 줄이 화면 밖이라 바뀐 월급이 안 보였다(2026-12-04 사용자 지정).
                  위 줄과 같은 값(셈만, 저장하지 않는다). 앞에 칸 아래 안내와 같은 둥근 꺾은선, 글자는 14px 회색에 금액만 먹색 600, 월급 · 연봉 사이는
                  11px 세로선(#d9d9d9) — DetailTable 한 칸 여러 값과 같은 모양. 오른쪽 끝에 붙여 급여 항목 표 금액 열 아래에 온다. 표 안 줄 · 황토 계산식 글자보다 이 모양을 골랐다(2026-12-04 사용자 지정) */}
              <p className="flex items-center justify-end gap-[10px] text-[14px] text-erp-label">
                <span className="flex items-center gap-[6px]">
                  <span aria-hidden className="mb-[4px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-current" />
                  <span>
                    예상 월급(세전) <b className="font-semibold text-erp-ink">{wonUnit(monthly)}</b> (급여 항목 {wonUnit(monthly === null ? null : fullPay.payTotal)} + 비과세 항목 {wonUnit(fullPay.taxFree)})
                  </span>
                </span>
                <span aria-hidden className="h-[11px] w-px bg-[#d9d9d9]" />
                <span>
                  예상 연봉(세전) <b className="font-semibold text-erp-ink">{wonUnit(monthly === null ? null : fullPay.annual)}</b>
                </span>
              </p>
              {/* 계약은 가산 기준으로 쓰고 5인 미만인 달은 급여명세서에서 가산하지 않을 수 있다 — 사장님이 작성할 때 알게(2026-12-08 사용자 결정).
                  계약서 PDF 제6조 단서는 3팀 몫(WHALEERP-810)이라, 조 번호는 그 반영 뒤에 붙인다 */}
              <GuideNote>근로계약서는 가산수당을 적용한 금액으로 작성됩니다. 상시 근로자 5인 미만인 달에는 급여명세서에서 가산하지 않을 수 있습니다.</GuideNote>
            </div>
          )}
          {/* 수습(노무사 확인 2026-10-14, 질문 19): 정직원만, 급여 표 바로 아래 · 임금지급일 위 — 수습 중 얼마를 주나도 「얼마를」 묶음이라 금액 칸들과 붙이고, 「언제 · 어떻게 주나」보다 먼저다(2026-12-07 사용자 지정. 수습 중 시급은 시급에서 셈해진다). 필수는 아니지만 수습 대상이면 계약서에 적는다.
              계약 기간이 1년 이상(또는 기간의 정함 없음)일 때만, 기간은 최대 3개월, 감액해도 최저임금의 90% 이상. 급여명세서는 수습 기간이면 그렇다고 표기한다. */}
          {!partTime && (
            <div className="flex flex-col gap-[24px]">
              {/* 수습 여부 · 수습 기간 줄은 한 묶음 — 근로 조건 줄 가로선(divided)이 둘 사이를 가르지 않게 감싼다(리뷰 반영) */}
              {/* 고용 형태 · 계약 방식과 같은 큰 선택 카드, 폭은 왼쪽 반 칸(2026-11-16 사용자 지정) */}
              <div className="grid grid-cols-4 gap-[18px]">
                <div className="col-span-2 flex min-w-px">
                <Group label="수습 여부" hintIcon hint="계약기간이 1년 이상이거나 종료일이 없는 경우에만 적용할 수 있습니다.">
                  <ChoiceCards
                    name="probation"
                    value={form.probation ? "APPLY" : "NONE"}
                    onChange={(v) => set("probation", v === "APPLY")}
                    items={[
                      { value: "NONE", title: "없음", desc: PROBATION_DESC.NONE },
                      { value: "APPLY", title: "적용", desc: PROBATION_DESC.APPLY },
                    ]}
                  />
                </Group>
                </div>
              </div>
              {form.probation && (
                <div className="grid grid-cols-4 gap-[18px]">
                  <Item label="수습 기간" required help="최대 3개월" errors={errs.probationMonths}>
                    {(id) => (
                      <Select id={id} value={form.probationMonths} onChange={(e) => set("probationMonths", e.target.value as Form["probationMonths"])}>
                          {(["1", "2", "3"] as const).map((m) => (
                            <option key={m} value={m}>
                              {m}개월
                            </option>
                          ))}
                        </Select>
                    )}
                  </Item>
                  {/* 임금 감액률(좁은 칸)과 수습 중 시급을 4등분 한 칸(위 월급 칸)에 나란히 — 감액률 칸이 짧아져 옆이 비었다(2026-11-19 사용자 지정) */}
                  <div className="flex min-w-px gap-[18px]">
                  <Item label="임금 감액률" width="w-[112px] shrink-0" required help="0~10% · 감액 없으면 0" errors={errs.probationRate}>
                    {(id) => (
                      // 감액률은 두 자리(0~10)라 64px — 임금지급일 날짜 칸과 같은 폭(2026-11-19 사용자 지정)
                      <span className="flex items-center gap-[8px] text-[14px] text-erp-ink">
                        <span className="w-[64px] shrink-0">
                          <TextField id={id} value={form.probationRate} inputMode="numeric" maxLength={2} onChange={(e) => set("probationRate", e.target.value.replace(/\D/g, ""))} />
                        </span>
                        %
                      </span>
                    )}
                  </Item>
                  <Item label="수습 중 시급" formula help="시급 × (1 − 감액률) · 최저임금의 90% 이상" errors={errs.probationWage}>
                    {(id) => (
                      <TextField id={id} readOnly value={won(probationWage(form))} />
                    )}
                  </Item>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* 얼마를(시급 · 예상 금액 · 급여 표 · 가산) 정한 뒤 언제 · 어떻게 주나(임금지급일 · 급여 지급 방식)(2026-12-07 사용자 지정) */}
          <div className="grid grid-cols-4 gap-[18px]">
            {/* 고용 형태 · 계약 방식 · 수습 여부와 같은 큰 선택 카드, 폭은 두 칸(2026-11-16 사용자 지정) */}
            <div className="col-span-2 flex">
              <Group label="급여 지급 방식" required>
                <ChoiceCards
                  name="payMethod"
                  value={form.payMethod}
                  onChange={(v) => set("payMethod", v)}
                  items={(["ACCOUNT", "CASH"] as const).map((v) => ({ value: v, title: labelOf(labels.payMethod, v), desc: PAY_METHOD_DESC[v] }))}
                />
              </Group>
            </div>
            {/* 안내는 칸 이름 옆이 아니라 칸 아래(2026-12-02 사용자 지정). 급여 지급 방식 뒤 — 어떻게 주나를 먼저, 언제 주나를 다음에(2026-12-07 사용자 지정) */}
            <Group label="임금지급일" errors={errs.payDay}>
              <span className="flex gap-[6px]">
                <span className="w-[100px] shrink-0">
                  <Select aria-label="임금지급 월" value={form.payMonth} onChange={(e) => set("payMonth", e.target.value as Form["payMonth"])}>
                    {(["NEXT_MONTH", "CURRENT_MONTH"] as const).map((v) => (
                      <option key={v} value={v}>
                        {labelOf(labels.payMonth, v)}
                      </option>
                    ))}
                  </Select>
                </span>
                {/* 날짜는 두 자리라 64px — 칸을 채우면 너무 길었다(2026-11-19 사용자 지정) */}
                <span className="w-[64px] shrink-0">
                  <TextField aria-label="임금지급일 날짜" value={form.payDay} inputMode="numeric" maxLength={2} onChange={(e) => set("payDay", e.target.value.replace(/\D/g, ""))} />
                </span>
                {/* 단위 「일」 — 임금 감액률의 「%」와 같은 모양(2026-11-19 사용자 지정) */}
                <span className="shrink-0 self-center text-[14px] text-erp-ink">일</span>
              </span>
              <span className={`flex items-start gap-[6px] break-keep ${HELP}`}>
                <span className="mt-[2px] flex">
                  <GuideIcon />
                </span>
                31일 입력 시 매월 말일에 지급합니다.
              </span>
            </Group>
          </div>
          {/* 계산 기준(노무사 확인 2026-10-14, 질문 1 · 2 · 12 · 13): 주휴는 주 15시간 이상이고 그 주 소정근로일을 다 나온 주에만, 주휴시간 = 주 근로시간 ÷ 5.
              초과근무는 단시간근로자여도 1.5배(5인 미만 사업장은 1.0배 가능), 연장과 야간이 겹치면 2.0배, 계약하지 않은 요일 근무는 연장으로 1.5배. */}
        </FormGroup>

        {/* 4대보험 가입 여부 → 계약서 조항 순서 — 급여 · 공제에서 이어 읽히게(2026-12-07 사용자 지정, 전엔 계약서 조항이 먼저) */}
        {/* 제목 옆 도움말 i — 2026년 요율 · 가입 대상 · 3.3% 와의 관계(2026-12-07 사용자 지정) */}
        <FormGroup
          roomy
          title={
            <span className="flex items-center gap-[6px]">
              4대보험 가입 여부
              <HelpTip label="4대보험 가입 여부 도움말" text={INSURANCE_TIP} floating sticky />
            </span>
          }
        >
          {/* 위 선택 카드(ChoiceCards)와 같은 큰 카드 — 둘 다 고를 수 있어 제목 앞에 체크 표시를 둔다(2026-11-16 사용자 지정) */}
          {/* 카드 한 장이 4등분 칸 하나(사이 18px) — 위 선택 카드 · 입력칸과 세로선이 같다(2026-11-19 사용자 지정, 전엔 반 칸 안에서 12px) */}
          <div className="grid grid-cols-4 gap-[18px]">
            <div className="col-span-2 grid grid-cols-2 gap-[18px]">
              <CheckCard label="건강보험 · 국민연금" checked={form.isHealthPensionInsured} onChange={(v) => set("isHealthPensionInsured", v)} />
              <CheckCard label="고용보험 · 산재보험" checked={form.isEmploymentInjuryInsured} onChange={(v) => set("isEmploymentInjuryInsured", v)} />
            </div>
          </div>
          {/* 월 60시간 이상이면 가입이 원칙(노무사 확인 2026-10-14, 질문 6). 3.3% 원천징수는 부과 기관이 달라 4대보험과 따로 공제한다. */}
          {/* 첫 문장(이 계약이 대상인지)만 노란 형광펜(시작 가이드 · 계산식과 같은 #fff6e5 바탕 · #956013 글자)으로 강조하고 두 문장을 줄을 나눠 둔다. 글자는 본문과 같은 14px — 12px 는 작았다(2026-11-16 사용자 지정) */}
          <p className="text-[14px] leading-[1.8]" aria-live="polite">
            <mark className="rounded-[2px] bg-[#fff6e5] px-[4px] text-[#956013] [box-decoration-break:clone]">
              {/* 위 「주 소정근로시간」 칸과 이어 읽히게 계산식을 괄호로 — 141 이 어디서 나왔는지 몰랐다(2026-12-02 사용자 지정, 전엔 「월 근로시간은 약 141시간으로」) */}
              본 계약의 월 소정근로시간은 약 <b className="font-semibold">{Math.round(monthlyHours(form))}</b>시간(주 {Number(weeklyHours(form).toFixed(1))}시간 × 4.345주)으로,{" "}
              <b className="font-semibold">{monthlyHours(form) >= 60 ? "4대보험 가입 대상에 해당합니다" : "4대보험 가입 대상에 해당하지 않습니다"}</b>.
            </mark>
            <br />
            {/* 둘째 문장은 형광펜 없이 글자만 — 칸 아래 안내와 같은 회청(2026-11-16 사용자 지정) */}
            <span className="px-[4px] text-erp-brand">
              사업주는 월 소정근로시간이 60시간 이상인 직원을 원칙적으로 4대보험에 가입시켜야 합니다. 프리랜서에게 사업소득을 지급하는 경우에는 소득세 3.3%를 공제합니다.
            </span>
          </p>
        </FormGroup>

        <FormGroup roomy title="계약서 조항">
          {/* 연차휴가 · 퇴직금은 4등분 두 칸씩(사이 18px) — 위 계약 조건 줄과 세로선을 맞춘다(2026-11-19 사용자 지정, 전엔 FormRow 6px) */}
          <div className="grid grid-cols-2 gap-[18px]">
            {/* 입력칸은 한 줄 칸과 같은 34px 에서 시작해 Enter 로 줄을 더하면 4줄까지 늘어난다(Textarea grow — BP 휴일 설명과 같다, 전엔 2줄 높이). 칸 이름 옆 도움말 i — 언제 줘야 하는지(법 조항 근거), 칸 아래 둥근 꺾은선 안내 — 비워 두면 계약서에 무엇이 들어가는지(api contract-template 의 문장, 2026-12-03 사용자 지정) */}
            <Item
              label="연차휴가"
              tip={
                // 사용자가 준 문구(2026-12-03) — 근로기준법 제11조(5인 이상 적용) · 제18조 ③(4주 평균 주 15시간 미만 제외) · 제60조(연차)와 맞는지 확인했다
                <TipBody
                  title="연차휴가 부여 기준"
                  items={[
                    "상시근로자 5인 이상 사업장에서 4주 평균 주 15시간 이상 근무하기로 계약한 직원에게 부여해야 합니다.",
                    "상시근로자 수에는 정규직, 계약직, 아르바이트 직원 등이 포함됩니다.",
                    "단시간 근로자의 연차휴가는 근로시간에 비례하여 산정합니다.",
                    "상시근로자 5인 미만 사업장이거나 4주 평균 주 15시간 미만 근무하는 직원은 의무 부여 대상이 아닙니다.",
                  ]}
                  source="※ 근로기준법 제11조, 제18조, 제60조"
                />
              }
              note={
                underFifteenAnnual
                  ? "실제 근로시간이 4주 평균 주 15시간 이상이 되면 연차휴가 대상이 됩니다."
                  : "입력하지 않으면 ‘근로기준법에서 정한 바에 따라 연차유급휴가를 준다.’ 문구가 계약서에 자동으로 반영됩니다."
              }
            >
              {(id) => <Textarea id={id} grow={4} maxLength={1000} value={form.annualLeaveTerms} onChange={(e) => set("annualLeaveTerms", e.target.value)} />}
            </Item>
            <Item
              label="퇴직금"
              tip={
                // 사용자가 준 문구(2026-12-03) — 근로자퇴직급여 보장법 제4조(1년 미만 · 4주 평균 주 15시간 미만 제외) · 제8조(퇴직금)와 맞는지 확인했다
                <TipBody
                  title="퇴직금 지급 기준"
                  items={[
                    "사업장 규모와 관계없이 4주 평균 주 15시간 이상 근무하기로 계약하고, 1년 이상 계속 근무한 직원에게 퇴직 시 지급해야 합니다.",
                    "정규직, 계약직, 아르바이트 등 고용형태와 관계없이 지급 조건을 충족하면 지급해야 합니다.",
                    "계속근로기간이 1년 미만이거나 4주 평균 주 15시간 미만인 직원은 의무 지급 대상이 아닙니다.",
                  ]}
                  source="※ 근로자퇴직급여 보장법 제4조, 제8조"
                />
              }
              note={
                underFifteenSeverance
                  ? "실제 근로시간이 4주 평균 주 15시간 이상이 되면 퇴직금 대상이 됩니다."
                  : "입력하지 않으면 계약서에 퇴직금 관련 내용이 기재되지 않으나, 법정 지급 요건을 충족하는 경우 퇴직금을 지급해야 합니다."
              }
            >
              {(id) => <Textarea id={id} grow={4} maxLength={1000} value={form.severancePayTerms} onChange={(e) => set("severancePayTerms", e.target.value)} />}
            </Item>
          </div>
        </FormGroup>

        {/* 맨 아래 「만 19세 미만 직원은 등록할 수 없습니다.」 띠는 뺐다 — 생년월일 칸 아래 느낌표 안내가 같은 말을 한다(2026-11-19 사용자 지정) */}
        {/* 화면이 막은 유효성 오류는 칸 아래에 보이고, 여기는 api 가 막은 것(특정 칸에 붙일 수 없는 것)만이다(WHALEERP-631) */}
        {serverError && (
          <div ref={failureRef}>
            <Band risk title="저장하지 못했습니다." desc={serverError} />
          </div>
        )}
        <div className="flex items-center gap-[6px]">
          {/* 버튼 줄 왼쪽 안내는 저장 옆 안내 모양(GuideNote — 회청 느낌표 · 먹색 13px 500). 개발 메모 말투(「~다」)와 내부 용어(서명본)를 화면 말로 다듬었다
              (2026-12-02 사용자 지정). 전자계약 새 작성은 안내가 없다 */}
          <span className="min-w-px flex-1">
            {correction ? (
              <GuideNote>직원이 수정을 요청한 근로계약서입니다. [수정 저장]하면 직원에게 다시 서명을 요청합니다(서명 기한 30일). 소속 근무지는 바꿀 수 없습니다.</GuideNote>
            ) : (
              paper && (
                <GuideNote>
                  <span className="whitespace-pre-line">{`임시저장은 이름, 휴대전화번호, 소속 근무지, 직무만 입력해도 가능합니다.
[종이 계약 등록]은 모든 항목을 입력하고 서명된 근로계약서 파일을 첨부해야 합니다. 등록 시 서명 완료 상태로 처리됩니다.`}</span>
                </GuideNote>
              )
            )}
          </span>
          {actionButtons}
        </div>
      </div>

      {templates.dialogs}
      <ConfirmDialog
        open={leaving}
        // 화면 버튼 [목록]과 같은 말(2026-12-02 사용자 지정). 버튼은 동작 이름 — [취소] · [확인]이면 어느 쪽이 나가는 것인지 헷갈렸다
        title="목록으로 이동하시겠습니까?"
        cancelLabel={correction ? "계속 수정" : "계속 작성"}
        confirmLabel="목록으로 이동"
        onCancel={() => setLeaving(false)}
        // 임시저장한 뒤에는 들어온 화면(cancelHref — 재계약 · 직원 화면)이 아니라 근로계약 목록으로 — 이어 쓰기 중인 계약이고, 새로고침한 이어 쓰기 화면도 그렇다(2026-12-03 사용자 지정)
        onConfirm={() => router.push(at((draftId === undefined ? cancelHref : undefined) ?? backHrefOf(back)))}
      >
        {/* 이어 쓰기(임시저장한 계약)는 나가도 앞서 임시저장한 내용이 남는다 — 사라지는 것은 마지막 임시저장 뒤에 입력 · 수정한 것뿐(2026-12-02 사용자 지정) */}
        <p>
          {correction
            ? "수정한 내용은 저장되지 않습니다."
            : draftId
              ? "마지막 임시저장 이후 입력하거나 수정한 내용은 저장되지 않습니다."
              : "입력한 내용은 저장되지 않습니다."}
        </p>
      </ConfirmDialog>
      {/* 같은 점포 · 같은 번호의 진행 중 계약(WHALEERP-129). 대체하면 임시저장은 지우고, 발송 대기 · 서명 대기 · 수정 요청은 종료한다.
          종이 계약이 기간이 겹치는 체결 완료와 부딪히면 대체하지 않고 「잘못 올린 계약 바로잡기」를 묻는다 — 바로잡기만 체결 완료도
          곧바로 종료한다. 재계약이면 앞 계약은 새 계약 시작일에 하루 배치가 닫는다(WHALEERP-156). */}
      <ConfirmDialog
        open={replace !== null}
        // 「대체」 대신 실제로 일어나는 일 — 종료하고 새로 저장(2026-12-02 사용자 지정)
        // 기존 계약이 모두 작성 중이면 지우는 것이라 「삭제하고」(2026-12-02 사용자 지정)
        title={
          replace?.correcting
            ? "잘못 올린 계약을 바로잡으시겠습니까?"
            : replace && replace.list.every((c) => c.status === "DRAFT")
              ? "기존 근로계약을 삭제하고 새로 저장하시겠습니까?"
              : "기존 근로계약을 종료하고 새로 저장하시겠습니까?"
        }
        // 확인 버튼은 처음 누른 버튼 이름 — [서명 요청]이면 누르는 순간 직원에게 나간다는 것이 버튼에 보이게(2026-12-02 사용자 지정, 전엔 「대체하고 저장」 · 「종료하고 저장」)
        confirmLabel={
          saving ? "저장 중" : replace?.correcting ? "바로잡고 등록" : replace?.paper ? "종이 계약 등록" : lastTemporary ? "임시저장" : correction ? "수정 저장" : "서명 요청"
        }
        busy={saving}
        wide
        onCancel={() => setReplace(null)}
        onConfirm={() => {
          if (!replace) return;
          // 다시 물은 목록만 보낸다 — api(checkReplace)는 지금 목록과 같은 집합만 받고, 409 는 늘 지금 목록 전체를 싣는다. 앞서 고른 것을
          // 합치면 그사이 빠진 계약 때문에 같은 409 가 되풀이된다(front #135 재리뷰)
          const body = replaceConfirmBody(replace.body, replace.list, replace.correcting);
          if (replace.paper) sendPaper(body);
          else send(body);
        }}
      >
        <p>
          {replace?.correcting
            ? "이 점포에 같은 휴대전화번호로 계약 기간이 겹치는 서명 완료 근로계약이 있습니다."
            : "이 점포에 같은 휴대전화번호로 진행 중인 근로계약이 있습니다."}
        </p>
        {/* 기존 계약은 둥근 정보 상자(8px, 이름 56px 13px 회색 · 값 14px 500)에 줄마다. 흰 확인창 안이라 테두리 대신 옅은 바탕(erp-thead-bg)으로 가른다(2026-12-02 사용자 지정).
            한 줄 글자(「김알바 · 2026-12-01 ~ · 직원 서명 대기 · 계약 94」)는 읽기 어려웠고 내부 번호가 보였다(2026-12-02 사용자 지정) */}
        {replace && <InProgressBoxes list={replace.list} statusLabel={(v) => labelOf(labels.contractStatus, v)} />}
        {replace?.correcting ? (
          <p className="mt-[12px]">
            같은 계약서를 다시 올렸다면 등록하지 않아도 됩니다. 재계약이면 기존 계약 상세의 [재계약]으로 작성해 주세요. 잘못 올린 계약이면 바로잡기로 위 근로계약을 종료하고 이 계약서로 등록합니다.
          </p>
        ) : (
          <p className="mt-[12px]">{replace ? replaceOutcome(replace.list) : null}</p>
        )}
        {/* 지금 입력한 이름과 다르면 번호를 잘못 넣었을 수 있다 — 빨간 느낌표로, 누르기 직전 버튼 바로 위에(2026-12-02 사용자 지정) */}
        {replace && <OtherNameNote list={replace.list} name={form.name} />}
      </ConfirmDialog>
    </div>
  );
}
