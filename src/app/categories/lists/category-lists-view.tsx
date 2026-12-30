"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Badge, Button, ConfirmDialog, NoticeBand, RequiredMark, useAction, useToast } from "@/components/common";
import { useDialog } from "@/components/base-info/parts";
import { inUseBlockOf, inUseConflictOf, inUseOffBlockOf, InUseStoresDialog, type InUseBlock } from "@/components/base-info/in-use-stores";
import type { InUseActions } from "@/lib/in-use-stores";
import { useCanOpen, usePagePermission } from "@/components/site/session-gate";
import type { CategoryListItem, CategoryTree } from "@/lib/categories";
import { useBpPath } from "../../products/product-parts";
import { deleteCategoryListAction, updateCategoryListAction } from "../actions";
import { CategoryEditor, Sub } from "../category-editor";
import { assignedProductIds, listHref, LISTS_PATH, NAME_TAKEN, nodesOf } from "../category-model";
import { CategoryFrame, FindList, TextLink, UseToggle } from "../category-parts";
import { NameField, useNameAndUse } from "../category-side";
import type { SaveTree } from "../use-tree-save";
import { CategoryListDialog } from "./category-list-dialog";

/** 「카테고리 리스트」 탭 - 고른 리스트 하나를 고친다. 고른 리스트는 주소(?list=)에 둔다. missing 은 주소가 가리키지만 없는 리스트 - 대신 다른 리스트를 보인다고 알린다 */
export function CategoryListsView({ items, tree, missing }: { items: CategoryListItem[]; tree: CategoryTree | null; missing: boolean }) {
  const can = usePagePermission();
  // 방금 지운 리스트 - 주소가 바뀔 때까지 잠깐 없는 리스트를 가리키지만, 스스로 지운 것이라 알리지 않는다
  const [isDeleted, setIsDeleted] = useState(false);
  // 주소가 바뀌어 없는 리스트를 가리키지 않게 되면 되돌린다 - 다음에 고른 리스트가 그새 지워졌으면 알린다
  if (isDeleted && !missing) setIsDeleted(false);
  const dialog = useDialog<{ source?: CategoryTree }>();
  const register = can.create && <Button onClick={() => dialog.show({})}>카테고리 리스트 등록</Button>;
  return (
    <>
      <CategoryFrame tab="lists" listCount={items.length} actions={register}>
        {tree ? (
          <>
            {missing && !isDeleted && <NoticeBand tone="info" title={`찾던 카테고리 리스트가 없어 「${tree.name}」를 보입니다.`} detail="다른 관리자가 지웠거나 주소가 바르지 않습니다." />}
            <ListPicker items={items} tree={tree} />
            <CategoryEditor
              key={tree.categoryListId}
              tree={tree}
              header={(props) => <ListInfo {...props} taken={items.filter((l) => l.categoryListId !== tree.categoryListId).map((l) => l.name)} onCopy={() => dialog.show({ source: props.tree })} onDeleted={() => setIsDeleted(true)} />}
            />
          </>
        ) : (
          <div className="flex min-h-[240px] flex-1 flex-col items-center justify-center gap-[18px] rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">
            <p>등록된 카테고리 리스트가 없습니다.</p>
            {register}
          </div>
        )}
      </CategoryFrame>
      {dialog.target && <CategoryListDialog key={dialog.key} source={dialog.target.source} taken={items.map((l) => l.name)} open={dialog.open} onClose={dialog.hide} />}
    </>
  );
}

/** 카테고리 리스트 고르기 - 누르면 찾기 칸과 목록이 펼쳐진다 */
function ListPicker({ items, tree }: { items: CategoryListItem[]; tree: CategoryTree }) {
  const router = useRouter();
  const at = useBpPath();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className="flex items-center gap-[10px]">
      <span className="text-[14px] font-medium text-erp-label">카테고리 리스트</span>
      <div
        className="relative w-[420px] max-w-full"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open && !e.nativeEvent.isComposing) close();
        }}
      >
        <button
          ref={button}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`카테고리 리스트 고르기 - ${tree.name}`}
          onClick={() => setOpen(!open)}
          className="flex h-[34px] w-full items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white px-[10px] text-left text-[14px] text-erp-ink transition-colors duration-150 ease-out hover:border-erp-brand aria-expanded:border-erp-brand"
        >
          <span className="flex min-w-0 flex-1 items-center gap-[8px]">
            <b className="truncate font-semibold">{tree.name}</b>
            <span className="min-w-0 truncate text-[13px] text-erp-label">
              {tree.productList?.name} · {tree.categoryListCode}
            </span>
            {!tree.isActive && <Badge tone="off">미사용</Badge>}
          </span>
          <svg viewBox="0 0 16 16" className="size-[14px] shrink-0 fill-none stroke-erp-label" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>
        {open && (
          // #ebebeb 팝업 테두리는 Figma 에 한 번만 나오는 색이라 토큰이 없다(DESIGN.md Popups)
          <div className="absolute top-[calc(100%+4px)] right-0 left-0 z-20 rounded-[2px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]">
            <FindList
              label="카테고리 리스트 찾기"
              placeholder="리스트명 · 상품 리스트 · 코드"
              summary
              focusFirst
              value={tree.categoryListId}
              empty="등록된 카테고리 리스트가 없습니다."
              noMatch="조건에 맞는 카테고리 리스트가 없습니다."
              items={items.map((l) => ({
                key: l.categoryListId,
                name: l.name,
                sub: `${l.productList.name} · ${l.categoryListCode} · 분류 ${l.categoryCount}`,
                aside: (
                  <>
                    {!l.isActive && <Badge tone="off">미사용</Badge>}
                    {l.unassignedCount > 0 && <Badge tone="off">미배정 {l.unassignedCount.toLocaleString("ko-KR")}</Badge>}
                  </>
                ),
              }))}
              onPick={(key) => {
                close();
                if (key !== tree.categoryListId) router.push(at(listHref(key)));
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const FIELD_ID = "category-list-name";

/**
 * 「리스트 정보」 - 리스트명 · 상태를 [저장]으로 저장한다. 상품 리스트는 등록한 뒤 바꿀 수 없다(PL-25).
 * 연결된 상품 리스트를 쓰는 점포(inUseStores)가 있으면 사용 → 미사용 저장 · 삭제를 확인창 대신 「쓰는 점포」 팝업으로 막는다 - api 409 LIST_IN_USE_BY_STORES 도 같은 팝업이다
 */
function ListInfo({ tree, saving, save, taken, onCopy, onDeleted }: { tree: CategoryTree; saving: boolean; save: SaveTree; taken: string[]; onCopy: () => void; onDeleted: () => void }) {
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const can = usePagePermission();
  const canOpenProducts = useCanOpen("/products");
  const update = useAction(updateCategoryListAction, { overlay: false });
  const remove = useAction(deleteCategoryListAction, { overlay: false });
  const form = useNameAndUse(tree, "리스트명을 입력해 주세요.");
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState<InUseBlock | null>(null);
  const { categoryListId, productList } = tree;
  /** 쓰는 점포 409 면 팝업을 띄우고 true. 새 트리(inUseStores)는 서버 액션의 failAndRefresh(revalidatePath)가 함께 보내 다음 누름은 미리 막힌다 */
  const showConflict = (action: InUseActions["category"], failure: Parameters<typeof inUseConflictOf>[2]) => {
    const conflict = inUseConflictOf("category", action, failure);
    if (conflict) setBlocked(conflict);
    return conflict !== null;
  };

  const handleSave = () => {
    const focus = () => document.getElementById(FIELD_ID)?.focus();
    const value = form.read();
    if (!value) return focus();
    const failTaken = () => {
      form.setError(NAME_TAKEN);
      focus();
      return true;
    };
    if (taken.includes(value.name)) return void failTaken();
    // 사용 → 미사용만 막는다 - 이미 미사용인 리스트의 저장 · 사용 그대로 이름만 바꾸기는 막지 않는다
    const block = inUseOffBlockOf("category", tree.isActive, value.isActive, tree.inUseStores);
    if (block) return setBlocked(block);
    save({
      what: "저장",
      call: (updatedAt) => update(categoryListId, { ...value, updatedAt }),
      onOk: () => toast(`「${value.name}」를 저장했습니다.`),
      onFail: (failure) => showConflict("off", failure) || (failure.message === NAME_TAKEN && failTaken()),
    });
  };
  const handleDelete = () =>
    save({
      what: "삭제",
      call: (updatedAt) => remove(categoryListId, updatedAt),
      onOk: () => {
        setAsking(false);
        onDeleted();
        toast(`「${tree.name}」를 삭제했습니다.`);
        router.replace(at(LISTS_PATH));
      },
      onFail: (failure) => {
        setAsking(false);
        return showConflict("delete", failure);
      },
    });

  return (
    <section aria-label="리스트 정보">
      <div className="flex h-[42px] items-center gap-[6px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]">
        <h3 className="min-w-0 flex-1 text-[15px] font-semibold text-erp-ink">리스트 정보</h3>
        {/* 분류가 없으면 복사할 것이 없어 [리스트 복사]를 두지 않는다 - 빈 리스트는 [카테고리 리스트 등록]으로 만든다 */}
        {can.create && tree.categories.length > 0 && (
          <Button variant="soft" disabled={saving} onClick={onCopy}>
            리스트 복사
          </Button>
        )}
        {can.delete && (
          <Button
            variant="soft"
            disabled={saving}
            onClick={() => {
              const block = inUseBlockOf("category", "delete", tree.inUseStores);
              if (block) setBlocked(block);
              else setAsking(true);
            }}
          >
            리스트 삭제
          </Button>
        )}
        {can.update && (
          <Button disabled={saving} onClick={handleSave}>
            저장
          </Button>
        )}
      </div>
      <dl className="grid grid-cols-2 border-l border-erp-thead-line">
        <Cell
          label={
            <>
              리스트명
              <RequiredMark />
            </>
          }
        >
          <NameField id={FIELD_ID} label="리스트명" width="w-[320px]" readOnly={!can.update} value={form.value.name} error={form.error} onChange={(name) => form.change({ name })} />
        </Cell>
        <Cell label="상태">
          <UseToggle label="카테고리 리스트 상태" checked={form.value.isActive} disabled={!can.update} onChange={(isActive) => form.change({ isActive })} />
        </Cell>
        <Cell label="상품 리스트">{productList && (canOpenProducts ? <TextLink href={at(`/products/lists/${productList.productListId}`)}>{productList.name}</TextLink> : productList.name)}</Cell>
        <Cell label="리스트 코드">{tree.categoryListCode}</Cell>
      </dl>
      <ConfirmDialog open={asking} title={`「${tree.name}」를 삭제하시겠습니까?`} confirmLabel="삭제" busy={saving} onConfirm={handleDelete} onCancel={() => setAsking(false)}>
        분류 {nodesOf(tree).length.toLocaleString("ko-KR")}개와 배정된 상품 {assignedProductIds(tree).size.toLocaleString("ko-KR")}개의 배정이 함께 지워집니다.
        <Sub>상품 자체는 지워지지 않습니다. 삭제하면 복구할 수 없습니다.</Sub>
      </ConfirmDialog>
      <InUseStoresDialog block={blocked} onClose={() => setBlocked(null)} />
    </section>
  );
}

const Cell = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="flex min-w-0 border-r border-b border-erp-thead-line bg-white">
    <dt className="flex min-h-[46px] w-[110px] shrink-0 items-center p-[12px] text-[14px] font-medium text-erp-label">{label}</dt>
    <dd className="flex min-h-[46px] min-w-px flex-1 items-center px-[12px] py-[5px] text-[14px] text-erp-ink">{children}</dd>
  </div>
);
