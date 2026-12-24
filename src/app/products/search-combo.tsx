"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { TextField } from "@/components/common";
import { bff, isSessionExpired } from "@/lib/bff";
import { KEYWORD_MAX, keywordOf } from "@/lib/base-info-list";
import type { ProductItem, ProductPage } from "@/lib/products";

/** 찾은 것 한 줄. disabled 면 흐리게 두고 고를 수 없다(이미 담음 등) */
export interface ComboItem {
  key: string | number;
  label: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
  onPick: () => void;
}

/**
 * 글자를 치면 아래에 후보가 펼쳐지는 입력칸(옵션 이름 · 상품 찾기). 화살표로 옮기고 Enter 로 고르며 Esc 로 닫는다.
 * more - 후보가 다 보이지 않을 때 목록 끝의 한 줄.
 * note - 후보가 없을 때나 아직 받는 중일 때의 한 줄. 주지 않으면 후보가 없을 때 목록을 열지 않는다.
 */
export function SearchCombo({
  id,
  value,
  items,
  note,
  more,
  onChange,
  ...field
}: {
  id?: string;
  value: string;
  items: ComboItem[];
  note?: string;
  more?: string;
  onChange: (value: string) => void;
  "aria-label": string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
}) {
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = open && (items.length > 0 || !!note);
  const current = active < items.length ? active : -1;

  useEffect(() => {
    if (shown && current >= 0) list.current?.children[current]?.scrollIntoView({ block: "nearest" });
  }, [shown, current]);

  const pick = (item: ComboItem) => {
    if (item.disabled) return;
    item.onPick();
    setOpen(false);
    setActive(-1);
  };
  const handleKeyDown = (e: KeyboardEvent) => {
    // 한글 조합 중의 Enter · 화살표는 조합을 끝내는 것이라 넘긴다
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!shown) return setOpen(true);
      if (items.length) setActive((current + (e.key === "ArrowDown" ? 1 : -1) + items.length + (current < 0 && e.key === "ArrowUp" ? 1 : 0)) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown && items[current]) pick(items[current]);
    } else if (e.key === "Escape" && shown) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="relative min-w-0 flex-1" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(false)}>
      <TextField
        {...field}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && current >= 0 ? `${listId}-${current}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />
      {shown && (
        // #ebebeb 팝업 테두리는 Figma 에 한 번만 나오는 색이라 토큰이 없다(DESIGN.md Popups)
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={field["aria-label"]}
          className="absolute top-[calc(100%+4px)] right-0 left-0 z-20 max-h-[288px] min-w-[280px] overflow-y-auto overscroll-contain rounded-[2px] border border-[#ebebeb] bg-white p-[6px] text-[14px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]"
        >
          {items.map((item, i) => (
            <li
              key={item.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === current}
              aria-disabled={item.disabled || undefined}
              // 누르는 동안 입력칸이 포커스를 잃어 목록이 먼저 닫히지 않게
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(item)}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-[34px] items-center gap-[10px] rounded-[2px] px-[10px] py-[4px] text-erp-ink ${i === current ? "bg-erp-subtle" : ""} ${item.disabled ? "opacity-50" : "cursor-pointer"}`}
            >
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.aside && <span className="shrink-0 text-[13px] text-erp-label">{item.aside}</span>}
            </li>
          ))}
          {items.length > 0 && more && <li className="px-[10px] py-[8px] text-[13px] text-erp-label">{more}</li>}
          {!items.length && note && <li className="px-[10px] py-[8px] text-erp-muted">{note}</li>}
        </ul>
      )}
    </div>
  );
}

type Found = { search: string; items: ProductItem[]; total: number; failed: boolean };

/** 상품 찾기 - 글자를 멈추고 250ms 뒤에 한 쪽(50개)을 받는다. extra 는 더할 api 조건(상품 유형 등). refreshKey 가 바뀌면 같은 조건이어도 다시 받는다(상품 리스트에 넣은 뒤 「추가됨」) */
function useProductSearch(keyword: string, extra: string, refreshKey = "") {
  const [found, setFound] = useState<Found | null>(null);
  const search = new URLSearchParams(`${extra}&page=1&pageSize=50`);
  const word = keywordOf(keyword);
  if (word) search.set("keyword", word);
  const query = search.toString();
  const key = `${query}#${refreshKey}`;
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      bff<ProductPage>(`/products?${query}`).then(
        (page) => alive && setFound({ search: key, items: page.items, total: page.total, failed: false }),
        (error: unknown) => {
          // 만료는 bff 가 「로그인 만료」 팝업을 띄웠다
          if (!alive || isSessionExpired(error)) return;
          console.error("상품 찾기 실패", query, error);
          setFound({ search: key, items: [], total: 0, failed: true });
        },
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key, query]);
  return { items: found?.items ?? [], total: found?.total ?? 0, loading: found?.search !== key, failed: !!found?.failed && found.search === key };
}

/** 상품 찾기 칸 - 상품명 · 상품 코드로 찾아 누르면 onPick. 고른 뒤에는 칸을 비운다 */
export function ProductFinder({
  id,
  label,
  onlySingle,
  productListId,
  refreshKey,
  asideOf,
  isDisabled,
  onPick,
  ...field
}: {
  id?: string;
  label: string;
  onlySingle?: boolean;
  /** 주면 줄마다 그 상품 리스트에 포함됐는지(isInProductList)를 받는다 */
  productListId?: number;
  /** 바뀌면 같은 검색어여도 다시 받는다 */
  refreshKey?: string;
  asideOf: (product: ProductItem) => ReactNode;
  isDisabled?: (product: ProductItem) => boolean;
  onPick: (product: ProductItem) => void;
  placeholder: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [keyword, setKeyword] = useState("");
  const extra = new URLSearchParams();
  if (onlySingle) extra.set("productType", "SINGLE");
  if (productListId !== undefined) extra.set("productListId", String(productListId));
  const { items, total, loading, failed } = useProductSearch(keyword, extra.toString(), refreshKey);
  return (
    <SearchCombo
      {...field}
      id={id}
      aria-label={label}
      maxLength={KEYWORD_MAX}
      value={keyword}
      onChange={setKeyword}
      note={failed ? "상품을 불러오지 못했습니다. 다시 입력해 주세요." : loading ? "찾는 중입니다." : keyword.trim() ? "검색 결과가 없습니다." : "등록된 상품이 없습니다."}
      more={total > items.length ? `${items.length}개까지만 보입니다. 상품명이나 상품 코드를 더 입력해 주세요.` : undefined}
      items={
        failed
          ? []
          : items.map((p) => ({
              key: p.productId,
              label: (
                <>
                  {p.name} <span className="text-[13px] text-erp-label">{p.productCode}</span>
                </>
              ),
              aside: asideOf(p),
              // 새 검색어의 결과를 받기 전에는 옛 결과를 고르지 못한다
              disabled: loading || isDisabled?.(p),
              onPick: () => {
                onPick(p);
                setKeyword("");
              },
            }))
      }
    />
  );
}
