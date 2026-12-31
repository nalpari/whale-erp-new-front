"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, Checkbox, FailedBand, FieldMessage, GuideNote, TextField, useAction, useToast } from "@/components/common";
import { FieldBox, focusOnOpen, unknownResult, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import type { ProductListView } from "@/lib/product-lists";
import { CLOSED, NAME_MAX, productListCopyName } from "../product-form-model";
import { useBpPath } from "../product-parts";
import { copyProductListAction } from "./actions";

/** 열 때 기본 이름을 전체 선택한다 - 새 이름을 바로 입력할 수 있게. 모듈 함수라 다시 그려도 다시 선택하지 않는다 */
function focusAndSelect(el: HTMLInputElement | null) {
  focusOnOpen(el);
  el?.select();
}

/**
 * 상품 리스트 복사 팝업 - POST /products/lists/:id/copies. 포함한 상품을 같은 순서로 새 리스트(늘 비활성)에 복사하고, 체크하면 적용 점포도 복사한다.
 * 폐점 · 삭제한 점포는 api 가 제외한다. 카테고리 리스트 · 가격 리스트 · 점포 상품 관리의 판매 일정은 복사하지 않는다. 만들면 새 상세로 간다
 */
export function ListCopyDialog({ list: loadedList, open, onClose }: { list: Pick<ProductListView, "productListId" | "name" | "productCount" | "stores">; open: boolean; onClose: () => void }) {
  // 팝업을 연 때의 원본으로 고정한다 - 열린 채 상세가 새로 와도 안내 숫자와 기본 이름이 바뀌지 않게
  const [list] = useState(loadedList);
  const id = useId();
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const copy = useAction(copyProductListAction, { kind: "create" });
  const [name, setName] = useState(() => productListCopyName(list.name));
  const [includeStores, setIncludeStores] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const closed = list.stores.filter((s) => s.storeStatusCode === CLOSED).length;
  const openStores = list.stores.length - closed;

  const handleSave = async () => {
    if (busy) return;
    const next = name.trim();
    setFailed("");
    if (!next) {
      setError("리스트명을 입력해 주세요.");
      return document.getElementById(`${id}-name`)?.focus();
    }
    setBusy(true);
    // 체크를 해제했거나 복사할 점포가 없으면 false 를 보낸다(생략하지 않는다 - api 필수 값)
    const result = await copy(list.productListId, next, includeStores && openStores > 0).catch(unknownResult("복사"));
    if (!result.ok) {
      setBusy(false);
      markStale(result);
      return setFailed(result.message);
    }
    // 옮기는 동안 busy 를 풀지 않는다 - 다시 누르면 같은 복사본이 하나 더 생긴다
    toast(`「${next}」 상품 리스트를 복사했습니다.`);
    router.push(at(`/products/lists/${result.productListId}`));
  };

  return (
    <WideDialog
      open={open}
      width="narrow"
      title="상품 리스트 복사"
      onClose={() => !busy && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={busy}>
            취소
          </Button>
          <Button type="submit" form={id} disabled={busy}>
            복사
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
        className="flex flex-col gap-[18px]"
      >
        {failed && <FailedBand message={failed} />}
        <p className="leading-[1.6] break-keep break-words">
          {list.productCount
            ? `「${list.name}」에 포함한 상품 ${list.productCount.toLocaleString("ko-KR")}개를 같은 순서로 복사해 새 상품 리스트를 만듭니다.`
            : `「${list.name}」에 포함한 상품이 없어 빈 상품 리스트를 만듭니다.`}
        </p>
        <FieldBox id={`${id}-name`} label="리스트명" required aside={<span className="ml-auto text-[13px] font-normal text-erp-muted">{name.length} / {NAME_MAX}</span>}>
          <TextField
            ref={focusAndSelect}
            id={`${id}-name`}
            placeholder="예: 겨울 메뉴"
            maxLength={NAME_MAX}
            autoComplete="off"
            required
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-name-error` : undefined}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
              setFailed("");
            }}
          />
          <FieldMessage id={`${id}-name-error`} message={error} />
        </FieldBox>
        <FieldBox label="적용 점포">
          {/* 복사할 점포가 없으면 막고 흐리게(40%) 표시한다 - 공통 Checkbox 는 막혀도 모양이 그대로라 누를 수 있는 것처럼 보였다 */}
          <div className={openStores === 0 ? "w-fit cursor-not-allowed opacity-40 [&_label]:pointer-events-none" : "w-fit"}>
            <Checkbox
              label={`적용 점포도 함께 복사${openStores ? ` (${openStores.toLocaleString("ko-KR")}곳)` : ""}`}
              checked={includeStores && openStores > 0}
              disabled={busy || openStores === 0}
              onChange={(e) => setIncludeStores(e.target.checked)}
            />
          </div>
          {openStores === 0 ? (
            <GuideNote>{closed ? "적용 점포가 모두 폐점 점포라 복사할 점포가 없습니다." : "복사할 적용 점포가 없습니다."}</GuideNote>
          ) : (
            closed > 0 && <GuideNote>폐점한 점포 {closed.toLocaleString("ko-KR")}곳은 복사되지 않습니다.</GuideNote>
          )}
        </FieldBox>
        <div className="flex flex-col gap-[8px]">
          <GuideNote>카테고리 리스트 · 가격 리스트와 점포 상품 관리의 판매 일정은 복사되지 않습니다.</GuideNote>
          <GuideNote>복사한 리스트는 비활성 상태로 등록됩니다.</GuideNote>
        </div>
      </form>
    </WideDialog>
  );
}
