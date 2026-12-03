"use client";

import { useState, useTransition } from "react";
import { Button, ConfirmDialog, useAction } from "@/components/common";
import { deleteContract } from "./actions";

// 임시저장 삭제. 누르면 확인창으로 한 번 더 묻는다.
export function DeleteDraftButton({ contractId, back, cancelLabel = "취소" }: { contractId: number; back: string; cancelLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const remove = useAction(deleteContract, { kind: "delete" });

  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        삭제
      </Button>
      <ConfirmDialog
        open={open}
        title="작성 중인 근로계약서를 삭제하시겠습니까?"
        confirmLabel={pending ? "삭제 중" : "삭제"}
        // 닫는 버튼 이름 — 폼 버튼 줄에서는 「계속 작성」(2026-12-02 사용자 지정), 폼이 없는 안내 줄(권한 없음 · 근무지 거절)에서는 기본 「취소」
        cancelLabel={cancelLabel}
        busy={pending}
        onCancel={() => {
          setOpen(false);
          setError("");
        }}
        onConfirm={() =>
          start(async () => {
            // 성공하면 액션이 목록으로 보낸다. 돌아왔다면 실패다.
            const { error } = await remove(contractId, back);
            setError(error);
          })
        }
      >
        {/* 무엇이 사라지는지 말한다 — 나가기 확인창(「마지막 임시저장 이후 입력하거나 수정한 내용은 저장되지 않습니다.」 — 임시저장은 남는다)과 갈리게(2026-12-02 사용자 지정, 전엔 「삭제하면 되돌릴 수 없습니다.」) */}
        <p>임시저장한 내용이 모두 삭제되며, 다시 불러올 수 없습니다.</p>
        {error && (
          <p className="mt-[6px] text-erp-off" aria-live="polite">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
