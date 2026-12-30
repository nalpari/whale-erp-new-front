"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Checkbox, DataTable, GuideNote, SearchField, Select, Tag, useToast, type Column } from "@/components/common";
import { FIELD } from "@/components/common/theme";
import { useCanOpen } from "@/components/site/session-gate";
import type { EnumValue } from "@/lib/enums";
import { useBpPath } from "../products/product-parts";
import {
  amountOf,
  amountText,
  BULK_METHODS,
  bulkAmountOf,
  bulkBlockOf,
  directionParticle,
  hasAnyPrice,
  hasServicePrice,
  isSameCells,
  percentText,
  referencePricesOf,
  remarkOf,
  withBulk,
  type BulkMethod,
  type BulkTarget,
  type GeneralPriceList,
  type PriceCells,
  type PriceRow,
  type SalesService,
} from "./price-model";
import { Nil, updatedText } from "./price-parts";

// 가격 표 - 등록 · 상세가 같이 쓴다. 데모 docs/demo/src/master-price-parts.mjs · 목업 docs/mockup/assets/prices-table.js.
// 저장된 값(rows)과 고친 값(edits - 고친 상품만)을 따로 들고, 화면은 고친 값을 먼저 보인다. 저장 · 되돌리기는 부르는 쪽이 한다.

/** 고친 값을 먼저, 없으면 저장된 값 */
export const cellsOf = (row: PriceRow, edits: Map<number, PriceCells>): PriceCells => edits.get(row.productId) ?? row;

/** 부가서비스 열 - GET /enums/SalesService 의 순서 · 이름 그대로(enum 에 값이 늘면 열도 는다) */
export const serviceColumnsOf = (services: EnumValue[]) => [...services].sort((a, b) => a.order - b.order).map((s) => ({ code: s.value as SalesService, label: s.label }));

const TARGET_ALL = "ALL_SERVICES";

export function PriceTable({
  title,
  headActions,
  rows,
  edits,
  onEdit,
  isPromotion,
  editable,
  detail,
  referenceId,
  onReferenceChange,
  generalLists,
  services,
}: {
  title: string;
  /** 제목 줄 오른쪽 - 상세의 [되돌리기] · [저장] */
  headActions?: ReactNode;
  rows: PriceRow[];
  edits: Map<number, PriceCells>;
  onEdit: (next: Map<number, PriceCells>) => void;
  isPromotion: boolean;
  editable: boolean;
  /** 상세 - 「바뀐 항목」 · 바뀐 칸 표시 · 최종수정 열(일반) */
  detail: boolean;
  /** 프로모션의 기준가격. null = 표준가격 */
  referenceId: number | null;
  onReferenceChange?: (id: number | null) => void;
  generalLists: GeneralPriceList[];
  services: EnumValue[];
}) {
  const toast = useToast();
  const at = useBpPath();
  const canOpenProducts = useCanOpen("/products");
  const serviceColumns = serviceColumnsOf(services);
  const [keyword, setKeyword] = useState("");
  const [showChanged, setShowChanged] = useState(false);
  const [showFilled, setShowFilled] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [target, setTarget] = useState<BulkTarget>("BASE");
  const [method, setMethod] = useState<BulkMethod>("FIXED");
  const [bulkText, setBulkText] = useState("");

  const basisLabel = isPromotion ? "기준가" : "표준가";
  // 기준가는 줄마다 여러 번 찾으므로 Map 으로 둔다 - 상품이 1,000개를 넘는 리스트에서 한 글자 칠 때마다 리스트를 훑지 않게
  const referencePrices = useMemo(() => referencePricesOf(isPromotion ? referenceId : null, generalLists), [isPromotion, referenceId, generalLists]);
  const basis = (row: PriceRow) => referencePrices.get(row.productId) ?? row.standardPriceAmount;
  const reference = generalLists.find((l) => l.priceListId === referenceId);
  const isChanged = (row: PriceRow) => detail && !isSameCells(row, cellsOf(row, edits));
  const needle = keyword.trim().toLowerCase();
  // 둘 다 체크하면 하나라도 맞는 상품(OR) - 둘 다 맞는 것만 보이면 저장된 가격을 비운 상품이 숨는다(2026-12-21 사용자 지정)
  const isPicked = (row: PriceRow) => (!showChanged && !showFilled) || (showChanged && isChanged(row)) || (showFilled && hasAnyPrice(cellsOf(row, edits)));
  const visible = rows.filter(
    (r) =>
      (!needle || r.name.toLowerCase().includes(needle) || r.productCode.toLowerCase().includes(needle)) &&
      isPicked(r),
  );
  const filled = rows.filter((r) => hasAnyPrice(cellsOf(r, edits))).length;
  const withServices = rows.filter((r) => hasServicePrice(cellsOf(r, edits))).length;

  const set = (row: PriceRow, cells: PriceCells) => {
    const next = new Map(edits);
    // 저장된 값으로 돌아오면 고친 목록에서 뺀다 - 바뀐 칸 수 · [저장] 막힘이 맞게
    if (isSameCells(row, cells)) next.delete(row.productId);
    else next.set(row.productId, cells);
    onEdit(next);
  };

  // 일괄 적용 - 체크한 상품(검색으로 숨긴 것 포함)
  const checkedRows = rows.filter((r) => checked.has(r.productId));
  const bulkValue = amountOf(bulkText);
  const first = checkedRows[0];
  const preview = first && typeof bulkValue === "number" ? `예) ${first.name} ${basisLabel} ${amountText(basis(first))}원 → ${amountText(bulkAmountOf(method, bulkValue, basis(first)))}원` : null;
  const handleBulk = () => {
    // 선택한 상품 없이 누르면 값 입력 안내와 같은 토스트로 알린다(2026-12-30 사용자 지정)
    if (!checkedRows.length) return toast("일괄 적용할 상품을 선택해 주세요.");
    if (typeof bulkValue !== "number") return toast(method === "RATE" ? "할인율을 입력해 주세요." : "금액을 입력해 주세요.");
    const block = bulkBlockOf(method, bulkValue, checkedRows.map(basis));
    if (block) return toast(block);
    const next = new Map(edits);
    for (const row of checkedRows) {
      const cells = withBulk(cellsOf(row, next), target, bulkAmountOf(method, bulkValue, basis(row)), serviceColumns.map((c) => c.code));
      if (isSameCells(row, cells)) next.delete(row.productId);
      else next.set(row.productId, cells);
    }
    onEdit(next);
    if (target !== "BASE") setExpanded(true);
    const cells = checkedRows.length * (target === TARGET_ALL ? serviceColumns.length : 1);
    toast(`${checkedRows.length}개 상품 ${cells}칸에 적용했습니다.${method === "RATE" ? " 원 미만은 버렸습니다." : ""} 저장해야 반영됩니다.`);
  };

  const allVisibleChecked = visible.length > 0 && visible.every((r) => checked.has(r.productId));
  const someVisibleChecked = visible.some((r) => checked.has(r.productId));
  const toggleVisible = (on: boolean) => {
    const next = new Set(checked);
    for (const r of visible) if (on) next.add(r.productId);
    else next.delete(r.productId);
    setChecked(next);
  };

  const columns: Column<PriceRow>[] = [
    ...(editable
      ? [
          {
            // 열 이름 자리는 비우고 머리 칸 체크 상자(아래 표 감싸기)가 그 자리에 보인다 - 공통 표의 열 이름은 글자뿐이다. 체크 상자는 th 밖에 겹쳐 그려서 화면 낭독기에는 열 이름이 비어 있다
            header: "",
            width: "w-[52px]",
            cell: (r: PriceRow) => (
              <Checkbox
                label={<span className="sr-only">{r.name} 선택</span>}
                checked={checked.has(r.productId)}
                onChange={(e) => {
                  const next = new Set(checked);
                  if (e.target.checked) next.add(r.productId);
                  else next.delete(r.productId);
                  setChecked(next);
                }}
              />
            ),
          } as Column<PriceRow>,
        ]
      : []),
    {
      header: "상품",
      align: "left",
      width: "w-[240px]",
      cell: (r) => (
        <span className="flex min-w-0 items-baseline gap-[6px]">
          {canOpenProducts ? (
            <Link href={at(`/products/${r.productId}`)} className="truncate text-erp-link hover:underline">
              {r.name}
            </Link>
          ) : (
            <span className="truncate">{r.name}</span>
          )}
          <span className="shrink-0 text-[12px] text-erp-label">{r.productCode}</span>
          {!r.isActive && <span className="shrink-0 text-[12px] text-erp-muted">비활성</span>}
        </span>
      ),
    },
    {
      header: isPromotion ? "기준가격" : "표준가격",
      width: "w-[110px]",
      align: "right",
      cell: (r) => (
        <span className="flex flex-col items-end leading-[1.3] text-erp-label">
          <span>{amountText(basis(r))}원</span>
          {isPromotion && <span className="text-[12px]">{reference && referencePrices.has(r.productId) ? `일반 · ${reference.name}` : "표준가"}</span>}
        </span>
      ),
    },
    {
      header: "적용 가격",
      width: "w-[150px]",
      align: "right",
      cell: (r) => {
        const cells = cellsOf(r, edits);
        return (
          <AmountCell
            label={`${r.name} 적용 가격`}
            value={cells.base}
            changed={detail && cells.base !== r.base}
            editable={editable}
            onChange={(base) => set(r, { ...cells, base })}
          />
        );
      },
    },
    {
      header: "비고",
      width: "w-[150px]",
      cell: (r) => {
        const remark = remarkOf(cellsOf(r, edits).base, basis(r));
        if (!remark) return null;
        return remark.kind === "free" ? <Tag>무료</Tag> : <span className="text-erp-label">{`${basisLabel} 대비 ${percentText(remark.percent)}`}</span>;
      },
    },
    ...(isPromotion && !expanded
      ? [
          {
            header: "부가서비스별 가격",
            width: "w-[300px]",
            align: "left",
            cell: (r: PriceRow) => {
              const cells = cellsOf(r, edits);
              const chips = serviceColumns.filter((s) => cells.services[s.code] !== undefined);
              if (!chips.length) return null;
              return (
                <span className="flex min-w-0 flex-wrap gap-[6px] text-[14px] font-medium text-erp-sub">
                  {chips.map((s) => (
                    <span key={s.code} className={`rounded-[2px] border px-[6px] py-px whitespace-nowrap ${detail && cells.services[s.code] !== r.services[s.code] ? "border-erp-on bg-erp-on-bg" : "border-erp-thead-line bg-erp-thead-bg"}`}>
                      {s.label} {cells.services[s.code] === 0 ? "무료" : amountText(cells.services[s.code])}
                    </span>
                  ))}
                </span>
              );
            },
          } as Column<PriceRow>,
        ]
      : []),
    ...(isPromotion && expanded
      ? serviceColumns.map(
          (s, i): Column<PriceRow> => ({
            header: s.label,
            width: "w-[124px]",
            align: "right",
            divider: i === 0,
            cell: (r) => {
              const cells = cellsOf(r, edits);
              return (
                <AmountCell
                  label={`${r.name} ${s.label} 가격`}
                  value={cells.services[s.code] ?? null}
                  changed={detail && cells.services[s.code] !== r.services[s.code]}
                  editable={editable}
                  onChange={(v) => {
                    const services = { ...cells.services };
                    if (v === null) delete services[s.code];
                    else services[s.code] = v;
                    set(r, { ...cells, services });
                  }}
                />
              );
            },
          }),
        )
      : []),
    ...(detail && !isPromotion ? [{ header: "최종수정", width: "w-[200px]", cell: (r: PriceRow) => updatedText(r.updatedAt, r.updatedByName) ?? <Nil /> } as Column<PriceRow>] : []),
  ];

  const generalWord = generalLists.length ? "일반 가격(없으면 표준가격)" : "표준가격";

  return (
    <section className="flex min-w-0 flex-col gap-[12px]">
      <div className="flex items-center gap-[10px]">
        <h3 className="flex-1 text-[18px] font-semibold text-erp-ink">{title}</h3>
        <span className="text-[14px] text-erp-label">
          가격 입력한 상품 <b className="font-semibold text-erp-ink">{filled.toLocaleString("ko-KR")}</b> / {rows.length.toLocaleString("ko-KR")}개
        </span>
        {headActions}
      </div>

      <div className="flex flex-wrap items-center gap-[10px]">
        <div className="w-[240px]">
          <SearchField placeholder="상품명 · 상품 코드로 찾기" aria-label="상품 찾기" onValueChange={setKeyword} onSearch={setKeyword} onClear={() => setKeyword("")} />
        </div>
        {isPromotion && (
          <div className="w-[200px]">
            <Select
              aria-label="기준가격"
              value={referenceId ?? ""}
              disabled={!editable || !onReferenceChange}
              onChange={(e) => {
                const id = Number(e.target.value) || null;
                onReferenceChange?.(id);
                const name = generalLists.find((l) => l.priceListId === id)?.name;
                const label = name ? `일반 가격 「${name}」` : "표준가격";
                toast(`기준가격을 ${label}${directionParticle(label)} 바꿨습니다. 일괄 적용과 대비 %가 이 값으로 셈합니다.${detail ? " 저장해야 반영됩니다." : ""}`);
              }}
            >
              <option value="">표준가격</option>
              {referenceId !== null && !reference && <option value={referenceId}>(쓸 수 없는 일반 가격 리스트)</option>}
              {generalLists.map((l) => (
                <option key={l.priceListId} value={l.priceListId}>
                  일반 가격 · {l.name}
                </option>
              ))}
            </Select>
          </div>
        )}
        {detail && editable && (
          <>
            <Checkbox label="바뀐 항목" checked={showChanged} onChange={(e) => setShowChanged(e.target.checked)} />
            <Checkbox label="입력 항목" checked={showFilled} onChange={(e) => setShowFilled(e.target.checked)} />
          </>
        )}
        {isPromotion && (
          <Button variant="outline" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            {expanded ? "부가서비스별 가격 접기" : `부가서비스별 가격 펼치기${withServices ? ` · ${withServices}개 상품` : ""}`}
          </Button>
        )}
        <span className="ml-auto text-[14px] text-erp-label">
          상품 {rows.length.toLocaleString("ko-KR")}개{visible.length !== rows.length && ` 중 ${visible.length.toLocaleString("ko-KR")}개`}
        </span>
      </div>

      {editable && (
        <GuideNote>
          {isPromotion ? `적용 가격을 비우면 ${generalWord}으로 팝니다. 부가서비스별 가격을 비우면 적용 가격과 같습니다.` : "적용 가격을 비우면 표준가격으로 팝니다."}
        </GuideNote>
      )}

      {editable && rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-[6px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[12px] py-[8px] text-[14px]">
          <span className={checkedRows.length ? "font-medium" : "text-erp-label"}>{checkedRows.length ? `${checkedRows.length.toLocaleString("ko-KR")}개 상품 선택` : "선택한 상품 없음"}</span>
          <div className="w-[150px]">
            <Select aria-label="일괄 적용 대상" value={target} onChange={(e) => setTarget(e.target.value as BulkTarget)}>
              <option value="BASE">적용 가격</option>
              {isPromotion &&
                serviceColumns.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              {isPromotion && <option value={TARGET_ALL}>부가서비스 모두</option>}
            </Select>
          </div>
          <span>에</span>
          <div className="w-[120px]">
            <Select aria-label="일괄 적용 방법" value={method} onChange={(e) => setMethod(e.target.value as BulkMethod)}>
              {BULK_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-[110px]">
            <input
              inputMode="numeric"
              aria-label="일괄 적용 값"
              placeholder={method === "RATE" ? "%" : "원"}
              value={bulkText}
              onChange={(e) => {
                if (amountOf(e.target.value) !== undefined) setBulkText(e.target.value.replace(/,/g, "").trim());
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleBulk();
              }}
              className={`${FIELD} pr-[10px] text-right`}
            />
          </div>
          <Button onClick={handleBulk}>적용</Button>
          {preview && <span className="text-[13px] text-erp-label">{preview}</span>}
          {checkedRows.length > 0 && (
            <button type="button" className="ml-auto text-[13px] text-erp-link hover:underline" onClick={() => setChecked(new Set())}>
              선택 해제
            </button>
          )}
        </div>
      )}

      <div className="relative">
        {/* 보이는 상품 모두 선택 - 선택 열 머리 칸 위에 겹쳐 둔다(목업 · 데모와 같은 자리).
            일부만 선택이면 중간 표시이고 누르면 모두 선택한다. 보이는 상품이 없으면 막는다(2026-12-23 사용자 지정, 전엔 표 위 줄).
            가로는 줄 체크 상자와 같은 시작선 - 줄 칸은 왼쪽 여백 10px 에서 시작하고(td 는 text-center 지만 Checkbox 의 label 이 flex 라 왼쪽에서 시작한다) 열 폭도 표 폭에 따라 늘어난다. 0.5px 은 겹친 표 테두리 반 칸.
            탭 순서 · 화면 낭독 순서가 표보다 먼저이게 표 앞에 두고 z-[1] 로 표 위에 그린다.
            막혔을 때는 공통 Checkbox 에 막힘 모양이 없어 감싸는 칸에서 40% 흐림 · 금지 커서로 보인다(DESIGN.md 막힌 버튼 40%) */}
        {editable && (
          <span className={`absolute top-0 left-[0.5px] z-[1] flex h-[42px] items-center pl-[10px] ${visible.length === 0 ? "cursor-not-allowed opacity-40" : ""}`}>
            <Checkbox
              label=""
              aria-label="보이는 상품 모두 선택"
              checked={allVisibleChecked}
              indeterminate={!allVisibleChecked && someVisibleChecked}
              disabled={visible.length === 0}
              onChange={(e) => toggleVisible(e.target.checked)}
            />
          </span>
        )}
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={(r) => r.productId}
          empty={rows.length ? "조건에 맞는 상품이 없습니다." : "상품 리스트에 담긴 상품이 없습니다."}
          minWidth={expanded ? "min-w-[1240px]" : undefined}
        />
      </div>
    </section>
  );
}

/**
 * 가격 한 칸 - 고칠 수 있으면 오른쪽 정렬 입력칸(콤마), 아니면 글자. 바뀐 칸은 파랑 테두리 · 옅은 파랑 바탕.
 * 콤마를 다시 붙이면 브라우저가 커서를 끝으로 보내므로, 친 자리 앞의 숫자 개수를 세어 두었다가 다시 그린 직후(useLayoutEffect) 같은 숫자 뒤로 커서를 되돌린다.
 * 다음 프레임에 되돌리면 빠르게 이어 친 글자가 그 사이 끝에 붙었다.
 * onFocus 에서 값을 바꾸지 않는다(콤마를 떼면 Tab 으로 들어올 때의 전체 선택이 풀려 바로 고쳐 칠 수 없었다).
 */
function AmountCell({ label, value, changed, editable, onChange }: { label: string; value: number | null; changed: boolean; editable: boolean; onChange: (value: number | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (caretDigits.current === null || !el || document.activeElement !== el) return;
    let pos = 0;
    for (let seen = 0; pos < el.value.length && seen < caretDigits.current; pos++) if (/\d/.test(el.value[pos])) seen++;
    caretDigits.current = null;
    el.setSelectionRange(pos, pos);
  });
  if (!editable) return value === null ? <Nil /> : <span>{amountText(value)}원</span>;
  return (
    <input
      ref={ref}
      inputMode="numeric"
      aria-label={label}
      value={amountText(value)}
      onChange={(e) => {
        const el = e.target;
        const next = amountOf(el.value);
        if (next === undefined) return;
        caretDigits.current = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, "").length;
        onChange(next);
      }}
      className={`${FIELD} pr-[10px] text-right ${changed ? "border-erp-on! bg-erp-on-bg!" : ""}`}
    />
  );
}
