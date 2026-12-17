"use client";

import { useState } from "react";
import { Button, FailedBand, useAction, useToast } from "@/components/common";
import { saveFailedText, unknownResult, useDetail, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import type { ProductChoices, ProductDetail } from "@/lib/products";
import { updateProductStoresAction } from "../actions";
import { CLOSED, isClosedOnly } from "../product-form-model";
import { TargetStoresField, type TargetStores } from "../target-stores";

/** 상세의 [대상 점포 설정] - 상품의 다른 값은 건드리지 않고 대상 점포만 저장한다 */
export function ProductStoresDialog({ product: loadedProduct, open, onClose }: { product: ProductDetail; open: boolean; onClose: () => void }) {
  // 팝업을 연 때의 상세로 고정한다 - 열린 채 새 상세가 오면 점포는 옛 값인데 updatedAt 만 새 값이라 다른 관리자가 고친 것을 모르고 덮어쓴다
  const [product] = useState(loadedProduct);
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const save = useAction(updateProductStoresAction, { kind: "update" });
  const { detail: choices, failed: choicesFailed } = useDetail<ProductChoices>("/products/choices");
  const closed = product.stores.filter((s) => s.storeStatusCode === CLOSED);
  const [value, setValue] = useState<TargetStores>({ isAllStores: product.isAllStores, stores: product.stores.filter((s) => s.storeStatusCode !== CLOSED) });
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (busy) return;
    setFailed("");
    if (!value.isAllStores && !value.stores.length && !isClosedOnly(product.stores)) return setError("대상 점포를 골라 주세요.");
    setBusy(true);
    const result = await save(product.productId, {
      isAllStores: value.isAllStores,
      storeIds: value.isAllStores ? [] : value.stores.map((s) => s.storeId),
      updatedAt: product.updatedAt,
    }).catch(unknownResult("대상 점포 저장"));
    setBusy(false);
    if (!result.ok) {
      markStale(result);
      return setFailed(saveFailedText(result));
    }
    toast("saved");
    onClose();
  };

  return (
    <WideDialog
      open={open}
      width="form"
      title="대상 점포 설정"
      onClose={() => !busy && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={busy}>
            취소
          </Button>
          <Button onClick={() => void handleSave()} disabled={busy}>
            저장
          </Button>
        </>
      }
    >
      <div className="flex min-h-[280px] flex-col gap-[18px]">
        {failed && <FailedBand message={failed} />}
        <TargetStoresField
          value={value}
          closed={closed}
          options={choices?.stores ?? []}
          loading={!choices && !choicesFailed}
          failed={choicesFailed}
          error={error}
          onChange={(next) => {
            setValue(next);
            setError("");
            setFailed("");
          }}
        />
      </div>
    </WideDialog>
  );
}
