"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { PageBar, TextField, Toggle } from "@/components/common";
import { focusOnOpen, LinkTabs } from "@/components/base-info/parts";
import { useBpPath } from "../products/product-parts";
import { LISTS_PATH, PATH, TITLE } from "./category-model";

// 카테고리 정보 관리 두 탭이 함께 쓰는 조각. 데모 docs/demo/src/master-categories-parts.mjs.

/** 제목 줄 · 흰 카드 · 탭. 카드 안에서 스크롤한다 */
export function CategoryFrame({ tab, listCount, actions, children }: { tab: "standard" | "lists"; listCount: number; actions?: ReactNode; children: ReactNode }) {
  const at = useBpPath();
  return (
    <>
      <PageBar title={TITLE}>{actions}</PageBar>
      <div className="flex min-h-0 flex-1 p-[24px]">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[18px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>*]:shrink-0">
          <LinkTabs
            active={tab}
            tabs={[
              { key: "standard", label: "표준 카테고리", href: at(PATH) },
              { key: "lists", label: "카테고리 리스트", href: at(LISTS_PATH), count: listCount },
            ]}
          />
          {children}
        </main>
      </div>
    </>
  );
}

/** 사용 스위치 - 옆 글자가 사용 / 미사용(빨강)으로 바뀐다(데모) */
export function UseToggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }) {
  return (
    <Toggle
      aria-label={label}
      label={<span className={checked ? "" : "font-semibold text-erp-off"}>{checked ? "사용" : "미사용"}</span>}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

/** 글자 링크 뒤에 꺾쇠 - 「여름 메뉴 ›」 */
export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="text-[14px] text-erp-link hover:underline">
    {children} ›
  </Link>
);

export interface FindItem {
  key: number;
  name: string;
  sub: string;
  aside?: ReactNode;
}

/** 찾은 글자를 파랗게 */
function Marked({ text, word }: { text: string; word: string }) {
  const at = word ? text.toLowerCase().indexOf(word.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-semibold text-erp-link">{text.slice(at, at + word.length)}</mark>
      {text.slice(at + word.length)}
    </>
  );
}

/**
 * 찾기 칸 + 바로 아래 목록 - 카테고리 리스트 고르기 · 등록 · 복사 창의 상품 리스트 고르기. 이름과 둘째 줄(sub)로 거르고, 화살표로 옮겨 Enter 로 고른다.
 * summary 는 찾기 칸과 목록 사이 한 줄(전체 N개 중 N개).
 */
export function FindList({
  id,
  label,
  placeholder,
  items,
  value,
  empty,
  noMatch,
  summary,
  bordered,
  focusFirst,
  invalid,
  describedBy,
  onPick,
}: {
  id?: string;
  label: string;
  placeholder: string;
  items: FindItem[];
  value: number | null;
  empty: string;
  noMatch: string;
  summary?: boolean;
  bordered?: boolean;
  focusFirst?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onPick: (key: number) => void;
}) {
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const [keyword, setKeyword] = useState("");
  const [active, setActive] = useState(-1);
  const word = keyword.trim();
  const found = items.filter((x) => `${x.name} ${x.sub}`.toLowerCase().includes(word.toLowerCase()));
  // 화살표로 옮기기 전에는 고른 것에서 시작한다
  const current = active >= 0 ? Math.min(active, found.length - 1) : found.findIndex((x) => x.key === value);

  const handleKeyDown = (e: KeyboardEvent) => {
    // 한글 조합 중의 Enter · 화살표는 조합을 끝내는 것이라 넘긴다
    if (e.nativeEvent.isComposing) return;
    // 맞는 것이 없어도 Enter 가 감싼 폼(등록 · 복사 창)을 제출하지 않게 막는다
    if (e.key === "Enter") e.preventDefault();
    if (!found.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? (current + 1) % found.length : (Math.max(current, 0) - 1 + found.length) % found.length;
      setActive(next);
      list.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && found[current]) onPick(found[current].key);
  };

  return (
    <div className="flex flex-col gap-[6px]">
      <TextField
        id={id}
        ref={focusFirst ? focusOnOpen : undefined}
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={found[current] ? `${listId}-${found[current].key}` : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder={placeholder}
        value={keyword}
        onChange={(e) => {
          setKeyword(e.target.value);
          setActive(-1);
        }}
        onKeyDown={handleKeyDown}
      />
      {summary && (
        <p className="px-[6px] text-[12px] text-erp-label">
          전체 {items.length.toLocaleString("ko-KR")}개{word && ` 중 ${found.length.toLocaleString("ko-KR")}개`}
        </p>
      )}
      <div ref={list} id={listId} role="listbox" aria-label={label} className={`flex flex-col overflow-y-auto overscroll-contain ${bordered ? "max-h-[180px] rounded-[2px] border border-erp-field-line p-[4px]" : "max-h-[300px]"}`}>
        {found.map((x, i) => (
          <div
            key={x.key}
            id={`${listId}-${x.key}`}
            role="option"
            aria-selected={x.key === value}
            // 찾기 칸이 포커스를 잃지 않게
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(x.key)}
            onMouseEnter={() => setActive(i)}
            className={`flex shrink-0 cursor-pointer items-center gap-[8px] rounded-[2px] px-[10px] py-[8px] text-[14px] text-erp-ink ${i === current ? "bg-erp-subtle" : ""}`}
          >
            <span className={`min-w-0 flex-1 truncate ${x.key === value ? "font-semibold" : ""}`}>
              <Marked text={x.name} word={word} />
              <span className="block truncate text-[12px] font-normal text-erp-label">
                <Marked text={x.sub} word={word} />
              </span>
            </span>
            {x.aside && <span className="flex shrink-0 items-center gap-[4px]">{x.aside}</span>}
          </div>
        ))}
        {!found.length && <p className="px-[12px] py-[14px] text-center text-[13px] text-erp-muted">{items.length ? noMatch : empty}</p>}
      </div>
    </div>
  );
}
