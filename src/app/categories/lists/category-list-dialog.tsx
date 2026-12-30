"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Badge, Blocked, Button, Checkbox, FailedBand, FieldMessage, GuideNote, NoticeBand, TextField, useAction, useToast } from "@/components/common";
import { FieldBox, focusOnOpen, unknownResult, useDetail, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import { bff, BffError, isSessionExpired } from "@/lib/bff";
import type { CategoryListChoices, CategoryTree } from "@/lib/categories";
import { useBpPath } from "../../products/product-parts";
import { copyCategoryListAction, createCategoryListAction } from "../actions";
import {
  allCategoryIds,
  COPY_GONE,
  COPY_NONE,
  copyCheckOf,
  copyNameOf,
  droppedCount,
  keepCopyChecks,
  listHref,
  NAME_MAX,
  NAME_TAKEN,
  nodesOf,
  pickedCategoryTree,
  toggleCopyCategory,
} from "../category-model";
import { FindList } from "../category-parts";

const NO_PRODUCT_LIST = "카테고리 리스트가 없는 상품 리스트가 없습니다.";

/**
 * 카테고리 리스트 등록 · 복사 팝업. source 가 있으면 그 리스트를 복사한다(standard 면 표준 카테고리). 붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 고른다(1:1, PL-25).
 * 복사는 「복사할 카테고리」 트리에서 체크한 분류만 옮긴다(처음엔 모두 체크, 2026-12-30 api 요청). 만들면 그 리스트로 옮긴다.
 * taken 은 쓰고 있는 이름 - 먼저 막고, 그 사이 생긴 것은 api 가 409 로 막는다.
 */
export function CategoryListDialog({
  source: initial,
  standard = false,
  taken,
  open,
  onClose,
}: {
  source?: CategoryTree;
  standard?: boolean;
  taken: string[];
  open: boolean;
  onClose: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const create = useAction(createCategoryListAction, { kind: "create" });
  const copy = useAction(copyCategoryListAction, { kind: "create" });
  const { detail: choices, failed: choicesFailed } = useDetail<CategoryListChoices>("/categories/lists/choices");
  const productLists = choices?.productLists ?? [];
  // 원본 트리 - 그 사이 원본 분류가 삭제돼 api 가 막으면 다시 받는다
  const [source, setSource] = useState(initial);
  const [checked, setChecked] = useState(() => (initial ? allCategoryIds(initial) : []));
  const [name, setName] = useState(initial ? copyNameOf(initial.name, taken) : "");
  // 등록은 고를 것이 하나뿐이면 골라 둔다. 복사는 처음에 고르지 않는다(2026-12-14 사용자 결정)
  const [picked, setPicked] = useState<number | null>(null);
  const productListId = picked ?? (!source && productLists.length === 1 ? productLists[0].productListId : null);
  const [errors, setErrors] = useState<{ name?: string; productList?: string }>({});
  // 원본 분류가 바뀌어 트리를 다시 받았다는 안내 - 다시 받기에 실패하면 실패 띠(failed)가 대신 알린다
  const [reloaded, setReloaded] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const word = source ? "복사" : "등록";
  const target = productLists.find((p) => p.productListId === productListId);
  const copied = source && pickedCategoryTree(source, checked);
  const dropped = copied && target ? droppedCount(copied, target.productIds) : 0;
  // 원본에 분류가 없으면 고를 것이 없어 categoryIds 를 보내지 않는다 - api 는 그때 원본 전체를 복사하므로, 복사 직전에 원본을 다시 확인한다(handleSave)
  const hasCategories = !!source?.categories.length;
  const noneChecked = hasCategories && checked.length === 0;
  const focus = (field: "name" | "product-list") => document.getElementById(`${id}-${field}`)?.focus();

  /**
   * 원본 트리를 다시 받는다 - keepCopyChecks 로 체크를 맞추고(새로 생긴 분류는 체크하지 않는다) 새 분류 수를 안내한다.
   * onlyIfGrown 이면 분류가 새로 생겼을 때만 트리를 바꾸고 안내한다(빈 원본 복사 직전 확인). 받은 트리를 돌려주고, 실패하면 이유를 실패 띠에 표시하고 null 이다
   */
  const reloadSource = async (old: CategoryTree, onlyIfGrown = false): Promise<CategoryTree | null> => {
    try {
      const next = await bff<CategoryTree>(standard ? "/categories/lists/standard" : `/categories/lists/${old.categoryListId}`);
      if (onlyIfGrown && !next.categories.length) return next;
      const before = new Set(allCategoryIds(old));
      const added = allCategoryIds(next).filter((categoryId) => !before.has(categoryId)).length;
      setSource(next);
      setChecked((prev) => keepCopyChecks(next, prev));
      setFailed("");
      setReloaded(
        `원본 분류가 변경되어 복사할 카테고리를 다시 불러왔습니다.${added ? ` 새로 추가된 분류 ${added.toLocaleString("ko-KR")}개는 체크하지 않았습니다.` : ""} 체크를 확인한 뒤 다시 복사해 주세요.`,
      );
      return next;
    } catch (e) {
      if (isSessionExpired(e)) return null;
      if (!(e instanceof BffError)) console.error("복사할 카테고리 다시 받기 실패", e);
      // 원본 리스트가 삭제됐거나(404) 연결이 끊긴 경우 - 이 창에서 다시 선택해도 풀리지 않으니 이유와 함께 닫았다 여는 길을 알린다
      const why = e instanceof BffError ? e.message : "복사할 카테고리를 다시 불러오지 못했습니다.";
      setFailed(`${why} 창을 닫았다 다시 열어 주세요.`);
      return null;
    }
  };

  const handleSave = async () => {
    if (busy || !choices) return;
    const next = name.trim();
    const found = {
      name: !next ? "리스트명을 입력해 주세요." : taken.includes(next) ? NAME_TAKEN : undefined,
      productList: productListId !== null ? undefined : productLists.length ? "상품 리스트를 선택해 주세요." : NO_PRODUCT_LIST,
    };
    setErrors(found);
    setFailed("");
    setReloaded("");
    if (found.name) return focus("name");
    if (noneChecked) return;
    if (productListId === null) return focus("product-list");
    setBusy(true);
    // 원본에 분류가 없던 채 열었으면 그 사이 생긴 분류가 체크 없이 모두 복사되지 않게 다시 확인한다 - 생겼으면 트리를 보이고 멈춘다
    if (source && !hasCategories) {
      const fresh = await reloadSource(source, true);
      if (!fresh || fresh.categories.length) return setBusy(false);
    }
    const input = { name: next, productListId };
    const result = await (source ? copy(standard ? "standard" : source.categoryListId, { ...input, categoryIds: hasCategories ? checked : undefined }) : create(input)).catch(
      unknownResult(word),
    );
    if (!result.ok) {
      markStale(result);
      // 그 사이 원본 분류가 삭제됐다(api CATEGORY_NOT_IN_SOURCE - code 없이 문구만 오므로 문구로 가른다) - 다시 받는 동안 [복사]를 막아 옛 체크로 또 보내지 않는다
      if (source && result.status === 400 && result.message === COPY_GONE) {
        setFailed(COPY_GONE);
        await reloadSource(source);
        return setBusy(false);
      }
      setBusy(false);
      if (result.message !== NAME_TAKEN) return setFailed(result.message);
      setErrors({ name: NAME_TAKEN });
      return focus("name");
    }
    toast(source ? `「${next}」 카테고리 리스트를 만들었습니다.` : `「${next}」를 등록했습니다. 1단계 분류부터 추가하세요.`);
    router.push(at(listHref(result.categoryListId)));
    onClose();
  };

  return (
    <WideDialog
      open={open}
      width="narrow"
      title={`카테고리 리스트 ${word}`}
      onClose={() => !busy && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={busy}>
            취소
          </Button>
          <Blocked floating reason={noneChecked && !busy ? COPY_NONE : undefined}>
            <Button type="submit" form={id} disabled={busy || !choices || noneChecked}>
              {word}
            </Button>
          </Blocked>
        </>
      }
    >
      <form
        id={id}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
        className="flex min-h-0 flex-col gap-[18px] overflow-y-auto"
      >
        {failed && <FailedBand message={failed} />}
        {reloaded && <NoticeBand tone="info" title={reloaded} />}
        {choicesFailed && <FailedBand message={choicesFailed} />}
        {source && (
          <p className="leading-[1.6] break-keep">
            「{source.name}」에서 체크한 분류(사용 여부 · 순서 포함)를 복사해 새 카테고리 리스트를 만듭니다. 붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 선택할 수 있고, 그 상품 리스트에
            있는 상품의 배정만 따라갑니다.
          </p>
        )}
        <FieldBox
          id={`${id}-name`}
          label="리스트명"
          required
          aside={
            <span className="ml-auto text-[13px] font-normal text-erp-muted">
              {name.length} / {NAME_MAX}
            </span>
          }
        >
          <TextField
            ref={focusOnOpen}
            id={`${id}-name`}
            placeholder="예: 가을 카테고리"
            maxLength={NAME_MAX}
            autoComplete="off"
            required
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((prev) => ({ ...prev, name: undefined }));
              setFailed("");
            }}
          />
          <FieldMessage id={`${id}-name-error`} message={errors.name} />
        </FieldBox>
        {source && (
          <FieldBox
            label="복사할 카테고리"
            required
            aside={
              hasCategories && (
                <span className="ml-auto text-[13px] font-normal text-erp-muted">
                  {nodesOf(copied ?? source).length.toLocaleString("ko-KR")} / {nodesOf(source).length.toLocaleString("ko-KR")}개 선택
                </span>
              )
            }
          >
            <CopyTree
              tree={source}
              checked={checked}
              describedBy={noneChecked ? `${id}-categories-error` : undefined}
              onToggle={(categoryId, on) => {
                setChecked((prev) => toggleCopyCategory(source, prev, categoryId, on));
                setFailed("");
              }}
            />
            <FieldMessage id={`${id}-categories-error`} message={noneChecked ? COPY_NONE : undefined} />
          </FieldBox>
        )}
        <FieldBox id={`${id}-product-list`} label="상품 리스트" required>
          <FindList
            id={`${id}-product-list`}
            label="상품 리스트"
            placeholder="상품 리스트 찾기"
            bordered
            value={productListId}
            empty={choicesFailed ? "상품 리스트를 불러오지 못했습니다." : choices ? NO_PRODUCT_LIST : "불러오는 중입니다."}
            noMatch="조건에 맞는 상품 리스트가 없습니다."
            invalid={!!errors.productList}
            describedBy={errors.productList ? `${id}-product-list-error` : undefined}
            items={productLists.map((p) => ({
              key: p.productListId,
              name: p.name,
              sub: `상품 ${p.productIds.length.toLocaleString("ko-KR")}개`,
              aside: (
                <>
                  {!p.isActive && <Badge tone="closed">비활성</Badge>}
                  {p.productListId === productListId && <span className="text-[12px] text-erp-brand">선택됨</span>}
                </>
              ),
            }))}
            onPick={(key) => {
              setPicked(key);
              setErrors((prev) => ({ ...prev, productList: undefined }));
              setFailed("");
            }}
          />
          <FieldMessage id={`${id}-product-list-error`} message={errors.productList} />
          {dropped > 0 && <GuideNote>선택한 상품 리스트에 없는 상품 {dropped.toLocaleString("ko-KR")}개는 배정에서 제외됩니다.</GuideNote>}
        </FieldBox>
      </form>
    </WideDialog>
  );
}

/** 「복사할 카테고리」 - 원본 분류 트리(1단계 아래 2단계 들여쓰기). 1단계를 켜고 끄면 2단계도 함께, 2단계 일부만 체크하면 1단계는 「일부 선택」 */
function CopyTree({ tree, checked, describedBy, onToggle }: { tree: CategoryTree; checked: number[]; describedBy?: string; onToggle: (categoryId: number, on: boolean) => void }) {
  if (!tree.categories.length) return <p className="text-[14px] text-erp-muted">복사할 분류가 없습니다. 분류 없이 새 카테고리 리스트를 만듭니다.</p>;
  const row = (node: { categoryId: number; name: string; isActive: boolean }, level: 1 | 2) => {
    const state = copyCheckOf(tree, checked, node.categoryId);
    return (
      // 긴 분류명은 말줄임 - 공통 Checkbox 라벨이 줄어들 수 있게 감싸는 쪽이 min-w-0 을 준다
      <li key={node.categoryId} className={`flex min-h-[34px] min-w-0 items-center [&>label]:min-w-0 ${level === 2 ? "pl-[28px]" : ""}`}>
        <Checkbox
          label={
            <span className={`flex min-w-0 items-center gap-[6px] ${level === 1 ? "font-medium" : ""}`}>
              <span className="truncate">{node.name}</span>
              {!node.isActive && <Badge tone="off">미사용</Badge>}
            </span>
          }
          checked={state.checked}
          indeterminate={state.indeterminate}
          aria-describedby={describedBy}
          onChange={(e) => onToggle(node.categoryId, e.target.checked)}
        />
      </li>
    );
  };
  return (
    <ul aria-label="복사할 카테고리" className="flex max-h-[240px] flex-col overflow-y-auto rounded-[2px] border border-erp-field-line px-[10px] py-[4px]">
      {tree.categories.flatMap((top) => [row(top, 1), ...top.children.map((child) => row(child, 2))])}
    </ul>
  );
}
