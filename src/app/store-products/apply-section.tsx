"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Blocked, Button, ConfirmDialog, DateField, NoticeBand, RowButton, useAction, useToast } from "@/components/common";
import type { BaseHistory, StoreApply, StoreProductStore } from "@/lib/store-products";
import { directionParticle } from "../prices/price-model";
import { useBpPath } from "../products/product-parts";
import { saveStoreApplyAction } from "./actions";
import { dayDiff, dayIndexAt, isPromotionOut, nextFreeDate, todayRows } from "./apply-cal";
import { ApplyCalendar, DAY_WIDTH, DragBubble, type CalendarHandle, type DropKey, type Selected } from "./apply-calendar";
import { ApplyFields } from "./apply-fields";
import { periodState } from "./apply-labels";
import { addDays, draftKey, draftOf, periodErrors, STANDARD_PRICE, toSaveInput, type Combo, type Draft, type DraftRow, lockOf, PAST_MESSAGES, pastErrors, productsViewOf, shouldAdopt, unknownResult } from "./apply-model";
import { ApplyPicker, ComboCardBody, type CardHandlers } from "./apply-picker";
import s from "./apply.module.css";
import { CopyDialog } from "./copy-dialog";
import type { CopyBandValue } from "./store-products-view";
import { ScheduleHistoryButton } from "./schedule-history-dialog";
import { ScheduleProductsDialog } from "./schedule-products-dialog";
import { YearTableDialog } from "./year-table-dialog";

// 상품 리스트 일정(데모 applySection · spCal) — 오늘 판매 한 줄 · 왼쪽 상품 리스트 선택 · 기본 줄 · 달력 · 오류 띠 · 버튼 줄.
// 초안은 여기서 들고 저장하면 서버 화면을 다시 받는다(고친 것이 없을 때 · 내 저장 · 409 뒤에만 새 일정으로 바꾼다). 조합 카드를 달력에 놓는 일(끌기 · 키보드)도 여기서 맡는다.
// 가맹 · 폐점은 보기만 한다(버튼 줄에 [연도별 표로 보기] · [일정 변경 이력]만). [상품 보기]는 모두 연다.
/** 저장된 줄이 가리키지만 지금은 고를 수 없는 리스트 · 가격의 이름(끝난 프로모션 · 매핑이 풀린 리스트) — 선택칸 · 막대에 그대로 보이게 */
function staleNamesOf(apply: StoreApply) {
  const rows = [apply.base, ...apply.periods];
  // 삭제된 리스트는 이름 뒤에 「(삭제)」 — 끝난 기간 줄은 그대로 유지된다(PL-3, 2026-12-24 결정)
  const named = (name: string | null, deleted: boolean) => (name !== null && deleted ? `${name}(삭제)` : name);
  const pairs = (pick: (r: StoreApply["base"]) => [number | null, string | null]) =>
    new Map(rows.map(pick).filter((x): x is [number, string] => x[0] !== null && x[1] !== null));
  return {
    lists: pairs((r) => [r.productListId, named(r.productListName, r.isProductListDeleted)]),
    generals: pairs((r) => [r.generalPriceListId, named(r.generalPriceListName, r.isGeneralPriceListDeleted)]),
    promotions: pairs((r) => [r.promotionPriceListId, named(r.promotionPriceListName, r.isPromotionPriceListDeleted)]),
  };
}
export type StaleNames = ReturnType<typeof staleNamesOf>;

/** 달력 · 연도별 표의 기본 칸 — 지난 기본(baseHistories) 뒤에 예정된 기본(plannedBases)을 이어 붙인다(종료일이 없으면 끝까지). 삭제된 이름 뒤에는 「(삭제)」 */
function baseMarksOf(apply: StoreApply): BaseHistory[] {
  const named = (name: string | null, deleted: boolean) => (name !== null && deleted ? `${name}(삭제)` : name);
  return [...apply.baseHistories, ...apply.plannedBases.map((p) => ({ ...p, endDate: p.endDate ?? "9999-12-31" }))].map((m) => ({
    ...m,
    productListName: named(m.productListName, m.isProductListDeleted) ?? m.productListName,
    generalPriceListName: named(m.generalPriceListName, m.isGeneralPriceListDeleted),
    promotionPriceListName: named(m.promotionPriceListName, m.isPromotionPriceListDeleted),
  }));
}
const sameBase = (a: DraftRow, b: DraftRow) => a.productListId === b.productListId && a.generalPriceListId === b.generalPriceListId && a.promotionPriceListId === b.promotionPriceListId;

type Drag = { combo: Combo; x0: number; y0: number; x: number; y: number; moved: boolean; target: { key: DropKey; date: string | null } | null };

const spanText = (from: string, to: string) => `${from.slice(5)} ~ ${to.slice(5)}`;
const withParticle = (word: string) => `${word}${directionParticle(word)}`;
const weekday = (date: string) => "일월화수목금토"[new Date(`${date}T00:00:00Z`).getUTCDay()];

/** 마우스 아래 놓을 자리 — 기간 줄이면 그 날짜도 */
function dropTargetAt(x: number, y: number, board: Element | null): Drag["target"] {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
  if (!el || !board?.contains(el)) return null;
  const key = dropKeyOf(el);
  return { key, date: key === "new" ? addDays(el.dataset.start!, dayIndexAt(x, el.getBoundingClientRect().left, DAY_WIDTH)) : null };
}
const dropKeyOf = (el: HTMLElement): DropKey => (el.dataset.drop === "base" || el.dataset.drop === "new" ? el.dataset.drop : Number(el.dataset.drop));

export function ApplySection({
  apply: latest,
  stores,
  today,
  confirmLeave,
  onDirtyChange,
  onCopied,
}: {
  apply: StoreApply;
  stores: StoreProductStore[];
  today: string;
  /** 저장하지 않은 변경이 있으면 묻는다 — 가격 리스트 화면으로 가는 링크에 쓴다 */
  confirmLeave: () => boolean;
  onDirtyChange: (dirty: boolean) => void;
  onCopied: (band: CopyBandValue) => void;
}) {
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const save = useAction(saveStoreApplyAction);
  // 화면이 다시 읽혀도(다른 탭 저장 등) 고친 일정은 유지하고, 저장은 일정을 연 때의 updatedAt 으로 검사한다 — 다른 화면과 같다.
  // 고친 것이 없거나 내 저장 · 409 뒤, 받은 일정이 초안과 같으면 최신으로 바꾼다(shouldAdopt)
  const [apply, setApply] = useState(latest);
  const [draft, setDraft] = useState<Draft>(() => draftOf(latest));
  const [reloadNext, setReloadNext] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  if (shouldAdopt(draft, apply, latest, reloadNext)) {
    setApply(latest);
    setDraft(draftOf(latest));
    setReloadNext(false);
    setSelected(null);
  }
  const readonly = !apply.canEditApply || apply.isClosed;
  const saved = draftOf(apply);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [held, setHeld] = useState<{ combo: Combo; card: HTMLElement } | null>(null);
  const [live, setLive] = useState("");
  const [conflict, setConflict] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);
  const [viewing, setViewing] = useState<{ scheduleId: number | null } | null>(null);
  const calendar = useRef<CalendarHandle>(null);
  const baseBox = useRef<HTMLElement>(null);
  // 저장 뒤 화면을 다시 받는 동안 [저장]을 막는다 — 옛 updatedAt 으로 한 번 더 보내 409 가 나지 않게
  const [refreshing, startRefresh] = useTransition();
  const names = new Map(apply.choices.map((c) => [c.productListId, c.name]));
  const period = periodErrors(draft.periods, names);
  // 지난 날짜는 바꾸지 않는다(2026-12-23 사용자 결정) — 종료 기간은 보기만, 진행 중은 종료일만 오늘 이후로
  const past = pastErrors(draft.periods, saved.periods, today);
  const bad: Record<number, "overlap" | "rev" | "past"> = { ...Object.fromEntries(past.bad.map((i) => [i, "past" as const])), ...period.bad };
  const messages = [...period.messages, ...past.messages];
  const locks = draft.periods.map((row) => lockOf(row, saved.periods, today));
  const isDirty = draftKey(draft) !== draftKey(saved);
  // 덜 채운 기간 줄은 저장에서 빠지므로 저장 전에 막는다(말없이 사라지지 않게)
  const incomplete = draft.periods.some((r) => r.productListId === null || !r.startDate || !r.endDate);

  useEffect(() => {
    onDirtyChange(isDirty);
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, onDirtyChange]);

  const stale = staleNamesOf(apply);
  const baseMarks = baseMarksOf(apply);
  const planned = apply.plannedBases[0];
  const [cancelPlanned, setCancelPlanned] = useState(false);
  const choiceOf = (combo: Combo) => apply.choices.find((c) => c.productListId === combo.productListId);
  const promotionOf = (combo: Combo) => choiceOf(combo)?.promotionPriceLists.find((p) => p.priceListId === combo.promotionPriceListId);
  const isPromotionWarned = (row: DraftRow, isBase: boolean) => {
    const promotion = promotionOf(row);
    return !!promotion && isPromotionOut(promotion, row, isBase, today);
  };
  const describe = (row: Combo) => {
    const choice = choiceOf(row);
    const nameOf = (id: number | null, inChoice: string | undefined, savedNames: Map<number, string>, empty: string) => (id === null ? empty : (inChoice ?? savedNames.get(id) ?? empty));
    return {
      productListName: nameOf(row.productListId, choice?.name, stale.lists, "상품 리스트 선택 전"),
      general: nameOf(row.generalPriceListId, choice?.generalPriceLists.find((p) => p.priceListId === row.generalPriceListId)?.name, stale.generals, STANDARD_PRICE),
      promotion: nameOf(row.promotionPriceListId, promotionOf(row)?.name, stale.promotions, "-"),
    };
  };
  const comboText = (combo: Combo) => {
    const { productListName, general, promotion } = describe(combo);
    return [productListName, general, promotion !== "-" && promotion].filter(Boolean).join(" · ");
  };

  /** [상품 보기] — 기본 칸 · 달력 막대 · 막대 정보 줄에서 같은 팝업을 연다 */
  const productsButton = (key: Selected) => {
    const row = key === "base" ? draft.base : draft.periods[key];
    const view = productsViewOf(row, key === "base" ? [apply.base] : apply.periods);
    return (
      <Blocked floating reason={view.reason}>
        <RowButton variant="primary" disabled={view.reason !== undefined} aria-label={`${key === "base" ? "기본 " : ""}${describe(row).productListName} 상품 보기`} onClick={() => view.reason === undefined && setViewing({ scheduleId: view.scheduleId })}>
          상품 보기
        </RowButton>
      </Blocked>
    );
  };
  const setPeriod = (key: number, row: DraftRow) => setDraft({ ...draft, periods: draft.periods.map((r, i) => (i === key ? row : r)) });
  const removePeriod = (key: number) => {
    const row = draft.periods[key];
    setDraft({ ...draft, periods: draft.periods.filter((_, i) => i !== key) });
    setSelected(null);
    toast(`${describe(row).productListName} 기간(${row.startDate?.slice(5) ?? "-"} ~ ${row.endDate?.slice(5) ?? "-"})을 삭제했습니다.`);
  };
  const reset = () => {
    setDraft(saved);
    setSelected(null);
    setConflict(null);
    toast("저장한 상태로 되돌렸습니다.");
  };
  const submit = async () => {
    if (incomplete || messages.length) return toast("기간을 확인해 주세요.");
    setCancelPlanned(false);
    const result = await save(apply.store.storeId, toSaveInput(draft, apply.updatedAt)).catch(unknownResult("저장"));
    if (!result.ok) {
      if (result.status === 409) {
        setConflict("다른 관리자가 먼저 수정했습니다.");
        setReloadNext(true);
        return startRefresh(() => router.refresh());
      }
      if (result.status === undefined) startRefresh(() => router.refresh());
      return toast(result.message);
    }
    onDirtyChange(false);
    toast("상품 리스트 일정을 저장했습니다.");
    onCopied(null);
    setConflict(null);
    setReloadNext(true);
    startRefresh(() => router.refresh());
  };

  /** 기본 칸을 잠깐 밝힌다. focus 면 그리로 옮겨 바로 바꿀 수 있게 */
  const showBase = (focus: boolean) => {
    const box = baseBox.current;
    if (!box) return;
    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isReduced) box.animate([{ borderColor: "var(--color-erp-brand)", boxShadow: "inset 0 0 0 1px var(--color-erp-brand)" }, {}], { duration: 1200, easing: "ease-out" });
    if (!focus) return;
    box.scrollIntoView({ block: "nearest", behavior: isReduced ? "auto" : "smooth" });
    box.querySelector("select")?.focus({ preventScroll: true });
  };
  const drop = (key: DropKey, combo: Combo, date: string | null) => {
    const text = comboText(combo);
    let row: DraftRow;
    if (key === "base") {
      row = { ...draft.base, ...combo };
      setDraft({ ...draft, base: row });
      toast(`기본을 ${withParticle(text)} 변경했습니다.`);
      setLive(`기본을 ${withParticle(text)} 변경했습니다.`);
      showBase(false);
    } else if (key === "new") {
      const startDate = date && date > today ? date : date ? today : nextFreeDate(draft.periods, today);
      row = { ...combo, startDate, endDate: addDays(startDate, 6) };
      setDraft({ ...draft, periods: [...draft.periods, row] });
      setSelected(draft.periods.length);
      setLive(`${text} 기간을 ${spanText(startDate, row.endDate!)}로 등록했습니다.`);
      // 키보드로 놓으면 놓인 자리가 화면 밖일 수 있어 그리로 옮긴다
      if (!date) calendar.current?.goTo(addDays(startDate, -7));
    } else {
      // 종료 · 진행 중 기간은 리스트 · 가격을 바꿀 수 없다 — 놓으면 값이 바뀌고 잠금이 풀렸다
      const lock = locks[key];
      if (lock) {
        toast(PAST_MESSAGES[lock]);
        setLive(PAST_MESSAGES[lock]);
        return;
      }
      row = { ...draft.periods[key], ...combo };
      setPeriod(key, row);
      setSelected(key);
      setLive(`이 기간을 ${withParticle(text)} 변경했습니다.`);
    }
    if (isPromotionWarned(row, key === "base")) toast(`${promotionOf(row)!.name} 프로모션이 이 기간과 겹치지 않습니다.`);
  };
  const endHold = (refocus: boolean) => {
    if (refocus) held?.card.focus();
    setHeld(null);
  };
  const cardHandlers = (combo: Combo): CardHandlers => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHeld(null);
      setDrag({ combo, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, target: null });
    },
    onPointerMove: (e) => {
      if (!drag || (!drag.moved && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5)) return;
      setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: true, target: dropTargetAt(e.clientX, e.clientY, e.currentTarget.closest("[data-board]")) });
    },
    onPointerUp: (e) => {
      if (!drag) return;
      const target = drag.moved ? dropTargetAt(e.clientX, e.clientY, e.currentTarget.closest("[data-board]")) : null;
      setDrag(null);
      if (target) drop(target.key, drag.combo, target.date);
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e) => {
      if (e.key === "Escape" && drag) return setDrag(null);
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      setHeld({ combo, card: e.currentTarget });
      setLive(`${comboText(combo)} 조합을 집었습니다. 놓을 자리로 옮겨 Enter, 취소는 Esc.`);
      e.currentTarget.closest("[data-board]")?.querySelector<HTMLElement>("[data-drop]")?.focus();
    },
  });
  /** 카드를 집은 동안의 키 — 화살표 · Tab 으로 자리를 옮기고 Enter 로 놓는다. 막대의 키보다 먼저 받는다 */
  const holdKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!held) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setLive("놓기를 취소했습니다.");
      return endHold(true);
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-drop]");
    if (!el) return;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      e.stopPropagation();
      const targets = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-drop]")];
      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      targets[(targets.indexOf(el) + step + targets.length) % targets.length].focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      setHeld(null);
      drop(dropKeyOf(el), held.combo, null);
    }
  };
  const dropHint = ({ key, date }: NonNullable<Drag["target"]>) =>
    key === "base" ? "기본을 이 조합으로 변경" : key === "new" ? `${date!.slice(5)} ${weekday(date!)}부터 7일 · ${spanText(date!, addDays(date!, 6))}` : "이 기간을 이 조합으로 변경";

  const selectedRow = selected === null ? undefined : draft.periods[selected];
  const errors = [
    ...(draft.base.productListId === null ? ["기본 상품 리스트를 선택하지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다."] : []),
    ...(incomplete ? ["기간 상품 리스트의 상품 리스트 · 시작일 · 종료일을 모두 선택해 주세요."] : []),
    ...messages,
  ];
  return (
    // C안 — 「상품 리스트 일정」 탭 안이라 묶음 제목 · 테두리를 두지 않는다(데모 applySection side)
    <section aria-label="상품 리스트 일정" className="flex flex-col gap-[12px]">
      <div className={`${s.root} ${drag?.moved ? s["is-dragging"] : ""} flex flex-col gap-[18px]`}>
        <div className="flex min-w-0 flex-col gap-[12px]">
          <TodayLine draft={draft} planned={planned} describe={describe} promotionOf={promotionOf} today={today} closed={apply.isClosed} />
          <div
            data-board
            className={`${s["spd-board"]} ${readonly ? s["spd-board--ro"] : ""}`}
            onKeyDownCapture={holdKey}
            onBlur={(e) => held && !e.relatedTarget?.closest("[data-drop], [data-card]") && setHeld(null)}
          >
            {!readonly && (
              <ApplyPicker
                choices={apply.choices}
                today={today}
                priceHref={at("/prices")}
                confirmLeave={confirmLeave}
                comboText={comboText}
                held={held?.combo.productListId ?? null}
                dragging={drag?.moved ? drag.combo.productListId : null}
                cardHandlers={cardHandlers}
              />
            )}
            <div className={s["spd-work"]}>
              <section ref={baseBox} className={s["spd-base"]} aria-labelledby="spd-base-h">
                <div className={s["spd-base__head"]}>
                  <div className="flex items-center gap-[10px]">
                    <h3 id="spd-base-h">기본</h3>
                    {productsButton("base")}
                  </div>
                  <p>기간 상품 리스트가 없는 날에 판매합니다.</p>
                </div>
                <ApplyFields isBase row={draft.base} choices={apply.choices} stale={stale} describe={describe} readonly={readonly} today={today} onChange={(base) => setDraft({ ...draft, base })} />
              </section>
              <ApplyCalendar
                ref={calendar}
                draft={draft}
                pastBases={baseMarks}
                plannedFrom={apply.baseHistories.length}
                describe={describe}
                promotionOf={promotionOf}
                isPromotionWarned={isPromotionWarned}
                today={today}
                selected={selected}
                bad={bad}
                locks={locks}
                readonly={readonly}
                dropping={!!drag?.moved || !!held}
                over={drag?.target?.key ?? null}
                onSelect={setSelected}
                onMove={(key, span) => {
                  setPeriod(key, { ...draft.periods[key], startDate: span.from, endDate: span.to });
                  setSelected(key);
                  setLive(`${describe(draft.periods[key]).productListName} ${spanText(span.from, span.to)}`);
                }}
                onBaseClick={() => showBase(!readonly)}
                productsButton={productsButton}
              >
                {selected === null || !selectedRow ? (
                  <span className={s.ga__info__hint}>
                    {readonly
                      ? "막대를 누르면 그 기간의 상품 리스트 · 가격을 여기서 볼 수 있습니다."
                      : "막대를 누르면 여기서 상품 리스트 · 가격 · 기간을 수정합니다. 막대 가운데를 끌면 옮기고, 양 끝을 끌면 늘리고 줄입니다."}
                  </span>
                ) : (
                  <>
                    <PeriodInfo
                      key={selected}
                      row={selectedRow}
                      error={bad[selected]}
                      readonly={readonly}
                      lock={locks[selected]}
                      today={today}
                      productsButton={productsButton(selected)}
                      onChange={(row) => setPeriod(selected, row)}
                      onRemove={() => removePeriod(selected)}
                      onClose={() => setSelected(null)}
                    />
                    <div className={`${s.ga__info__row} ${s["ga__info__row--ed"]}`}>
                      <ApplyFields row={selectedRow} choices={apply.choices} stale={stale} describe={describe} readonly={readonly || !!locks[selected]} today={today} onChange={(row) => setPeriod(selected, row)} />
                    </div>
                  </>
                )}
              </ApplyCalendar>
            </div>
          </div>
        </div>
        {errors.length > 0 && <NoticeBand title={errors[0]} detail={errors.slice(1).map((m) => <p key={m}>{m}</p>)} />}
        {conflict && (
          <NoticeBand
            title={conflict}
            detail="최신 일정을 불러왔으니 다시 수정해 저장해 주세요."
          />
        )}
        <div className="flex items-center gap-[6px]">
          {!readonly && (
            <Blocked reason={isDirty ? "저장하지 않은 변경이 있습니다. 저장한 뒤 복사해 주세요." : undefined}>
              <Button variant="soft" disabled={isDirty} onClick={() => setCopyOpen(true)}>
                다른 점포에 복사
              </Button>
            </Blocked>
          )}
          <Button variant="outline" onClick={() => setYearOpen(true)}>
            연도별 표로 보기
          </Button>
          <ScheduleHistoryButton storeId={apply.store.storeId} />
          {!readonly && (
            <>
              <span className="flex-1" />
              {isDirty && <span className="mr-[6px] text-[13px] text-erp-label">저장하지 않은 변경이 있습니다.</span>}
              <Button variant="off" disabled={!isDirty} onClick={reset}>
                되돌리기
              </Button>
              <Button
                disabled={!isDirty || refreshing}
                // 예정된 기본이 있는데 기본을 바꾸면 예정된 기본이 취소된다 — 먼저 묻는다(PL-3, 2026-12-24 결정 A안)
                onClick={() => (planned && !sameBase(draft.base, saved.base) && !incomplete && !messages.length ? setCancelPlanned(true) : void submit())}
              >
                저장
              </Button>
            </>
          )}
        </div>
      </div>
      {planned && (
        <ConfirmDialog open={cancelPlanned} title="예정된 기본 취소" confirmLabel="저장" busy={refreshing} onCancel={() => setCancelPlanned(false)} onConfirm={() => void submit()}>
          <p>
            {planned.startDate?.slice(5)}부터 적용 예정인 기본({planned.productListName})이 취소됩니다.
          </p>
          <p>새 기본은 저장하면 바로 적용됩니다. 저장할까요?</p>
        </ConfirmDialog>
      )}
      {copyOpen && <CopyDialog apply={apply} stores={stores} labelOf={comboText} onClose={() => setCopyOpen(false)} onCopied={onCopied} />}
      {viewing && <ScheduleProductsDialog storeId={apply.store.storeId} scheduleId={viewing.scheduleId} today={today} onClose={() => setViewing(null)} />}
      {yearOpen && (
        <YearTableDialog
          draft={draft}
          pastBases={baseMarks}
          describe={describe}
          today={today}
          isDirty={isDirty}
          onClose={() => setYearOpen(false)}
          onPick={(key, from) => {
            // 창을 먼저 닫아야 포커스가 여는 버튼으로 돌아간 뒤 막대로 옮겨진다
            flushSync(() => {
              setYearOpen(false);
              setSelected(key === "base" ? null : key);
            });
            calendar.current?.goTo(addDays(from, key === "base" ? -3 : -7));
            if (key !== "base") calendar.current?.focusBar(key);
          }}
        />
      )}
      {drag?.moved && (
        <div className={s.root}>
          <div className={`${s["spd-card"]} ${s["spd-ghost"]}`} aria-hidden="true" style={{ transform: `translate(${drag.x - 20}px, ${drag.y - 16}px) rotate(-1.5deg)` }}>
            <ComboCardBody text={comboText(drag.combo)} />
          </div>
          {drag.target && (
            <DragBubble x={drag.x} y={drag.y}>
              {dropHint(drag.target)}
            </DragBubble>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {live}
      </p>
    </section>
  );
}

type Describe = (row: DraftRow) => { productListName: string; general: string; promotion: string };

/** 맨 위 한 줄 — 오늘 무엇을 파는지와 다음에 언제 무엇으로 바뀌는지(데모 spd-now) */
function TodayLine({
  draft,
  planned,
  describe,
  promotionOf,
  today,
  closed,
}: {
  draft: Draft;
  planned: StoreApply["plannedBases"][number] | undefined;
  describe: Describe;
  promotionOf: (row: Combo) => { name: string; startDate: string; endDate: string } | undefined;
  today: string;
  closed: boolean;
}) {
  const { current, next } = todayRows(draft, today);
  const rowOf = (key: Selected) => (key === "base" ? draft.base : draft.periods[key]);
  const row = rowOf(current);
  const { productListName, general } = describe(row);
  const promotion = promotionOf(row);
  const onSale = promotion && promotion.startDate <= today && today <= promotion.endDate ? promotion.name : null;
  const nextRow = next && rowOf(next.key);
  // 예정된 기본(PL-3) — 다음에 기본으로 돌아가는 날이 그 시작일 이후이거나, 오늘 기본인데 다음 기간보다 먼저 시작하면 그것이 다음이다
  const plannedNext = planned?.startDate && (next ? (next.key === "base" ? planned.startDate <= next.from : current === "base" && planned.startDate < next.from) : true) ? planned : null;
  return (
    <div className={s["spd-now"]}>
      <span className={s["spd-now__dot"]} />
      {row.productListId === null ? (
        <span>오늘({today.slice(5)}) 판매하는 상품 리스트가 없습니다.</span>
      ) : (
        <span>
          오늘({today.slice(5)}) <b>{productListName}</b>
          {current === "base" && "(기본)"} ·{" "}
          {/* 폐점 점포는 판매하지 않아 「판매 중」을 붙이지 않는다 */}
          {closed ? (onSale ? `${general} + ${onSale}` : general) : `${onSale ? `${general} + ${withParticle(onSale)}` : withParticle(general)} 판매 중`}
        </span>
      )}
      <span className={s["spd-now__sep"]} />
      <span className={s["spd-now__next"]}>
        {plannedNext ? (
          <>
            {(next?.key === "base" ? next.from : plannedNext.startDate!).slice(5)}부터 <b>{plannedNext.productListName}</b>(예정된 기본)
          </>
        ) : next && nextRow ? (
          <>
            {next.from.slice(5)}부터 <b>{next.key === "base" && nextRow.productListId === null ? "기본 없음" : describe(nextRow).productListName}</b>
            {next.key === "base" ? nextRow.productListId !== null && "(기본)" : current === "base" && ` (${dayDiff(nextRow.startDate!, nextRow.endDate!) + 1}일)`}
          </>
        ) : (
          "설정된 기간이 없어 늘 기본으로 판매"
        )}
      </span>
    </div>
  );
}

/** 막대를 누르면 달력 아래에 뜨는 윗줄 — 상태 · 기간 · [상품 보기] · [기간 삭제] · [닫기] */
function PeriodInfo({
  row,
  error,
  readonly,
  lock,
  today,
  productsButton,
  onChange,
  onRemove,
  onClose,
}: {
  row: DraftRow;
  error: "overlap" | "rev" | "past" | undefined;
  readonly: boolean;
  /** 저장된 지난 기간 — ended 는 보기만, running 은 종료일만 */
  lock: "ended" | "running" | null;
  today: string;
  productsButton: ReactNode;
  onChange: (row: DraftRow) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const state = periodState(row, today);
  const tone = error || state === "-" ? "bad" : state === "진행 중" ? "now" : state === "예정" ? "soon" : "end";
  const isComplete = !!row.startDate && !!row.endDate;
  // 달력이 그릴 수 있는 해만 받는다 — 0002 년처럼 치다 만 연도로 달력이 수십만 칸이 되지 않게
  const dateOf = (value: string) => (value >= "2000-01-01" && value <= "2099-12-31" ? value : null);
  return (
    <div className={s.ga__info__row}>
      <span className={`${s["spd-badge"]} ${s[`spd-badge--${tone}`]}`}>{error === "rev" || error === "past" || !isComplete ? "날짜 확인" : error ? "겹침" : state}</span>
      <span className={s.lbl}>기간</span>
      {readonly || lock === "ended" ? (
        <b>
          {row.startDate} ~ {row.endDate}
        </b>
      ) : (
        <>
          <div className="w-[150px]">
            {lock === "running" ? <b>{row.startDate}</b> : <DateField aria-label="시작일" value={row.startDate ?? ""} onChange={(v) => onChange({ ...row, startDate: dateOf(v) })} />}
          </div>
          ~
          <div className="w-[150px]">
            <DateField aria-label="종료일" value={row.endDate ?? ""} onChange={(v) => onChange({ ...row, endDate: dateOf(v) })} />
          </div>
        </>
      )}
      {isComplete && <span className={s.lbl}>{error === "rev" ? "종료일이 시작일보다 빠릅니다." : `${dayDiff(row.startDate!, row.endDate!) + 1}일`}</span>}
      <span className={`${s.ga__info__end} flex gap-[6px]`}>
        {lock && !readonly && <span className={s.lbl}>{lock === "ended" ? "종료된 기간은 변경할 수 없습니다." : "진행 중인 기간은 종료일만 변경할 수 있습니다."}</span>}
        {productsButton}
        {!readonly && !lock && <RowButton onClick={onRemove}>기간 삭제</RowButton>}
        <RowButton onClick={onClose}>닫기</RowButton>
      </span>
    </div>
  );
}
