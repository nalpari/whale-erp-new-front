import type { ReactNode } from "react";
import { DetailTable, DetailValues, GuideNote, SummaryStrip, Tag } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { fromDetail, fullTimePay, type ContractDetail } from "../../contracts/new/contract-form-model";
import { insuranceText, partTimeRows, weeklyHoursOf } from "../../contracts/[contractId]/detail-format";

// 표의 단위는 상세 화면과 같이 띄어 쓴다(「8 h」 · 「15,000 원」, DESIGN.md Tables). 계약에 값이 없는 시간 · 비과세는 「-」 대신 0 으로 보인다 —
// 명세서와 견줄 때 「없음」보다 「0」이 바로 읽혔다(2026-12-07 사용자 지정). 시급이 없어 셈할 수 없는 금액만 「-」
const won = (n: number | null | undefined) => (n == null ? "-" : `${n.toLocaleString("ko-KR")} 원`);
const wonOrZero = (n: number | null | undefined) => won(n ?? 0);
const hours = (n: number | null | undefined) => `${Number(Number(n ?? 0).toFixed(1))} h`;

const minutesOf = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const hoursText = (m: number) => `${Number((m / 60).toFixed(1))} h`;

/**
 * 근무 요일 줄 — 같은 시각인 요일끼리 한 줄(「월·화·수·목·금 09:00-18:00 · 휴게 12:00-13:00」)에 그날 근로 · 휴게 시간을 붙인다
 * (「근로 8 h │ 휴게 1 h」, 2026-12-07 사용자 지정). 근로 = 종업 − 시업 − 휴게(근로기준법 제50조의 근로시간)
 */
function workDayGroups(days: ContractDetail["workDays"], dayLabel: (d: string) => string) {
  const groups = new Map<string, { names: string[]; time: string; work: number; rest: number }>();
  for (const d of days) {
    const rest = d.breakStartTime && d.breakEndTime ? minutesOf(d.breakEndTime) - minutesOf(d.breakStartTime) : 0;
    const time = `${d.startTime}-${d.endTime}${rest ? ` · 휴게 ${d.breakStartTime}-${d.breakEndTime}` : ""}`;
    const g = groups.get(time) ?? { names: [], time, work: minutesOf(d.endTime) - minutesOf(d.startTime) - rest, rest };
    g.names.push(dayLabel(d.weekday));
    groups.set(time, g);
  }
  return [...groups.values()];
}

/** 「이름 값」 한 조각 — 이름은 회색, 값은 먹색. 한 칸에 값이 여럿이면 DetailValues 의 11px 세로선으로 나눈다(DESIGN.md 상세 표) */
function Named({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-[6px]">
      <span className="text-erp-label">{name}</span>
      {children}
    </span>
  );
}

/**
 * [근로계약 보기] 카드 안 — 급여명세서와 견줄 값(근무 · 시급 · 급여 항목 · 비과세 항목 · 예상 금액 · 4대보험)만, 근로계약 상세와 같은
 * 요약 띠(SummaryStrip) · 상세 표(DetailTable)로 그린다. 금액은 상세와 같은 함수(fullTimePay · partTimeRows)로 셈한다(2026-12-07 사용자 지정)
 */
/** 카드 제목 — 「근로계약」 옆에 상태 꼬리표. 요약 띠에 상태까지 다섯 칸이면 카드 폭에서 상태가 둘째 줄로 꺾여(2026-12-07 사용자 지적) 제목 옆으로 옮겼다 */
export function ContractPeekTitle({ c, statuses }: { c: ContractDetail; statuses: EnumValue[] }) {
  return (
    <span className="flex items-center gap-[8px]">
      근로계약
      {c.status && <Tag>{labelOf(statuses, c.status)}</Tag>}
    </span>
  );
}

export function ContractPeekContent({
  c,
  labels,
  contractChanged = false,
  calculated = true,
}: {
  c: ContractDetail;
  /** 급여 기간 중 근로계약이 바뀐 명세서(검토 사유 「기간 중 계약 변경」) — 날짜별로 나눠 계산해 이 계약 하나가 기준이 아니다 */
  contractChanged?: boolean;
  /** api 가 기본급을 계산했는가 — 고용형태가 바뀐 달은 계산하지 않고 직접 입력을 바란다(api isEmploymentMixed) */
  calculated?: boolean;
  labels: { employmentType: EnumValue[]; contractStatus: EnumValue[]; weekday: EnumValue[] };
}) {
  const dayLabel = (d: string) => labelOf(labels.weekday, d);
  const form = fromDetail(c);
  const fullTime = c.employmentType === "FULL_TIME";
  const pay = fullTimePay(form);
  const amountOf = (key: string) => (c.wageAmount === null ? null : (pay.items.find((i) => i.key === key)?.amount ?? 0));
  const partRows = fullTime ? [] : partTimeRows(c, dayLabel);
  const partAmount = (key: string) => partRows.find((r) => r.key === key)?.amount ?? "-";
  const workGroups = workDayGroups(c.workDays, dayLabel);
  const hoursAndPay = (h: number | null | undefined, amount: number | null) => <DetailValues items={[hours(h), won(amount)]} />;
  const rows = [
    {
      label: "근무요일 · 시간",
      multiline: true,
      value: workGroups.length ? (
        <span className="flex flex-col gap-[4px] py-[2px]">
          {workGroups.map((g) => (
            <span key={g.time} className="flex flex-wrap items-center gap-x-[10px]">
              <span>
                {g.names.join("·")} {g.time}
              </span>
              <span className="flex items-center gap-[10px] text-erp-label">
                <DetailValues items={[`근로 ${hoursText(g.work)}`, `휴게 ${hoursText(g.rest)}`]} />
              </span>
            </span>
          ))}
          <span className="text-erp-label">주 소정근로시간 {Number(weeklyHoursOf(c.workDays).toFixed(1))} h</span>
        </span>
      ) : (
        "-"
      ),
    },
    { label: "주휴일", value: c.weeklyHoliday ? `${dayLabel(c.weeklyHoliday)}요일` : "-" },
    { label: "시급", value: won(c.wageAmount) },
    ...(fullTime
      ? [
          { label: "월 기본시간(기본급)", value: hoursAndPay(c.baseHours, amountOf("baseHours")) },
          { label: "월 고정 연장근로", value: hoursAndPay(c.monthlyOvertimeHours, amountOf("monthlyOvertimeHours")) },
          { label: "월 야간근로(기본시간 내)", value: hoursAndPay(c.baseNightHours, amountOf("baseNightHours")) },
          {
            label: "비과세 항목",
            value: (
              <DetailValues
                items={[
                  <Named key="meal" name="식대">{wonOrZero(c.mealAllowanceAmount)}</Named>,
                  <Named key="car" name="자가운전보조금">{wonOrZero(c.carAllowanceAmount)}</Named>,
                  <Named key="child" name="육아수당">{wonOrZero(c.childcareAllowanceAmount)}</Named>,
                ]}
              />
            ),
          },
          { label: "월급(세전)", value: <b className="font-semibold">{won(c.wageAmount === null ? null : pay.monthly)}</b> },
        ]
      : [
          { label: "예상 주급(세전)", value: partAmount("weekly") },
          { label: "예상 월급(세전)", value: <b className="font-semibold">{partAmount("monthly")}</b> },
        ]),
    { label: "4대보험", value: insuranceText(c.isHealthPensionInsured, c.isEmploymentInjuryInsured) },
  ];
  return (
    <>
      <SummaryStrip
        cells={[
          { label: "성명", value: c.name ?? "-" },
          { label: "고용형태", value: c.employmentType ? labelOf(labels.employmentType, c.employmentType) : "-" },
          { label: "근무지", value: c.storeName ?? "-" },
          { label: "계약 기간", value: `${c.startDate ?? "-"} ~ ${c.endDate ?? "기간의 정함 없음"}` },
        ]}
      />
      <DetailTable labelWidth="w-[170px]" rows={rows} />
      {/* 계약이 바뀐 달은 날짜별로 나눠 계산해 위 계약 하나가 기준이라고 단정하지 않는다(ip-code-review) */}
      <GuideNote>
        {!calculated && contractChanged
          ? "이 달은 고용형태가 바뀌어 기본급 · 주휴수당 · 연장근로수당이 자동 계산되지 않았습니다. 위는 마지막 근로계약입니다."
          : contractChanged
            ? "이 달은 근로계약이 바뀌어 날짜별로 해당 근로계약을 기준으로 나누어 계산했습니다. 위는 마지막 근로계약입니다."
            : "이 급여명세서는 위 근로계약을 기준으로 작성되었습니다."}
      </GuideNote>
    </>
  );
}
