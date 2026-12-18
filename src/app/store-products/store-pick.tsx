"use client";

import Image from "next/image";
import { useState, type KeyboardEvent } from "react";
import { Tag } from "@/components/common";
import { Popup, useDropdown } from "@/components/common/popup";
import { FIELD } from "@/components/common/theme";

export type PickStore = { storeId: number; storeCode: string; name: string; storeTypeCode: string; storeStatusCode: string };

const GROUPS = [
  { code: "DIRECT", title: "직영점포" },
  { code: "FRANCHISE", title: "가맹점포" },
] as const;

/** 찾기 — 이름 · 코드, 공백 무시 · 대소문자 무시(데모 storePick) */
const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

// 점포 상품 관리 점포 고르기(데모 storePick). 칸 320px(이름 600 · 코드 13px 회색), 열면 찾기 칸 + 직영 · 가맹 묶음.
// 폐점은 고를 수 있고 「폐점」 꼬리표를 단다(D4, 2026-12-18 — 보기만). confirmLeave 가 false 면 옮기지 않는다(저장 안 한 점포 적용).
export function StorePick({ stores, value, onPick, confirmLeave }: { stores: PickStore[]; value: number; onPick: (storeId: number) => void; confirmLeave?: () => boolean }) {
  const { open, setOpen, close, ref, trigger, id } = useDropdown();
  const [query, setQuery] = useState("");
  const current = stores.find((s) => s.storeId === value);
  const term = squash(query);
  const groups = GROUPS.map((g) => ({ ...g, stores: stores.filter((s) => s.storeTypeCode === g.code && (!term || squash(`${s.name}${s.storeCode}`).includes(term))) })).filter((g) => g.stores.length);
  const first = groups[0]?.stores[0];

  const pick = (storeId: number) => {
    if (storeId !== value && confirmLeave && !confirmLeave()) return;
    setQuery("");
    close();
    if (storeId !== value) onPick(storeId);
  };
  const handleSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && first) {
      e.preventDefault();
      pick(first.storeId);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`점포 선택: ${current?.name ?? "없음"}`}
        onClick={() => setOpen(!open)}
        className={`flex h-[34px] w-[320px] items-center gap-[8px] rounded-[2px] border bg-white pl-[10px] text-left text-[14px] text-erp-ink transition-[border-color] duration-150 ease-out hover:border-erp-brand ${open ? "border-erp-brand" : "border-erp-field-line"}`}
      >
        <span className="min-w-0 flex-1 truncate font-semibold">{current?.name}</span>
        <span className="shrink-0 text-[13px] text-erp-label">{current?.storeCode}</span>
        <Image src="/icons/select-arrow.svg" alt="" width={30} height={30} className="shrink-0" />
      </button>
      <Popup id={id} open={open} motion="fold" className="left-0 w-[320px] p-[6px]! shadow-[0_2px_6px_rgba(40,47,55,0.08)]">
        <div className="flex flex-col gap-[6px]">
        {open && (
          <input
            type="text"
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKey}
            aria-label="점포 찾기"
            placeholder="점포명 또는 점포코드"
            className={FIELD}
          />
        )}
        <div role="listbox" aria-label="점포" className="max-h-[288px] overflow-y-auto overscroll-contain">
          {groups.map((g) => (
            <div key={g.code} role="group" aria-label={g.title}>
              <p className="px-[10px] pt-[8px] pb-[4px] text-[12px] font-medium text-erp-label">
                {g.title} · {g.stores.length}
              </p>
              {g.stores.map((s) => (
                <button
                  key={s.storeId}
                  type="button"
                  role="option"
                  aria-selected={s.storeId === value}
                  onClick={() => pick(s.storeId)}
                  className="flex w-full items-center gap-[10px] rounded-[2px] px-[10px] py-[8px] text-left text-[14px] text-erp-ink hover:bg-erp-thead-bg focus-visible:bg-erp-thead-bg aria-selected:bg-erp-thead-bg aria-selected:font-semibold"
                >
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {s.storeStatusCode === "CLOSED" && <Tag>폐점</Tag>}
                  <span className="shrink-0 text-[12px] font-normal text-erp-muted">{s.storeCode}</span>
                </button>
              ))}
            </div>
          ))}
          {groups.length === 0 && <p className="px-[10px] py-[14px] text-center text-[13px] text-erp-label">찾는 점포가 없습니다.</p>}
        </div>
        </div>
      </Popup>
    </div>
  );
}
