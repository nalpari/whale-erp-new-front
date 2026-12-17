"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Badge, Button, FailedBand, FieldMessage, GuideNote, TextField, useAction, useToast } from "@/components/common";
import { FieldBox, focusOnOpen, unknownResult, useDetail, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import type { CategoryListChoices, CategoryTree } from "@/lib/categories";
import { useBpPath } from "../../products/product-parts";
import { copyCategoryListAction, createCategoryListAction } from "../actions";
import { copyNameOf, droppedCount, listHref, NAME_MAX, NAME_TAKEN, nodesOf } from "../category-model";
import { FindList } from "../category-parts";

const NO_PRODUCT_LIST = "카테고리 리스트가 없는 상품 리스트가 없습니다.";

/**
 * 카테고리 리스트 등록 · 복사 팝업. source 가 있으면 그 리스트를 복사한다. 붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 고른다(1:1, PL-25).
 * 만들면 그 리스트로 옮긴다. taken 은 쓰고 있는 이름 - 먼저 막고, 그 사이 생긴 것은 api 가 409 로 막는다.
 */
export function CategoryListDialog({ source, taken, open, onClose }: { source?: CategoryTree; taken: string[]; open: boolean; onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const create = useAction(createCategoryListAction, { kind: "create" });
  const copy = useAction(copyCategoryListAction, { kind: "create" });
  const { detail: choices, failed: choicesFailed } = useDetail<CategoryListChoices>("/categories/lists/choices");
  const productLists = choices?.productLists ?? [];
  const [name, setName] = useState(source ? copyNameOf(source.name, taken) : "");
  // 등록은 고를 것이 하나뿐이면 골라 둔다. 복사는 처음에 고르지 않는다(2026-12-14 사용자 결정)
  const [picked, setPicked] = useState<number | null>(null);
  const productListId = picked ?? (!source && productLists.length === 1 ? productLists[0].productListId : null);
  const [errors, setErrors] = useState<{ name?: string; productList?: string }>({});
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const word = source ? "복사" : "등록";
  const target = productLists.find((p) => p.productListId === productListId);
  const dropped = source && target ? droppedCount(source, target.productIds) : 0;
  const focus = (field: "name" | "product-list") => document.getElementById(`${id}-${field}`)?.focus();

  const handleSave = async () => {
    if (busy || !choices) return;
    const next = name.trim();
    const found = {
      name: !next ? "리스트명을 입력해 주세요." : taken.includes(next) ? NAME_TAKEN : undefined,
      productList: productListId !== null ? undefined : productLists.length ? "상품 리스트를 골라 주세요." : NO_PRODUCT_LIST,
    };
    setErrors(found);
    setFailed("");
    if (found.name) return focus("name");
    if (productListId === null) return focus("product-list");
    setBusy(true);
    const input = { name: next, productListId };
    const result = await (source ? copy(source.categoryListId, input) : create(input)).catch(unknownResult(word));
    if (!result.ok) {
      setBusy(false);
      markStale(result);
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
          <Button type="submit" form={id} disabled={busy || !choices}>
            {word}
          </Button>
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
        {choicesFailed && <FailedBand message={choicesFailed} />}
        {source && (
          <p className="leading-[1.6] break-keep">
            「{source.name}」의 분류 {nodesOf(source).length.toLocaleString("ko-KR")}개(사용 여부 · 순서 포함)를 복사해 새 카테고리 리스트를 만듭니다. 붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 고를 수 있고, 그
            상품 리스트에 있는 상품의 배정만 따라갑니다.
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
          {dropped > 0 && <GuideNote>고른 상품 리스트에 없는 상품 {dropped.toLocaleString("ko-KR")}개는 배정에서 빠집니다.</GuideNote>}
        </FieldBox>
      </form>
    </WideDialog>
  );
}
