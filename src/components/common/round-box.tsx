import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// 「확인할 것」 상자 — 상세 화면 오른쪽에서 사장님이 살펴볼 정보(검토 사유 · 산정 기준 · 발송 · 이력)를 담는다. 입력 칸 · 본문 정보의 회색 제목 줄
// 상자(DetailTable · 폼 묶음)와 모양으로 가르려고 둥근 모서리 8px · 진한 테두리(#c9d1de — 플랫폼 메뉴 트리의 묶음 선과 같은 값, 패널 선 #edeef1 은 너무
// 흐렸다)다. 맨 위 제목 줄(15px 600, 오른쪽 끝에 건수 · 버튼), 아래 줄마다 옅은 선(erp-divider)으로 나눈다(급여명세서 상세 · 근로계약 상세, 2026-11-19 사용자 지정).
/** folded — 내용을 접었다: 제목 줄만 남기고 그 아래 선 · 여백을 두지 않는다(접는 상자 FoldableRoundBox, 2026-12-11 통합테스트 사용자 지정) */
export function RoundBox({ title, action, folded = false, children }: { title: ReactNode; action?: ReactNode; folded?: boolean; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-[8px] border border-[#c9d1de] bg-white px-[20px] py-[16px]">
      {/* 제목 줄 아래 선은 상자 테두리와 같은 진한 색(#c9d1de), 그 아래 줄 사이는 옅은 선(erp-divider) — 둘이 같은 색이면 제목과 항목이 갈리지 않았다
          (2026-11-19 사용자 지정). 그래서 내용의 첫 줄은 위 선을 두지 않는다 */}
      {/* 접힌 줄은 아래 여백 · 선만큼 낮춘다(34 - 13 = 21) — 펼칠 때 제목이 위로 움직이지 않는다(2026-12-30 사용자 지정) */}
      <div className={`flex items-center gap-[8px] ${folded ? "min-h-[21px]" : "min-h-[34px] border-b border-[#c9d1de] pb-[12px]"}`}>
        <h3 className="flex min-w-0 flex-1 items-center gap-[8px] text-[15px] font-semibold text-erp-ink">{title}</h3>
        {action}
      </div>
      {!folded && <div className="[&>dl>div:first-child]:border-t-0 [&>p:first-child]:border-t-0 [&>ul>li:first-child]:border-t-0">{children}</div>}
    </section>
  );
}

/** RoundBox 안의 「이름 | 값」 줄들 — 이름 90px 회색 500, 값은 남는 폭. 여러 줄 값은 이름을 위에 맞춘다 */
export function RoundRows({ rows }: { rows: { label: string; value: ReactNode; top?: boolean }[] }) {
  return (
    <dl className="flex flex-col">
      {rows.map((row) => (
        <div key={row.label} className={`flex gap-[12px] border-t border-erp-divider py-[12px] text-[14px] last:pb-0 ${row.top ? "items-start" : "items-center"}`}>
          <dt className="w-[90px] shrink-0 font-medium text-erp-label">{row.label}</dt>
          <dd className="min-w-0 flex-1 text-erp-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** RoundBox 안의 목록이 비었을 때 한 줄 */
export function RoundEmpty({ children }: { children: ReactNode }) {
  return <p className="border-t border-erp-divider pt-[12px] text-[14px] text-erp-muted">{children}</p>;
}

/**
 * RoundBox 안의 이동 링크 — 회청 점선 알약(26px · 13px 500, DASHED_PILL) + 작은 꺾쇠. 마우스를 올리면 옅은 바탕, 누르는 동안 색 반전. 파란 글자 링크는
 * 버튼처럼 보이지 않고 눈에만 튀었다(2026-11-19 사용자 지정). 파일 내려받기 링크(계약서 파일 이름)는 그대로 파랑이다.
 * newTab — 새 탭으로 연다. 꺾쇠 대신 네모 밖으로 나가는 화살표를 보여 누르기 전에 알 수 있게 한다(폐점 조건의 「출퇴근 기록 보기」, 2026-12-30 사용자 지정)
 */
export function RoundLink({ href, newTab = false, children }: { href: string; newTab?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={DASHED_PILL}
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
    >
      {children}
      {newTab && <span className="sr-only">(새 탭에서 열림)</span>}
      <svg aria-hidden viewBox="0 0 12 12" className={newTab ? "ml-[2px] size-[12px]" : "size-[12px]"}>
        <path d={newTab ? "M5 2.5H2.5v7h7V7M7 1.5h3.5V5M10.5 1.5 5.5 6.5" : "M4.5 3 7.5 6 4.5 9"} fill="none" stroke="currentColor" strokeWidth={newTab ? 1.2 : 1.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

// 점선 알약 — RoundLink 와 같은 모양(26px · 13px 500 · 회청 점선 테두리, 마우스를 올리면 옅은 바탕, 누르면 색 반전)
const DASHED_PILL =
  "inline-flex h-[26px] shrink-0 cursor-pointer items-center gap-[2px] rounded-full border border-dashed border-erp-brand px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-brand transition-colors duration-150 hover:bg-erp-thead-bg active:border-solid active:bg-erp-brand active:text-white disabled:pointer-events-none disabled:opacity-40";

/**
 * 점선 알약 버튼 — 상세 표 줄 안 · 표 제목 줄의 작은 동작(직원 상세 생년월일 [수정] · 직원 앱 계정 [비밀번호 초기화]). 34px 색 바탕 버튼은 표 안에서
 * 무거웠다(2026-11-19 사용자 지정). 이동이 아니라 동작이라 꺾쇠는 두지 않는다
 */
export function RoundButton({ children, ...props }: Omit<ComponentProps<"button">, "className" | "style" | "type">) {
  return (
    <button type="button" {...props} className={DASHED_PILL}>
      {children}
    </button>
  );
}

/**
 * 상세 화면 제목 아래 요약 띠 — 둥근 상자(8px · #c9d1de)를 칸으로 나눠 이름(13px 회색) 위 · 값(15px 600 먹색) 아래. 근로계약 · 급여명세서 · 직원 상세가
 * 같이 쓴다(2026-11-19 사용자 지정). 칸 사이는 옅은 세로선(erp-divider), 넘치면 다음 줄로 접힌다
 */
export function SummaryStrip({ cells }: { cells: { label: string; value: ReactNode }[] }) {
  return (
    <div className="flex flex-wrap items-stretch rounded-[8px] border border-[#c9d1de] bg-white px-[8px] py-[12px]">
      {cells.map((cell, i) => (
        <div key={cell.label} className={`flex min-w-0 flex-col gap-[4px] px-[16px] ${i ? "border-l border-erp-divider" : ""}`}>
          <span className="text-[13px] font-medium text-erp-label">{cell.label}</span>
          <span className="flex min-h-[24px] items-center text-[15px] font-semibold text-erp-ink">{cell.value}</span>
        </div>
      ))}
    </div>
  );
}
