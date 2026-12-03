"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, ConfirmDialog, useAction } from "@/components/common";
import { agreeTermsReagreement, logout, logoutForAccountChange } from "@/app/actions";
import { signOut } from "@/lib/bff";
import type { ReagreementTerm } from "@/lib/session";
import { reagreementKeyOf, reagreementOutcomeOf } from "@/lib/terms-reagreement";
import { TermsLink } from "./terms-link";

// 관리자 약관 재동의 팝업. login-info 의 account.reagreementTerms 가 비어 있지 않으면 뜬다 — 재동의를 켠 새 버전이 시행됐거나,
// 미사용이던 계정이 그사이 약관이 바뀐 채 돌아온 경우다. 비밀번호 강제 변경 · 첫 로그인 동의가 먼저다(reagreementTermsOf).
// api 는 다른 화면을 막지 않으므로(강제 비밀번호 변경과 다르다) 막는 것은 이 팝업 몫이다 — 강제 비밀번호 팝업처럼 모달 <dialog> 로
// 닫기 · Esc · 바깥 클릭이 없고, 동의하지 않으려면 로그아웃한다.
// 동의는 POST /auth/admin/me/terms-reagreements 에 받은 id 를 모두 보낸다. 전문은 TermsLink 가 공개 경로(GET /public-terms-versions/{유형})로
// 지금 적용 중인 버전을 받는다 — 다시 동의할 약관이 곧 적용 중인 버전이다.
export function TermsReagreementDialog({
  terms,
  onAgreed,
  onChanged,
}: {
  terms: ReagreementTerm[];
  /** 동의했거나 이미 동의한 상태다 — 팝업을 내린다 */
  onAgreed: () => void;
  /** 그사이 약관이 바뀌었다(409 TERMS_CHANGED) — login-info 를 다시 받아 팝업을 다시 그린다 */
  onChanged: () => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [checked, setChecked] = useState<ReadonlySet<number>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const agree = useAction(agreeTermsReagreement);
  // 다시 받은 약관 묶음이 다르면 체크를 처음부터 받는다 — 팝업은 그대로 둬 「그사이 약관이 바뀌었습니다」 안내가 함께 사라지지 않게
  const termsKey = reagreementKeyOf(terms);
  const [checkedKey, setCheckedKey] = useState(termsKey);
  if (checkedKey !== termsKey) {
    setCheckedKey(termsKey);
    setChecked(new Set());
  }
  const all = terms.every((t) => checked.has(t.termsVersionId));

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const toggle = (id: number, on: boolean) =>
    setChecked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const handleAgree = async () => {
    if (!all || pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await agree(terms.map((t) => t.termsVersionId));
      switch (reagreementOutcomeOf(result)) {
        case "done":
        case "closed":
          return onAgreed();
        case "changed":
          // 바뀐 약관을 다시 받는다 — 묶음이 바뀌면 위에서 체크를 비운다
          setNotice(result.ok ? null : result.message);
          return await onChanged();
        case "signout":
          return void signOut(logoutForAccountChange);
        case "expired":
          return; // 방어용 — useAction 은 만료면 끝나지 않는 Promise 를 돌려줘 실제로는 닿지 않는다(「로그인 만료」 팝업이 뜬다)
        case "error":
          return setError(result.ok ? null : result.message);
      }
    } catch (e) {
      // 서버 액션이 서버에 닿지 못했다(연결 끊김 · 배포로 액션이 바뀜) — 팝업 안에 알리고 다시 누를 수 있게 둔다
      console.error("약관 재동의 요청이 서버에 닿지 못했습니다", e);
      setError("서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      {/* #ebebeb 팝업 테두리·그림자는 DESIGN.md Popups 의 값. 폭 520 — 강제 비밀번호 변경 팝업과 같다 */}
      <dialog
        ref={ref}
        aria-labelledby="terms-reagreement-title"
        aria-describedby="terms-reagreement-description"
        // 닫을 수 없다 — 안쪽 약관 전문 팝업의 Esc 는 막지 않게 이 팝업의 것만 다룬다(강제 비밀번호 팝업과 같다)
        onCancel={(e) => e.target === e.currentTarget && e.preventDefault()}
        // Chrome 은 cancel 막기를 한 번만 허용해 두 번째 Esc 는 그냥 닫는다. 닫히면 바로 다시 연다.
        onClose={(e) => e.target === e.currentTarget && ref.current?.showModal()}
        className="m-auto w-[520px] max-w-[calc(100vw-32px)] rounded-[2px] border border-[#ebebeb] bg-white p-[23px] font-erp tracking-[-0.025em] text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] backdrop:bg-erp-nav/40"
      >
        <div className="flex flex-col gap-[18px]">
          <div className="flex flex-col gap-[6px]">
            <h2 id="terms-reagreement-title" className="text-[18px] font-semibold">
              약관 변경 안내
            </h2>
            <p id="terms-reagreement-description" className="text-[15px] text-erp-label">
              약관이 변경되었습니다. 변경된 약관을 확인하고 동의해 주세요.
              <br />
              동의하지 않으면 서비스를 이용할 수 없습니다.
            </p>
          </div>

          <fieldset className="flex flex-col gap-[12px] border-t border-erp-divider pt-[18px]">
            <legend className="sr-only">약관동의</legend>
            {terms.length > 1 && (
              <Checkbox
                label="모두 동의합니다."
                checked={all}
                onChange={(e) => setChecked(e.target.checked ? new Set(terms.map((t) => t.termsVersionId)) : new Set())}
              />
            )}
            {terms.map((t) => (
              <div key={t.termsVersionId} className="flex items-center justify-between gap-[12px]">
                {/* 제목이 「…동의」로 끝나는 약관(개인정보 수집·이용 동의)이 있어 「동의」를 덧붙이지 않는다 */}
                <Checkbox label={`${t.title} ${t.version} (필수)`} checked={checked.has(t.termsVersionId)} onChange={(e) => toggle(t.termsVersionId, e.target.checked)} />
                <span className="shrink-0 text-[14px]">
                  <TermsLink termsTypeCode={t.termsTypeCode}>전문 보기</TermsLink>
                </span>
              </div>
            ))}
            {error && (
              <p role="alert" className="text-[14px] text-erp-off">
                {error}
              </p>
            )}
          </fieldset>

          {/* 버튼은 가운데, 로그아웃은 Off — 강제 비밀번호 팝업과 같다 */}
          <div className="flex justify-center gap-[6px]">
            <Button variant="off" onClick={() => signOut(logout)}>
              로그아웃
            </Button>
            <Button onClick={handleAgree} disabled={pending || !all}>
              동의
            </Button>
          </div>
        </div>
      </dialog>
      {/* 그사이 약관이 바뀌었다는 api 문구 — 재동의 팝업 위 최상위 레이어에 뜬다 */}
      <ConfirmDialog open={notice !== null} title="약관 변경 안내" cancelLabel={null} onConfirm={() => setNotice(null)} onCancel={() => setNotice(null)}>
        {notice}
      </ConfirmDialog>
    </>
  );
}
