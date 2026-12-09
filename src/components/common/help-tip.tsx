"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

// 라벨 옆 정보 아이콘(꽉 찬 원 + i) — 마우스를 올리거나 키보드로 닿으면 안내 문구가 아래에 뜬다(2026-10-26 사용자 지정, 권한 그룹 상세 「가맹마스터 계정」이 처음 쓴다).
// 뜨는 상자는 DESIGN.md Popups 모양(흰 바탕 · #ebebeb 1px · 2px 모서리 · 떠 있는 것의 그림자 하나)이고 fade 로 여닫는다(200ms / 150ms).
// 그룹에 이름(help)을 붙여, 이 아이콘을 다른 group 안에 둬도 그 부모의 호버에 뜨지 않는다. 늘 마운트해 두고 투명도만 바꾼다 — 화면 낭독기는 aria-describedby 로 문구를 읽는다.
// text 안의 줄바꿈(\n)은 그대로 줄을 바꾼다. 부모가 overflow 를 숨기면(truncate 등) 상자가 잘린다 — 말줄임 글자 안이 아니라 그 옆에 둔다.
// 잘리는 상자 안에 둘 수밖에 없으면(고정 머리 표의 열 이름, DataTable Column.help) floating 을 켠다 — 상자를 popover 로 최상위 레이어에 띄운다(2026-10-27).
// focusable=false 는 화면 낭독기에서 숨긴 곳(aria-hidden 머리 표)에 둘 때 — 탭 순서에서 빼고, 문구는 부르는 쪽이 읽히는 곳에 따로 둔다.
// alignGroup — floating 상자의 왼쪽을 아이콘이 아니라 감싼 묶음(role="group")의 왼쪽 끝에 맞춘다. 라벨 뒤 아이콘에서 시작하면 상자가 오른쪽으로
// 치우쳐 보인 칸(출퇴근 위치적용, 2026-11-17 사용자 지정)에 쓴다.
// sticky — 눌러서 열고 [×] · Esc 로 닫는다(floating 과 함께). 내용이 길어 읽는 동안 열려 있어야 하는 툴팁에 쓴다 — 마우스를 떼거나 스크롤해도 닫히지
// 않고, 스크롤하면 아이콘을 따라 자리를 다시 잡는다(근로계약서 월 고정 연장근로 · 월 야간근로 · 4대보험 가입 여부, 2026-12-07 사용자 지정)
// 지금 열린 sticky 상자 — 하나만 열어 둔다. 다른 도움말 i 를 누르면 열린 것을 닫고 새 것을 연다(2026-12-09 사용자 지정)
let openSticky: { box: HTMLElement; close: () => void } | null = null;

export function HelpTip({
  text,
  label = "도움말",
  floating,
  focusable = true,
  alignGroup = false,
  sticky = false,
}: {
  text: ReactNode;
  label?: string;
  floating?: boolean;
  focusable?: boolean;
  alignGroup?: boolean;
  sticky?: boolean;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  // sticky 가 붙인 창 이벤트 — 그릴 때마다 함수가 새로 만들어져 removeEventListener 로는 열 때 붙인 함수를 뗄 수 없었다(리뷰).
  // AbortController 하나로 묶어 닫을 때 · 화면을 떠날 때(언마운트) 한 번에 뗀다
  const listeners = useRef<AbortController | null>(null);
  // 이 도움말이 연 상자 — 언마운트 때는 tip ref 가 이미 비어 있어 따로 둔다
  const opened = useRef<HTMLElement | null>(null);
  // 연 채 사라지면(줄이 빠짐 등) 전역 자리도 비운다 — 떼어진 상자를 붙잡지 않게(code-review)
  useEffect(
    () => () => {
      if (openSticky && openSticky.box === opened.current) openSticky = null;
      listeners.current?.abort();
    },
    [],
  );

  // floating — 아이콘 바로 아래 왼쪽에 맞춰 최상위 레이어에 띄운다(DateField 날짜판과 같은 popover). popover 를 모르는 브라우저에서는 뜨지 않는다
  const place = () => {
    const box = tip.current;
    const at = button.current?.getBoundingClientRect();
    if (!box || !at) return;
    // 높이 제한을 풀었다 다시 걸면 상자 안 스크롤 위치가 0 으로 돌아간다 — 읽던 자리를 잡아 두었다 되돌린다(리뷰)
    const keep = box.scrollTop;
    // 길어 창 위아래 어디에도 다 들어가지 않으면 넓은 쪽에 붙이고 그 높이까지만 보인 뒤 상자 안에서 스크롤한다 — 4대보험 표처럼 긴 툴팁이 창 아래로
    // 잘려 스크롤해도 볼 수 없었다(2026-12-07 사용자가 찾음). 재기 전에 앞서 준 높이 제한을 푼다
    box.style.maxHeight = "";
    box.style.overflowY = "";
    box.style.top = `${at.bottom + 6}px`;
    const start = (alignGroup && button.current?.closest("[role=group]")?.getBoundingClientRect().left) || at.left - 8;
    box.style.left = `${start}px`;
    // 오른쪽 끝 쪽 열(BP 공통코드 관리주체)이면 상자가 표 · 창 밖으로 넘쳤다 — 띄운 뒤 폭을 재서 감싼 표의 오른쪽 끝(표가 없으면 창 끝, 8px 안쪽)을
    // 넘지 않게 왼쪽으로 당긴다(사용자가 찾음). 상세 표(DetailTable 의 dl)도 같은 표로 본다(권한 그룹 상세 가맹마스터, 2026-10-28)
    const bound = Math.min(document.documentElement.clientWidth - 8, button.current?.closest("table, dl")?.getBoundingClientRect().right ?? Infinity);
    const overflow = box.getBoundingClientRect().right - bound;
    if (overflow > 0) box.style.left = `${Math.max(8, start - overflow)}px`;
    // 아래로 창을 넘으면 아이콘 위로 뒤집는다 — 폼 맨 아래 칸(근로계약서 작성 계약서 조항)의 여러 줄 툴팁이 창 밖으로 잘렸고, 스크롤하면 닫혀 볼 방법이 없었다(리뷰)
    const height = box.getBoundingClientRect().height;
    const viewport = document.documentElement.clientHeight;
    const below = viewport - 8 - (at.bottom + 6);
    const above = at.top - 6 - 8;
    if (height <= below) return;
    if (height <= above) {
      box.style.top = `${at.top - 6 - height}px`;
      return;
    }
    box.style.overflowY = "auto";
    if (below >= above) {
      box.style.maxHeight = `${below}px`;
    } else {
      box.style.maxHeight = `${above}px`;
      box.style.top = "8px";
    }
    box.scrollTop = keep;
  };
  const show = () => {
    const box = tip.current;
    if (!box || !("showPopover" in box) || box.matches(":popover-open")) return;
    if (sticky) {
      if (openSticky && openSticky.box !== box) openSticky.close();
      openSticky = { box, close: hide };
      opened.current = box;
    }
    // 자리를 잡으려면 크기를 재야 해 먼저 띄운다(보이기 전 같은 프레임이라 깜박이지 않는다)
    box.showPopover();
    place();
    if (sticky) {
      listeners.current?.abort();
      const ac = (listeners.current = new AbortController());
      window.addEventListener("scroll", followScroll, { capture: true, signal: ac.signal });
      window.addEventListener("resize", place, { signal: ac.signal });
      window.addEventListener("keydown", closeOnEscape, { capture: true, signal: ac.signal });
      return;
    }
    // 자리는 열 때 한 번 잡는다 — 표를 밀거나 창 크기가 바뀌면 아이콘에서 떨어지지 않게 닫는다(리뷰로 찾음)
    window.addEventListener("scroll", hide, { capture: true, once: true });
    window.addEventListener("resize", hide, { once: true });
  };
  // 상자 안 스크롤은 건너뛴다 — 상자 자신의 스크롤에도 자리를 다시 잡으며 높이 제한을 풀었다 걸어 덜컥거렸다(2026-12-07 사용자가 찾음)
  function followScroll(e: Event) {
    if (e.target instanceof Node && tip.current?.contains(e.target)) return;
    place();
  }
  // Esc 는 툴팁만 닫는다 — 창 단계(capture)에서 먼저 받아 막아, 뒤에 열린 확인창까지 함께 닫히지 않게(리뷰)
  function closeOnEscape(e: KeyboardEvent) {
    // 도움말을 연 채 확인창(<dialog> showModal)이 뜨면 Esc 는 가장 안쪽인 확인창 몫이다 — 건드리지 않고 넘긴다(ip-code-review)
    if (e.key !== "Escape" || document.querySelector("dialog:modal")) return;
    e.preventDefault();
    e.stopPropagation();
    hide();
  }
  // popover 를 모르는 브라우저는 :popover-open 을 matches 에 넘기면 예외를 던진다 — show 와 같이 먼저 가린다(리뷰로 찾음)
  function hide() {
    const box = tip.current;
    if (box && "hidePopover" in box && box.matches(":popover-open")) box.hidePopover();
    if (openSticky?.box === box) openSticky = null;
    listeners.current?.abort();
    listeners.current = null;
  }
  // popover 를 모르는 브라우저는 matches(":popover-open") 에서 예외를 던진다 — show · hide 와 같이 먼저 가린다(리뷰)
  const toggle = () => {
    const box = tip.current;
    if (!box || !("showPopover" in box)) return;
    if (box.matches(":popover-open")) hide();
    else show();
  };

  const icon = (
    <button
      ref={button}
      type="button"
      aria-label={label}
      // sticky 는 눌러 여는 상자(닫기 버튼 · 표가 든 dialog)라 포커스만으로 긴 내용 전체를 읽히지 않고, 여닫는 대상만 알린다(리뷰)
      aria-describedby={sticky ? undefined : id}
      aria-controls={sticky ? id : undefined}
      aria-haspopup={sticky ? "dialog" : undefined}
      tabIndex={focusable ? undefined : -1}
      onClick={sticky ? toggle : undefined}
      onPointerEnter={floating && !sticky ? show : undefined}
      onPointerLeave={floating && !sticky ? hide : undefined}
      onFocus={floating && !sticky ? show : undefined}
      onBlur={floating && !sticky ? hide : undefined}
      className="grid size-[16px] place-items-center rounded-full text-erp-muted transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/help:text-erp-brand hover:text-erp-brand focus-visible:text-erp-brand motion-reduce:transition-none"
    >
      {/* 글자 「?」 대신 그린 아이콘 — 글꼴에 따라 가운데가 어긋나지 않는다(2026-10-26 사용자가 C안으로 고름) */}
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="8" fill="currentColor" />
        <rect x="7.3" y="7" width="1.4" height="5" rx="0.7" fill="#fff" />
        <circle cx="8" cy="4.8" r="0.9" fill="#fff" />
      </svg>
    </button>
  );
  // 상자는 헤더 서비스 바로가기 툴팁(HeaderTip)과 같다 — 흰 바탕 · 회청 테두리 · 6px · 먹색 14px 500 · 그림자 없음(2026-11-05 사용자 지정 —
  // 전엔 #ebebeb 테두리 · 2px · 13px · 그림자라 테두리가 흐려 보였다). 가운데 정렬 칸(표 머리) 안에서도 글은 왼쪽부터
  const box =
    "w-max rounded-[6px] border border-erp-brand bg-white px-[12px] py-[8px] text-left text-[14px] leading-[1.6] font-medium break-keep whitespace-pre-line text-erp-ink";

  if (floating)
    return (
      <span className="relative inline-flex shrink-0">
        {icon}
        {/* popover 의 기본 자리(가운데 · 바깥 여백)를 풀고 show 가 잡은 자리에 선다. 열 때 투명도를 200ms 로 올린다.
            표 머리 도움말은 줄마다 접지 않고 두는 글(관리주체)이 있어 최대 폭을 320 으로 둔다 — 표 · 창 오른쪽 끝을 넘으면 show 가 왼쪽으로 당긴다 */}
        <span
          ref={tip}
          popover="manual"
          role={sticky ? "dialog" : "tooltip"}
          aria-label={sticky ? label : undefined}
          id={id}
          className={`${sticky ? "overscroll-contain " : "pointer-events-none "}fixed inset-auto m-0 max-w-[360px] ${box} transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-reduce:transition-none`}
        >
          {sticky && (
            // 닫기 — 오른쪽 위 [×](시작 가이드 목록의 닫기와 같은 생각). 내용 첫 줄과 겹치지 않게 위에 따로 한 줄
            // 높이 제한이 걸려 안에서 스크롤해도 닫기 줄은 위에 남는다(리뷰)
            <span className="sticky top-0 mb-[4px] flex justify-end bg-white">
              <button type="button" aria-label="닫기" onClick={hide} className="grid size-[20px] place-items-center rounded-[2px] text-erp-label hover:bg-erp-subtle hover:text-erp-ink">
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </span>
          )}
          {text}
        </span>
      </span>
    );

  return (
    <span className="group/help relative inline-flex shrink-0">
      {icon}
      <span
        role="tooltip"
        id={id}
        className={`pointer-events-none absolute top-[calc(100%+6px)] left-[-8px] z-10 max-w-[260px] ${box} opacity-0 transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-within/help:opacity-100 group-focus-within/help:duration-200 group-hover/help:opacity-100 group-hover/help:duration-200 motion-reduce:transition-none`}
      >
        {text}
      </span>
    </span>
  );
}
