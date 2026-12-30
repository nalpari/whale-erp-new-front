"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog, GuideIcon, NoticeBand, RowButton, useAction, useToast } from "@/components/common";
import { useDialog } from "@/components/base-info/parts";
import { useCanOpen, usePagePermission } from "@/components/site/session-gate";
import type { CategoryPoolProduct, CategoryTree } from "@/lib/categories";
import { useBpPath } from "../products/product-parts";
import { DEFAULT_QUERY, LISTS_PATH as PRODUCT_LISTS_PATH, productsHref } from "../products/products-query";
import { createCategoryAction, deleteCategoryAction, reorderCategoriesAction, updateCategoryAction, updateCategoryProductsAction } from "./actions";
import { isGroup, nodesOf, productCountOf, selectedNode, unassignedOf, unassignedText, withCategoryOrder, withProducts, type CategoryNode } from "./category-model";
import { TextLink } from "./category-parts";
import { AssignedProducts, CategorySetting } from "./category-side";
import { CategoryTreePanel, type Adding } from "./category-tree-panel";
import { useTreeSave, type SaveTree } from "./use-tree-save";

const BAND_MAX = 3;

/**
 * 트리 하나를 고치는 화면 - 미배정 띠 · 분류 트리 · 분류 설정 · 배정 상품. 표준 카테고리와 카테고리 리스트가 같이 쓴다. 다른 트리로 바뀌면 key 로 새로 그린다.
 * header 는 트리 위에 두는 것(리스트 정보) - 같은 updatedAt 을 주고받아야 해 save 를 넘긴다.
 * onLive 는 에디터 밖(페이지 제목 줄)에서 화면에 보이는 트리 · 저장 중 여부가 필요할 때 받는다(표준 카테고리 복사).
 */
export function CategoryEditor({
  tree,
  header,
  onLive,
}: {
  tree: CategoryTree;
  header?: (props: { tree: CategoryTree; saving: boolean; save: SaveTree }) => ReactNode;
  onLive?: (live: { tree: CategoryTree; saving: boolean }) => void;
}) {
  const toast = useToast();
  const can = usePagePermission();
  const { shown, saving, save, unsure } = useTreeSave(tree);
  useEffect(() => onLive?.({ tree: shown, saving }), [onLive, shown, saving]);
  const createCategory = useAction(createCategoryAction, { overlay: false });
  const reorder = useAction(reorderCategoriesAction, { overlay: false });
  const updateCategory = useAction(updateCategoryAction, { overlay: false });
  const updateProducts = useAction(updateCategoryProductsAction, { overlay: false });
  const deleteCategory = useAction(deleteCategoryAction, { overlay: false });
  // 첫 분류도 id 로 들고 있는다 - 비워 두면 순서를 바꿀 때 고른 분류가 새 첫 분류로 바뀐다
  const [selectedId, setSelectedId] = useState<number | null>(tree.categories[0]?.categoryId ?? null);
  // 분류가 없는 리스트는(방금 만든 것 포함) 1단계 이름 칸부터 연다. 표준 카테고리는 늘 있던 것이라 「등록된 분류가 없습니다.」로 둔다
  const [adding, setAdding] = useState<Adding>(tree.productList && !tree.categories.length && can.create ? { parentCategoryId: null } : null);
  const removing = useDialog<CategoryNode>();
  const emptying = useDialog<CategoryNode>();
  const blocked = useDialog<CategoryNode>();
  const { categoryListId, productList } = tree;
  const node = selectedNode(shown, selectedId);
  /** 확인창이 다루는 분류의 지금 값 - 연 때의 값을 쓰면 그 사이 다른 관리자가 배정한 상품까지 알리지 않고 뺀다. 닫히는 동안은 연 때의 값으로 둔다 */
  const liveOf = ({ open, target }: { open: boolean; target: CategoryNode | null }) => (open && nodesOf(shown).find((n) => n.categoryId === target?.categoryId)) || target;
  const removingNode = liveOf(removing);
  const emptyingNode = liveOf(emptying);
  const blockedNode = liveOf(blocked);

  const saveProducts = (target: CategoryNode, productIds: number[], done?: () => void) =>
    save({
      what: "배정 상품 저장",
      apply: (t) => withProducts(t, target.categoryId, productIds),
      call: (updatedAt) => updateProducts(target.categoryId, { productIds, updatedAt }),
      onOk: done,
    });

  const handleAdd = (name: string, parentCategoryId: number | null) =>
    save({
      what: "분류 추가",
      call: (updatedAt) => createCategory({ categoryListId, parentCategoryId, name, updatedAt }),
      onOk: ({ categoryId }) => {
        setAdding(null);
        setSelectedId(categoryId);
        toast(`「${name}」 ${parentCategoryId === null ? 1 : 2}단계 분류를 추가했습니다.`);
      },
    });
  const openChild = (parent: CategoryNode) => {
    setSelectedId(parent.categoryId);
    setAdding({ parentCategoryId: parent.categoryId });
  };
  /** 2단계 추가 - 1단계에 직접 배정한 상품이 있으면 모두 빼야 만들 수 있다 */
  const handleAddChild = (parent: CategoryNode) => {
    setSelectedId(parent.categoryId);
    if (parent.productIds.length) blocked.show(parent);
    else openChild(parent);
  };
  const handleAssign = (product: CategoryPoolProduct) => {
    if (!node) return toast("배정할 분류를 먼저 추가해 주세요.");
    if (isGroup(node)) return toast(`「${node.name}」에는 2단계 분류가 있어 상품을 배정할 수 없습니다. 2단계 분류를 고른 뒤 배정하세요.`);
    if (node.productIds.includes(product.productId)) return toast(`「${node.name}」에 이미 배정된 상품입니다.`);
    saveProducts(node, [...node.productIds, product.productId], () => toast(`「${product.name}」을(를) 「${node.name}」에 배정했습니다.`));
  };
  const handleDelete = (target: CategoryNode) =>
    save({
      what: "삭제",
      call: (updatedAt) => deleteCategory(target.categoryId, updatedAt),
      onOk: () => {
        removing.hide();
        setAdding(null);
        setSelectedId(target.parent?.categoryId ?? tree.categories.find((c) => c.categoryId !== target.categoryId)?.categoryId ?? null);
        toast(`「${target.name}」 분류를 삭제했습니다.`);
      },
      onFail: () => {
        removing.hide();
        return false;
      },
    });

  return (
    <>
      {unsure && <NoticeBand title={unsure} />}
      {header?.({ tree: shown, saving, save })}
      <UnassignedBand tree={shown} editable={can.update} onAssign={handleAssign} />
      <div className="flex items-start gap-[24px]">
        <CategoryTreePanel
          tree={shown}
          title={productList ? `${tree.name} 분류` : "표준 카테고리"}
          selectedId={node?.categoryId}
          can={can}
          adding={adding}
          saving={saving}
          onSelect={setSelectedId}
          onAdding={setAdding}
          onAdd={handleAdd}
          onAddChild={handleAddChild}
          onOrder={(parentCategoryId, categoryIds) => {
            // 고른 분류를 다른 관리자가 지워 첫 분류를 보이던 중이어도 그 분류를 계속 고른 채 둔다
            if (node) setSelectedId(node.categoryId);
            save({
              what: "순서 저장",
              apply: (t) => withCategoryOrder(t, parentCategoryId, categoryIds),
              call: (updatedAt) => reorder({ categoryListId, parentCategoryId, categoryIds, updatedAt }),
            });
          }}
        />
        {node ? (
          <div className="flex min-w-0 flex-1 flex-col gap-[24px]">
            <CategorySetting
              key={`setting-${node.categoryId}`}
              node={node}
              path={[productList && tree.name, node.parent?.name, node.name].filter(Boolean).join(" › ")}
              can={can}
              busy={saving}
              onSave={(value) =>
                save({
                  what: "저장",
                  call: (updatedAt) => updateCategory(node.categoryId, { ...value, updatedAt }),
                  onOk: () => toast(`「${value.name}」 분류를 저장했습니다.`),
                })
              }
              onDelete={() => removing.show(node)}
              onSelect={setSelectedId}
            />
            {!isGroup(node) && (
              <AssignedProducts
                key={`products-${node.categoryId}`}
                tree={shown}
                node={node}
                editable={can.update}
                onAssign={handleAssign}
                onRemove={(p) =>
                  saveProducts(
                    node,
                    node.productIds.filter((id) => id !== p.productId),
                    () => toast(`「${p.name}」을(를) 뺐습니다. 상품은 그대로 남습니다.`),
                  )
                }
                onRemoveAll={() => emptying.show(node)}
                onOrder={(productIds, done) => saveProducts(node, productIds, done ? () => toast(done) : undefined)}
              />
            )}
          </div>
        ) : (
          <p className="flex h-[134px] min-w-0 flex-1 items-center justify-center rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">1단계 분류를 추가하세요.</p>
        )}
      </div>

      <ConfirmDialog
        open={removing.open}
        title={`「${removingNode?.name ?? ""}」 분류를 삭제하시겠습니까?`}
        confirmLabel="삭제"
        busy={saving}
        onConfirm={() => removingNode && handleDelete(removingNode)}
        onCancel={removing.hide}
      >
        {removingNode && <DeleteEffect node={removingNode} />}
      </ConfirmDialog>
      <ConfirmDialog
        open={emptying.open}
        title={`「${emptyingNode?.name ?? ""}」의 상품을 모두 빼시겠습니까?`}
        confirmLabel="모두 빼기"
        busy={saving}
        onConfirm={() => {
          const target = emptyingNode;
          emptying.hide();
          if (target) saveProducts(target, [], () => toast(`「${target.name}」에서 상품 ${target.productIds.length}개를 뺐습니다.`));
        }}
        onCancel={emptying.hide}
      >
        이 분류에 배정된 상품 {emptyingNode?.productIds.length ?? 0}개가 빠집니다.
        <Sub>상품 자체는 지워지지 않습니다.</Sub>
      </ConfirmDialog>
      <ConfirmDialog
        open={blocked.open}
        wide
        title="2단계 분류를 만들 수 없습니다"
        // 상품을 빼는 것은 수정 권한이다 - 없으면 알리기만 한다
        confirmLabel={can.update ? "상품 모두 빼고 2단계 추가" : "확인"}
        cancelLabel={can.update ? undefined : null}
        busy={saving}
        onConfirm={() => {
          const target = blockedNode;
          blocked.hide();
          if (!target || !can.update) return;
          saveProducts(target, [], () => {
            openChild(target);
            toast(`「${target.name}」에서 상품 ${target.productIds.length}개를 뺐습니다. 2단계 분류 이름을 입력하세요.`);
          });
        }}
        onCancel={blocked.hide}
      >
        「{blockedNode?.name}」에 배정된 상품 {blockedNode?.productIds.length ?? 0}개를 모두 빼야 2단계 분류를 만들 수 있습니다.
        <Sub>뺀 상품은 2단계 분류를 만든 뒤 다시 배정해 주세요.</Sub>
      </ConfirmDialog>
    </>
  );
}

/** 확인창 본문의 회색 둘째 줄 */
export const Sub = ({ children }: { children: ReactNode }) => <span className="mt-[6px] block text-erp-label">{children}</span>;

/** 분류 삭제 확인창의 본문 - 함께 지워지는 2단계와 풀리는 배정(PL-27) */
function DeleteEffect({ node }: { node: CategoryNode }) {
  const products = productCountOf(node);
  const unassign = `배정된 상품 ${products.toLocaleString("ko-KR")}개의 배정이 풀립니다.`;
  const children = `하위 분류 ${node.children.length}개가 함께 삭제`;
  if (!products) return isGroup(node) ? `${children}됩니다.` : "삭제하면 복구할 수 없습니다.";
  return (
    <>
      {isGroup(node) ? `${children}되고, ${unassign}` : unassign}
      <Sub>상품 자체는 지워지지 않습니다.</Sub>
    </>
  );
}

/** 미배정 띠 - 셋까지 [배정]으로 고른 분류에 바로 넣고, 나머지는 상품 화면에서 본다. 없으면 띠를 두지 않는다 */
function UnassignedBand({ tree, editable, onAssign }: { tree: CategoryTree; editable: boolean; onAssign: (product: CategoryPoolProduct) => void }) {
  const at = useBpPath();
  const canOpenProducts = useCanOpen("/products");
  const missing = unassignedOf(tree);
  if (!missing.length) return null;
  const { before, after } = unassignedText(tree);
  const rest = missing.length - BAND_MAX;
  return (
    <div role="status" className="flex flex-wrap items-center gap-[8px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[10px] text-[14px] text-erp-ink">
      <GuideIcon risk />
      <span>
        {before} <b className="font-semibold text-erp-off">{missing.length.toLocaleString("ko-KR")}개</b>
        {after}
      </span>
      {missing.slice(0, BAND_MAX).map((p) => (
        <span key={p.productId} className={`inline-flex h-[34px] max-w-[260px] items-center gap-[8px] rounded-[2px] border border-erp-button-line bg-white pl-[10px] ${editable ? "pr-[3px]" : "pr-[10px]"}`}>
          <span title={`${p.name} ${p.productCode}`} className="truncate">
            {p.name}
          </span>
          {editable && (
            <RowButton aria-label={`${p.name} 배정`} onClick={() => onAssign(p)}>
              배정
            </RowButton>
          )}
        </span>
      ))}
      {canOpenProducts ? (
        <TextLink href={at(tree.productList ? `${PRODUCT_LISTS_PATH}/${tree.productList.productListId}` : productsHref({ ...DEFAULT_QUERY, unassignedOnly: true }))}>
          {rest > 0 && `외 ${rest.toLocaleString("ko-KR")}개 · `}모두 보기
        </TextLink>
      ) : (
        rest > 0 && <span>외 {rest.toLocaleString("ko-KR")}개</span>
      )}
    </div>
  );
}
