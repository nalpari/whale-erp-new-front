"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ConfirmDialog, useAction, useToast } from "@/components/common";
import { withBack } from "../contract-list";
import { useCurrentBp } from "@/components/site/session-gate";
import { bpPath } from "@/lib/bp-path";
import { resendInvitation, type ResendInvitationResult } from "./actions";
import { invitationResendCopy, invitationResentToast, sendFailureOf } from "./send-model";
import { NameMarked } from "./name-marked";

// 가입 초대 재발송(WHALEERP-803, CTR-23). 가입 전 직원을 종이 계약으로 등록하면 가입 초대가 가는데, 만료(30일)됐거나 나가지 못했을 때
// 상세에서 다시 보낸다 — api canResendInvitation 이 참일 때만 보인다. 계약은 서명 완료 그대로다.
// 접수 여부를 모르면(recheck) 보내기를 막고 상세를 다시 읽는다 — 다시 눌러 두 번 가지 않게(재발송과 같다). 그사이 보낼 수 없게 됐으면
// (blocked — 가입 · 퇴직 처리) 보내기만 막고 까닭 문장을 남긴 뒤, 창을 닫을 때 다시 읽는다.
export function InvitationResendButton({ contractId, name, back }: { contractId: number; name: string | null; back: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const bp = useCurrentBp().bpCodeId;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  // 그사이 보낼 수 없게 됐다(가입 · 퇴직 처리) — 창을 닫을 때 상세를 다시 읽어 낡은 버튼을 걷는다(재발송의 blocked 와 같다)
  const [blocked, setBlocked] = useState(false);
  const [pending, start] = useTransition();
  const resend = useAction(resendInvitation, { text: "발송중입니다." });
  const copy = invitationResendCopy(name);

  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        가입 초대 재발송
      </Button>
      <ConfirmDialog
        open={open}
        title={copy.title}
        confirmLabel={pending ? "보내는 중" : "재발송"}
        busy={pending}
        confirmDisabled={locked}
        onCancel={() => {
          setOpen(false);
          setError("");
          setLocked(false);
          if (blocked) {
            setBlocked(false);
            // 등록 때 실패 안내(?send=)로 왔다면 쿼리도 지운다 — 버튼이 사라졌는데 띠가 「[가입 초대 재발송]으로 다시 보내 주세요」로 남지 않게
            if (searchParams.has("send") || searchParams.has("document")) router.replace(bpPath(bp, withBack(`/contracts/${contractId}`, back)));
            else router.refresh();
          }
        }}
        onConfirm={() =>
          start(async () => {
            let result: ResendInvitationResult;
            try {
              result = await resend(contractId);
            } catch (e) {
              console.error("가입 초대 재발송 호출이 끊김", contractId, e);
              // 서버 액션 호출 자체가 끊겼다 — api 는 이미 보냈을 수 있어 「모름」으로 다룬다(재발송과 같다)
              result = sendFailureOf(null, undefined, "");
            }
            if (result.ok) {
              setOpen(false);
              setError("");
              // 실제로 보낸 것(api 가 다시 판별 — 가입 초대 · 소속 추가 확인 · 복귀 확인)으로 알린다
              toast(invitationResentToast(result.draftAction));
              // 등록 때 보내기 실패 안내(?send=)로 왔다면 쿼리를 지운다 — 남아 있으면 「보내지 못했습니다」를 보고 또 누른다(재발송과 같다)
              if (searchParams.has("send") || searchParams.has("document")) router.replace(bpPath(bp, withBack(`/contracts/${contractId}`, back)));
              return;
            }
            setError(result.error);
            if (result.recheck || result.blocked) setLocked(true);
            if (result.blocked) setBlocked(true);
            if (result.recheck) router.refresh();
          })
        }
      >
        {copy.body.map((line, i) => (
          <p key={i}>
            <NameMarked line={line} name={name} />
          </p>
        ))}
        {error && (
          <p className="mt-[6px] text-erp-off" aria-live="polite">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
