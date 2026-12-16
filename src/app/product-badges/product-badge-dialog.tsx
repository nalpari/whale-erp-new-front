"use client";

import { useId, useState } from "react";
import { Button, ConfirmDialog, FailedBand, FieldMessage, Radio, TextField, useAction, useToast } from "@/components/common";
import { ActiveToggle, DeleteButton, FieldBox, focusOnOpen, InfoBox, saveFailedText, unknownResult, useDetail, useRefreshOnClose } from "@/components/base-info/parts";
import { WideDialog } from "@/components/site/wide-dialog";
import { BADGE_PALETTE, isLightColor } from "@/lib/badge-colors";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate, wasUpdated } from "@/lib/format";
import type { ProductBadgeClass, ProductBadgeDetail } from "@/lib/product-badges";
import { createProductBadgeAction, deleteProductBadgeAction, updateProductBadgeAction } from "./actions";
import { BadgePill } from "./badge-pill";
import { ColorPalette } from "./color-palette";
import { BADGE_CLASSES, isNameTaken, NAME_MAX } from "./product-badges-query";

type Props = {
  open: boolean;
  badgeClasses: EnumValue[];
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
};

type BadgeInput = { badgeClass: ProductBadgeClass; name: string; color: string; isActive: boolean };

/** 등록(0) · 수정 팝업. 수정은 열 때 상세를 받는다 */
export function ProductBadgeDialog({ productBadgeId, ...props }: Props & { productBadgeId: number }) {
  return productBadgeId ? <EditDialog productBadgeId={productBadgeId} {...props} /> : <BadgeDialog {...props} detail={undefined} canUpdate canDelete={false} />;
}

function EditDialog({ productBadgeId, ...props }: Props & { productBadgeId: number }) {
  const { detail, failed, gone } = useDetail<ProductBadgeDetail>(`/product-badges/${productBadgeId}`);
  return <BadgeDialog {...props} detail={detail} loadFailed={failed} gone={gone} />;
}

/**
 * 명칭은 분류가 달라도 BP 안에서 겹치지 않는다 - 판정은 api 가 하고(409), 문구를 명칭 칸 아래에 보인다.
 * 수정은 상세의 updatedAt 을 함께 보낸다. 다른 관리자가 먼저 고친 409 는 위 띠로 알린다.
 * 수정 권한이 없으면 칸을 읽기 전용으로 두고 [저장] 없이 [닫기]를 둔다. [삭제]는 삭제 권한을 따로 본다.
 * detail - 등록이면 없고(undefined), 수정에서 아직 받는 중이면 null 이다. 받는 동안에도 같은 창을 둔다 - 창을 바꿔 끼우면 닫을 때 포커스가 연 버튼으로 돌아가지 않는다.
 */
function BadgeDialog({ open, badgeClasses, canUpdate, canDelete, onClose, detail, loadFailed, gone }: Props & { detail: ProductBadgeDetail | null | undefined; loadFailed?: string | null; gone?: boolean }) {
  const id = useId();
  const toast = useToast();
  const { markStale, close } = useRefreshOnClose(onClose, gone);
  const create = useAction(createProductBadgeAction, { kind: "create" });
  const update = useAction(updateProductBadgeAction, { kind: "update" });
  const remove = useAction(deleteProductBadgeAction, { kind: "delete" });
  const [nameError, setNameError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const isNew = detail === undefined;
  const readOnly = !canUpdate;

  const handleSave = async (input: BadgeInput) => {
    if (busy || detail === null) return;
    setFailed("");
    setBusy(true);
    const result = await (detail ? update(detail.productBadgeId, { ...input, updatedAt: detail.updatedAt }) : create(input)).catch(unknownResult(detail ? "저장" : "등록"));
    setBusy(false);
    if (result.ok) {
      toast(`「${input.name}」 뱃지를 ${detail ? "저장" : "등록"}했습니다.`);
      return onClose();
    }
    markStale(result);
    if (isNameTaken(result)) {
      setNameError(result.message);
      document.getElementById(`${id}-name`)?.focus();
    } else setFailed(saveFailedText(result));
  };

  const handleDelete = async () => {
    if (!detail) return;
    setBusy(true);
    const result = await remove(detail.productBadgeId).catch(unknownResult("삭제"));
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      markStale(result);
      return setFailed(result.message);
    }
    toast(`「${detail.name}」 뱃지를 삭제했습니다.`);
    onClose();
  };

  return (
    <>
      <WideDialog
        open={open}
        width="form"
        title={isNew ? "상품 뱃지 등록" : readOnly ? "상품 뱃지 상세" : "상품 뱃지 수정"}
        onClose={() => !busy && close()}
        footer={
          <>
            {detail && canDelete && (
              <DeleteButton
                disabled={busy}
                blockedReason={detail.isDeletable ? undefined : "뱃지를 단 상품이 있어 삭제할 수 없습니다. 비활성으로 바꿔 주세요."}
                onClick={() => setConfirming(true)}
              />
            )}
            <Button variant="off" onClick={close} disabled={busy}>
              {readOnly ? "닫기" : "취소"}
            </Button>
            {!readOnly && (
              <Button type="submit" form={id} disabled={busy || detail === null}>
                {isNew ? "등록" : "저장"}
              </Button>
            )}
          </>
        }
      >
        <div className="flex min-h-0 flex-col gap-[18px] overflow-y-auto">
          {(failed || loadFailed) && <FailedBand message={failed || loadFailed || ""} />}
          {detail === null ? (
            !loadFailed && <p className="flex min-h-[480px] items-center justify-center text-erp-muted">불러오는 중입니다.</p>
          ) : (
            <BadgeForm
              id={id}
              detail={detail}
              badgeClasses={badgeClasses}
              readOnly={readOnly}
              nameError={nameError}
              onNameError={setNameError}
              onNameChange={() => {
                setNameError("");
                setFailed("");
              }}
              onSubmit={handleSave}
            />
          )}
        </div>
      </WideDialog>
      {/* 확인창은 팝업 밖에 둔다 - 안에 두면 확인창의 Esc 가 React 트리를 따라 팝업까지 닫는다 */}
      <ConfirmDialog open={confirming} title="상품 뱃지 삭제" confirmLabel="삭제" busy={busy} onConfirm={handleDelete} onCancel={() => setConfirming(false)}>
        「{detail?.name}」 뱃지를 삭제할까요?
      </ConfirmDialog>
    </>
  );
}

function BadgeForm({
  id,
  detail,
  badgeClasses,
  readOnly,
  nameError,
  onNameError,
  onNameChange,
  onSubmit,
}: {
  id: string;
  detail?: ProductBadgeDetail;
  badgeClasses: EnumValue[];
  readOnly: boolean;
  nameError: string;
  onNameError: (message: string) => void;
  onNameChange: () => void;
  onSubmit: (input: BadgeInput) => void;
}) {
  const [badgeClass, setBadgeClass] = useState<ProductBadgeClass>(detail?.badgeClass ?? "MARKETING");
  const [name, setName] = useState(detail?.name ?? "");
  const [cell, setCell] = useState(detail ? BADGE_PALETTE.indexOf(detail.color) : -1);
  const [isActive, setIsActive] = useState(detail?.isActive ?? true);
  const [colorError, setColorError] = useState("");
  const color = cell >= 0 ? BADGE_PALETTE[cell] : undefined;

  const handleSubmit = () => {
    if (readOnly) return;
    const trimmed = name.trim();
    onNameError(trimmed ? "" : "명칭을 입력해 주세요.");
    setColorError(color ? "" : "색상을 선택해 주세요.");
    if (!trimmed) return document.getElementById(`${id}-name`)?.focus();
    if (!color) return document.querySelector<HTMLElement>(`[id="${id}"] [data-palette] button`)?.focus();
    onSubmit({ badgeClass, name: trimmed, color, isActive });
  };

  return (
    <form
      id={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
      className="flex flex-col gap-[18px]"
    >
      {detail && (
        <InfoBox
          items={[
            ["등록", formatDate(detail.createdAt)],
            ["최종수정", wasUpdated(detail.createdAt, detail.updatedAt) ? formatDate(detail.updatedAt) : "-"],
          ]}
        />
      )}
      <div className="flex gap-[18px]">
        <FieldBox label="분류" required>
          <div role="radiogroup" aria-label="분류" className="flex h-[34px] items-center gap-[24px]">
            {BADGE_CLASSES.map((c) => (
              <Radio key={c} name={`${id}-class`} label={labelOf(badgeClasses, c)} value={c} checked={badgeClass === c} disabled={readOnly} onChange={() => setBadgeClass(c)} />
            ))}
          </div>
          <p className="text-[13px] leading-[1.5] text-erp-label">마케팅은 NEW · BEST 처럼 파는 쪽이 붙이는 표시, 속성은 HOT · ICED 처럼 상품의 성질입니다.</p>
        </FieldBox>
        <FieldBox
          id={`${id}-name`}
          label="명칭"
          required
          aside={
            <span className="text-[13px] font-normal text-erp-muted">
              {name.length} / {NAME_MAX}
            </span>
          }
        >
          <TextField
            id={`${id}-name`}
            ref={focusOnOpen}
            maxLength={NAME_MAX}
            placeholder="예: NEW, HOT"
            autoComplete="off"
            value={name}
            readOnly={readOnly}
            aria-invalid={!!nameError || undefined}
            aria-describedby={nameError ? `${id}-name-message` : undefined}
            onChange={(e) => {
              setName(e.target.value);
              onNameChange();
            }}
          />
          <FieldMessage id={`${id}-name-message`} message={nameError} />
        </FieldBox>
      </div>
      <FieldBox label="색상" required>
        <div className="flex items-start gap-[18px]">
          <ColorPalette
            cell={cell}
            disabled={readOnly}
            describedBy={colorError ? `${id}-color-message` : undefined}
            onPick={(next) => {
              setCell(next);
              setColorError("");
            }}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-[12px]">
            <p className="text-[13px] text-erp-label">고른 색</p>
            <p className="flex items-center gap-[8px]">
              <span aria-hidden="true" className="size-[20px] rounded-[2px] border border-erp-button-line" style={{ background: color }} />
              <span className="font-mono text-[14px] text-erp-ink">{color ?? "-"}</span>
            </p>
            <p className="text-[13px] text-erp-label">미리보기</p>
            <p>
              <BadgePill name={name.trim() || "명칭"} color={color} />
            </p>
            {color && isLightColor(color) && <p className="text-[13px] leading-[1.5] text-erp-label">밝은 색은 흰 글자가 잘 보이지 않을 수 있습니다.</p>}
          </div>
        </div>
        <FieldMessage id={`${id}-color-message`} message={colorError} />
      </FieldBox>
      <FieldBox label="상태">
        <ActiveToggle label="상태" checked={isActive} disabled={readOnly} onChange={setIsActive} />
        <p className="text-[13px] leading-[1.5] text-erp-label">비활성 뱃지는 상품 등록에서 새로 고를 수 없습니다. 이미 단 상품에는 그대로 보입니다.</p>
      </FieldBox>
    </form>
  );
}
