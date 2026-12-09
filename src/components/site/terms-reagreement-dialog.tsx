"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, ConfirmDialog, GuideNote, Tag, useAction } from "@/components/common";
import { agreeTermsReagreement, logout, logoutForAccountChange } from "@/app/actions";
import { signOut } from "@/lib/bff";
import type { ReagreementTerm } from "@/lib/session";
import { REAGREEMENT_RETRY_MESSAGE, reagreementKeyOf, reagreementOutcomeOf } from "@/lib/terms-reagreement";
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
  /** 그사이 약관이 바뀌었거나(409 TERMS_CHANGED) 첫 로그인 동의가 먼저다(409 TERMS_AGREEMENT_REQUIRED) — login-info 를 다시 받아 팝업을 다시 그린다. 받지 못했으면 false */
  onChanged: () => Promise<boolean>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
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
    // showModal 은 첫 체크 상자에 포커스를 넣어 굵은 포커스 테두리가 체크 상자에 겹쳐 보였다 — 제목에서 시작한다(2026-12-09 사용자 지정)
    titleRef.current?.focus();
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
      const outcome = reagreementOutcomeOf(await agree(terms.map((t) => t.termsVersionId)));
      switch (outcome.kind) {
        case "done":
        case "closed":
          return onAgreed();
        case "changed":
          // 바뀐 약관을 다시 받는다 — 묶음이 바뀌면 위에서 체크를 비운다. 받지 못하면 옛 약관이 남아 다시 눌러도 같은 409 라 팝업 안에 알린다
          setNotice(outcome.message);
          if (!(await onChanged())) setError("변경된 약관을 불러오지 못했습니다. 새로고침한 뒤 다시 확인해 주세요.");
          return;
        case "signout":
          // 로그아웃 이동이 끝날 때까지 [동의하고 계속하기]를 잠가 둔다(finally 가 바로 풀지 않게 기다린다)
          await signOut(logoutForAccountChange);
          return;
        case "expired":
          return; // 방어용 — 실제로는 닿지 않는다(reagreementOutcomeOf)
        case "error":
          return setError(outcome.message);
      }
    } catch (e) {
      // 서버 액션 호출이 예외로 끝났다(연결 끊김 · 배포로 액션이 바뀜 · 처리 뒤 응답만 끊김) — 결과를 모르지만 다시 보내도 안전하다
      console.error("약관 재동의 요청 결과를 알 수 없습니다", e);
      setError(REAGREEMENT_RETRY_MESSAGE);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      {/* #ebebeb 팝업 테두리·그림자는 DESIGN.md Popups 의 값. 폭 560 · 안쪽 32(테두리 1 포함) — 520 · 24 는 숨이 막혔다(2026-12-09 사용자 지정) */}
      <dialog
        ref={ref}
        aria-labelledby="terms-reagreement-title"
        aria-describedby="terms-reagreement-description"
        // 닫을 수 없다 — 안쪽 약관 전문 팝업의 Esc 는 막지 않게 이 팝업의 것만 다룬다(강제 비밀번호 팝업과 같다)
        onCancel={(e) => e.target === e.currentTarget && e.preventDefault()}
        // Chrome 은 cancel 막기를 한 번만 허용해 두 번째 Esc 는 그냥 닫는다. 닫히면 바로 다시 연다.
        onClose={(e) => {
          if (e.target !== e.currentTarget) return;
          ref.current?.showModal();
          titleRef.current?.focus();
        }}
        className="m-auto w-[560px] max-w-[calc(100vw-32px)] rounded-[2px] border border-[#ebebeb] bg-white p-[31px] font-erp tracking-[-0.025em] text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] backdrop:bg-erp-nav/40"
      >
        {/* 문구 · 모양은 업무용 안내처럼 — 「약관 개정 안내」, 동의 전에는 쓸 수 없다는 것과 로그아웃하면 어떻게 되는지를 느낌표 안내로(2026-12-09 사용자 지정) */}
        <div className="flex flex-col gap-[24px]">
          <div className="flex flex-col gap-[12px]">
            <h2 ref={titleRef} id="terms-reagreement-title" tabIndex={-1} className="text-[18px] font-semibold outline-none">
              약관 개정 안내
            </h2>
            <p id="terms-reagreement-description" className="text-[14px] leading-[1.6]">
              웨일ERP 약관이 개정되었습니다.
              <br />
              서비스를 계속 이용하시려면 개정된 약관을 확인하고 동의해 주세요.
            </p>
          </div>

          <div className="flex flex-col gap-[12px]">
            {/* 약관 줄은 4px 상자 안 56px 줄(표 줄 선) — 여럿이면 맨 위 52px 「모두 동의」 줄에 표 머리 바탕 */}
            <fieldset className="overflow-hidden rounded-[4px] border border-erp-thead-line">
              <legend className="sr-only">약관 동의</legend>
              {terms.length > 1 && (
                <div className="flex h-[52px] items-center border-b border-erp-thead-line bg-erp-thead-bg px-[18px] font-semibold">
                  <Checkbox
                    label="모두 동의합니다."
                    checked={all}
                    onChange={(e) => setChecked(e.target.checked ? new Set(terms.map((t) => t.termsVersionId)) : new Set())}
                  />
                </div>
              )}
              {terms.map((t) => (
                <div key={t.termsVersionId} className="flex min-h-[56px] items-center justify-between gap-[12px] px-[18px] py-[10px] [&+&]:border-t [&+&]:border-erp-thead-line">
                  {/* 제목이 「…동의」로 끝나는 약관(개인정보 수집·이용 동의)이 있어 「동의」를 덧붙이지 않는다 */}
                  <Checkbox
                    label={
                      <span className="flex items-center gap-[8px]">
                        <Tag>필수</Tag>
                        <span className="font-medium">
                          {t.title}
                          <span className="ml-[6px] text-[13px] font-normal text-erp-label">{t.version}</span>
                        </span>
                      </span>
                    }
                    checked={checked.has(t.termsVersionId)}
                    onChange={(e) => toggle(t.termsVersionId, e.target.checked)}
                  />
                  <span className="shrink-0 text-[14px]">
                    <TermsLink termsTypeCode={t.termsTypeCode}>전문 보기</TermsLink>
                  </span>
                </div>
              ))}
            </fieldset>
            {/* 동의하지 않는다고 로그아웃되지는 않는다 — 화면을 쓸 수 없을 뿐이고 로그아웃은 직접 누를 때만이다(2026-12-09 사용자 지정) */}
            <GuideNote>
              약관에 동의해야 서비스를 이용할 수 있습니다.
              <br />
              로그아웃하면 다음 로그인 때 이 안내가 다시 표시됩니다.
            </GuideNote>
            {error && (
              <p role="alert" className="text-[14px] text-erp-off">
                {error}
              </p>
            )}
          </div>

          {/* 버튼은 가운데, 로그아웃은 Off — 강제 비밀번호 팝업과 같다. 동의 버튼 이름은 직원 앱 약관 다시 동의 팝업과 같다 */}
          <div className="flex justify-center gap-[6px] pt-[10px]">
            <Button variant="off" onClick={() => signOut(logout)}>
              로그아웃
            </Button>
            <Button onClick={handleAgree} disabled={pending || !all}>
              동의하고 계속하기
            </Button>
          </div>
        </div>
      </dialog>
      {/* 그사이 약관이 바뀌었다는 api 문구 — 재동의 팝업 위 최상위 레이어에 뜬다 */}
      <ConfirmDialog open={notice !== null} title="약관 개정 안내" cancelLabel={null} onConfirm={() => setNotice(null)} onCancel={() => setNotice(null)}>
        {notice}
      </ConfirmDialog>
    </>
  );
}
