"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { Button, Checkbox, FailedBand, FieldMessage, TextField, useAction, useToast } from "@/components/common";
import { ActiveToggle, FieldBox, focusOnOpen, unknownResult, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import { bff } from "@/lib/bff";
import type { OptionProductDuplicate, OptionProductNameAvailability } from "@/lib/option-products";
import { createOptionProductAction } from "./actions";
import { FAVORITE_MAX, NAME_MAX, priceOf } from "./option-products-query";
import { PriceInput } from "./price-input";

const CHECK_DELAY_MS = 300;

/**
 * 등록 팝업. 옵션 코드는 등록하면 api 가 매긴다. 이름은 치는 동안 겹치는 옵션이 있는지 확인해 그 옵션으로 가는 [열기]를 보인다
 * (공백 · 대소문자를 빼고 같으면 겹친다 - 판정은 api 가 한다). 확인이 실패해도 막지 않는다 - 저장할 때 api 가 다시 본다.
 */
export function OptionProductAddDialog({
  open,
  favoriteCount,
  canFavorite,
  onClose,
  onOpenExisting,
}: {
  open: boolean;
  favoriteCount: number;
  canFavorite: boolean;
  onClose: () => void;
  onOpenExisting: (optionProductId: number) => void;
}) {
  const id = useId();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose);
  const create = useAction(createOptionProductAction, { kind: "create" });
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [wantFavorite, setWantFavorite] = useState(false);
  const [duplicate, setDuplicate] = useState<OptionProductDuplicate | null>(null);
  const [nameError, setNameError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const full = favoriteCount >= FAVORITE_MAX;
  const favoriteBlocked = !isActive ? "(비활성은 넣을 수 없습니다)" : full ? `(즐겨찾기 ${FAVORITE_MAX}개가 다 찼습니다)` : "";
  const trimmed = name.trim();

  const check = useEffectEvent(async (value: string, alive: () => boolean) => {
    try {
      const { duplicate: found } = await bff<OptionProductNameAvailability>(`/option-products/name-availability?name=${encodeURIComponent(value)}`);
      if (alive()) setDuplicate(found);
    } catch (e) {
      console.warn("옵션 상품명 중복 확인 실패", e);
    }
  });
  useEffect(() => {
    // 등록하는 동안은 확인하지 않는다 - 방금 만든 자기 자신이 겹치는 이름으로 잡힌다
    if (!open || busy || !trimmed) return;
    let alive = true;
    const timer = setTimeout(() => void check(trimmed, () => alive), CHECK_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, busy, trimmed]);

  const focusName = () => document.getElementById(`${id}-name`)?.focus();

  const handleSubmit = async () => {
    if (busy) return;
    setFailed("");
    if (!trimmed) {
      setNameError("옵션 상품명을 입력해 주세요.");
      return focusName();
    }
    if (duplicate) return focusName();
    setBusy(true);
    const result = await create({ name: trimmed, extraPriceAmount: priceOf(price), isActive, isFavorite: canFavorite && wantFavorite && !favoriteBlocked }).catch(unknownResult("등록"));
    setBusy(false);
    if (result.ok) {
      toast(`「${trimmed}」 ${result.optionProductCode} 을 등록${result.favoriteOrder ? `하고 즐겨찾기 ${result.favoriteOrder}번째에 넣었` : "했"}습니다.`);
      return onClose();
    }
    markStale(result);
    if ("duplicate" in result && result.duplicate) {
      setDuplicate(result.duplicate);
      return focusName();
    }
    setFailed(result.message);
  };

  return (
    <WideDialog
      open={open}
      width="narrow"
      title="옵션 상품 등록"
      onClose={() => !busy && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={busy}>
            취소
          </Button>
          <Button type="submit" form={id} disabled={busy}>
            등록
          </Button>
        </>
      }
    >
      <form
        id={id}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex min-h-0 flex-col gap-[18px] overflow-y-auto"
      >
        {failed && <FailedBand message={failed} />}
        <FieldBox id={`${id}-name`} label="옵션 상품명" required>
          <TextField
            id={`${id}-name`}
            ref={focusOnOpen}
            maxLength={NAME_MAX}
            placeholder="예: 오트 우유 변경"
            autoComplete="off"
            value={name}
            aria-invalid={!!nameError || !!duplicate || undefined}
            aria-describedby={nameError || duplicate ? `${id}-name-message` : undefined}
            onChange={(e) => {
              setName(e.target.value);
              // 앞뒤 공백만 바뀌면 같은 이름이라 확인 결과를 그대로 둔다
              if (e.target.value.trim() !== trimmed) setDuplicate(null);
              setNameError("");
              setFailed("");
            }}
          />
          <FieldMessage id={`${id}-name-message`} message={nameError} />
          {duplicate && (
            <p id={`${id}-name-message`} role="alert" className="text-[13px] leading-[1.5] text-erp-off">
              이미 있는 옵션 상품입니다 - <b className="font-semibold">{duplicate.name}</b> {duplicate.optionProductCode}
              {duplicate.isActive ? "" : " (비활성)"}{" "}
              <button type="button" onClick={() => onOpenExisting(duplicate.optionProductId)} className="text-erp-link hover:underline">
                열기 ›
              </button>
            </p>
          )}
        </FieldBox>
        <FieldBox id={`${id}-price`} label="추가 가격" required>
          <PriceInput id={`${id}-price`} value={price} onChange={setPrice} />
        </FieldBox>
        <FieldBox label="상태">
          <ActiveToggle label="상태" checked={isActive} onChange={(next) => {
              setIsActive(next);
              setFailed("");
            }} />
        </FieldBox>
        {canFavorite && (
          <FieldBox label="즐겨찾기">
            <div className="flex items-center gap-[8px]">
              <Checkbox label="즐겨찾기에도 넣기" checked={wantFavorite && !favoriteBlocked} disabled={!!favoriteBlocked} onChange={(e) => {
                  setWantFavorite(e.target.checked);
                  setFailed("");
                }} />
              <span className="text-[13px] text-erp-label">{favoriteBlocked}</span>
            </div>
          </FieldBox>
        )}
      </form>
    </WideDialog>
  );
}
