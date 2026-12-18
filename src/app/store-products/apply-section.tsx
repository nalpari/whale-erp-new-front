"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, NoticeBand, Tag, useAction, useToast } from "@/components/common";
import type { EnumValue } from "@/lib/enums";
import type { StoreApply, StoreProductStore } from "@/lib/store-products";
import { saveStoreApplyAction } from "./actions";
import { ApplyCalendar, type Selected } from "./apply-calendar";
import { ApplyEditor } from "./apply-editor";
import { addDays, draftKey, draftOf, periodErrors, toSaveInput, type Draft, type DraftRow } from "./apply-model";
import { CopyDialog } from "./copy-dialog";
import type { CopyBandValue } from "./store-products-view";
import { YearTableDialog } from "./year-table-dialog";

const HELP =
  "상품 리스트는 맨 위 표준 상품 리스트와 이 점포에 매핑된 것을 고를 수 있습니다. 표준 상품 리스트는 대상 점포가 전체이거나 이 점포를 고른 단위 상품, 표준 카테고리, 표준가격(일반 가격 리스트 없음)입니다. 기간 상품 리스트는 시작일 0시부터 종료일 24시까지 그 리스트만 보이고, 끝나면 기본 상품 리스트로 돌아갑니다. 일반 가격은 고르지 않으면 표준가(상품 정보의 표준가격)입니다.";

// 점포 적용(데모 applySection) — 달력 · 고른 줄 편집 칸 · 안내 · 오류 띠 · 버튼 줄. 초안은 여기서 들고 저장하면 서버 화면을 다시 받는다(key 가 updatedAt 이라 새로 시작).
// 가맹 · 폐점은 보기만 한다(버튼 줄에 [연도별 표로 보기]만).
export function ApplySection({
  apply,
  stores,
  promotionStatuses,
  today,
  onDirtyChange,
  onCopied,
}: {
  apply: StoreApply;
  stores: StoreProductStore[];
  promotionStatuses: EnumValue[];
  today: string;
  onDirtyChange: (dirty: boolean) => void;
  onCopied: (band: CopyBandValue) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const save = useAction(saveStoreApplyAction);
  const readonly = !apply.canEditApply || apply.isClosed;
  const saved = draftOf(apply);
  const [draft, setDraft] = useState<Draft>(saved);
  const [selected, setSelected] = useState<Selected>("base");
  const [conflict, setConflict] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);
  const names = new Map(apply.choices.map((c) => [c.productListId, c.name]));
  const { bad, messages } = periodErrors(draft.periods, names);
  const isDirty = draftKey(draft) !== draftKey(saved);

  useEffect(() => {
    onDirtyChange(isDirty);
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, onDirtyChange]);

  const describe = (row: DraftRow) => {
    const choice = apply.choices.find((c) => c.productListId === row.productListId);
    return {
      productListName: choice?.name ?? "상품 리스트 선택 전",
      general: choice?.generalPriceLists.find((p) => p.priceListId === row.generalPriceListId)?.name ?? "표준가격",
      promotion: choice?.promotionPriceLists.find((p) => p.priceListId === row.promotionPriceListId)?.name ?? "-",
    };
  };
  const labelOf = (row: DraftRow) => {
    const { productListName, general, promotion } = describe(row);
    return [productListName, general, promotion !== "-" && `프로모션 ${promotion}`].filter(Boolean).join(" · ");
  };
  const setRow = (key: Selected, row: DraftRow) => setDraft(key === "base" ? { ...draft, base: row } : { ...draft, periods: draft.periods.map((r, i) => (i === key ? row : r)) });
  const addPeriod = () => {
    setDraft({ ...draft, periods: [...draft.periods, { productListId: null, startDate: today, endDate: addDays(today, 6), generalPriceListId: null, promotionPriceListId: null }] });
    setSelected(draft.periods.length);
  };
  const removePeriod = (i: number) => {
    setDraft({ ...draft, periods: draft.periods.filter((_, j) => j !== i) });
    setSelected("base");
  };
  const reset = () => {
    setDraft(saved);
    setSelected("base");
    setConflict(null);
    toast("저장한 상태로 되돌렸습니다.");
  };
  const submit = async () => {
    if (messages.length) return toast("기간을 확인해 주세요.");
    const result = await save(apply.store.storeId, toSaveInput(draft, apply.updatedAt));
    if (!result.ok) {
      if (result.status === 409) return setConflict(result.message);
      return toast(result.message);
    }
    onDirtyChange(false);
    toast("점포 적용을 저장했습니다.");
    onCopied(null);
    router.refresh();
  };

  const selectedRow = selected === "base" ? draft.base : draft.periods[selected];
  const errors = [...(draft.base.productListId === null ? ["기본 상품 리스트를 고르지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다."] : []), ...messages];
  return (
    <section className="flex flex-col gap-[12px]">
      <h2 className="flex items-center gap-[10px] text-[16px] font-semibold text-erp-ink">
        점포 적용
        {readonly && <Tag>본사가 정합니다</Tag>}
      </h2>
      <div className="flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">
        <ApplyCalendar draft={draft} labelOf={labelOf} today={today} selected={selected} bad={bad} readonly={readonly} onSelect={setSelected} onAdd={addPeriod} />
        {selectedRow && (
          <ApplyEditor
            key={String(selected)}
            row={selectedRow}
            isBase={selected === "base"}
            choices={apply.choices}
            promotionStatuses={promotionStatuses}
            readonly={readonly}
            onChange={(row) => setRow(selected, row)}
            onRemove={() => selected !== "base" && removePeriod(selected)}
          />
        )}
        {!readonly && <p className="text-[13px] leading-[1.6] text-erp-label">{HELP}</p>}
        {errors.length > 0 && <NoticeBand title={errors[0]} detail={errors.slice(1).map((m) => <p key={m}>{m}</p>)} />}
        {conflict && (
          <NoticeBand
            title={conflict}
            detail={
              <button type="button" onClick={() => router.refresh()} className="underline">
                새로 고침
              </button>
            }
          />
        )}
        <div className="flex items-center gap-[6px]">
          {!readonly && (
            <Button variant="soft" disabled={isDirty} title={isDirty ? "저장하지 않은 변경이 있습니다. 저장한 뒤 복사해 주세요." : undefined} onClick={() => setCopyOpen(true)}>
              다른 점포에 복사
            </Button>
          )}
          <Button variant="outline" onClick={() => setYearOpen(true)}>
            연도별 표로 보기
          </Button>
          {!readonly && (
            <>
              <span className="flex-1" />
              {isDirty && <span className="mr-[6px] text-[13px] text-erp-label">저장하지 않은 변경이 있습니다.</span>}
              <Button variant="off" disabled={!isDirty} onClick={reset}>
                되돌리기
              </Button>
              <Button disabled={!isDirty} onClick={() => void submit()}>
                저장
              </Button>
            </>
          )}
        </div>
      </div>
      {copyOpen && <CopyDialog apply={apply} stores={stores} labelOf={labelOf} onClose={() => setCopyOpen(false)} onCopied={onCopied} />}
      {yearOpen && (
        <YearTableDialog
          draft={draft}
          describe={describe}
          today={today}
          isDirty={isDirty}
          onClose={() => setYearOpen(false)}
          onPick={(key) => {
            setSelected(key);
            setYearOpen(false);
          }}
        />
      )}
    </section>
  );
}
