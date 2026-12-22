"use client";

import { useEffect, useState } from "react";
import { Button, Checkbox, DataTable, FailedBand, Pagination, SearchField, Select, Tag, type Column } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import { bff, isSessionExpired } from "@/lib/bff";
import { labelOf, type EnumValue } from "@/lib/enums";
import type { ProductItem, ProductPage, ProductType } from "@/lib/products";
import { ActiveBadge, NameWithCode, won } from "../../product-parts";

// 상품 일괄 검색 팝업 - 상품 리스트 상세 「담은 상품」의 [전체검색]. 데모 docs/demo/src/pages/master/product-lists-detail.mjs(2026-12-22 사용자 지정).
// 단위 상품 전체를 찾아(상품명 · 상품 코드 · 유형) 체크해 한 번에 추가한다. 한 쪽 건수는 다른 목록처럼 50 · 100(GET /products 와 같다).
// 보는 영역은 10줄 높이(열 이름 줄 42 + 46 × 10)로 두고 그 안에서 스크롤한다. 체크는 쪽 · 찾기를 바꿔도 유지한다.
// 이미 포함된 상품은 「추가됨」 꼬리표에 체크를 막는다(GET /products 의 productListId → isInProductList). 쪽 단위 모두 선택은 표 위 줄의 체크 상자다(공통 표의 열 이름은 글자뿐이다).
// 「추가하지 않은 상품만」은 api 가 거른다(excludeInProductList) - 쪽 · 건수가 맞는다.

const PAGE_SIZES = [50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

type Found = { search: string; items: ProductItem[]; total: number; failed: boolean };

export function ProductBulkDialog({
  open,
  productListId,
  types,
  busy,
  onClose,
  onAdd,
}: {
  open: boolean;
  productListId: number;
  types: EnumValue[];
  busy: boolean;
  onClose: () => void;
  /** 고른 상품(고른 순서)을 넣는다. 성공하면 null(팝업을 닫는다), 실패하면 팝업 위 띠에 보일 사유 */
  onAdd: (products: ProductItem[]) => Promise<string | null>;
}) {
  const [keyword, setKeyword] = useState("");
  const [type, setType] = useState<ProductType | "">("");
  const [onlyNew, setOnlyNew] = useState(false);
  const [pageSize, setPageSize] = useState<PageSize>(50);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Map<number, ProductItem>>(new Map());
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState("");

  const search = new URLSearchParams({ productListId: String(productListId), page: String(page), pageSize: String(pageSize) });
  if (onlyNew) search.set("excludeInProductList", "true");
  if (type) search.set("productType", type);
  const word = keywordOf(keyword);
  if (word) search.set("keyword", word);
  const key = search.toString();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timer = setTimeout(() => {
      bff<ProductPage>(`/products?${key}`).then(
        (result) => alive && setFound({ search: key, items: result.items, total: result.total, failed: false }),
        (error: unknown) => {
          // 만료는 bff 가 「로그인 만료」 팝업을 띄웠다
          if (!alive || isSessionExpired(error)) return;
          console.error("상품 일괄 검색 실패", key, error);
          setFound({ search: key, items: [], total: 0, failed: true });
        },
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, key]);

  const loading = found?.search !== key;
  const loadFailed = !loading && !!found?.failed;
  const items = loading ? [] : (found?.items ?? []);
  const total = found?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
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

  const handleAdd = async () => {
    setFailed("");
    const failure = await onAdd([...picked.values()]);
    if (failure) setFailed(failure);
  };

  const columns: Column<ProductItem>[] = [
    {
      // 공통 표의 열 이름은 글자뿐이라 쪽 단위 모두 선택은 표 위 줄에 둔다(가격 리스트 상세 「보이는 상품 모두 선택」과 같다)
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
      onClose={onClose}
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
          <Button disabled={!picked.size || busy} onClick={() => void handleAdd()}>
            {busy ? "추가 중" : picked.size ? `${picked.size.toLocaleString("ko-KR")}개 추가` : "추가"}
          </Button>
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
        <span className="ml-[6px]">
          <Checkbox
            label="이 쪽 상품 모두 선택"
            checked={pickable.length > 0 && pickedHere === pickable.length}
            indeterminate={pickedHere > 0 && pickedHere < pickable.length}
            disabled={!pickable.length || busy}
            onChange={(e) => toggle(pickable, e.target.checked)}
          />
        </span>
        <span className="ml-auto text-[14px] text-erp-label">{loading ? "찾는 중" : `총 ${total.toLocaleString("ko-KR")}개`}</span>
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
      <div key={key} className="flex h-[504px] shrink-0 flex-col">
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(p) => p.productId}
          scroll
          fillEmpty
          empty={loading ? "찾는 중입니다." : loadFailed ? "상품을 불러오지 못했습니다. 다시 시도해 주세요." : word || type || onlyNew ? "조건에 맞는 상품이 없습니다." : "등록된 상품이 없습니다."}
        />
      </div>
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </WideDialog>
  );
}
