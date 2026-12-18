"use client";

import type { ReactNode } from "react";
import { NoticeBand } from "@/components/common";
import { usePagePermission } from "@/components/site/session-gate";
import { PriceFrame } from "./price-parts";

/** 이 메뉴의 등록 권한이 있을 때만 폼을 그린다(메뉴 권한은 브라우저의 로그인 정보에 있다). 막는 것은 api 다 */
export function PricePermission({ action, children }: { action: "create"; children: ReactNode }) {
  if (usePagePermission()[action]) return children;
  return (
    <PriceFrame>
      <NoticeBand title="가격 리스트를 등록할 권한이 없습니다." />
    </PriceFrame>
  );
}
