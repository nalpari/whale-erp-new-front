"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, PageBar, Tag } from "@/components/common";
import { LinkTabs } from "@/components/base-info/parts";
import { useCanOpen } from "@/components/site/session-gate";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import type { PriceTabCounts } from "@/lib/prices";
import { useBpPath } from "../products/product-parts";
import { HISTORIES_PATH, PATH, PROMOTIONS_PATH } from "./prices-query";

// 가격 정보 관리 화면들이 함께 쓰는 조각 - 탭 · 상태 · 상세 틀. 데모 docs/demo/src/master-price-parts.mjs · pages/master/prices*.mjs.

export const TITLE = "가격 정보 관리";

/** 목록 위 탭 - 세 탭은 필터가 달라 화면이 따로다. 이력 탭에는 건수가 없다 */
export function PriceTabs({ active, counts }: { active: "general" | "promotion" | "history"; counts: PriceTabCounts | null }) {
  const at = useBpPath();
  return (
    <LinkTabs
      active={active}
      tabs={[
        { key: "general", label: "일반 가격 리스트", href: at(PATH), count: counts?.general },
        { key: "promotion", label: "프로모션 가격 리스트", href: at(PROMOTIONS_PATH), count: counts?.promotion },
        { key: "history", label: "가격 변경 이력", href: at(HISTORIES_PATH) },
      ]}
    />
  );
}

export type PromotionStatus = "SCHEDULED" | "ONGOING" | "ENDED";

/** 프로모션 상태 - 진행 중은 파랑 배지, 대기는 회색 꼬리표, 종료는 흐린 글자(데모 master-parts.mjs promoStatus) */
export function PromotionBadge({ statuses, status }: { statuses: EnumValue[]; status: PromotionStatus | null }) {
  if (!status) return <Nil />;
  const label = labelOf(statuses, status);
  if (status === "ONGOING") return <Badge tone="on">{label}</Badge>;
  if (status === "SCHEDULED") return <Tag>{label}</Tag>;
  return <span className="text-erp-muted">{label}</span>;
}

export const Nil = () => <span className="text-erp-muted">-</span>;

/** 최종수정 「일시 · 이름」 */
export const updatedText = (at: string | null, by: string | null) => (at ? [formatDateTime(at), by].filter(Boolean).join(" · ") : null);

/** 상품 리스트 이름 - 상품 정보 관리 메뉴를 열 수 있으면 상품 리스트 상세로 가는 링크. 표준 상품 리스트는 상세 화면이 없어 글자만 */
export function ProductListName({ productList }: { productList: { productListId: number; name: string; isStandard: boolean } }) {
  const at = useBpPath();
  const canOpen = useCanOpen("/products");
  if (productList.isStandard || !canOpen) return <span className="truncate">{productList.name}</span>;
  return (
    <Link href={at(`/products/lists/${productList.productListId}`)} className="truncate text-erp-link hover:underline">
      {productList.name}
    </Link>
  );
}

/** 상세 · 등록의 제목 줄과 흰 카드. 넘치면 카드 바깥(본문)이 스크롤한다 */
export function PriceFrame({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageBar title={TITLE}>{actions && <div className="flex shrink-0 items-center gap-[6px]">{actions}</div>}</PageBar>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-[24px]">
        <div className="flex flex-col gap-[24px] rounded-[4px] border border-erp-panel-line bg-white p-[24px]">{children}</div>
      </div>
    </>
  );
}

/** 목록 화면의 틀 - 왼쪽 필터 · 오른쪽 흰 카드(탭 · 목록) */
export function ListFrame({ actions, filter, children }: { actions?: ReactNode; filter: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageBar title={TITLE}>{actions}</PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        {filter}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
          {children}
        </main>
      </div>
    </>
  );
}
