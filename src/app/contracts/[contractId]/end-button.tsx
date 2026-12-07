"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ConfirmDialog, useAction } from "@/components/common";
import { withBack } from "../contract-list";
import { useCurrentBp } from "@/components/site/session-gate";
import { bpPath } from "@/lib/bp-path";
import { endContract, type EndContractResult } from "./actions";
import { END_CHANGED, END_UNKNOWN, endDialogCopy, endSeenChanged, sendFailureOf, type SeenContract } from "./send-model";

// 보낸 계약 종료(WHALEERP-155 · 327, 2026-10-21 재영 A안 · 운영 정책 CTR-19 — 서명 요청 전, WHALEERP-800 — 직원 서명 대기 · 직원 수정
// 요청). 채용을 접거나 잘못 보냈을 때 쓴다 — 종료로 닫고 나간 초대 코드 · 링크(서명 요청 전) 또는 직원이 받은 서명 요청(서명 대기 ·
// 수정 요청)을 무효로 한다. 행은 남고 상태 이력에 남는다. 확인창 본문은 가입 여부 · 상태로 고른다(endDialogCopy). 확인창으로 한 번 더 묻고, 닫으면 상세를 다시 읽는다.
// 화면이 낡았거나(409 — 종료할 수 있는 상태가 아님 · 다른 요청이 먼저 고침) 닫혔는지 모르면(코드 없는 502 · 504 · 응답 전 끊김 · 서버 액션
// 호출 자체가 끊김) 문장을 보이고 상세를 다시 읽는다. 다시 읽어 종료할 수 있는 상태가 아니면 버튼째 확인창이 사라져 바뀐 상태가
// 보이고, 아직 그 상태면 확인창에서 다시 누를 수 있다 — 재발송과 달리 막지 않는다(이미 닫혔으면 둘째는 409 라 두 번 닫히지 않는다).
// 닫으면 보내기 실패 안내(?send=)를 지운다 — 종료한 계약에 「재발송해 주세요」가 남지 않게(재발송 버튼과 같다).
export function EndContractButton({
  contractId,
  status,
  sentAt,
  staffJoined,
  name,
  back,
}: {
  contractId: number;
  status: NonNullable<SeenContract["status"]>;
  sentAt: string | null;
  staffJoined: boolean;
  name: string | null;
  back: string;
}) {
  const router = useRouter();
  // 상세 주소는 탭 BP 를 붙인다. back 은 옛 경로(목록 쿼리)다
  const bp = useCurrentBp().bpCodeId;
  const [open, setOpen] = useState(false);
  // 확인창을 열 때 본 계약 — 확인창 문구와 api 대조(expectedStatus · expectedSentAt)는 이 값으로 한다. 409 뒤 다시 읽어 바뀌었으면
  // 같은 창에서 다시 누르지 못하게 한다(새 발송 건을 모르고 닫지 않게)
  const [seen, setSeen] = useState<{ status: typeof status; sentAt: string | null; staffJoined: boolean } | null>(null);
  const changed = endSeenChanged(seen, { status, sentAt, staffJoined });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const end = useAction(endContract, { text: "종료중입니다." });

  return (
    <>
      <Button
        variant="soft"
        onClick={() => {
          setSeen({ status, sentAt, staffJoined });
          setError("");
          setOpen(true);
        }}
      >
        종료
      </Button>
      <ConfirmDialog
        open={open}
        title="근로계약을 종료하시겠습니까?"
        confirmLabel={pending ? "종료하는 중" : "종료"}
        busy={pending}
        confirmDisabled={changed}
        onCancel={() => {
          setOpen(false);
          setError("");
        }}
        onConfirm={() =>
          start(async () => {
            let result: EndContractResult;
            try {
              result = await end(contractId, { status: seen?.status ?? status, sentAt: seen ? seen.sentAt : sentAt });
            } catch (e) {
              console.error("근로계약 종료 호출이 끊김", contractId, e);
              // 서버 액션 호출 자체가 끊겼다(브라우저 ↔ Next, 배포 중 재시작) — api 는 이미 닫았을 수 있다
              result = sendFailureOf(null, undefined, "", END_UNKNOWN);
            }
            if (result.ok) {
              setOpen(false);
              setError("");
              router.replace(bpPath(bp, withBack(`/contracts/${contractId}`, back)));
              router.refresh();
              return;
            }
            setError(result.error);
            if (result.recheck) router.refresh();
          })
        }
      >
        {endDialogCopy(seen?.status ?? status, name, seen?.staffJoined ?? staffJoined).map((line, i) => (
          <p key={line} className={i > 0 ? "mt-[6px]" : undefined}>
            {line}
          </p>
        ))}
        {(changed || error) && (
          <p className="mt-[6px] text-erp-off" aria-live="polite">
            {changed ? END_CHANGED : error}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
