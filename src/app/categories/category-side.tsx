"use client";

import { useState, type ReactNode } from "react";
import { Button, DataTable, DetailTable, FieldMessage, RowButton, Tag, TextField, type Column } from "@/components/common";
import type { CategoryPoolProduct, CategoryTree } from "@/lib/categories";
import { ActiveBadge, NameWithCode, Nil, useBpPath } from "../products/product-parts";
import { SearchCombo } from "../products/search-combo";
import { categoryNamesByProduct, inRegisteredOrder, moveNextTo, moveStep, NAME_MAX, productCountOf, type CategoryNode } from "./category-model";
import { UseToggle } from "./category-parts";
import { useReorder } from "./use-reorder";

/** 상품 찾기에서 한 번에 보이는 수 - 상품이 많으면 더 쳐서 좁힌다 */
const FIND_MAX = 50;

export interface NameAndUse {
  name: string;
  isActive: boolean;
}

/**
 * 이름 · 사용 여부를 고치는 값(분류 설정 · 리스트 정보). 저장된 값이 바뀌면(내 저장 · 다른 관리자) 새 값으로 다시 시작한다 -
 * 옛 값을 든 채 새 updatedAt 으로 저장하면 다른 관리자가 고친 것을 모르고 덮어쓴다. 순서 · 배정만 바뀌면 쓰던 값을 지킨다.
 * 내가 보낸 값이 저장된 것이면, 저장을 기다리는 동안 이어서 고친 것을 남긴다.
 */
export function useNameAndUse(saved: NameAndUse, emptyMessage: string) {
  const [base, setBase] = useState(saved);
  const [value, setValue] = useState(saved);
  const [sent, setSent] = useState<NameAndUse | null>(null);
  const [error, setError] = useState("");
  if (base.name !== saved.name || base.isActive !== saved.isActive) {
    const isMine = sent?.name === saved.name && sent.isActive === saved.isActive;
    const isEdited = value.name.trim() !== saved.name || value.isActive !== saved.isActive;
    setBase(saved);
    setSent(null);
    if (!isMine || !isEdited) {
      setValue(saved);
      setError("");
    }
  }
  return {
    value,
    error,
    setError,
    change: (next: Partial<NameAndUse>) => {
      setValue((prev) => ({ ...prev, ...next }));
      if (next.name !== undefined) setError("");
    },
    /** 보낼 값. 이름이 비었으면 문구를 띄우고 null */
    read: (): NameAndUse | null => {
      const next = { name: value.name.trim(), isActive: value.isActive };
      if (!next.name) {
        setError(emptyMessage);
        return null;
      }
      setSent(next);
      return next;
    },
  };
}

/** 이름 칸과 그 아래 오류 */
export function NameField({ id, label, width, readOnly, value, error, onChange }: { id: string; label: string; width: "w-[320px]" | "w-[360px]"; readOnly: boolean; value: string; error: string; onChange: (name: string) => void }) {
  return (
    <div className={`flex ${width} max-w-full flex-col gap-[4px]`}>
      <TextField
        id={id}
        aria-label={label}
        required
        maxLength={NAME_MAX}
        autoComplete="off"
        readOnly={readOnly}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <FieldMessage id={`${id}-error`} message={error} />
    </div>
  );
}

const FIELD_ID = "category-name";

/** 오른쪽 위 「분류 설정」 - 이름 · 사용 여부를 [저장]으로 저장한다 */
export function CategorySetting({
  node,
  path,
  can,
  busy,
  onSave,
  onDelete,
  onSelect,
}: {
  node: CategoryNode;
  /** 제목 옆 경로 - 「여름 카테고리 › 아이스 커피」 */
  path: string;
  can: { update: boolean; delete: boolean };
  busy: boolean;
  onSave: (value: NameAndUse) => void;
  onDelete: () => void;
  onSelect: (categoryId: number) => void;
}) {
  const form = useNameAndUse(node, "분류명을 입력해 주세요.");
  const handleSave = () => {
    const value = form.read();
    if (value) onSave(value);
    else document.getElementById(FIELD_ID)?.focus();
  };
  return (
    <DetailTable
      title={
        <span className="flex min-w-0 items-center gap-[8px]">
          <span className="shrink-0">분류 설정</span>
          <Tag>{node.level}단계</Tag>
          <span title={path} className="min-w-0 truncate text-[13px] font-normal text-erp-label">
            {path}
          </span>
        </span>
      }
      action={
        <>
          {can.delete && (
            <Button variant="soft" disabled={busy} onClick={onDelete}>
              분류 삭제
            </Button>
          )}
          {can.update && (
            <Button disabled={busy} onClick={handleSave}>
              저장
            </Button>
          )}
        </>
      }
      rows={[
        {
          label: "분류명",
          required: true,
          multiline: true,
          value: <NameField id={FIELD_ID} label="분류명" width="w-[360px]" readOnly={!can.update} value={form.value.name} error={form.error} onChange={(name) => form.change({ name })} />,
        },
        { label: "상태", value: <UseToggle label="분류 상태" checked={form.value.isActive} disabled={!can.update} onChange={(isActive) => form.change({ isActive })} /> },
        { label: "분류 코드", value: node.categoryCode },
        { label: "상위 분류", value: node.parent?.name ?? <Nil /> },
        {
          label: "하위 분류",
          multiline: true,
          value: node.children.length ? (
            <span className="flex flex-wrap gap-[6px]">
              {node.children.map((c) => (
                <RowButton key={c.categoryId} onClick={() => onSelect(c.categoryId)}>
                  {c.name}
                  <span className="ml-[4px] text-erp-label">{c.productIds.length}개</span>
                  {!c.isActive && <span className="ml-[4px] text-erp-label">· 미사용</span>}
                </RowButton>
              ))}
            </span>
          ) : (
            <Nil />
          ),
        },
      ]}
    />
  );
}

/** 오른쪽 아래 「배정 상품」 - 배정 · 빼기 · 순서를 바로 저장한다. 순서는 주문 화면에 보이는 차례다 */
export function AssignedProducts({
  tree,
  node,
  editable,
  onAssign,
  onRemove,
  onRemoveAll,
  onOrder,
}: {
  tree: CategoryTree;
  node: CategoryNode;
  editable: boolean;
  onAssign: (product: CategoryPoolProduct) => void;
  onRemove: (product: CategoryPoolProduct) => void;
  onRemoveAll: () => void;
  /** done - 성공하면 알릴 말. 끌어 옮긴 것은 보이는 그대로라 알리지 않는다 */
  onOrder: (productIds: number[], done?: string) => void;
}) {
  const at = useBpPath();
  const ids = node.productIds;
  const byId = new Map(tree.products.map((p) => [p.productId, p]));
  const rows = ids.flatMap((id) => byId.get(id) ?? []);
  const order = (next: number[]) => {
    if (next === ids) return false;
    onOrder(next);
    return true;
  };
  const { rowProps, grip, wrap, dragging } = useReorder({
    enabled: editable && ids.length > 1,
    onMove: (id, target, after) => void order(moveNextTo(ids, id, target, after)),
    onStep: (id, step) => {
      const next = moveStep(ids, id, step);
      return order(next) ? `${byId.get(id)?.name}을(를) ${next.indexOf(id) + 1}번째로 옮겼습니다.` : null;
    },
  });

  const columns: Column<CategoryPoolProduct>[] = [
    {
      header: "순서",
      width: "w-[96px]",
      cell: (p) => (
        <span className={`inline-flex items-center gap-[6px] align-middle ${dragging === p.productId ? "opacity-40" : ""}`}>
          {grip(p.productId, p.name)}
          <b className="min-w-[18px] text-right font-semibold tabular-nums">{ids.indexOf(p.productId) + 1}</b>
        </span>
      ),
    },
    { header: "상품", align: "left", cell: (p) => <NameWithCode name={p.name} code={p.productCode} href={at(`/products/${p.productId}`)} /> },
    { header: "분류", width: "w-[160px]", cell: () => node.name },
    { header: "상태", width: "w-[90px]", cell: (p) => <ActiveBadge isActive={p.isActive} /> },
  ];
  if (editable)
    columns.push({
      header: "빼기",
      width: "w-[80px]",
      cell: (p) => (
        <RowButton aria-label={`${p.name} 빼기`} onClick={() => onRemove(p)}>
          빼기
        </RowButton>
      ),
    });

  return (
    <Box
      title="배정 상품"
      tag={`${productCountOf(node).toLocaleString("ko-KR")}개`}
      action={
        editable && (
          <>
            <RowButton disabled={ids.length < 2} onClick={() => onOrder(inRegisteredOrder(tree, ids), `「${node.name}」의 상품 순서를 등록순으로 되돌렸습니다.`)}>
              등록순으로
            </RowButton>
            <RowButton disabled={!ids.length} onClick={onRemoveAll}>
              모두 빼기
            </RowButton>
          </>
        )
      }
    >
      {editable && (
        <div className="flex w-[460px] max-w-full">
          <PoolFinder tree={tree} node={node} onPick={onAssign} />
        </div>
      )}
      {wrap(<DataTable columns={columns} rows={rows} rowKey={(p) => p.productId} rowProps={(p) => rowProps(p.productId)} empty="배정된 상품이 없습니다." />)}
    </Box>
  );
}

/** 배정할 상품 찾기 - 표준은 모든 단위 상품, 리스트는 그 상품 리스트의 상품. 미사용 분류에도 배정할 수 있다(PL-21) */
function PoolFinder({ tree, node, onPick }: { tree: CategoryTree; node: CategoryNode; onPick: (product: CategoryPoolProduct) => void }) {
  const [keyword, setKeyword] = useState("");
  const word = keyword.trim().toLowerCase();
  const names = categoryNamesByProduct(tree);
  const found = tree.products.filter((p) => p.name.toLowerCase().includes(word) || p.productCode.toLowerCase().includes(word));
  const asideOf = (p: CategoryPoolProduct) => (node.productIds.includes(p.productId) ? "이 분류에 있음" : names.has(p.productId) ? `배정됨 · ${names.get(p.productId)!.join(" · ")}` : "미배정");
  return (
    <SearchCombo
      aria-label="상품 배정"
      placeholder="상품명 또는 상품 코드로 배정"
      value={keyword}
      onChange={setKeyword}
      note={!tree.products.length ? (tree.productList ? "상품 리스트에 담은 상품이 없습니다." : "등록된 단위 상품이 없습니다.") : tree.productList ? `「${tree.productList.name}」에 맞는 상품이 없습니다.` : "맞는 단위 상품이 없습니다."}
      more={found.length > FIND_MAX ? `${FIND_MAX}개까지만 보입니다. 상품명이나 상품 코드를 더 입력해 주세요.` : undefined}
      items={found.slice(0, FIND_MAX).map((p) => ({
        key: p.productId,
        label: (
          <>
            {p.name} <span className="text-[13px] text-erp-label">{p.productCode}</span>
          </>
        ),
        aside: <span className="block max-w-[200px] truncate">{asideOf(p)}</span>,
        disabled: node.productIds.includes(p.productId),
        onPick: () => {
          onPick(p);
          setKeyword("");
        },
      }))}
    />
  );
}

/** 회색 제목 줄(42px) 상자 - 제목 옆 꼬리표 · 오른쪽 버튼 */
export function Box({ title, tag, action, children }: { title: string; tag: string; action: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className="flex h-[42px] items-center gap-[8px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]">
        <h3 className="flex min-w-0 flex-1 items-center gap-[8px] text-[15px] font-semibold text-erp-ink">
          {title}
          <Tag>{tag}</Tag>
        </h3>
        {action}
      </div>
      <div className="flex flex-col gap-[12px] rounded-b-[2px] border-x border-b border-erp-thead-line bg-white p-[16px]">{children}</div>
    </section>
  );
}
