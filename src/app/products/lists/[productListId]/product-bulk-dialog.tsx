"use client";

import { useEffect, useState } from "react";
import { Blocked, Button, Checkbox, DataTable, FailedBand, Pagination, RowButton, SearchField, Select, Tag, type Column } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { bff, isSessionExpired } from "@/lib/bff";
import { labelOf, type EnumValue } from "@/lib/enums";
import type { ProductItem, ProductPage, ProductType } from "@/lib/products";
import { ActiveBadge, NameWithCode, won } from "../../product-parts";
import { BULK_MAX } from "../product-list-limits";

// 상품 일괄 검색 팝업 - 상품 리스트 상세 「담은 상품」의 [전체검색]. 데모 docs/demo/src/pages/master/product-lists-detail.mjs(2026-12-22 사용자 지정).
// 단위 상품 전체를 찾아(상품명 · 상품 코드 · 유형) 체크해 한 번에 추가한다. 한 쪽 건수는 다른 목록처럼 50 · 100(GET /products 와 같다).
// 보는 영역은 10줄 높이(열 이름 줄 42 + 46 × 10)로 두고 그 안에서 스크롤한다. 체크는 쪽 · 찾기를 바꿔도 유지한다.
// 이미 포함된 상품은 「추가됨」 꼬리표에 체크를 막는다(GET /products 의 productListId → isInProductList). 쪽 단위 모두 선택은 선택 열 머리 칸의 체크 상자다 - 누르면 이 쪽에서 선택할 수 있는 상품을 모두 선택 · 해제한다.
// 「추가하지 않은 상품만」은 api 가 거른다(excludeInProductList) - 쪽 · 건수가 맞는다. 한 번에 500개까지 - 넘으면 [추가]를 막고 이유를 말풍선으로 보인다.
// 추가가 실패해 상세를 다시 받으면(refreshKey) 목록도 다시 받는다. 없는 상품이 섞인 404 면 선택을 비운다 - 그대로 두면 다시 눌러도 같은 실패다.

const PAGE_SIZES = [50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

type Found = { search: string; items: ProductItem[]; total: number; failed: boolean };

/** [N개 추가]의 결과 - 닫기는 부모가 한다. failed 만 팝업 위 띠에 사유를 보인다(만료 · 처리 중은 ignored - 띠 없음) */
export type BulkAddOutcome = { kind: "added" } | { kind: "ignored" } | { kind: "failed"; message: string; status?: number };

export function ProductBulkDialog({
  open,
  productListId,
  refreshKey,
  types,
  busy,
  onClose,
  onAdd,
}: {
  open: boolean;
  productListId: number;
  /** 상세의 updatedAt · 건수 - 바뀌면 같은 조건이어도 다시 받는다(추가 실패 뒤 상세를 다시 받았을 때) */
  refreshKey: string;
  types: EnumValue[];
  busy: boolean;
  onClose: () => void;
  /** 선택한 상품 id(선택한 순서)를 넣는다 */
  onAdd: (productIds: number[]) => Promise<BulkAddOutcome>;
}) {
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState<ProductType | "">("");
  // 열 때 「추가하지 않은 상품만」을 체크한 채 시작한다(2026-12-30 사용자 지정) - 열 때마다 key 로 새로 그린다
  const [onlyNew, setOnlyNew] = useState(true);
  const [pageSize, setPageSize] = useState<PageSize>(50);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Map<number, ProductItem>>(new Map());
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState("");
  // [다시 불러오기] - 같은 조건이면 key 가 같아 다시 받지 않으므로 횟수를 key 에 더한다
  const [retry, setRetry] = useState(0);

  const search = new URLSearchParams({ productListId: String(productListId), page: String(page), pageSize: String(pageSize) });
  if (onlyNew) search.set("excludeInProductList", "true");
  if (type) search.set("productType", type);
  const word = keywordOf(keyword);
  if (word) search.set("keyword", word);
  const query = search.toString();
  const key = `${query}#${refreshKey}#${retry}`;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timer = setTimeout(() => {
      bff<ProductPage>(`/products?${query}`).then(
        (result) => alive && setFound({ search: key, items: result.items, total: result.total, failed: false }),
        (error: unknown) => {
          // 만료는 bff 가 「로그인 만료」 팝업을 띄웠다
          if (!alive || isSessionExpired(error)) return;
          console.error("상품 일괄 검색 실패", query, error);
          setFound({ search: key, items: [], total: 0, failed: true });
        },
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, key, query]);

  const loading = found?.search !== key;
  const loadFailed = !loading && !!found?.failed;
  const items = loading ? [] : (found?.items ?? []);
  const total = found?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // 다시 받아 건수가 줄었으면(추가 실패 뒤 상세를 다시 받았을 때) 마지막 쪽으로 - 빈 쪽을 「조건에 맞는 상품이 없습니다」로 보이지 않게
  if (!loading && !loadFailed && page > totalPages) setPage(totalPages);
  const isIncluded = (p: ProductItem) => p.isInProductList === true;
  const pickable = items.filter((p) => !isIncluded(p));
  const pickedHere = pickable.filter((p) => picked.has(p.productId)).length;

  const toggle = (rows: ProductItem[], on: boolean) => {
    setPicked((prev) => {
      const next = new Map(prev);
      rows.forEach((p) => (on ? next.set(p.productId, p) : next.delete(p.productId)));
      return next;
    });
    setFailed("");
  };
  // 찾기 조건이 바뀌면 첫 쪽부터
  const refilter = (change: () => void) => {
    change();
    setPage(1);
  };

  const over = picked.size > BULK_MAX;
  const handleAdd = async () => {
    setFailed("");
    const outcome = await onAdd([...picked.keys()]);
    if (outcome.kind !== "failed") return;
    // 없는 상품이 섞였다 - 선택을 비우고 목록을 다시 받는다. 리스트는 그대로라(updatedAt · 건수) refreshKey 로는 다시 받지 않는다
    if (outcome.status === 404) {
      setPicked(new Map());
      setRetry((n) => n + 1);
      setFailed(`${outcome.message.replace(/\.?$/, ".")} 선택을 해제했습니다. 목록에서 다시 선택해 주세요.`);
    } else setFailed(outcome.message);
  };

  const columns: Column<ProductItem>[] = [
    {
      // 머리 칸은 비워 두고 쪽 모두 선택 체크 상자를 그 자리에 겹친다(아래 보는 영역)
      header: "",
      srHeader: "선택",
      width: "w-[52px]",
      cell: (p) => {
        const included = isIncluded(p);
        return (
          <Checkbox
            label=""
            aria-label={`${p.name} 선택`}
            checked={!included && picked.has(p.productId)}
            disabled={included || busy}
            onChange={(e) => toggle([p], e.target.checked)}
          />
        );
      },
    },
    {
      header: "상품",
      align: "left",
      cell: (p) => (
        <span className="flex min-w-0 items-center gap-[8px]">
          <NameWithCode name={p.name} code={p.productCode} />
          {isIncluded(p) && (
            <span className="shrink-0">
              <Tag>추가됨</Tag>
            </span>
          )}
        </span>
      ),
    },
    { header: "유형", width: "w-[90px]", cell: (p) => labelOf(types, p.productType) },
    { header: "표준가격", width: "w-[120px]", align: "right", cell: (p) => won(p.standardPriceAmount) },
    { header: "상태", width: "w-[80px]", cell: (p) => <ActiveBadge isActive={p.isActive} /> },
  ];

  return (
    <WideDialog
      open={open}
      title="상품 일괄 검색"
      // 추가하는 동안은 Esc 로도 닫지 않는다 - 닫히면 실패 사유를 볼 곳이 없다
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <span className="mr-auto flex items-center gap-[10px] text-[14px] text-erp-label">
            <span>
              선택한 상품 <b className="font-semibold text-erp-ink">{picked.size.toLocaleString("ko-KR")}</b>개
            </span>
            <button
              type="button"
              disabled={!picked.size || busy}
              onClick={() => toggle([...picked.values()], false)}
              className="text-[13px] text-erp-link underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              선택 해제
            </button>
          </span>
          <Button variant="off" disabled={busy} onClick={onClose}>
            취소
          </Button>
          <Blocked reason={over ? `한 번에 ${BULK_MAX}개까지 추가할 수 있습니다. 선택을 ${(picked.size - BULK_MAX).toLocaleString("ko-KR")}개 줄여 주세요.` : undefined}>
            <Button disabled={!picked.size || busy || over} onClick={() => void handleAdd()}>
              {busy ? "추가 중" : picked.size ? `${picked.size.toLocaleString("ko-KR")}개 추가` : "추가"}
            </Button>
          </Blocked>
        </>
      }
    >
      {failed && <FailedBand message={failed} />}
      <div className="flex items-center gap-[6px]">
        <div className="w-[300px]">
          <SearchField
            aria-label="추가할 상품 찾기"
            placeholder="상품명 또는 상품 코드로 찾기"
            maxLength={KEYWORD_MAX}
            value={keyword}
            onValueChange={(v) => refilter(() => setKeyword(v))}
          />
        </div>
        <div className="w-[140px]">
          <Select aria-label="상품 유형" value={type} onChange={(e) => refilter(() => setType(e.target.value as ProductType | ""))}>
            <option value="">전체 유형</option>
            {types.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
        <span className="ml-[6px]">
          <Checkbox label="추가하지 않은 상품만" checked={onlyNew} onChange={(e) => refilter(() => setOnlyNew(e.target.checked))} />
        </span>
        <span className="ml-auto text-[14px] text-erp-label">{loading ? "찾는 중" : loadFailed ? "-" : `총 ${total.toLocaleString("ko-KR")}개`}</span>
        <div className="w-[80px] shrink-0">
          <Select aria-label="페이지당 건수" value={pageSize} onChange={(e) => refilter(() => setPageSize(Number(e.target.value) as PageSize))}>
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {/* 보는 영역 - 열 이름 줄 42 + 10줄(46 × 10) + 위아래 선 */}
      <div key={key} className="relative flex h-[504px] shrink-0 flex-col">
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(p) => p.productId}
          scroll
          fillEmpty
          empty={
            loading ? (
              "찾는 중입니다."
            ) : loadFailed ? (
              <LoadFailed text="상품을 불러오지 못했습니다." onRetry={() => setRetry((n) => n + 1)} />
            ) : word || type ? (
              "조건에 맞는 상품이 없습니다."
            ) : onlyNew ? (
              // 「추가하지 않은 상품만」으로 열어(기본) 0건이면 - 단위 상품이 모두 이 리스트에 있거나 등록된 상품이 없다
              "이 상품 리스트에 추가하지 않은 상품이 없습니다."
            ) : (
              "등록된 상품이 없습니다."
            )
          }
        />
        {/* 쪽 모두 선택 - 선택 열 머리 칸 위에 겹쳐 둔다(데모 · 목업과 같은 자리). 고정 머리 표의 머리 줄은 화면 읽기 · 키보드에서 숨긴 표라
            그 안에 두면 누를 수 없어, 머리 줄 밖의 체크 상자를 그 칸 자리에 띄운다(가로 가운데는 줄 체크 상자와 같은 선). 공통 표의 열 이름은 글자뿐이다 */}
        <span className="absolute top-[1px] left-[1px] flex h-[42px] w-[40px] items-center justify-center">
          <Checkbox
            label=""
            aria-label="이 쪽 상품 모두 선택"
            checked={pickable.length > 0 && pickedHere === pickable.length}
            indeterminate={pickedHere > 0 && pickedHere < pickable.length}
            disabled={!pickable.length || busy}
            onChange={(e) => toggle(pickable, e.target.checked)}
          />
        </span>
      </div>
      {/* 받는 동안은 쪽 이동을 막는다 - 옛 건수로 센 쪽 번호를 누르면 없는 쪽을 받는다 */}
      <div inert={loading} aria-busy={loading}>
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </WideDialog>
  );
}

/** 불러오기 실패 - 문구와 [다시 불러오기](상세 담은 상품 표도 같이 쓴다) */
export function LoadFailed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <span className="flex flex-col items-center gap-[10px]">
      {text}
      <RowButton onClick={onRetry}>다시 불러오기</RowButton>
    </span>
  );
}
