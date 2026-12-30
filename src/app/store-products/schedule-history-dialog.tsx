"use client";

import { useRef, useState, useTransition } from "react";
import { Button, DataTable, NoticeBand, Pagination, Select, useAction, type Column } from "@/components/common";
import { HistoryScroll, HistoryTotalBar, WideDialog } from "@/components/site/wide-dialog";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import { FIRST_HISTORY_PAGE_SIZE, type HistoryPageSize } from "@/lib/history-paging";
import type { ScheduleHistory, StoreScheduleHistories } from "@/lib/store-products";
import { getStoreScheduleHistoriesAction } from "./actions";
import { STANDARD_PRICE } from "./apply-model";

// [일정 변경 이력] 버튼과 팝업(데모 histDialog, 정책 PL-5 · 2026-12-24 결정). 1팀 변경이력 팝업(점포 history-dialog)과 같은 껍데기 —
// 폭 1000 · 총 N 건 · 한 쪽 건수 · 표 줄만 스크롤. 위 「상품 리스트」 선택칸(처음 「전체」)으로 거른다. 한 줄은 일정 줄을 등록 · 수정 · 삭제한 뒤 값이고
// 변경일시가 곧 그 값의 적용 시작이다(2026-12-24 결정 — 지금 값도 보인다). 열 때마다 첫 쪽을 새로 받는다 — 방금 저장한 변경이 바로 보여야 한다.
const named = (name: string | null, deleted: boolean) => (name === null ? null : deleted ? `${name}(삭제)` : name);
const nil = <span className="text-erp-muted">-</span>;

const columnsOf = (changeTypes: EnumValue[], listRoles: EnumValue[]): Column<ScheduleHistory>[] => [
  { header: "변경일시", width: "w-[140px]", cell: (h) => formatDateTime(h.changedAt) },
  { header: "변경자", width: "w-[80px]", cell: (h) => h.changedByName ?? nil },
  { header: "구분", width: "w-[60px]", cell: (h) => labelOf(changeTypes, h.changeType) },
  { header: "일정", width: "w-[60px]", cell: (h) => labelOf(listRoles, h.listRole) },
  { header: "상품 리스트", align: "left", cell: (h) => named(h.productListName, h.isProductListDeleted) },
  { header: "기간", width: "w-[210px]", cell: (h) => (h.startDate || h.endDate ? `${h.startDate ?? ""} ~ ${h.endDate ?? ""}` : nil) },
  { header: "일반 가격", width: "w-[120px]", cell: (h) => named(h.generalPriceListName, h.isGeneralPriceListDeleted) ?? STANDARD_PRICE },
  { header: "프로모션", width: "w-[140px]", cell: (h) => named(h.promotionPriceListName, h.isPromotionPriceListDeleted) ?? nil },
];
const ALL = "";

export function ScheduleHistoryButton({ storeId }: { storeId: number }) {
  const getHistories = useAction(getStoreScheduleHistoriesAction, { overlay: false });
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<HistoryPageSize>(FIRST_HISTORY_PAGE_SIZE);
  const [data, setData] = useState<(StoreScheduleHistories & { changeTypes: EnumValue[]; listRoles: EnumValue[] }) | null>(null);
  // 선택칸은 처음 받은 productLists 로 그린다 — 거른 응답에도 실리지만 전체 목록이라 같다
  const [lists, setLists] = useState<StoreScheduleHistories["productLists"]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  // 늦게 온 앞 요청이 새 요청을 덮지 않게 마지막 요청 번호만 받는다(점포 history-dialog 와 같다)
  const requestNumber = useRef(0);

  const load = (next: number, size: HistoryPageSize = pageSize, picked: string = list) => {
    const mine = ++requestNumber.current;
    setFailure(null);
    setPage(next);
    setPageSize(size);
    setList(picked);
    startLoading(async () => {
      const result = await getHistories(storeId, picked === ALL ? null : Number(picked), next, size).catch((error: unknown) => {
        console.error("일정 변경 이력 조회 호출 실패", error);
        return { ok: false as const, message: "이력 조회에 실패했습니다. 잠시 후 다시 시도해 주세요." };
      });
      if (mine !== requestNumber.current) return;
      if (!result.ok) {
        setData(null);
        return setFailure(result.message);
      }
      setData(result);
      setLists(result.productLists);
    });
  };
  const onClose = () => setOpen(false);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
          setData(null);
          load(1, FIRST_HISTORY_PAGE_SIZE, ALL);
        }}
      >
        일정 변경 이력
      </Button>
      <WideDialog
        open={open}
        title="일정 변경 이력"
        onClose={onClose}
        footer={
          <Button variant="off" onClick={onClose}>
            닫기
          </Button>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col gap-[12px]" aria-busy={loading}>
          <HistoryTotalBar total={data?.total ?? null} pageSize={pageSize} disabled={loading} onPageSizeChange={(size) => load(1, size)}>
            <label className="flex items-center gap-[10px]">
              <span className="text-[14px] font-medium whitespace-nowrap text-erp-label">상품 리스트</span>
              <span className="w-[240px]">
                <Select value={list} disabled={loading} onChange={(e) => load(1, pageSize, e.target.value)}>
                  <option value={ALL}>전체</option>
                  {lists.map((l) => (
                    <option key={l.productListId} value={l.productListId}>
                      {named(l.productListName, l.isProductListDeleted)}
                    </option>
                  ))}
                </Select>
              </span>
            </label>
          </HistoryTotalBar>
          {failure && (
            <div className="flex shrink-0 items-center gap-[12px]">
              <div className="min-w-0 flex-1">
                <NoticeBand title={failure} />
              </div>
              <Button variant="off" onClick={() => load(page)} disabled={loading}>
                다시 불러오기
              </Button>
            </div>
          )}
          <HistoryScroll>
            <DataTable
              columns={columnsOf(data?.changeTypes ?? [], data?.listRoles ?? [])}
              rows={data?.items ?? []}
              rowKey={(h) => String(h.productListScheduleHistoryId)}
              empty={loading && !data ? "불러오는 중입니다." : failure ? "이력을 불러오지 못했습니다." : list === ALL ? "등록된 변경 이력이 없습니다." : "이 상품 리스트의 변경 이력이 없습니다."}
            />
          </HistoryScroll>
          {data && data.total > 0 && (
            <div className="shrink-0 pt-[6px]">
              <Pagination page={page} totalPages={Math.max(1, Math.ceil(data.total / pageSize))} onPageChange={(p) => load(p)} />
            </div>
          )}
        </div>
      </WideDialog>
    </>
  );
}
