"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { SearchField } from "@/components/common";
import type { ApplyChoice } from "@/lib/store-products";
import { GeneralField, PromotionField } from "./apply-fields";
import type { Combo } from "./apply-model";
import s from "./apply.module.css";
import { GuardedLink } from "./guarded-link";

/** 조합 카드에 거는 끌기 · 키보드 집기 — 놓을 자리를 아는 쪽(ApplySection)이 만든다 */
export type CardHandlers = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  onPointerCancel: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
};

export function ComboCardBody({ text }: { text: string }) {
  return (
    <>
      <span className={s["spd-card__grip"]} aria-hidden="true" />
      <span className={s["spd-card__txt"]}>
        <span className={s["spd-card__name"]}>{text}</span>
        <span className={s["spd-card__sub"]}>달력에 끌어 놓으세요</span>
      </span>
    </>
  );
}

// 왼쪽 「상품 리스트 선택」(데모 spd-pal) — 리스트를 누르면 붙은 가격만 펼쳐지고(하나만 열림), 선택한 조합의 카드 한 장을 달력에 끌어 놓는다.
export function ApplyPicker({
  choices,
  today,
  priceHref,
  confirmLeave,
  comboText,
  held,
  dragging,
  cardHandlers,
}: {
  choices: ApplyChoice[];
  today: string;
  priceHref: string;
  confirmLeave: () => boolean;
  comboText: (combo: Combo) => string;
  /** 키보드로 집은 리스트 */
  held: number | null;
  /** 끌고 있는 리스트 */
  dragging: number | null;
  cardHandlers: (combo: Combo) => CardHandlers;
}) {
  const [keyword, setKeyword] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [picks, setPicks] = useState<Record<number, Combo>>({});
  const shown = choices.filter((c) => c.name.includes(keyword.trim()));
  return (
    <aside className={s["spd-pal"]} aria-labelledby="spd-pal-h">
      <div className={s["spd-pal__head"]}>
        <h3 id="spd-pal-h">상품 리스트 선택</h3>
        <SearchField value={keyword} onValueChange={setKeyword} onClear={() => setKeyword("")} placeholder="상품 리스트 이름 찾기" aria-label="상품 리스트 찾기" />
        <p>
          ① 상품 리스트를 눌러 가격을 선택하세요.
          <br />② 아래 카드를 달력 날짜로 끌어 놓으세요.
        </p>
      </div>
      <div className={s["spd-pal__body"]}>
        {shown.length === 0 && <div className={s["spd-pal__none"]}>찾는 상품 리스트가 없습니다.</div>}
        {shown.map((choice) => {
          const id = choice.productListId;
          const isOpen = openId === id;
          const combo = picks[id] ?? { productListId: id, generalPriceListId: null, promotionPriceListId: null };
          const set = (patch: Partial<Combo>) => setPicks({ ...picks, [id]: { ...combo, ...patch } });
          const generals = choice.generalPriceLists.length;
          const promotions = choice.promotionPriceLists.length;
          const text = comboText(combo);
          return (
            <div key={id} className={`${s["spd-pick"]} ${isOpen ? s["is-open"] : ""}`}>
              <button type="button" className={s["spd-pick__head"]} aria-expanded={isOpen} aria-controls={`spd-pick-${id}`} onClick={() => setOpenId(isOpen ? null : id)}>
                <span className={s["spd-pick__arrow"]} aria-hidden="true">
                  ▸
                </span>
                <span className={s["spd-pick__name"]} title={choice.name}>
                  {choice.name}
                </span>
                <span className={s["spd-pick__cnt"]}>
                  {choice.isStandard ? "표준가격" : generals ? `가격 ${generals}` : "가격 없음"}
                  {promotions ? ` · 프로모션 ${promotions}` : ""}
                </span>
              </button>
              <div id={`spd-pick-${id}`} className={s["spd-pick__body"]} inert={!isOpen}>
                <div className={s["spd-pick__inner"]}>
                  <div className={s["spd-pick__pad"]}>
                    <GeneralField choice={choice} value={combo.generalPriceListId} onChange={(generalPriceListId) => set({ generalPriceListId })} />
                    {!choice.isStandard && generals === 0 && (
                      <GuardedLink href={priceHref} confirmLeave={confirmLeave} className={s["spd-pick__link"]}>
                        가격 리스트 만들기 ›
                      </GuardedLink>
                    )}
                    <PromotionField choice={choice} value={combo.promotionPriceListId} today={today} onChange={(promotionPriceListId) => set({ promotionPriceListId })} />
                    <button
                      type="button"
                      data-card
                      className={`${s["spd-card"]} ${held === id ? s["is-held"] : ""} ${dragging === id ? s["is-src"] : ""}`}
                      title={`${text} - 끌어 놓기 · 키보드는 Enter 로 집고 놓을 자리에서 Enter (Esc 취소)`}
                      aria-label={`${text} 조합 카드, Enter 로 집어 놓을 자리로 옮기기`}
                      {...cardHandlers(combo)}
                    >
                      <ComboCardBody text={text} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
