"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Button, DataTable, GuideNote, NoticeBand, Pagination, SearchField, SummaryStrip, Tag, useAction, type Column } from "@/components/common";
import { HistoryTotalBar, WideDialog } from "@/components/site/wide-dialog";
import type { ActionResult } from "@/lib/api";
import { labelOf, type EnumValue } from "@/lib/enums";
import { FIRST_HISTORY_PAGE_SIZE, type HistoryPageSize } from "@/lib/history-paging";
import type { ScheduleProductRow, ScheduleProducts } from "@/lib/store-products";
import { NameWithCode, Nil, won } from "../products/product-parts";
import { getScheduleProductsAction } from "./actions";
import { promotionDays } from "./apply-cal";
import { STANDARD_PRICE } from "./apply-model";
import { searchRows } from "./product-rows-model";

// [상품 보기] 팝업(2026-12-29 사용자 결정, 정책 PL-5) — 저장된 일정 줄 하나에 적용되는 상품과 적용 가격 · 프로모션 가격. 보기 전용이라 가맹 역할 · 폐점 점포에서도 연다.
// 프로모션 가격은 일정과 프로모션 기간이 겹치는 날에만 적용된다 — 프로모션 기간은 요약 띠에 표시하고, 하루도 겹치지 않으면 「-」와 이유를 표시한다. 금액은 가격 리스트의 현재 금액이다.
type Loaded = ScheduleProducts & { services: EnumValue[]; listRoles: EnumValue[] };

const named = (name: string, deleted: boolean) => (deleted ? `${name}(삭제)` : name);
const price = (amount: number) => (amount === 0 ? "무료" : won(amount));
const sub = "block truncate text-[12px] text-erp-label";

const columnsOf = (data: Loaded | null, isPromotionOn: boolean): Column<ScheduleProductRow>[] => [
  {
    header: "상품",
    align: "left",
    cell: (r) => (
      <span className="flex min-w-0 items-center gap-[6px]">
        <NameWithCode name={r.name} code={r.productCode} />
        {/* 삭제된 리스트의 노출은 지금 기준이라 늘 안 보임이다 - 표시하지 않는다(2026-12-30 api) */}
        {r.visibility === "HIDDEN" && !data?.isProductListDeleted && <Tag>안 보임</Tag>}
      </span>
    ),
  },
  { header: "분류", width: "w-[240px]", align: "left", cell: (r) => (r.categoryPaths.length ? r.categoryPaths.join(", ") : <Nil />) },
  {
    header: "적용 가격",
    width: "w-[200px]",
    align: "right",
    cell: (r) => (
      <>
        {price(r.priceAmount)}
        <span className={sub}>{r.priceSource === "GENERAL" ? `일반 가격 · ${data?.generalPriceListName ?? ""}` : "표준가격"}</span>
      </>
    ),
  },
  {
    header: "프로모션 가격",
    width: "w-[200px]",
    align: "right",
    cell: (r) =>
      !isPromotionOn || (r.promotionAmount === null && r.promotionServicePrices.length === 0) ? (
        <Nil />
      ) : (
        // 채널별 가격이 여럿이면 줄이 표 선에 붙지 않게 위아래 여백을 준다
        <span className="block py-[6px]">
          {r.promotionAmount !== null && price(r.promotionAmount)}
          {/* 채널별 가격은 그 채널에서 기본 프로모션 가격보다 먼저 적용된다 */}
          {r.promotionServicePrices.map((s) => (
            <span key={s.serviceCode} className={sub}>
              {labelOf(data?.services ?? [], s.serviceCode)} {price(s.priceAmount)}
            </span>
          ))}
        </span>
      ),
  },
];

export function ScheduleProductsDialog({ storeId, scheduleId, today, onClose }: { storeId: number; /** null 이면 오늘의 기본 줄(기본 줄이 없는 옛 데이터) */ scheduleId: number | null; today: string; onClose: () => void }) {
  const getProducts = useAction(getScheduleProductsAction, { overlay: false });
  const [result, setResult] = useState<ActionResult<Loaded> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [keyword, setKeyword] = useState("");
  // 상품은 한 번에 모두 받으므로 쪽은 화면에서 나눈다 — 검색어나 한 쪽 건수를 바꾸면 첫 쪽부터
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<HistoryPageSize>(FIRST_HISTORY_PAGE_SIZE);
  const search = (next: string) => {
    setKeyword(next);
    setPage(1);
  };
  // 열린 채 화면에서 제거되면 브라우저가 포커스를 되돌리지 않는다 — 제거되기 전에 닫아 눌렀던 [상품 보기]로 돌려보낸다
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = body.current?.closest("dialog");
    return () => dialog?.close();
  }, []);
  const load = useEffectEvent(() =>
    getProducts(storeId, scheduleId)
      .catch((error: unknown) => {
        console.error("일정 상품 조회 호출 실패", error);
        return { ok: false as const, message: "상품 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.", messages: [] };
      }),
  );
  useEffect(() => {
    let isCurrent = true;
    void load().then((next) => isCurrent && setResult(next));
    return () => {
      isCurrent = false;
    };
  }, [storeId, scheduleId, attempt]);

  const data = result?.ok ? result : null;
  const promotion = data?.promotion ?? null;
  const days = data && promotion ? promotionDays(data, promotion, data.listRole === "DEFAULT", today) : null;
  const rows = data ? searchRows(data.items, keyword) : [];
  return (
    <WideDialog
      open
      title="상품 보기"
      onClose={onClose}
      footer={
        <Button variant="off" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div ref={body} className="flex max-h-[650px] min-h-0 flex-1 flex-col gap-[12px]" aria-busy={!result}>
        {data && (
          <SummaryStrip
            cells={[
              { label: "상품 리스트", value: named(data.productListName, data.isProductListDeleted) },
              { label: labelOf(data.listRoles, data.listRole), value: data.startDate || data.endDate ? `${data.startDate ?? ""} ~ ${data.endDate ?? ""}` : "기간 일정이 없는 날" },
              { label: "일반 가격", value: data.generalPriceListName === null ? STANDARD_PRICE : named(data.generalPriceListName, data.isGeneralPriceListDeleted) },
              { label: "프로모션", value: promotion ? `${named(promotion.name, promotion.isDeleted)} (${promotion.startDate} ~ ${promotion.endDate})` : "없음" },
            ]}
          />
        )}
        {promotion && !days && <GuideNote>프로모션 기간이 이 일정과 겹치지 않아 프로모션 가격이 적용되지 않습니다.</GuideNote>}
        {data?.endDate && data.endDate < today && <GuideNote>종료된 일정입니다. 금액은 가격 리스트의 현재 금액이라 판매 당시 금액과 다를 수 있습니다.</GuideNote>}
        {result && !result.ok && (
          <div className="flex shrink-0 items-center gap-[12px]">
            <div className="min-w-0 flex-1">
              <NoticeBand title={result.message} />
            </div>
            <Button
              variant="off"
              onClick={() => {
                setResult(null);
                setAttempt(attempt + 1);
              }}
            >
              다시 불러오기
            </Button>
          </div>
        )}
        <HistoryTotalBar
          total={data ? rows.length : null}
          pageSize={pageSize}
          disabled={!data}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        >
          <div className="w-[260px]">
            <SearchField value={keyword} onValueChange={search} placeholder="상품명 · 상품 코드" aria-label="상품 찾기" onClear={() => search("")} />
          </div>
        </HistoryTotalBar>
        {/* 선과 스크롤바가 모두 표 틀 안에 표시되는 고정 머리 표(목록 화면과 같다) — fillEmpty 라야 스크롤 중에도 아래 선이 보인다 */}
        <DataTable
          key={`${pageSize}-${page}`} // 쪽 · 한 쪽 건수를 바꾸면 스크롤을 맨 위로
          scroll
          fillEmpty
          columns={columnsOf(data, !!days)}
          rows={rows.slice((page - 1) * pageSize, page * pageSize)}
          rowKey={(r) => String(r.productId)}
          empty={!result ? "불러오는 중입니다." : !data ? "상품을 불러오지 못했습니다." : data.items.length ? "조건에 맞는 상품이 없습니다." : "등록된 상품이 없습니다."}
        />
        {data && (
          <div className="shrink-0">
            <Pagination page={page} totalPages={Math.max(1, Math.ceil(rows.length / pageSize))} onPageChange={setPage} />
          </div>
        )}
      </div>
    </WideDialog>
  );
}
