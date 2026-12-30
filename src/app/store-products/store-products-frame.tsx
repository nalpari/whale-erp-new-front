"use client";

import type { ReactNode } from "react";
import { PageBar } from "@/components/common";
import { NoStoresText } from "../stores/store-empty-text";

export const TITLE = "점포 상품 관리";

/** 제목 줄 · 흰 카드. 넘치면 카드 안에서 스크롤한다(카테고리 정보 관리 CategoryFrame 과 같다) */
export function StoreProductsFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <PageBar title={TITLE} />
      <div className="flex min-h-0 flex-1 p-[24px]">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[18px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>*]:shrink-0">{children}</main>
      </div>
    </>
  );
}

/** 고를 점포가 없을 때 — 근무스케줄 관리처럼 가운데 두 줄(먹색 500 · 회색 할 일) */
export function NoStoreProductsStores() {
  return (
    <StoreProductsFrame>
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-[6px] text-center text-[14px]">
        <p className="font-medium text-erp-ink">
          <NoStoresText />
        </p>
        <p className="text-erp-label">점포 정보 관리에서 점포를 등록해 주세요.</p>
      </div>
    </StoreProductsFrame>
  );
}
