"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Blocked, DateField, Toggle } from "@/components/common";
import { addDays, editableFromOf, MAX_PERIOD_DAYS } from "./attendance-query";

// 보정이 필요한 기록의 기간(데모 fixList 머리의 기간 시작 ~ 끝). 최근 3개월 안 · 오늘까지(목업 「최근 3개월 안 · 이 안에서만 수정 가능」) —
// 그 밖을 고르면 끝으로 붙이고, 바꾼 쪽은 그대로 두고 다른 쪽을 순서 · 92일 한도 안으로 맞춘다. 다른 조건은 주소 그대로 두고 fixFrom · fixTo 만 바꾼다.
export function FixPeriod({ from, to, today, fixAll }: { from: string; to: string; today: string; fixAll: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [, startTransition] = useTransition();
  const reach = MAX_PERIOD_DAYS - 1;
  const set = (nextFrom: string, nextTo: string, moved: "from" | "to") => {
    const earliest = editableFromOf(today);
    let f = nextFrom < earliest ? earliest : nextFrom > today ? today : nextFrom;
    let t = nextTo > today ? today : nextTo < earliest ? earliest : nextTo;
    if (moved === "from") {
      if (t < f) t = f;
      if (addDays(f, reach) < t) t = addDays(f, reach);
    } else {
      if (f > t) f = t;
      if (addDays(t, -reach) > f) f = addDays(t, -reach);
    }
    const params = new URLSearchParams(search.toString());
    params.set("fixFrom", f);
    params.set("fixTo", t);
    // 기간 기록 전체(fixAll)가 꺼진 채 주소에만 남았으면(3개월 밖 명세서) 지운다 — 기간을 바꿔 명세서와 무관한 기간에 다시 켜지지 않게(WHALEERP-664 리뷰)
    if (!fixAll) params.delete("fixAll");
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  };
  return (
    <span className="flex items-center gap-[6px]">
      <span className="w-[150px] shrink-0">
        <DateField aria-label="기간 시작" value={from} onChange={(v) => v && set(v, to, "from")} />
      </span>
      <span>~</span>
      <span className="w-[150px] shrink-0">
        <DateField aria-label="기간 끝" value={to} onChange={(v) => v && set(from, v, "to")} />
      </span>
    </span>
  );
}

/** 폐점 조건에서 와 퇴근 기록이 없는 출근만 보고 있을 때(openOnly) 서는 스위치 — 끄면 원래의 보정이 필요한 기록으로 돌아간다(2026-12-30) */
export function OpenOnlyToggle() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [, startTransition] = useTransition();
  const off = () => {
    const params = new URLSearchParams(search.toString());
    params.delete("openOnly");
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  };
  return <Toggle label="퇴근 기록이 없는 출근만 보기" checked onChange={off} />;
}

/**
 * 「전체 기록 보기」(WHALEERP-792, 2026-12-04 사용자 결정) — 직원이 한 명으로 좁혀졌을 때 그 직원의 기간 기록을 정상 · 지각까지 모두 보인다. 급여명세서에서 연
 * 기간 기록 전체(fixAll)와 같은 목록이라 켜면 주소에 staffMemberId · fixAll=1 을 싣고, 끄면 fixAll 만 지운다(직원 조건은 둔다). 여기서 골라 일괄 보정한다.
 * soleStaff 가 없으면(필터에 걸린 직원이 둘 이상이거나 없음) 켤 수 없고 까닭을 말풍선으로 — 켜져 있으면 늘 끌 수 있다.
 */
export function FixAllToggle({ on, soleStaff }: { on: boolean; soleStaff: number | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [, startTransition] = useTransition();
  const blocked = !on && soleStaff === null;
  const change = (next: boolean) => {
    const params = new URLSearchParams(search.toString());
    if (next && soleStaff !== null) {
      params.set("staffMemberId", String(soleStaff));
      params.set("fixAll", "1");
    } else params.delete("fixAll");
    startTransition(() => router.replace(`${pathname}?${params}`, { scroll: false }));
  };
  return (
    <Blocked floating reason={blocked ? "직원 필터로 한 명을 고르면 정상 기록까지 모두 볼 수 있습니다" : undefined}>
      <Toggle label="전체 기록 보기" checked={on} disabled={blocked} onChange={(e) => change(e.target.checked)} />
    </Blocked>
  );
}
