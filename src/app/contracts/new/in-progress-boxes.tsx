import { GuideNote } from "@/components/common";
import { inProgressPeriod, otherNameOf, type InProgressContract } from "./contract-form-model";

/**
 * 대체 확인창의 진행 중 근로계약 — 계약마다 둥근 정보 상자(8px, 옅은 회색 바탕 — 흰 확인창 안이라 테두리 대신 바탕으로 가른다)에 직원 · 계약 기간 · 상태를
 * 「이름 값」 줄로(이름 56px 13px 회색 · 값 14px 500). 한 줄 글자(「김알바 · 2026-12-01 ~ · 직원 서명 대기 · 계약 94」)는 읽기 어려웠고 내부 번호가
 * 보였다(2026-12-02 사용자 지정). 근로계약서 작성 · 이어 쓰기와 직원 정보 수정이 같이 쓴다.
 */
export function InProgressBoxes({ list, statusLabel }: { list: InProgressContract[]; statusLabel: (status: string) => string }) {
  return (
    <div className="mt-[12px] flex flex-col gap-[6px]">
      {list.map((c) => (
        <dl key={c.contractId} className="flex flex-col gap-[6px] rounded-[8px] bg-erp-thead-bg px-[16px] py-[12px] text-[14px]">
          {/* 상자 맨 위 제목 — 이 정보가 새로 쓰는 계약이 아니라 종료될 기존 계약임을 말한다. 제목 없이는 지금 쓰는 계약 요약으로 읽혔다(2026-12-07 사용자 지정) */}
          <p className="border-b border-erp-thead-line pb-[6px] text-[13px] font-semibold text-erp-ink">기존 근로계약 정보</p>
          {(
            [
              ["직원", c.name ?? "-"],
              ["계약 기간", inProgressPeriod(c)],
              ["상태", statusLabel(c.status)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex min-w-0 items-center gap-[12px]">
              <dt className="w-[56px] shrink-0 text-[13px] font-medium text-erp-label">{label}</dt>
              <dd className="min-w-0 font-medium text-erp-ink">{value}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}

/** 기존 계약의 이름이 지금 입력한 이름과 다르면 빨간 느낌표 — 번호를 잘못 넣었을 수 있다. 누르기 직전 버튼 바로 위에 둔다(2026-12-02 사용자 지정) */
export function OtherNameNote({ list, name }: { list: InProgressContract[]; name: string }) {
  const other = otherNameOf(list, name);
  if (!other) return null;
  return (
    <div className="mt-[12px]">
      <GuideNote risk>
        이름이 다릅니다({other} · {name.trim()}). 휴대전화번호를 다시 확인해 주세요.
      </GuideNote>
    </div>
  );
}
