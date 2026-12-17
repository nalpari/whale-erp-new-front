"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, FailedBand, FieldMessage, GuideNote, TextField, useAction, useToast } from "@/components/common";
import { FieldBox, focusOnOpen, saveFailedText, unknownResult, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import type { ProductListDetail } from "@/lib/product-lists";
import { NAME_MAX } from "../product-form-model";
import { ActiveBadge, useBpPath } from "../product-parts";
import { createProductListAction, renameProductListAction } from "./actions";

/** 상품 리스트 등록 · 이름 변경 팝업. list 가 없으면 등록이고, 만들면 그 상세로 간다 */
export function ListNameDialog({ list: loadedList, open, onClose }: { list?: Pick<ProductListDetail, "productListId" | "name" | "updatedAt">; open: boolean; onClose: () => void }) {
  // 팝업을 연 때의 상세로 고정한다 - 열린 채 새 상세가 오면 이름은 옛 값인데 updatedAt 만 새 값이라 다른 관리자가 고친 것을 모르고 덮어쓴다
  const [list] = useState(loadedList);
  const id = useId();
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const create = useAction(createProductListAction, { kind: "create" });
  const rename = useAction(renameProductListAction, { kind: "update" });
  const [name, setName] = useState(list?.name ?? "");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (busy) return;
    const next = name.trim();
    setFailed("");
    if (!next) {
      setError("리스트명을 입력해 주세요.");
      return document.getElementById(`${id}-name`)?.focus();
    }
    setBusy(true);
    if (list) {
      const result = await rename(list.productListId, next, list.updatedAt).catch(unknownResult("리스트명 저장"));
      setBusy(false);
      if (!result.ok) {
        markStale(result);
        return setFailed(saveFailedText(result));
      }
      toast("updated");
      return onClose();
    }
    const result = await create(next).catch(unknownResult("등록"));
    if (!result.ok) {
      setBusy(false);
      markStale(result);
      return setFailed(result.message);
    }
    // 옮기는 동안 busy 를 풀지 않는다 - 다시 누르면 같은 리스트가 하나 더 생긴다
    toast(`「${next}」 리스트를 등록했습니다.`);
    router.push(at(`/products/lists/${result.productListId}`));
  };

  return (
    <WideDialog
      open={open}
      width="narrow"
      title={list ? "리스트명 변경" : "상품 리스트 등록"}
      onClose={() => !busy && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={busy}>
            취소
          </Button>
          <Button type="submit" form={id} disabled={busy}>
            {list ? "저장" : "등록"}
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
        <FieldBox id={`${id}-name`} label="리스트명" required aside={<span className="ml-auto text-[13px] font-normal text-erp-muted">{name.length} / {NAME_MAX}</span>}>
          <TextField
            ref={focusOnOpen}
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
        {!list && (
          <FieldBox label="상태">
            <div>
              <ActiveBadge isActive={false} />
            </div>
            <GuideNote>비활성으로 만들어집니다. 상품을 넣은 뒤 상세에서 활성으로 바꿔 주세요.</GuideNote>
          </FieldBox>
        )}
      </form>
    </WideDialog>
  );
}
