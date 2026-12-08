"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ConfirmDialog, useAction, useToast } from "@/components/common";
import { withBack } from "../contract-list";
import { useCurrentBp } from "@/components/site/session-gate";
import { bpPath } from "@/lib/bp-path";
import { sendContract, type ContractStatus, type SendContractResult } from "./actions";
import { RESEND_DONE, resendDialogCopy, sendFailureOf } from "./send-model";
import { NameMarked } from "./name-marked";

// 근로계약 재발송(WHALEERP-136). 보내기는 저장할 때 곧바로 하고(2026-10-19 재영), 이 버튼은 다시 보내기만 한다 — 발송 대기
// (가입 초대를 받지 못함) · 서명 대기, 그리고 거부 · 만료(같은 조건으로 되살림, WHALEERP-153). 누르면 확인창으로 묻고, 보내면 상세를
// 다시 읽는다(기한이 바뀐다).
// 가입한 직원은 앱 알림(알림함 · 푸시 대기 — 푸시는 #261 · #321 뒤. 받을 계정이 없거나 탈퇴면 알림 없이 기한만 새로, api NTF-25)
// 으로, 계정이 없는 직원은 가입 초대 알림톡으로 간다(WHALEERP-611). 소속 추가 확인 · 복귀 확인(계정 있음 · 이 점포 미가입)은
// 소속 추가 확인 요청(알림톡 · 메일)을 다시 보내고 계약은 발송 대기로 남는다(WHALEERP-130, api #164).
// 확인창 문구는 resendDialogCopy(send-model.ts) — 가입 여부(api staffJoined)로 앱 문구(데모)와, 가입 초대 · 소속 추가 확인 요청을 함께
// 알리는 문구(inviteResendCopy — 직원 목록 재발송과 같다)를 고른다.
// 접수 여부를 모르거나 화면이 낡았으면(recheck) 보내기를 막고 상세를 다시 읽는다 — 다시 눌러 두 번 가지 않게(front #41 리뷰).
// 거부 · 만료를 되살릴 수 없게 됐으면(blocked) 보내기만 막고 까닭 문장을 남긴다 — 다시 읽으면 버튼과 함께 사라진다(front #136 재리뷰).
// 확인창을 닫을 때 상세를 다시 읽는다 — 낡은 버튼으로 같은 409 를 되풀이하지 않게(front #136 셀프 code-review).
export function SendContractButton({
  contractId,
  status,
  sentAt,
  name,
  back,
  staffJoined,
}: {
  contractId: number;
  status: ContractStatus;
  sentAt: string | null;
  name: string | null;
  back: string;
  staffJoined: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  // 상세 주소는 탭 BP 를 붙인다. back 은 옛 경로(목록 쿼리)다
  const bp = useCurrentBp().bpCodeId;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  // 거부 · 만료를 되살릴 수 없게 됐다(blocked) — 확인창을 닫을 때 상세를 다시 읽어 낡은 재발송 버튼을 걷는다
  const [blocked, setBlocked] = useState(false);
  const [pending, start] = useTransition();
  const resend = useAction(sendContract, { text: "발송중입니다." });
  const copy = resendDialogCopy(status, name, staffJoined);

  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        재발송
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
            router.refresh();
          }
        }}
        onConfirm={() =>
          start(async () => {
            let result: SendContractResult;
            try {
              result = await resend(contractId, { status, sentAt });
            } catch (e) {
              console.error("근로계약 발송 호출이 끊김", contractId, e);
              // 서버 액션 호출 자체가 끊겼다(브라우저 ↔ Next, 배포 중 재시작) — api 는 이미 보냈을 수 있어 「모름」으로 다룬다(front #41 재리뷰)
              result = sendFailureOf(null, undefined, "");
            }
            if (result.ok) {
              setOpen(false);
              setError("");
              // 직원 목록 재발송과 같은 토스트로 끝났음을 알린다 — 전엔 상세만 다시 읽어 보냈는지 알 수 없었다(통합테스트 IT-CONT-006)
              toast(RESEND_DONE);
              // 보내기 실패 안내(?send=) · 파일 받기 실패 안내(?document=)로 왔다면 쿼리를 지운다 — 남아 있으면 「보내지 못했습니다」를
              // 보고 또 누른다(front #50 리뷰). 돌아갈 목록 주소(?back=)는 남긴다. 그 밖에는 이동하지 않는다 — 상세는 서버 액션이 응답
              // 안에서 다시 받는다(refresh, WHALEERP-671). 이동이 끼면 그 응답을 버리고 이동 뒤 다시 받는다(Next 라우터)
              if (searchParams.has("send") || searchParams.has("document")) {
                router.replace(bpPath(bp, withBack(`/contracts/${contractId}`, back)));
              }
              return;
            }
            setError(result.error);
            if (result.recheck || result.blocked) setLocked(true);
            if (result.blocked) setBlocked(true);
            if (result.recheck) router.refresh();
          })
        }
      >
        {/* 줄 사이를 띄우지 않는다 — 두 줄이 한 안내라 6px 를 더하면 떨어져 보였다(2026-12-02 사용자 지정) */}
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
