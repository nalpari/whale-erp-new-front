"use client";

import { useId, useState } from "react";
import { Button, ConfirmDialog, DataTable, FailedBand, FieldMessage, SearchField, TextField, useAction, useToast } from "@/components/common";
import { ActiveToggle, DeleteButton, FieldBox, focusOnOpen, InfoBox, saveFailedText, unknownResult, useDetail, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import { formatDate, wasUpdated } from "@/lib/format";
import type { OptionProductDetail } from "@/lib/option-products";
import { deleteOptionProductAction, updateOptionProductAction } from "./actions";
import { StarButton } from "./favorites";
import { formatPriceInput, NAME_DUPLICATED, NAME_MAX, priceOf, usagesMatching } from "./option-products-query";
import { PriceInput } from "./price-input";

/** 쓰는 단위 상품이 이보다 많으면 찾기 칸을 둔다 */
const USAGE_SEARCH_FROM = 10;

/**
 * 수정 팝업 - 열 때 상세를 받는다. 머리의 별은 누르는 즉시 저장하고(즐겨찾기), 나머지는 [저장]으로 저장한다.
 * 저장은 상세의 updatedAt 을 함께 보낸다 - 그 사이 다른 관리자가 고쳤으면 api 가 409 로 알리고, 닫았다 다시 열면 최신 값을 받는다.
 * 수정 권한이 없으면 칸을 읽기 전용으로 두고 [저장] 없이 [닫기]를 둔다. [삭제]는 삭제 권한을 따로 본다.
 */
export function OptionProductEditDialog({
  open,
  optionProductId,
  refreshOnClose = false,
  favoriteOrder,
  canUpdate,
  canDelete,
  onToggleFavorite,
  onClose,
}: {
  open: boolean;
  optionProductId: number;
  /** 닫을 때 목록을 새로 받는다 - 목록이 옛 값일 수 있는 곳(등록 팝업의 중복 안내)에서 열었다 */
  refreshOnClose?: boolean;
  /** 즐겨찾기 몇 번째인지. 0 이면 즐겨찾기가 아니다 */
  favoriteOrder: number;
  canUpdate: boolean;
  canDelete: boolean;
  onToggleFavorite: (target: { optionProductId: number; name: string }, want: boolean) => Promise<string | null>;
  onClose: () => void;
}) {
  const formId = useId();
  const toast = useToast();
  const { detail, failed: loadFailed, gone } = useDetail<OptionProductDetail>(`/option-products/${optionProductId}`);
  const { markStale, close } = useRefreshOnClose(onClose, gone || refreshOnClose);
  const update = useAction(updateOptionProductAction, { kind: "update" });
  const remove = useAction(deleteOptionProductAction, { kind: "delete" });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [nameError, setNameError] = useState("");
  const [confirming, setConfirming] = useState(false);
  // 팝업을 연 뒤 상품에 쓰여 지울 수 없게 됐다(삭제 409) - 다시 누르지 않게 막는다
  const [refused, setRefused] = useState(false);

  const handleSave = async (input: { name: string; extraPriceAmount: number; isActive: boolean }) => {
    if (!detail || busy) return;
    setFailed("");
    if (!input.name) return setNameError("옵션 상품명을 입력해 주세요.");
    setBusy(true);
    const result = await update(optionProductId, { ...input, updatedAt: detail.updatedAt }).catch(unknownResult("저장"));
    setBusy(false);
    if (result.ok) {
      toast(`「${input.name}」을 저장했습니다.`);
      return onClose();
    }
    markStale(result);
    if (result.code === NAME_DUPLICATED) {
      setNameError(result.message);
      document.getElementById(`${formId}-name`)?.focus();
    } else setFailed(saveFailedText(result));
  };

  const handleDelete = async () => {
    if (!detail) return;
    setBusy(true);
    const result = await remove(optionProductId).catch(unknownResult("삭제"));
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      markStale(result);
      setRefused(result.status === 409);
      return setFailed(result.message);
    }
    toast(`「${detail.name}」을 삭제했습니다.`);
    onClose();
  };

  return (
    <>
      <WideDialog
        open={open}
        width="form"
        title={canUpdate ? "옵션 상품 수정" : "옵션 상품 상세"}
        titleAside={
          detail && (
            <span className="flex items-center gap-[4px] text-[14px] text-erp-label">
              <StarButton
                name={detail.name}
                favorite={favoriteOrder > 0}
                isActive={detail.isActive}
                readOnly={!canUpdate}
                onToggle={(want) => void onToggleFavorite(detail, want).then((message) => setFailed(message ?? ""))}
              />
              {favoriteOrder > 0 ? `즐겨찾기 ${favoriteOrder}번째` : "즐겨찾기"}
            </span>
          )
        }
        onClose={() => !busy && close()}
        footer={
          <>
            {detail && canDelete && (
              <DeleteButton
                disabled={busy}
                blockedReason={detail.isDeletable && !refused ? undefined : "쓰는 단위 상품이 있어 삭제할 수 없습니다. 비활성으로 바꿔 주세요."}
                onClick={() => setConfirming(true)}
              />
            )}
            <Button variant="off" onClick={close} disabled={busy}>
              {canUpdate ? "취소" : "닫기"}
            </Button>
            {canUpdate && (
              <Button type="submit" form={formId} disabled={busy || !detail}>
                저장
              </Button>
            )}
          </>
        }
      >
        <div className="flex min-h-0 flex-col gap-[18px] overflow-y-auto">
          {(failed || loadFailed) && <FailedBand message={failed || loadFailed || ""} />}
          {detail ? (
            <EditForm
              formId={formId}
              detail={detail}
              isFavorite={favoriteOrder > 0}
              readOnly={!canUpdate}
              nameError={nameError}
              onNameChange={() => {
                setNameError("");
                setFailed("");
              }}
              onSubmit={handleSave}
            />
          ) : (
            !loadFailed && <p className="flex min-h-[320px] items-center justify-center text-erp-muted">불러오는 중입니다.</p>
          )}
        </div>
      </WideDialog>
      {/* 확인창은 팝업 밖에 둔다 - 안에 두면 확인창의 Esc 가 React 트리를 따라 팝업까지 닫는다 */}
      <ConfirmDialog open={confirming} title="옵션 상품 삭제" confirmLabel="삭제" busy={busy} onConfirm={handleDelete} onCancel={() => setConfirming(false)}>
        「{detail?.name}」 옵션 상품을 삭제할까요?
      </ConfirmDialog>
    </>
  );
}

function EditForm({
  formId,
  detail,
  isFavorite,
  readOnly,
  nameError,
  onNameChange,
  onSubmit,
}: {
  formId: string;
  detail: OptionProductDetail;
  isFavorite: boolean;
  readOnly: boolean;
  nameError: string;
  onNameChange: () => void;
  onSubmit: (input: { name: string; extraPriceAmount: number; isActive: boolean }) => void;
}) {
  const [name, setName] = useState(detail.name);
  const [price, setPrice] = useState(formatPriceInput(String(detail.extraPriceAmount)));
  const [isActive, setIsActive] = useState(detail.isActive);
  const [keyword, setKeyword] = useState("");
  const { usages } = detail;
  const searchable = usages.length > USAGE_SEARCH_FROM;

  return (
    <>
      <InfoBox
        items={[
          ["옵션 코드", detail.optionProductCode],
          ["등록", formatDate(detail.createdAt)],
          ["최종수정", wasUpdated(detail.createdAt, detail.updatedAt) ? formatDate(detail.updatedAt) : "-"],
        ]}
      />
      <form
        id={formId}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (readOnly) return;
          if (!name.trim()) document.getElementById(`${formId}-name`)?.focus();
          onSubmit({ name: name.trim(), extraPriceAmount: priceOf(price), isActive });
        }}
        className="flex flex-col gap-[18px]"
      >
        <div className="flex gap-[18px]">
          <FieldBox id={`${formId}-name`} label="옵션 상품명" required>
            <TextField
              id={`${formId}-name`}
              ref={focusOnOpen}
              maxLength={NAME_MAX}
              autoComplete="off"
              value={name}
              readOnly={readOnly}
              aria-invalid={!!nameError || undefined}
              aria-describedby={nameError ? `${formId}-name-message` : undefined}
              onChange={(e) => {
                setName(e.target.value);
                onNameChange();
              }}
            />
            <FieldMessage id={`${formId}-name-message`} message={nameError} />
          </FieldBox>
          <FieldBox id={`${formId}-price`} label="추가 가격" required>
            <PriceInput id={`${formId}-price`} value={price} readOnly={readOnly} onChange={setPrice} />
          </FieldBox>
        </div>
        <FieldBox label="상태">
          <ActiveToggle label="상태" checked={isActive} disabled={readOnly} onChange={setIsActive} />
        </FieldBox>
      </form>
      {/* 활성에서 비활성으로 바꾸면 그 영향을 저장 전에 알린다(쓰는 단위 상품이 있을 때만) */}
      {detail.isActive && !isActive && usages.length > 0 && (
        <FailedBand
          message={`저장하면 단위 상품 ${detail.productCount}개의 부가서비스에서 이 옵션이 보이지 않습니다.${isFavorite ? " 즐겨찾기에서도 빠집니다." : ""}`}
        />
      )}
      <FieldBox
        label={
          <>
            이 옵션 상품을 쓰는 단위 상품 <span className="text-erp-ink">{detail.productCount}개</span>
          </>
        }
      >
        {searchable && <SearchField value={keyword} onValueChange={setKeyword} onSearch={setKeyword} aria-label="쓰는 단위 상품 찾기" placeholder="상품명 · SET 으로 찾기" />}
        {/* 5줄 높이까지만 보이고 넘치면 표 안에서만 스크롤한다. 찾기 칸이 있으면 줄이 줄어도 팝업이 흔들리지 않게 높이를 고정한다 */}
        <div
          className={`${searchable ? "h-[272px]" : "max-h-[272px]"} shrink-0 overflow-y-auto overscroll-contain border-b border-erp-thead-line [&_tbody_tr:last-child]:border-b-0 [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1]`}
        >
          <DataTable
            columns={[
              { header: "단위 상품", align: "left", cell: (u) => u.productName },
              { header: "SET", align: "left", width: "w-[220px]", cell: (u) => u.optionSetName },
            ]}
            rows={usagesMatching(usages, keyword)}
            // 한 상품에 같은 이름의 SET 이 둘일 수 있어 상품 · SET 이름만으로는 겹친다
            rowKey={(u) => usages.indexOf(u)}
            empty={usages.length ? "맞는 단위 상품이 없습니다." : "이 옵션을 넣은 단위 상품이 없습니다."}
          />
        </div>
      </FieldBox>
    </>
  );
}
