"use client";

import { useState, type ReactNode } from "react";
import { Badge, Button, Tag, TextField } from "@/components/common";
import { focusOnOpen } from "@/components/base-info/parts";
import type { CategoryTree } from "@/lib/categories";
import { moveNextTo, moveStep, NAME_MAX, nodesOf, productCountOf, siblingIdsOf, type CategoryNode } from "./category-model";
import { useReorder } from "./use-reorder";

const PLUS = (
  <svg viewBox="0 0 16 16" className="size-[12px] fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M8 3v10M3 8h10" />
  </svg>
);
const FOLD_LINK = "transition-colors duration-150 ease-out hover:text-erp-brand";

/** 새 분류 이름을 적는 자리 - 1단계(null) 또는 그 1단계의 2단계 */
export type Adding = { parentCategoryId: number | null } | null;

/** 왼쪽 분류 트리 - 고르기 · 접기 · 순서 · 추가. 순서는 1단계끼리(2단계가 함께 따라간다), 2단계는 같은 1단계 안에서만 옮긴다 */
export function CategoryTreePanel({
  tree,
  title,
  selectedId,
  can,
  adding,
  saving,
  onSelect,
  onAdding,
  onAdd,
  onAddChild,
  onOrder,
}: {
  tree: CategoryTree;
  title: string;
  selectedId: number | undefined;
  can: { create: boolean; update: boolean };
  adding: Adding;
  saving: boolean;
  onSelect: (categoryId: number) => void;
  onAdding: (adding: Adding) => void;
  onAdd: (name: string, parentCategoryId: number | null) => void;
  /** 2단계 추가 - 직접 배정한 상품이 있으면 부르는 쪽이 먼저 묻는다 */
  onAddChild: (node: CategoryNode) => void;
  onOrder: (parentCategoryId: number | null, categoryIds: number[]) => void;
}) {
  const [folded, setFolded] = useState<ReadonlySet<number>>(new Set());
  const nodes = nodesOf(tree);
  const parentOf = (id: number) => nodes.find((n) => n.categoryId === id)?.parent?.categoryId ?? null;
  const order = (id: number, next: (ids: number[]) => number[]): number[] | null => {
    const parentCategoryId = parentOf(id);
    const ids = siblingIdsOf(tree, parentCategoryId);
    const moved = next(ids);
    if (moved === ids) return null;
    onOrder(parentCategoryId, moved);
    return moved;
  };
  const { rowProps, grip, wrap, dragging } = useReorder({
    // 분류를 추가하는 동안은 막는다 - 새 분류가 빠진 차례를 보내게 되어 api 가 거절한다
    enabled: can.update && !(saving && adding),
    canDrop: (id, target) => parentOf(id) === parentOf(target),
    onMove: (id, target, after) => void order(id, (ids) => moveNextTo(ids, id, target, after)),
    onStep: (id, step) => {
      const moved = order(id, (ids) => moveStep(ids, id, step));
      return moved && `${nodes.find((n) => n.categoryId === id)?.name}을(를) ${moved.indexOf(id) + 1}번째로 옮겼습니다.`;
    },
  });
  const toggleFold = (id: number) => setFolded((prev) => new Set(prev.has(id) ? [...prev].filter((x) => x !== id) : [...prev, id]));

  const row = (node: CategoryNode) => {
    const id = node.categoryId;
    const isTop = node.level === 1;
    const isFolded = folded.has(id);
    const isCurrent = id === selectedId;
    return (
      <li
        key={id}
        {...rowProps(id)}
        onClick={() => onSelect(id)}
        className={`group/row flex h-[42px] cursor-pointer items-center gap-[8px] border-b border-erp-thead-line pr-[12px] text-[14px] text-erp-ink transition-colors duration-150 ease-out ${isTop ? "pl-[10px] font-semibold" : "pl-[44px]"} ${
          isCurrent ? "bg-erp-subtle shadow-[inset_3px_0_0_var(--color-erp-brand)]" : "hover:bg-erp-thead-bg"
        } ${dragging === id ? "opacity-40" : ""}`}
      >
        {grip(id, node.name)}
        {isTop && (
          <button
            type="button"
            aria-label={`${node.name} ${isFolded ? "펼치기" : "접기"}`}
            aria-expanded={!isFolded}
            onClick={(e) => {
              e.stopPropagation();
              toggleFold(id);
            }}
            className={`grid size-[20px] shrink-0 place-items-center text-erp-brand ${node.children.length ? "" : "invisible"}`}
          >
            <svg viewBox="0 0 16 16" className={`size-[14px] fill-none stroke-current transition-transform duration-150 ease-out motion-reduce:transition-none ${isFolded ? "-rotate-90" : ""}`} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
        )}
        <span className="flex min-w-0 flex-1 items-center gap-[6px]">
          {!isTop && (
            <span aria-hidden="true" className="text-erp-muted">
              └
            </span>
          )}
          {/* 줄 어디를 눌러도 골라지고, 키보드로는 이 이름이 고르기 버튼이다 */}
          <button type="button" aria-current={isCurrent || undefined} title={node.name} className={`min-w-0 truncate text-left ${node.isActive ? "" : "text-erp-label"}`}>
            {node.name}
          </button>
          {!node.isActive && <Badge tone="off">미사용</Badge>}
          {isTop && isFolded && node.children.length > 0 && <span className="shrink-0 text-[12px] font-normal text-erp-label">하위 {node.children.length}</span>}
        </span>
        <span className="shrink-0 text-right text-[13px] font-normal text-erp-label tabular-nums">{productCountOf(node).toLocaleString("ko-KR")}개</span>
        {isTop && can.create && (
          <button
            type="button"
            title="2단계 분류 추가"
            aria-label={`${node.name} 아래에 2단계 분류 추가`}
            onClick={(e) => {
              e.stopPropagation();
              // 접어 두었으면 편다 - 추가한 분류가 바로 보이게
              if (isFolded) toggleFold(id);
              onAddChild(node);
            }}
            className={`grid size-[24px] shrink-0 place-items-center rounded-[2px] border border-erp-button-line bg-white text-erp-sub transition-[opacity,border-color] duration-150 ease-out hover:border-erp-brand focus-visible:opacity-100 group-hover/row:opacity-100 ${isCurrent ? "" : "opacity-0"}`}
          >
            {PLUS}
          </button>
        )}
      </li>
    );
  };
  const addRow = (parentCategoryId: number | null): ReactNode => (
    <li key="adding" className={`border-b border-erp-thead-line py-[6px] pr-[12px] ${parentCategoryId === null ? "pl-[10px]" : "pl-[44px]"}`}>
      <AddForm level={parentCategoryId === null ? 1 : 2} busy={saving} onAdd={(name) => onAdd(name, parentCategoryId)} onCancel={() => onAdding(null)} />
    </li>
  );

  return (
    <section className="flex w-[380px] shrink-0 flex-col" aria-label={title}>
      <div className="flex h-[42px] items-center gap-[8px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]">
        <h3 className="flex min-w-0 flex-1 items-center gap-[8px] text-[15px] font-semibold text-erp-ink">
          <span className="truncate" title={title}>
            {title}
          </span>
          <Tag>분류 {nodes.length.toLocaleString("ko-KR")}</Tag>
        </h3>
        <div className="flex shrink-0 items-center gap-[6px] text-[13px] font-medium text-erp-sub">
          <button type="button" onClick={() => setFolded(new Set())} className={FOLD_LINK}>
            모두 펼치기
          </button>
          <span aria-hidden="true" className="text-erp-muted">
            ·
          </span>
          <button type="button" onClick={() => setFolded(new Set(tree.categories.map((c) => c.categoryId)))} className={FOLD_LINK}>
            모두 접기
          </button>
        </div>
      </div>
      {wrap(
        <ul className={`flex flex-col border-x border-erp-thead-line ${can.create ? "" : "rounded-b-[2px]"}`}>
          {nodes.flatMap((node) => {
            const isAddingHere = adding?.parentCategoryId === node.categoryId;
            if (node.parent && folded.has(node.parent.categoryId) && adding?.parentCategoryId !== node.parent.categoryId) return [];
            // 2단계 이름 칸은 그 1단계의 맨 아래에 둔다
            const isLastChild = node.parent && siblingIdsOf(tree, node.parent.categoryId).at(-1) === node.categoryId;
            if (isAddingHere && !node.children.length) return [row(node), addRow(node.categoryId)];
            if (isLastChild && adding?.parentCategoryId === node.parent?.categoryId) return [row(node), addRow(node.parent!.categoryId)];
            return [row(node)];
          })}
          {adding?.parentCategoryId === null && addRow(null)}
          {/* 2단계 이름 칸을 연 채 그 1단계가 지워졌으면 이름 칸이 설 자리가 없다 */}
          {!nodes.length && adding?.parentCategoryId !== null && <li className="flex h-[92px] items-center justify-center border-b border-erp-thead-line text-[14px] text-erp-muted">등록된 분류가 없습니다.</li>}
        </ul>,
      )}
      {can.create && (
        <button
          type="button"
          onClick={() => onAdding({ parentCategoryId: null })}
          className="flex h-[42px] items-center gap-[6px] rounded-b-[2px] border-x border-b border-erp-thead-line bg-white px-[12px] text-left text-[14px] font-medium text-erp-sub transition-colors duration-150 ease-out hover:bg-erp-thead-bg"
        >
          {PLUS}
          1단계 분류 추가
        </button>
      )}
    </section>
  );
}

/** 새 분류 이름 칸 - Enter 로 추가하고 Esc 로 닫는다. 추가에 실패하면 적은 이름이 남는다. 저장 중엔 닫지 않는다 - 닫히면 순서 바꾸기가 열려 새 분류가 빠진 순서를 보낸다 */
function AddForm({ level, busy, onAdd, onCancel }: { level: 1 | 2; busy: boolean; onAdd: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !busy) onAdd(name.trim());
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing && !busy) onCancel();
      }}
      className="flex items-center gap-[6px]"
    >
      <TextField ref={focusOnOpen} aria-label={`새 ${level}단계 분류 이름`} placeholder={`${level}단계 분류 이름`} maxLength={NAME_MAX} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" disabled={busy || !name.trim()}>
        추가
      </Button>
      <Button variant="off" disabled={busy} onClick={onCancel}>
        취소
      </Button>
    </form>
  );
}
