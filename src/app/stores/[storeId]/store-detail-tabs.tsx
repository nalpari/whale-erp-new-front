"use client";

import { useSearchParams } from "next/navigation";
import type { KeyboardEvent, ReactNode } from "react";
import { PICKUP_INFO_TITLE } from "@/lib/store-operation";
import { STORE_TAB_PARAM, storeTabOf, type StoreTab } from "../stores-query";

const TABS: StoreTab[] = ["store", "pickup"];

/**
 * 점포 상세의 두 탭 — 「점포 정보」 | 「픽업오더 매장정보 [구독중]」, 오른쪽 끝에 실행 버튼(2026-12-30 사용자 지정). 등록 · 수정은 한 페이지다.
 * 어느 탭인지는 주소(`?tab=pickup`)에 두어 새로고침 · 공지 저장 뒤에도 그대로이고, [수정]이 이 값을 실어 저장 · 취소하면 같은 탭으로 돌아온다.
 * 서버에서 그린 두 내용을 받아 하나만 보인다. 1차는 모든 점포가 구독중이라 뱃지가 늘 같다
 */
export function StoreDetailTabs({ actions, store, pickup }: { actions: ReactNode; store: ReactNode; pickup: ReactNode }) {
  const search = useSearchParams();
  const tab = storeTabOf(search.get(STORE_TAB_PARAM));
  const select = (next: StoreTab) => {
    // 지금 주소를 읽는다 — 이미지 실패 띠가 주소에서 지운 값이 useSearchParams 에는 남아 있어 다시 붙었다
    const params = new URLSearchParams(window.location.search);
    if (next === "pickup") params.set(STORE_TAB_PARAM, next);
    else params.delete(STORE_TAB_PARAM);
    // 서버를 다시 부르지 않고 주소만 바꾼다(Next 가 useSearchParams 에 반영한다)
    window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
  };
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return; // Alt+← 는 브라우저 뒤로 가기다
    e.preventDefault();
    const next = tab === "store" ? "pickup" : "store";
    select(next);
    document.getElementById(`store-tab-${next}`)?.focus();
  };
  const panels = { store, pickup };
  return (
    <div>
      <div className="flex items-end border-b border-erp-bar-line">
        <div role="tablist" aria-label="점포 상세" onKeyDown={handleKeyDown} className="flex flex-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`store-tab-${key}`}
              aria-controls={`store-panel-${key}`}
              aria-selected={tab === key}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => select(key)}
              className={`-mb-px flex h-[42px] cursor-pointer items-center border-b-2 px-[18px] text-[15px] transition-colors duration-150 ease-out ${
                tab === key ? "border-erp-brand font-semibold text-erp-ink" : "border-transparent font-medium text-erp-label hover:text-erp-ink"
              }`}
            >
              {key === "store" ? (
                "점포 정보"
              ) : (
                <>
                  {PICKUP_INFO_TITLE}
                  <span className="ml-[6px] rounded-[2px] bg-erp-on-bg px-[4px] py-[2px] text-[12px] leading-[16px] font-medium text-erp-on">구독중</span>
                </>
              )}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 gap-[6px] pb-[8px]">{actions}</div>
      </div>
      {TABS.map((key) => (
        <div key={key} role="tabpanel" id={`store-panel-${key}`} aria-labelledby={`store-tab-${key}`} hidden={tab !== key} className="pt-[24px]">
          {panels[key]}
        </div>
      ))}
    </div>
  );
}
