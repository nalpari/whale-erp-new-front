"use client";

import { useState, useTransition } from "react";
import { Button, ConfirmDialog, useAction } from "@/components/common";
import { deleteContract } from "./actions";

// 임시저장 삭제. 누르면 확인창으로 한 번 더 묻는다.
export function DeleteDraftButton({ contractId, back }: { contractId: number; back: string }) {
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
        // 닫는 버튼은 동작 이름 — 화면 아래 [취소](작성 그만두기)와 이름이 같아 헷갈렸다. 이어 쓰기 화면에서만 쓴다(2026-12-02 사용자 지정)
        cancelLabel="계속 작성"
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
        {/* 무엇이 사라지는지 말한다 — 이어 쓰기 취소 확인창 「임시저장한 내용은 그대로 남습니다」와 짝(2026-12-02 사용자 지정, 전엔 「삭제하면 되돌릴 수 없습니다.」) */}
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
