import type { ReactNode } from "react";

// 근로계약서 작성 · 상세가 같이 쓰는 도움말 i 툴팁 내용. 툴팁 겉모양은 공통 HelpTip(툴팁 한 모양)이고, 안쪽만 제목 · 가운뎃점 항목 · 근거로 나눈다.

// 도움말 툴팁 안 내용 — 제목(600) · 아래 선, (표), 가운뎃점 항목(둘째 줄은 글자 시작선에 맞춤), 맨 아래 근거 조항(회색 · 위 선). 문단으로 늘어놓으면
// 읽기 불편했다(연차휴가 · 퇴직금, 2026-12-03 사용자 지정 — GuideBand 의 가운뎃점 줄과 같은 생각). 표는 요율처럼 줄마다 값이 둘 이상일 때만(4대보험, 2026-12-07)
export function TipBody({ title, table, items, source }: { title: string; table?: { head: string[]; rows: string[][] }; items: string[]; source: string }) {
  return (
    <span className="flex flex-col gap-[8px] font-normal">
      <span className="border-b border-erp-thead-line pb-[6px] font-semibold">{title}</span>
      {table && (
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              {table.head.map((h) => (
                <th key={h} className="border border-erp-thead-line bg-erp-thead-bg px-[6px] py-[4px] text-center font-medium text-erp-label">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={String(row[0])}>
                {row.map((cell, i) => (
                  <td key={i} className={`border border-erp-thead-line px-[6px] py-[4px] ${i === 0 ? "text-left" : "text-center"}`}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <span className="flex flex-col gap-[6px]">
        {items.map((item) => (
          <span key={item} className="flex gap-[6px]">
            <span aria-hidden>·</span>
            <span>{item}</span>
          </span>
        ))}
      </span>
      <span className="border-t border-erp-thead-line pt-[6px] text-[13px] text-erp-label">{source}</span>
    </span>
  );
}

// 여러 부분으로 나눈 툴팁의 부품 — 제목 줄 · 부분 제목(600) · 가운뎃점 줄 · 작은 표 · 근거(회색). 긴 문장을 늘어놓으면 읽기 어려워 「무엇 · 얼마 · 이 칸의 뜻」을
// 부분으로 나누고 값이 둘 이상인 것은 표로 둔다(2026-12-07 사용자 지정)
function TipFrame({ title, source, children }: { title: string; source: string; children: ReactNode }) {
  return (
    <span className="flex flex-col gap-[10px] font-normal">
      <span className="border-b border-erp-thead-line pb-[6px] font-semibold">{title}</span>
      {children}
      <span className="border-t border-erp-thead-line pt-[6px] text-[13px] text-erp-label">{source}</span>
    </span>
  );
}

// 툴팁 맨 위 — 이 칸에 무엇을 입력하는지. 계산식 강조와 같은 황토 글자에 연한 노랑 바탕(4대보험 대상 문장 · 시작 가이드 형광펜과 같은 #fff6e5 · #956013).
// 요지가 「무엇을 입력하나」라 설명보다 먼저 둔다(2026-12-07 사용자 지정)
function TipLead({ children }: { children: ReactNode }) {
  // 테두리는 공지 「게시일」 꼬리표와 같은 노랑 50%(2026-12-07 사용자 지정)
  return <span className="rounded-[2px] border border-[#e8a33d]/50 bg-[#fff6e5] px-[8px] py-[6px] font-medium text-[#956013]">{children}</span>;
}

function TipSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span className="flex flex-col gap-[6px]">
      <span className="font-semibold">{title}</span>
      {children}
    </span>
  );
}

function Dots({ items }: { items: string[] }) {
  return (
    <span className="flex flex-col gap-[6px]">
      {items.map((item) => (
        <span key={item} className="flex gap-[6px]">
          <span aria-hidden>·</span>
          <span>{item}</span>
        </span>
      ))}
    </span>
  );
}

// 첫 열은 이름이라 왼쪽, 나머지 값 열은 가운데
// 계산식의 배율 · 「가산 없음」 강조 — 칸 아래 계산식과 같은 황토(#956013) · 600. 빨강은 상태 · 위험 색이라 쓰지 않는다(「색은 상태다」, 2026-12-07 사용자 요청 「강조」)
function Em({ children }: { children: ReactNode }) {
  return <b className="font-semibold text-[#956013]">{children}</b>;
}

function TipTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full border-collapse text-[13px]">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} className="border border-erp-thead-line bg-erp-thead-bg px-[6px] py-[4px] text-center font-medium text-erp-label">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])}>
            {row.map((cell, i) => (
              <td key={i} className={`border border-erp-thead-line px-[6px] py-[4px] ${i === 0 ? "text-left" : "text-center"}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// 월 고정 연장근로 — 사용자가 준 문구(2026-12-07)를 법 · 정책과 맞췄다: 연장근로는 「계약서상 정규근로시간 이외」가 아니라 1일 8시간 · 1주 40시간(근로기준법
// 제50조 · 제53조)을 넘긴 시간이고, 파트타이머는 소정근로시간을 넘긴 시간도 연장이다(기간제법 제6조, 운영 정책 PAY-04). 가산은 5인 이상만(제56조 · 제11조,
// PAY-05). 이 칸의 시간은 월급에 미리 넣는 고정 시간이라(작성 화면 월급 · PAY-04 「포괄 연장」) 그 뜻을 마지막 부분에 적는다
export const OVERTIME_TIP: ReactNode = (
  <TipFrame title="월 고정 연장근로" source="※ 근로기준법 제50조, 제53조, 제56조 · 기간제법 제6조">
    <TipLead>월 기본시간 외에 매달 고정으로 하기로 한 연장근로 시간을 입력합니다. 입력한 시간만큼의 연장근로수당이 월급에 미리 포함됩니다.</TipLead>
    <TipSection title="1) 연장근로란">
      <Dots
        items={["연장근로란 하루 8시간 또는 1주 40시간을 넘는 근로를 말합니다.", "파트타이머의 경우, 근로계약서에 정한 근로시간을 넘는 근로도 연장근로입니다."]}
      />
    </TipSection>
    <TipSection title="2) 연장근로수당">
      <TipTable
        head={["사업장", "계산식"]}
        rows={[
          ["상시근로자 5인 이상", <>연장근로시간 × 시급 <Em>× 1.5</Em></>],
          ["상시근로자 5인 미만", <>연장근로시간 × 시급 <Em>(가산 없음)</Em></>],
        ]}
      />
    </TipSection>
    <TipSection title="3) 급여명세서에서는">
      <Dots
        items={["실제 연장근로가 입력한 시간보다 많으면, 그 차이만큼 연장근로수당을 더 지급합니다.", "근로계약서는 가산수당을 적용한 금액으로 작성됩니다. 상시 근로자 5인 미만인 달에는 급여명세서에서 가산하지 않을 수 있습니다."]}
      />
    </TipSection>
  </TipFrame>
);

// 월 야간근로(기본시간 내) — 야간은 오후 10시 ~ 오전 6시(근로기준법 제56조 제3항). 이 칸의 시간은 월 기본시간 안이라 기본급에서 1배를 이미 받고, 월급에는
// 가산분 0.5배만 더한다(작성 화면 월급 · CTR-20). 연장과 겹치면 2배(노무사 답변 2026-10-14 질문 12, CTR-20). 5인 미만은 가산 없음(PAY-05). 급여명세서의
// 야간근로수당은 자동 계산하지 않고 관리자가 넣는다(S-LXEEFW) — 2026-12-07 사용자 요청으로 연장근로 툴팁과 같은 모양
export const NIGHT_TIP: ReactNode = (
  <TipFrame title="월 야간근로(기본시간 내)" source="※ 근로기준법 제56조">
    <TipLead>
      월 기본시간 중 <b className="font-semibold">오후 10시 ~ 오전 6시</b>에 일하는 시간을 입력합니다.
    </TipLead>
    <TipSection title="1) 야간근로란">
      <Dots items={["야간근로란 오후 10시부터 다음 날 오전 6시 사이에 하는 근로를 말합니다."]} />
    </TipSection>
    <TipSection title="2) 야간근로수당">
      <TipTable
        head={["사업장", "계산식"]}
        rows={[
          ["상시근로자 5인 이상", <>야간근로시간 × 시급 <Em>× 0.5</Em> (가산분)</>],
          ["상시근로자 5인 미만", <Em key="none">가산 없음</Em>],
        ]}
      />
      <Dots
        items={[
          "이 시간은 기본급에 이미 1배로 들어 있어, 가산분(0.5배)만 월급에 미리 포함됩니다.",
          "연장근로와 겹치는 시간은 연장 1.5배에 야간 0.5배를 더해 2배입니다(5인 이상).",
        ]}
      />
    </TipSection>
    <TipSection title="3) 급여명세서에서는">
      <Dots items={["야간근로수당은 실제 근무에 맞춰 관리자가 입력합니다.", "상시 근로자 5인 미만인 달에는 급여명세서에서 가산하지 않을 수 있습니다."]} />
    </TipSection>
  </TipFrame>
);

// 4대보험 가입 여부 — 가입하는 경우(4대보험료 공제)와 가입하지 않는 경우(3.3% 원천징수)를 나란히 보인다(사용자가 준 두 경우, 2026-12-07).
// 사용자가 준 표는 2022년 요율(국민연금 9% · 건강 6.99% · 장기요양 12.27%, 합계 9.32%)이라 2026년 요율로 바꿨다(근로자 합계 4.75 + 3.595 + 3.595 × 13.14%
// + 0.9 ≈ 9.72%) — 요율은 해마다 바뀌어 제목에 연도를 적고, 해가 바뀌면 여기를 고친다. 「세금 차감 없음」은 보험료라 「보험료」로, 월 60시간 미만은 산재보험 ·
// 고용보험(3개월 이상 계속 근로) 예외를 적었다. 3.3% 는 「고용관계가 없는 사업소득자로 본다」는 문장을 근로계약서 화면에 단정해 적지 않는다 — 근로계약
// 직원에게 3.3% 를 적용하는 것은 노무 · 세무 확인 중이다(운영 정책 PAY-03). 방식(소득세 3% + 지방소득세 0.3%, 사업소득 원천징수 · 5월 종합소득세 정산)만 적는다
export const INSURANCE_TIP: ReactNode = (
  <TipFrame title="4대보험 가입 여부" source="※ 국민연금법 · 국민건강보험법 · 노인장기요양보험법 · 고용보험법 · 산업재해보상보험법 · 소득세법">
    <TipSection title="1) 가입하는 경우 - 4대보험료 약 9.72% 공제 (2026년 요율)">
      <TipTable
        head={["보험", "근로자", "사업주"]}
        rows={[
          ["국민연금 (9.5%)", "4.75%", "4.75%"],
          ["건강보험 (7.19%)", "3.595%", "3.595%"],
          ["장기요양보험", "건강보험료의 13.14%", "건강보험료의 13.14%"],
          ["고용보험", "0.9%", "0.9% + 기업 규모별"],
          ["산재보험", "없음", "업종별"],
        ]}
      />
      <Dots
        items={[
          "월 소정근로시간 60시간 이상(주 15시간 이상)인 직원이 가입 대상입니다.",
          "60시간 미만이어도 산재보험은 모든 직원이 대상이고, 고용보험은 3개월 이상 계속 근로하면 대상입니다.",
        ]}
      />
    </TipSection>
    <TipSection title="2) 가입 대상이 아닌 경우 - 근로소득세 또는 3.3% 공제">
      <Dots
        items={[
          "4대보험 가입 대상이 아닌 직원은 근로소득세를 공제합니다.",
          "프리랜서는 사업소득에 대해 소득세 3%와 지방소득세 0.3%(소득세의 10%)를 원천징수합니다.",
          "직원은 다음 해 5월 종합소득세 신고 때 소득을 신고해 정산하고, 많이 낸 세금은 환급받을 수 있습니다.",
        ]}
      />
    </TipSection>
  </TipFrame>
);

/**
 * 소정근로시간 표 합계 줄 이름(굵게) 뒤 8px 에 작은 계산식 — 작성 화면 계산식 글자(12px · 황토 #956013)와 같은 색, 강조 없이 400
 * (파트타이머 주휴수당 · 예상 주급 · 월급, 2026-12-07 사용자 지정)
 */
// 이름 칸 · 계산식 칸 폭을 고정해 가운데 놓인 묶음의 폭이 줄마다 같다 — 계산식 길이에 따라 이름 시작선이 어긋났다(2026-12-07 사용자 지정).
// 계산식이 없는 줄(기본급)도 같은 폭을 비워 둔다
export function SumLabel({ label, formula }: { label: string; formula?: string }) {
  return (
    <span className="inline-grid grid-cols-[120px_130px] items-baseline gap-[8px] text-left">
      <span className="font-semibold">{label}</span>
      <span className="text-[12px] font-normal text-[#956013]">{formula}</span>
    </span>
  );
}
