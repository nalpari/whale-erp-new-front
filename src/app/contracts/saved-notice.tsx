"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/common";
import { useCurrentBp } from "@/components/site/session-gate";
import { SAVED_TOASTS, savedCookieOf, savedNoticeOf } from "./contract-list";

// 저장 뒤 옮겨 간 화면(그 계약 상세, 계약 ID 를 모르면 목록)의 결과 알림(쿠키 savedCookieOf, WHALEERP-132). 직원 확인을 기다리는 결과만 띠, 나머지는 토스트(SAVED_TOASTS, 2026-12-02). 쿠키는 화면이 읽는다 — 서버가 문장을 그려 두면 목록 → 상세 → [뒤로] 때 Next 가
// 기억한 화면을 다시 써 안내가 또 뜬다(front #127 리뷰). 처음 그릴 때 쿠키를 읽어 문장을 쥐고 곧바로 지운다 — 다시 그려지거나 뒤로
// 돌아와도 쿠키가 없어 뜨지 않는다. 주소는 건드리지 않아 필터의 헤더 범위 채우기와 겹치지 않는다. 다른 화면으로 가면 사라진다.
export function SavedNotice() {
  // 쿠키는 경로 「/」 에 탭 BP 를 이름에 실어 심는다(WHALEERP-697) — 다른 BP 탭의 안내는 읽지도 지우지도 않는다
  const name = savedCookieOf(useCurrentBp().bpCodeId);
  const [text, setText] = useState<string | null>(null);
  const toast = useToast();
  useEffect(() => {
    const value = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1);
    if (value === undefined) return;
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
    // 쿠키는 클라이언트에서 읽고 바로 지운다 — 첫 렌더에 읽으면 하이드레이션이 어긋나고, 읽으며 지우는 것은 그리는 중에 할 수 없다(login-form 과 같다).
    // 값은 풀지 않는다 — 넣는 값이 모두 영문 키라 풀 것이 없고, 깨진 값(다른 경로 · 하위 도메인에서 심은 %E0 등)을 decodeURIComponent 에
    // 넘기면 URIError 로 목록이 오류 화면이 된다(front #127 재리뷰). 모르는 값이면 savedNoticeOf 가 null 이라 안내가 없다
    const notice = savedNoticeOf(value);
    // 계약이 바로 진행된 결과는 토스트, 직원 확인을 기다리는 결과만 띠로 남긴다(2026-12-02 사용자 지정)
    if (notice && SAVED_TOASTS.has(value)) {
      toast(notice);
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(notice);
  }, [name, toast]);
  if (!text) return null;
  return (
    <p role="status" className="rounded-[2px] border border-erp-panel-line bg-erp-subtle px-[16px] py-[12px] text-[14px] text-erp-ink">
      {text}
    </p>
  );
}
