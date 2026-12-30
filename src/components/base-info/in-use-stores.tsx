"use client";

import { ConfirmDialog, DataTable, type Column } from "@/components/common";
import { StoreTypeTag } from "@/components/site/store-type-tag";
import { HistoryScroll } from "@/components/site/wide-dialog";
import { StoreStatusBadge } from "@/app/stores/store-parts";
import type { InUseStore } from "@/lib/action-failure";
import { inUseStoresLabel, inUseTitle, type InUseBlock } from "@/lib/in-use-stores";
import type { StoreStatus } from "@/lib/store-types";

// 점포가 쓰는 기초정보 리스트(상품 · 카테고리 · 가격)의 끄기 · 삭제와 상품 리스트 적용 점포 빼기를 막는 「쓰는 점포」 팝업(2026-12-22 사용자 지정, 적용 점포 빼기는 제목 「적용 점포 빼기 불가」 · 표 「판매 중인 점포」). 판정 · 문구는 lib/in-use-stores.ts

export { inUseBlockOf, inUseConflictOf, inUseOffBlockOf, type InUseBlock } from "@/lib/in-use-stores";

const COLUMNS: Column<InUseStore>[] = [
  { header: "유형", width: "w-[70px]", cell: (s) => <StoreTypeTag storeTypeCode={s.storeTypeCode} /> },
  { header: "점포명", align: "left", cell: (s) => <span className="truncate">{s.name}</span> },
  { header: "점포코드", width: "w-[110px]", cell: (s) => s.storeCode },
  // api 는 폐점을 보내지 않아 운영 · 미운영만 온다(STORE_STATUS 공통코드)
  { header: "상태", width: "w-[80px]", cell: (s) => <StoreStatusBadge status={s.storeStatusCode as StoreStatus} /> },
];

/** 「쓰는 점포」 팝업 - 막힌 이유와 점포 목록, [확인] 하나. 점포가 많으면 표 안에서만 스크롤한다. 409 에 점포가 없으면(모양이 맞지 않음) 문구만 표시한다 */
export function InUseStoresDialog({ block, onClose }: { block: InUseBlock | null; onClose: () => void }) {
  return (
    <ConfirmDialog open={block !== null} title={block ? inUseTitle(block.subject, block.action) : ""} cancelLabel={null} wide="large" onConfirm={onClose} onCancel={onClose}>
      {block && (
        <div className="flex flex-col gap-[12px] break-keep">
          <p>{block.message}</p>
          {block.note && <p className="text-[14px] text-erp-label">{block.note}</p>}
          {block.stores.length > 0 && (
            <>
              <p className="text-[14px] font-medium text-erp-label">{inUseStoresLabel(block.action, block.stores.length)}</p>
              <HistoryScroll height="280">
                <DataTable columns={COLUMNS} rows={block.stores} rowKey={(s) => s.storeId} />
              </HistoryScroll>
            </>
          )}
        </div>
      )}
    </ConfirmDialog>
  );
}
