"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Badge, Button, ConfirmDialog, DateField, FormRow, RequiredMark, Textarea, useAction, useToast } from "@/components/common";
import { usePagePermission } from "@/components/site/session-gate";
import { NOTICE_MAX, NOTICE_STATE_LABEL, noticeStatusText, validateNotice, type NoticeErrors, type NoticeState } from "@/lib/store-notice";
import type { StoreDetail, StoreNotice, StoreNoticeInput } from "@/lib/store-types";
import { deleteStoreNoticeAction, saveStoreNoticeAction, type ActionFailure } from "../actions";
import { FieldMessage } from "../store-parts";

/** 게시 중 파랑 · 게시 예정 노랑 · 게시 종료 회색(2026-12-16 사용자 지정). 노랑은 이용약관 「시행 예정」과 같은 색이고 토큰이 없다 */
function StateBox({ state, children }: { state: NoticeState; children: string }) {
  if (state === "scheduled") return <span className="inline-block rounded-[2px] bg-[#fff6e5] px-[4px] py-[2px] text-[14px] font-medium text-[#956013]">{children}</span>;
  return <Badge tone={state === "posting" ? "on" : "closed"}>{children}</Badge>;
}

/** 점포코드 줄의 공지 상태 — 「공지 게시 중 2026-12-31까지」 전체를 한 색 상자로 둔다(2026-12-16 사용자 지정) */
export function StoreNoticeStatus({ notice, state }: { notice: StoreNotice; state: NoticeState }) {
  return (
    <>
      {/* #d9d9d9 — DESIGN.md 의 값 구분선, Figma 전용 색이라 토큰이 없다 */}
      <span className="h-[11px] w-px bg-[#d9d9d9]" />
      <StateBox state={state}>{noticeStatusText(notice, state)}</StateBox>
    </>
  );
}

const UNKNOWN =
  (what: string) =>
  (error: unknown): ActionFailure => {
    console.error(`점포 공지 ${what} 호출 실패`, error);
    return { ok: false, message: `공지 ${what} 결과를 확인하지 못했습니다.` };
  };

const EMPTY: StoreNoticeInput = { content: "", startDate: "", endDate: "" };

/**
 * 상세 맨 위 버튼 줄의 맨 앞 버튼 — [공지 등록] · [공지 수정], 고칠 수 없으면 공지가 있을 때만 [공지 보기](spec-store S-STRINF).
 * 고칠 수 없는 때는 폐점 · 소속 BP 미사용(탈퇴) · 수정 권한 없음이다. 화면은 이때 [공지 보기]로 바꿔 보이고, 최종 판단은 api(403 · 409)다.
 * 점포 수정 화면을 거치지 않고 팝업의 [저장]이 바로 저장한다. 점포 등록 · 수정 화면에는 공지 칸이 없다.
 */
export function StoreNoticeButton({ store, state }: { store: StoreDetail; state: NoticeState | null }) {
  const router = useRouter();
  const toast = useToast();
  const can = usePagePermission();
  const saveNotice = useAction(saveStoreNoticeAction, { overlay: false });
  const deleteNotice = useAction(deleteStoreNoticeAction, { overlay: false });
  const ids = useId();
  const [dialog, setDialog] = useState<"edit" | "delete" | "view" | null>(null);
  const [form, setForm] = useState<StoreNoticeInput>(EMPTY);
  const [errors, setErrors] = useState<NoticeErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  const notice = store.notice;
  const close = () => setDialog(null);

  if (!can.update || store.storeStatusCode === "CLOSED" || store.bpAccountStatusCode !== "ACTIVE") {
    if (!notice || !state) return null;
    return (
      <>
        <Button variant="soft" onClick={() => setDialog("view")}>
          공지 보기
        </Button>
        <ConfirmDialog open={dialog === "view"} title="점포 공지" wide confirmLabel="닫기" confirmVariant="off" cancelLabel={null} onConfirm={close} onCancel={close}>
          <p className="flex items-center gap-[10px]">
            <StateBox state={state}>{NOTICE_STATE_LABEL[state]}</StateBox>
            <span className="text-erp-label">
              {notice.startDate} ~ {notice.endDate}
            </span>
          </p>
          <p className="mt-[12px] break-words whitespace-pre-wrap">{notice.content}</p>
        </ConfirmDialog>
      </>
    );
  }

  const handleOpen = () => {
    setForm(notice ?? EMPTY);
    setErrors({});
    setFailure(null);
    setDialog("edit");
  };

  const set = (patch: Partial<StoreNoticeInput>, field: keyof NoticeErrors) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFailure(null);
  };

  /** 결과를 모르거나 점포가 없어졌으면(404) 화면을 새로 받는다 — 팝업의 입력은 그대로 둔다 */
  const fail = ({ status, message }: ActionFailure) => {
    // 409 는 그사이 폐점 · BP 미사용이 된 것이라 새로 받으면 이 팝업이 [공지 보기]로 바뀌어 사라진다 — 문구를 토스트로 남긴다
    if (status === 409) {
      close();
      toast(message);
      router.refresh();
      return;
    }
    setFailure(status === undefined ? `${message} 화면을 다시 불러왔으니 처리됐는지 확인한 뒤 다시 시도해 주세요.` : message);
    if (status === undefined || status === 404) router.refresh();
  };

  const handleSave = () => {
    const found = validateNotice(form);
    setErrors(found);
    if (found.dates || found.content) {
      const key = !found.dates ? "content" : form.startDate ? "end" : "start";
      document.getElementById(`${ids}-${key}`)?.querySelector<HTMLElement>("input, textarea")?.focus();
      return;
    }
    startBusy(async () => {
      const result = await saveNotice(store.storeId, { ...form, content: form.content.trim() }).catch(UNKNOWN("저장"));
      if (!result.ok) return fail(result);
      close();
      toast("saved");
      router.refresh();
    });
  };

  const handleDelete = () =>
    startBusy(async () => {
      const result = await deleteNotice(store.storeId).catch(UNKNOWN("삭제"));
      if (!result.ok) return fail(result);
      close();
      toast("deleted");
      router.refresh();
    });

  const dateCell = (key: "start" | "end", label: string) => {
    const name = key === "start" ? "startDate" : "endDate";
    return (
      <div id={`${ids}-${key}`} className="flex min-w-px flex-1 flex-col gap-[8px]">
        <span className="text-[14px] font-medium text-erp-label">
          {label}
          <RequiredMark />
        </span>
        <DateField aria-label={label} value={form[name]} onChange={(value) => set({ [name]: value }, "dates")} disabled={busy} />
      </div>
    );
  };

  return (
    <>
      <Button variant="soft" onClick={handleOpen}>
        {notice ? "공지 수정" : "공지 등록"}
      </Button>
      <ConfirmDialog
        open={dialog === "edit"}
        title="점포 공지"
        wide
        confirmLabel="저장"
        busy={busy}
        onConfirm={handleSave}
        onCancel={close}
        leading={
          notice && (
            <Button
              variant="soft"
              disabled={busy}
              onClick={() => {
                setFailure(null);
                setDialog("delete");
              }}
            >
              삭제
            </Button>
          )
        }
      >
        <div className="flex flex-col gap-[18px] pt-[6px]">
          <div className="flex flex-col gap-[8px]">
            <FormRow>
              {dateCell("start", "공지 시작일")}
              {dateCell("end", "공지 종료일")}
            </FormRow>
            <FieldMessage id={`${ids}-dates-message`} message={errors.dates} />
          </div>
          <label id={`${ids}-content`} className="flex flex-col gap-[8px]">
            <span className="text-[14px] font-medium text-erp-label">
              공지 내용
              <RequiredMark />
            </span>
            <Textarea
              rows={3}
              value={form.content}
              maxLength={NOTICE_MAX}
              placeholder={`${NOTICE_MAX}자 이내로 입력해 주세요.`}
              onChange={(e) => set({ content: e.target.value }, "content")}
              aria-required
              aria-invalid={errors.content ? true : undefined}
              aria-describedby={errors.content ? `${ids}-content-message` : undefined}
              disabled={busy}
            />
            {/* 오류 문구는 글자 수와 같은 줄 왼쪽(2026-12-16 사용자 지정) */}
            <span className="flex items-start justify-between gap-[10px]">
              <FieldMessage id={`${ids}-content-message`} message={errors.content} />
              <span className="ml-auto shrink-0 text-[13px] text-erp-label">
                {form.content.length} / {NOTICE_MAX}
              </span>
            </span>
          </label>
          {failure && (
            <p role="alert" className="text-erp-off">
              {failure}
            </p>
          )}
        </div>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "delete"} title="점포 공지를 삭제하시겠습니까?" confirmLabel="삭제" busy={busy} onConfirm={handleDelete} onCancel={close}>
        <p>삭제한 공지는 복구할 수 없습니다.</p>
        {failure && (
          <p role="alert" className="mt-[10px] text-erp-off">
            {failure}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
