"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkTabs } from "@/components/base-info/parts";
import { NoticeBand } from "@/components/common";
import { StoreTypeTag } from "@/components/site/store-type-tag";
import type { EnumValue } from "@/lib/enums";
import type { StoreApply, StoreCategories, StoreProductRows, StoreProductStore } from "@/lib/store-products";
import { useBpPath } from "../products/product-parts";
import { ApplySection } from "./apply-section";
import { CategoriesTab } from "./categories-tab";
import { CopyBand } from "./copy-band";
import { ListPick, ProductsTab } from "./products-tab";
import { StorePick } from "./store-pick";
import { storeProductsHref, type StoreProductsQuery } from "./store-products-query";
import { StoreProductsFrame } from "./store-products-frame";

export type CopyBandValue = { title: string; lines: string[] } | null;

const LEAVE_CONFIRM = "저장하지 않은 상품 리스트 일정 변경이 있습니다. 이동하면 변경 내용이 사라집니다.";

// 점포 상품 관리 화면(데모 render, C안 위쪽 탭 — 2026-12-23 사용자 결정). 점포 줄 → 가맹 · 폐점 안내 띠 → [상품 리스트 일정 | 상품 | 카테고리 분류] 탭.
// 탭 · 상품 리스트는 주소로 옮겨 서버가 다시 받는다. 일정 초안은 ApplySection 이 들고 다른 탭에서도 유지된다(탭에 「저장하지 않은 변경 있음」), 바뀐 채면 점포를 옮기기 전에 묻는다.
export function StoreProductsView({
  query,
  stores,
  apply,
  lists,
  rows,
  categories,
  services,
  reasons,
  promotionStatuses,
  listRoles,
  today,
}: {
  query: StoreProductsQuery & { list: number };
  stores: StoreProductStore[];
  apply: StoreApply;
  lists: { productListId: number; label: string; deleted: boolean }[];
  rows: StoreProductRows | null;
  categories: StoreCategories | null;
  services: EnumValue[];
  reasons: EnumValue[];
  promotionStatuses: EnumValue[];
  listRoles: EnumValue[];
  today: string;
}) {
  const router = useRouter();
  const at = useBpPath();
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState<CopyBandValue>(null);
  const storeId = apply.store.storeId;
  const isFranchiseView = !apply.canEditApply && !apply.isClosed;
  const canWrite = !apply.isClosed;
  const go = (next: StoreProductsQuery) => router.push(at(storeProductsHref(next)), { scroll: false });
  const confirmLeave = () => !dirty || window.confirm(LEAVE_CONFIRM);

  return (
    <StoreProductsFrame>
      {copied && <CopyBand value={copied} onClose={() => setCopied(null)} />}
      {isFranchiseView && <NoticeBand tone="info" title="맡은 가맹 점포만 확인할 수 있습니다. 판매 상태 · 품절 · 분류 사용만 바꿀 수 있습니다." />}
      {apply.isClosed && <NoticeBand tone="info" title="폐점 점포는 조회만 할 수 있습니다." />}
      <div className="flex items-center gap-[10px]">
        <span className="text-[14px] font-medium text-erp-label">점포</span>
        <StorePick stores={stores} value={storeId} confirmLeave={confirmLeave} onPick={(id) => go({ store: id, tab: query.tab, list: null, date: null })} />
        <StoreTypeTag storeTypeCode={apply.store.storeTypeCode} />
      </div>
      <div className="flex flex-col gap-[12px]">
        <LinkTabs
          active={query.tab}
          tabs={[
            {
              key: "schedule",
              label: (
                <>
                  상품 리스트 일정
                  {dirty && <span className="text-[12px] font-medium text-erp-off">저장하지 않은 변경 있음</span>}
                </>
              ),
              href: at(storeProductsHref({ ...query, tab: "schedule" })),
            },
            { key: "products", label: "상품", href: at(storeProductsHref({ ...query, tab: "products" })) },
            { key: "categories", label: "카테고리 분류", href: at(storeProductsHref({ ...query, tab: "categories" })) },
          ]}
        />
        {/* 다른 탭에서도 초안이 유지되게 늘 그리고 가리기만 한다 */}
        <div hidden={query.tab !== "schedule"}>
          <ApplySection apply={apply} stores={stores} today={today} confirmLeave={confirmLeave} onDirtyChange={setDirty} onCopied={setCopied} />
        </div>
        {rows && (
          <ProductsTab
            key={rows.productListId}
            storeId={storeId}
            canWrite={canWrite}
            confirmLeave={confirmLeave}
            lists={lists}
            rows={rows}
            services={services}
            reasons={reasons}
            promotionStatuses={promotionStatuses}
            listRoles={listRoles}
            onPickList={(list) => go({ ...query, list, date: null })}
            onPickDate={(date) => go({ ...query, date })}
          />
        )}
        {query.tab !== "schedule" && lists.find((l) => l.productListId === query.list)?.deleted && (
          <div className="flex flex-col gap-[12px]">
            <ListPick lists={lists} value={query.list} onPick={(list) => go({ ...query, list, date: null })} />
            <NoticeBand tone="info" title={`삭제된 상품 리스트라 ${query.tab === "products" ? "상품을" : "카테고리 분류를"} 조회할 수 없습니다.`} />
          </div>
        )}
        {categories && <CategoriesTab storeId={storeId} canWrite={canWrite} lists={lists} categories={categories} onPickList={(list) => go({ ...query, list, date: null })} />}
      </div>
    </StoreProductsFrame>
  );
}
