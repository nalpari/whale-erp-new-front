"use client";

import { useRef } from "react";
import { useToast } from "./toast";

// 값 바로 뒤의 복사 아이콘 — 누르면 값을 복사하고 「계좌번호가 복사되었습니다.」 토스트를 띄운다(2026-11-30 사용자 지정, 급여 계좌가 처음 쓴다).
// 마우스를 올리거나 키보드로 닿으면 「계좌번호 복사」 툴팁이 아이콘 아래에 뜬다 — 툴팁은 한 모양(HeaderTip · HelpTip 과 같은 흰 바탕 · 회청 테두리 ·
// 6px · 먹색 14px 500 · 그림자 · 꼬리 없음)이고, 위가 아니라 아래다(사용자 지정). 상세 표의 값 칸(dd)은 overflow 를 숨겨 칸 안에 두면 잘리므로
// HelpTip floating 처럼 popover 로 최상위 레이어에 띄운다. popover 를 모르는 브라우저에서는 툴팁만 뜨지 않고 복사는 된다.
// 이름은 버튼의 aria-label 이 갖고 툴팁은 보이기만 한다(aria-hidden, HeaderTip 과 같다) — 같은 글자를 두 번 읽지 않게.
// value 는 붙여 넣을 값 그대로다 — 계좌번호는 부르는 쪽이 숫자만 넘긴다(은행 이체 칸이 하이픈을 받지 않는 곳이 많다).
export function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);

  const handleShowTip = () => {
    const box = tip.current;
    const at = button.current?.getBoundingClientRect();
    if (!box || !at || !("showPopover" in box) || box.matches(":popover-open")) return;
    box.style.top = `${at.bottom + 6}px`;
    box.style.left = `${at.left + at.width / 2}px`;
    box.showPopover();
    // 자리는 열 때 한 번 잡는다 — 화면을 밀거나 창 크기가 바뀌면 아이콘에서 떨어지지 않게 닫는다(HelpTip 과 같다)
    window.addEventListener("scroll", handleHideTip, { capture: true, once: true });
    window.addEventListener("resize", handleHideTip, { once: true });
  };
  // popover 를 모르는 브라우저는 :popover-open 을 matches 에 넘기면 예외를 던진다 — handleShowTip 과 같이 먼저 가린다
  function handleHideTip() {
    const box = tip.current;
    if (box && "hidePopover" in box && box.matches(":popover-open")) box.hidePopover();
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label}${subjectParticle(label)} 복사되었습니다.`);
    } catch {
      // 보안 연결이 아니거나(http) 브라우저가 막으면 clipboard 가 없거나 거절한다 — 직접 복사할 수 있게 알린다
      toast(`${label}${objectParticle(label)} 복사하지 못했습니다. 직접 선택해 복사해 주세요.`);
    }
  };

  return (
    <span className="relative inline-flex shrink-0">
      <button
        ref={button}
        type="button"
        aria-label={`${label} 복사`}
        onClick={handleCopy}
        onPointerEnter={handleShowTip}
        onPointerLeave={handleHideTip}
        onFocus={handleShowTip}
        onBlur={handleHideTip}
        className="grid size-[26px] place-items-center rounded-[2px] text-erp-brand-soft transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-erp-subtle hover:text-erp-brand focus-visible:bg-erp-subtle focus-visible:text-erp-brand motion-reduce:transition-none"
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <rect x="5.2" y="5.2" width="8.3" height="8.3" rx="1.5" />
          <path d="M10.8 3.2V3a1.5 1.5 0 0 0-1.5-1.5H3A1.5 1.5 0 0 0 1.5 3v6.3A1.5 1.5 0 0 0 3 10.8h.2" />
        </svg>
      </button>
      {/* popover 의 기본 자리(가운데 · 바깥 여백)를 풀고 handleShowTip 이 잡은 자리(아이콘 아래 가운데)에 선다. 열 때 투명도를 200ms 로 올린다 */}
      <span
        ref={tip}
        popover="manual"
        aria-hidden
        className="pointer-events-none fixed inset-auto m-0 w-max -translate-x-1/2 rounded-[6px] border border-erp-brand bg-white px-[12px] py-[8px] text-[14px] leading-[1.6] font-medium whitespace-nowrap text-erp-ink transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-reduce:transition-none"
      >
        {label} 복사
      </span>
    </span>
  );
}

/** 받침이 있으면 true — 한글 음절이 아니면(영문 · 숫자) 받침 없음으로 본다 */
function hasFinalConsonant(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}
const subjectParticle = (word: string) => (hasFinalConsonant(word) ? "이" : "가");
const objectParticle = (word: string) => (hasFinalConsonant(word) ? "을" : "를");
