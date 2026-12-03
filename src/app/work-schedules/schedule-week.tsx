import Link from "next/link";
import { Badge, HelpTip } from "@/components/common";
import type { WorkScheduleList } from "@/lib/work-schedules-api";
import { addDays, moved, toScheduleSearch, type ScheduleQuery } from "./work-schedule-query";
import { AssignGapButton, ScheduleBar } from "./schedule-form";
import { barOf, carryOver, coverTone, durationLabel, gapsOf, hourCells, readOnlyRows } from "./work-schedule-view";

// 주간 보기(#202 · #343, STAFF-26). 데모 schedWeek — 요일 칩 7개 → 고른 요일의 시간축 24칸(00~23시) · 직원 줄 · 근무 인원 줄 · 공백.
// 공백 줄은 근무 인원 줄 바로 아래, 범례는 「근무자 수」 옆 도움말 툴팁 안이다(2026-12-03). 직원 줄은 그날 받을 수 있는 직원만(휴무 포함, STAFF-29). 본사에게 가려진 직원은 줄은 두되 이름 · 막대를 비운다(STAFF-39).

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
// 근무 인원 칸 — 색은 바탕에만, 숫자는 모두 먹색. 숫자가 이미 인원을 말해 글자색까지 바꾸면 줄이 어지러웠다(2026-12-03 사용자 지정, 전엔 0 빨강 · 2 파랑 글자)
const COVER = { empty: "bg-erp-off-bg text-erp-ink", alone: "bg-erp-subtle text-erp-ink", many: "bg-erp-on-bg text-erp-ink" } as const;
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));

// 근무자 수 칸 · 범례 색 칸의 테두리 — 같은 계열 옅은 선. 옅은 바탕만으로는 칸이 흰 바탕에서 잘 갈리지 않아 칸마다 두르고, 범례도 실제 칸과 똑같이 둔다(2026-12-03 사용자 지정)
const CELL_LINE = { empty: "border-erp-off/40", alone: "border-erp-button-line", many: "border-erp-on/40" } as const;

function CoverLegend() {
  const swatch = (tone: keyof typeof COVER, label: string) => (
    <span className="flex items-center gap-[6px]">
      <span className={`size-[16px] rounded-[2px] border ${COVER[tone]} ${CELL_LINE[tone]}`} aria-hidden />
      {label}
    </span>
  );
  return (
    // 근무자 수 칸 바탕색의 설명 — 칸 숫자(0 · 1 · 2)와 같은 말로(2026-12-03 사용자 지정, 전엔 「아무도 없음 · 혼자 근무 · 휴게 불가 · 2명 이상」). 「근무자 수」 도움말 툴팁 안에 둔다
    <span className="flex items-center gap-[14px] whitespace-nowrap">
      {swatch("empty", "0명")}
      {swatch("alone", "1명")}
      {swatch("many", "2명 이상")}
    </span>
  );
}

/**
 * hrefBase · readOnly 는 로그인 후 홈 점포 하나 화면(WHALEERP-342)이 쓴다. 관리 화면은 hrefBase 에 탭 BP 주소(/bp/{id}/work-schedules)를 준다.
 * readOnly 면 그날 근무가 있는 직원만(휴무 직원 행 없음, 가린 직원은 readOnlyRows), 막대는 누를 수 없는 글자, 공백 줄 · 배정 버튼 없음.
 */
export function ScheduleWeek({
  data,
  query,
  today,
  hrefBase = "/work-schedules",
  readOnly = false,
}: {
  data: WorkScheduleList;
  query: ScheduleQuery;
  today: string;
  hrefBase?: string;
  readOnly?: boolean;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(query.week, i));
  const dayOf = (d: string) => data.days.find((x) => x.workDate === d);
  const day = dayOf(query.day);
  const schedulable = data.staff.filter((s) => s.schedulableDates.includes(query.day));
  const rows = readOnly ? readOnlyRows(schedulable, data.items, query.day, day?.headcount ?? 0) : schedulable;
  // 전날에서 넘어온 근무 — 공백에서 뺀다. 주간은 전주 일요일부터 받는다(weekRange)
  const carry = carryOver(data.items.filter((s) => s.workDate === addDays(query.day, -1)));
  const cells = hourCells(day?.coverage ?? []);
  const gaps = gapsOf(day?.coverage ?? [], carry);
  const gapMinutes = gaps.reduce((t, g) => t + g.minutes, 0);

  return (
    <div className="flex flex-col gap-[12px]">
      <nav aria-label="요일" className="flex gap-[6px]">
        {days.map((d, i) => {
          const picked = d === query.day;
          return (
            <Link
              key={d}
              href={`${hrefBase}${toScheduleSearch(moved(query, { day: d }), today)}`}
              aria-current={picked ? "date" : undefined}
              scroll={false}
              className={`flex h-[34px] flex-1 items-center justify-center gap-[6px] rounded-[2px] border text-[14px] transition-colors duration-150 ease-out ${
                picked ? "border-erp-brand bg-erp-brand text-white" : "border-erp-button-line bg-white text-erp-ink hover:border-erp-brand"
              }`}
            >
              {WEEKDAYS[i]} {Number(d.slice(8))}
              <span className="text-[13px] opacity-70">{dayOf(d)?.headcount ?? 0}명</span>
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-col">
        <div className="flex h-[42px] items-center border-y border-erp-thead-line bg-erp-thead-bg">
          <span className="w-[100px] shrink-0 px-[10px] text-[14px] font-medium text-erp-thead-text">직원</span>
          <div className="grid flex-1 grid-cols-24 text-[12px] text-erp-thead-text" aria-hidden>
            {/* 시각 머리는 「07시」처럼 단위를 붙인다 — 숫자만 있으면 아래 근무 인원 숫자와 헷갈렸다(2026-12-03 사용자 지정) */}
            {HOURS.map((h) => (
              <span key={h} className="truncate">
                {h}시
              </span>
            ))}
          </div>
        </div>
        {rows.length === 0 && (
          // 빈 줄 문구는 다른 빈 표처럼 가운데(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 왼쪽 위)
          <p className="border-b border-erp-thead-line px-[10px] py-[28px] text-center text-[14px] text-erp-label">
            {readOnly ? "이날 근무가 없습니다." : "근무 가능한 직원이 없습니다."}
          </p>
        )}
        {rows.map((s, i) => {
          const shifts = s.isMasked ? [] : data.items.filter((it) => it.staffMemberId === s.staffMemberId && it.workDate === query.day);
          return (
            // 가린 행은 ID 가 없어 순번으로 key 를 잡는다
            <div key={s.staffMemberId ?? `masked-${i}`} className="flex h-[46px] items-center border-b border-erp-thead-line">
              {/* 직원 칸은 이름만 · 폭 100px(전엔 140) — 직무까지 넣으면 잘려 둘 다 안 읽혔고, 이름만이면 140 은 남아 시간축을 넓혔다. 직무는 마우스를 올리면 보인다(2026-12-03 사용자 지정) */}
              <span className="w-[100px] shrink-0 truncate px-[10px] text-[14px] font-semibold" title={s.isMasked ? undefined : [s.name, s.jobTitle].filter(Boolean).join(" · ")}>
                {s.isMasked ? <span className="text-erp-muted">—</span> : s.name}
              </span>
              {/* 근무가 없는 시간은 흰 바탕에 한 시간마다 옅은 세로 눈금(표 선 색) — 회색 바탕은 막대 · 휴무와 잘 갈리지 않았고, 눈금이 위 「07시」 머리와 이어져 막대 시각을 읽기 쉽다(2026-12-03 사용자 지정) */}
              <div className="relative h-[34px] flex-1 rounded-[2px] bg-white bg-[linear-gradient(to_right,var(--color-erp-thead-line)_1px,transparent_1px)] bg-size-[calc(100%/24)_100%]">
                {!s.isMasked && shifts.length === 0 && (
                  // 휴무는 표 선 색 45° 가는 빗금 — 회색 막대는 근무 막대와 잘 갈리지 않았다. 새 색 없이 표 머리 바탕 · 표 선 두 토큰만 쓴다(2026-12-03 사용자 지정, 땡땡이도 견줘 보고 빗금으로)
                  <div className="absolute inset-0 flex items-center rounded-[2px] bg-[repeating-linear-gradient(135deg,var(--color-erp-thead-bg)_0_6px,var(--color-erp-thead-line)_6px_7px)] px-[10px] text-[13px] text-erp-muted">휴무</div>
                )}
                {shifts.map((it) => {
                  const bar = barOf(it);
                  const barClass = "absolute inset-y-0 flex items-center truncate rounded-[2px] bg-erp-brand-soft px-[10px] text-[13px] text-white";
                  if (readOnly)
                    return (
                      <span key={it.workScheduleId} className={barClass} style={{ left: `${bar.left}%`, width: `${bar.width}%` }} title={bar.label}>
                        {bar.label}
                      </span>
                    );
                  return (
                    // 누르면 수정 패널(수정 권한이 있을 때, #203)
                    <ScheduleBar
                      key={it.workScheduleId}
                      item={it}
                      staffName={s.name ?? ""}
                      className={barClass}
                      style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                      title={bar.label}
                    >
                      {bar.label}
                    </ScheduleBar>
                  );
                })}
              </div>
            </div>
          );
        })}
        {/* 근무 인원은 위 직원 줄을 더한 합계 줄 — 표 합계 줄처럼 줄 바탕(표 머리 바탕)으로 가르고(이름은 보통 굵기, 직원 이름이 600), 위에 진한 선(#c9d1de, 확인 상자 · 메뉴 트리 묶음 선과 같은 값)을
            긋는다. 진한 선은 바로 위 줄 밑선에 겹쳐(-mt-px) 1px 로 보인다(2026-12-03 사용자 지정) */}
        <div className="-mt-px flex h-[42px] items-center border-t border-b border-t-[#c9d1de] border-b-erp-thead-line bg-erp-thead-bg">
          {/* 근무 인원 색 범례는 라벨 옆 도움말 i 툴팁으로 — 표 아래 범례 줄은 어느 줄의 설명인지 멀어 보였다(2026-12-03 사용자 지정) */}
          <span className="flex w-[100px] shrink-0 items-center gap-[4px] px-[10px] text-[14px] text-erp-ink">
            {/* 「근무자 수」 — 「근무 인원」보다 시간마다 일하는 사람 수라는 뜻이 또렷하다(2026-12-03 사용자 지정) */}
            근무자 수
            <HelpTip label="근무자 수 색 설명" text={<CoverLegend />} floating />
          </span>
          {/* 합계 줄은 42px(머리글과 같은 높이) · 칸 28px, 숫자는 위 시각(00~23)과 같은 12px 보통 굵기 — 직원 줄(46px)보다 낮고 글자가 시각보다 강조되지 않게(2026-12-03 사용자 지정, 전엔 46 · 34px · 13px 500) */}
          <div className="grid h-[28px] flex-1 grid-cols-24 gap-[2px]">
            {cells.map((n, h) => (
              <span key={h} className={`grid place-items-center rounded-[2px] border text-[12px] ${COVER[coverTone(n)]} ${CELL_LINE[coverTone(n)]}`} aria-label={`${HOURS[h]}시 ${n}명`}>
                {n}
              </span>
            ))}
          </div>
        </div>
        {/* 공백 줄 — 표 아래 12px, 왼쪽 10px 로 「근무자 수」 글자와 시작선을 맞춘다. 「이 시간대에 배정」은 공백 문구 바로 뒤 26px 버튼(2026-12-03 사용자 지정) */}
        {!readOnly && day && day.headcount > 0 && (
          <div className="flex min-h-[26px] items-center gap-[6px] pt-[12px] pl-[10px]">
            {/* 근무 인원 줄에서 이어진 풀이라는 뜻의 둥근 꺾은선 — 근로계약 계산식 · 퇴직 기간 안내와 같은 모양(2026-12-03 사용자 지정) */}
            <span aria-hidden className="-mt-[8px] ml-[4px] size-[7px] shrink-0 rounded-bl-[4px] border-b border-l border-erp-brand-soft" />
            <Badge tone={gapMinutes ? "off" : "on"}>{gapMinutes ? `공백 ${durationLabel(gapMinutes)}` : "공백 없음"}</Badge>
            <p className="text-[13px] leading-[1.6] text-erp-label">
              {gaps.length ? `${gaps.map((g) => `${g.from}-${g.to}`).join(", ")} 에 배정된 직원이 없습니다.` : "비는 시간대가 없습니다."}
            </p>
            {/* 공백마다 그 시각으로 등록을 연다 */}
            {gaps.map((g) => (
              <AssignGapButton key={g.from} workDate={query.day} startTime={g.from} endTime={g.to} label={gaps.length > 1 ? `${g.from}-${g.to} 직원 배정` : "이 시간대에 직원 배정"} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
