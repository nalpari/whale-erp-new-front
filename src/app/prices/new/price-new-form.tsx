"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, ConfirmDialog, DateField, FailedBand, FieldMessage, FormGroup, RequiredMark, Select, TextField, useAction, useToast } from "@/components/common";
import { unknownResult } from "@/components/base-info/parts";
import { bff, BffError, isSessionExpired } from "@/lib/bff";
import { labelOf, type EnumValue } from "@/lib/enums";
import type { PriceChoices, PriceListDetail, PriceTable as PriceTableResponse } from "@/lib/prices";
import { useBpPath } from "../../products/product-parts";
import { createPriceListAction, savePriceItemsAction } from "../actions";
import { chunksOf, createItemsOf, daysOf, isSameCells, ITEMS_MAX, kstToday, rowOf, saveItemOf, type PriceCells, type SaveItem } from "../price-model";
import { PriceFrame } from "../price-parts";
import { cellsOf, PriceTable } from "../price-table";
import { withBack, type PriceListType } from "../prices-query";

/** 이름 길이 - api 와 같다(글자 수, 이모지 하나도 한 글자) */
const NAME_MAX = 30;
const nameLength = (name: string) => [...name].length;

type Errors = Partial<Record<"period" | "name" | "productList", string>>;

/**
 * 고른 상품 리스트의 가격 표 재료(상품 · 기준가격 선택지). 리스트를 바꾸거나 [다시 불러오기](attempt)를 누르면 새로 받고,
 * 받는 동안 · 실패는 그 리스트 · 그 시도의 것만 보인다
 */
function usePriceTable(listId: number | null, attempt: number): { table: PriceTableResponse | null; failed: string | null } {
  const [state, setState] = useState<{ listId: number; attempt: number; table: PriceTableResponse | null; failed: string | null } | null>(null);
  useEffect(() => {
    if (listId === null) return;
    let alive = true;
    bff<PriceTableResponse>(`/prices/choices/${listId}`).then(
      (table) => alive && setState({ listId, attempt, table, failed: null }),
      (e: unknown) => {
        // 로그인 만료면 만료 팝업이 떠 있으니 실패 문구를 그리지 않는다
        if (!alive || isSessionExpired(e)) return;
        if (!(e instanceof BffError)) console.error("가격 표 조회 실패", listId, e);
        setState({ listId, attempt, table: null, failed: e instanceof BffError ? e.message : "상품을 불러오지 못했습니다. [다시 불러오기]를 눌러 주세요." });
      },
    );
    return () => {
      alive = false;
    };
  }, [listId, attempt]);
  return state && state.listId === listId && state.attempt === attempt ? state : { table: null, failed: null };
}

/**
 * 등록한 리스트 - 나머지 묶음을 저장하다 실패하면 폼에 남아 [남은 가격 저장]으로 이것에 이어 저장한다.
 * saved 는 api 에 저장한 상품의 그때 값, reference 는 저장한 기준가격 - 잠긴 뒤 고친 값(저장한 상품 · 기준가격)도 이것과 견줘 함께 보낸다.
 * listed 면 saved 가 409 뒤 다시 받은 상세의 상품 전부다 - saved 에 없는 상품은 상품 리스트에서 빠진 것이라 보내지 않는다
 */
type Created = { priceListId: number; updatedAt: string; saved: ReadonlyMap<number, PriceCells>; reference: number | null; listed: boolean };

/**
 * 가격 리스트 등록. 데모 docs/demo/src/pages/master/prices-new.mjs. 정책서 PL-30 ~ 35.
 * 가격을 입력한 상품이 1,000개를 넘으면 api 한도라 먼저 1,000개로 만들고 나머지를 나눠 저장한다(요청서 「공통」). 뒤 묶음이 실패하면 폼에 남아
 * 기본 정보를 잠그고 [남은 가격 저장]으로 저장하지 못한 상품과 그 뒤 고친 값(저장한 상품 · 기준가격)을 보낸다 - 상세로 옮기면 남은 입력이 사라졌다.
 * 적은 가격은 상품 리스트를 따르므로, 적은 뒤 상품 리스트를 바꾸면 지워진다고 묻는다. 유형만 바꾸면 그대로 둔다(일반에는 부가서비스별 가격을 보내지 않는다).
 * 단, 표준 상품 리스트를 고른 채 일반으로 바꾸면 상품 리스트 선택이 풀리므로 같은 확인창을 거친다.
 */
export function PriceNewForm({
  choices,
  types,
  services,
  initialType,
  initialListId,
  backHref,
}: {
  choices: PriceChoices["productLists"];
  types: EnumValue[];
  services: EnumValue[];
  initialType: PriceListType;
  initialListId: number | null;
  backHref: string;
}) {
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const create = useAction(createPriceListAction, { kind: "create" });
  const saveItems = useAction(savePriceItemsAction, { text: "가격을 저장하는 중입니다." });
  const [busy, startTransition] = useTransition();
  const [type, setType] = useState<PriceListType>(initialType);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [name, setName] = useState("");
  const [listId, setListId] = useState<number | null>(() => {
    const list = choices.find((l) => l.productListId === initialListId);
    return list && (initialType === "PROMOTION" || !list.isStandard) ? list.productListId : null;
  });
  const [edits, setEdits] = useState<Map<number, PriceCells>>(new Map());
  const [referenceId, setReferenceId] = useState<number | null>(null);
  /** 적은 가격이 지워지는 바꾸기 - 확인창에서 [바꾸기]를 누르면 한다 */
  const [pending, setPending] = useState<{ type: PriceListType; listId: number | null } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const [created, setCreated] = useState<Created | null>(null);
  const [attempt, setAttempt] = useState(0);
  const periodRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLSelectElement>(null);
  const { table, failed: tableFailed } = usePriceTable(listId, attempt);
  const locked = created !== null;
  const isPromotion = type === "PROMOTION";
  /** 고친 칸의 오류 문구만 내린다(DESIGN.md 「오류 문구 내리기」) */
  const clear = (key: keyof Errors) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  const lists = isPromotion ? choices : choices.filter((l) => !l.isStandard);
  const days = isPromotion && startDate && endDate ? daysOf(startDate, endDate) : null;
  const rows = (table?.products ?? []).map((p) => rowOf({ ...p, basePriceAmount: null, servicePrices: [], updatedAt: null, updatedByName: null }));

  /** 유형 · 상품 리스트 바꾸기. 상품 리스트가 바뀌는데 적은 가격이 있으면 먼저 묻는다 */
  const handleChoiceChange = (next: { type: PriceListType; listId: number | null }, asked = false) => {
    const listChanges = next.listId !== listId;
    if (listChanges && edits.size > 0 && !asked) return setPending(next);
    setPending(null);
    setType(next.type);
    setListId(next.listId);
    if (next.type !== type) setErrors((e) => ({ ...e, period: undefined }));
    if (listChanges) {
      clear("productList");
      setEdits(new Map());
      setReferenceId(null);
    }
  };
  const handleType = (next: PriceListType) =>
    // 일반은 표준 상품 리스트를 고를 수 없다(표준 상품 리스트의 일반 가격은 표준가격이다)
    handleChoiceChange({ type: next, listId: next === "GENERAL" && choices.find((l) => l.productListId === listId)?.isStandard ? null : listId });

  const detailHref = (id: number) => at(withBack(`/prices/${id}`, backHref));

  /**
   * 나머지 묶음 저장 - 등록 직후와 [남은 가격 저장]이 같이 쓴다. 보낼 것이 없으면 부르지 않는다(chunksOf 는 빈 목록도 한 묶음으로 돌려준다).
   * reference 를 주면 첫 묶음에 기준가격을 싣는다. sent 는 누른 순간의 칸 값 - 저장한 상품의 그때 값으로 남긴다
   */
  const saveRest = async (base: Created, items: SaveItem[], sent: ReadonlyMap<number, PriceCells>, reference?: number | null) => {
    let updatedAt = base.updatedAt;
    const saved = new Map(base.saved);
    let savedReference = base.reference;
    const chunks = items.length > 0 ? chunksOf(items, ITEMS_MAX) : reference !== undefined ? [[]] : [];
    for (const [i, chunk] of chunks.entries()) {
      const withReference = i === 0 && reference !== undefined;
      const result = await saveItems(base.priceListId, { updatedAt, ...(withReference ? { referencePriceListId: reference } : {}), items: chunk }, i === chunks.length - 1).catch(
        unknownResult("가격 저장"),
      );
      if (!result.ok) {
        if (result.status === 404) {
          toast("이미 지워진 가격 리스트입니다.");
          return router.push(at(backHref));
        }
        if (result.status === 409) {
          // 그 사이 상품 리스트가 바뀌었거나, 결과를 모르던 묶음이 실은 저장됐다 - 지금 저장된 가격을 다시 받아 폼에 남긴다(상세로 옮기면 남은 입력이 사라졌다)
          const fresh = await bff<PriceListDetail>(`/prices/${base.priceListId}`).catch((e: unknown) => (isSessionExpired(e) ? undefined : null));
          if (fresh === undefined) return; // 로그인 만료 - 만료 팝업이 떠 있다
          if (fresh === null) {
            toast(`가격 리스트는 등록했습니다. 남은 가격은 상세에서 확인해 주세요. ${result.message}`);
            return router.push(detailHref(base.priceListId));
          }
          setCreated({
            priceListId: base.priceListId,
            updatedAt: fresh.updatedAt,
            saved: new Map(fresh.items.map((item) => [item.productId, rowOf(item)])),
            reference: fresh.referencePriceListId,
            listed: true,
          });
          return setFailed(
            `가격 리스트는 등록했지만 남은 가격을 저장하지 못했습니다. ${result.message} 지금 저장된 가격을 다시 받았으니 [남은 가격 저장]을 누르면 저장된 가격과 다른 가격만 저장합니다. 상품 리스트에서 빠진 상품은 저장하지 않습니다.`,
          );
        }
        setCreated({ priceListId: base.priceListId, updatedAt, saved, reference: savedReference, listed: base.listed });
        const reason = result.status === undefined ? "그 뒤 가격 저장 결과를 확인하지 못했습니다." : result.message;
        return setFailed(`가격 리스트는 등록했고 상품 ${saved.size.toLocaleString("ko-KR")}개의 가격을 저장했습니다. ${reason} [남은 가격 저장]을 누르면 저장하지 못한 가격과 그 뒤 고친 가격을 저장합니다.`);
      }
      updatedAt = result.updatedAt;
      if (withReference) savedReference = reference;
      for (const item of chunk) saved.set(item.productId, sent.get(item.productId) ?? { base: null, services: {} });
    }
    toast("가격 리스트를 등록했습니다.");
    router.push(detailHref(base.priceListId));
  };

  const handleSubmit = () => {
    const sent = new Map(rows.map((r) => [r.productId, cellsOf(r, edits)]));
    if (created) {
      setFailed("");
      // 아직 저장하지 못한 상품 중 가격을 입력한 것 + 저장한 뒤 다시 고친 상품(비웠으면 비운 값으로) + 바꾼 기준가격
      const rest = [
        ...createItemsOf(
          created.listed ? [] : rows.filter((r) => !created.saved.has(r.productId)),
          edits,
          isPromotion,
        ),
        ...rows.flatMap((r) => {
          const before = created.saved.get(r.productId);
          const now = sent.get(r.productId);
          return before && now && !isSameCells(before, now) ? [saveItemOf(r.productId, now, isPromotion)] : [];
        }),
      ];
      const reference = isPromotion && referenceId !== created.reference ? referenceId : undefined;
      return startTransition(() => saveRest(created, rest, sent, reference));
    }
    const next: Errors = {};
    if (isPromotion && (!startDate || !endDate)) next.period = "기간을 입력해 주세요.";
    else if (isPromotion && endDate < startDate) next.period = "종료일은 시작일 이후로 선택해 주세요.";
    // 지난 종료일로 만들면 바로 끝나 어느 점포에도 적용되지 않고 가격 · 기간을 고칠 수 없는 리스트가 된다(1,000개가 넘으면 뒤 묶음도 저장되지 않는다)
    else if (isPromotion && endDate < kstToday()) next.period = "종료일이 지난 프로모션은 등록할 수 없습니다. 종료일을 오늘 이후로 선택해 주세요.";
    if (!name.trim()) next.name = "가격 리스트 이름을 입력해 주세요.";
    if (listId === null) next.productList = "상품 리스트를 선택해 주세요.";
    setErrors(next);
    setFailed("");
    if (next.period) return periodRef.current?.querySelector("input")?.focus();
    if (next.name) return nameRef.current?.focus();
    if (next.productList || listId === null) return listRef.current?.focus();
    const [head, ...rest] = chunksOf(createItemsOf(rows, edits, isPromotion), ITEMS_MAX);
    startTransition(async () => {
      const created = await create({
        name: name.trim(),
        priceListType: type,
        productListId: listId,
        ...(isPromotion ? { startDate, endDate, referencePriceListId: referenceId } : {}),
        items: head,
      }).catch(unknownResult("등록"));
      if (!created.ok) {
        // 결과 모름이면 실은 등록됐을 수 있다 - 그대로 다시 누르면 같은 리스트가 하나 더 생기므로 목록에서 먼저 확인하게 한다
        return setFailed(created.status === undefined ? "등록 결과를 확인하지 못했습니다. 가격 리스트 목록에서 등록됐는지 확인한 뒤 다시 등록해 주세요." : created.message);
      }
      const saved = new Map(head.map((item) => [item.productId, sent.get(item.productId) ?? { base: null, services: {} }]));
      await saveRest({ priceListId: created.priceListId, updatedAt: created.updatedAt, saved, reference: isPromotion ? referenceId : null, listed: false }, rest.flat(), sent);
    });
  };

  const actions = (
    <>
      <Button variant="off" href={at(backHref)}>
        취소
      </Button>
      {created && (
        <Button variant="soft" href={detailHref(created.priceListId)}>
          상세 보기
        </Button>
      )}
      <Button disabled={busy} onClick={handleSubmit}>
        {created ? "남은 가격 저장" : "등록"}
      </Button>
    </>
  );

  return (
    <PriceFrame actions={actions}>
      <h2 className="text-[20px] font-semibold text-erp-ink">가격 리스트 등록</h2>
      {failed && <FailedBand message={failed} />}
      <FormGroup title="기본 정보">
        <div className="grid grid-cols-2 gap-x-[18px] gap-y-[18px]">
          <div className="flex flex-col gap-[8px]">
            <p className="text-[14px] font-medium text-erp-label">
              유형 <RequiredMark />
            </p>
            <div role="radiogroup" aria-label="유형" className="grid grid-cols-2 gap-[6px]">
              {(["GENERAL", "PROMOTION"] as const).map((t) => (
                <label
                  key={t}
                  className={`flex h-[46px] cursor-pointer items-center gap-[8px] rounded-[2px] border px-[14px] text-[14px] ${type === t ? "border-erp-brand font-semibold text-erp-ink" : "border-erp-field-line text-erp-ink"}`}
                >
                  <input type="radio" name="price-list-type" className="accent-erp-brand" checked={type === t} disabled={locked} onChange={() => handleType(t)} />
                  {labelOf(types, t)}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-[8px]" ref={periodRef}>
            <p className="text-[14px] font-medium text-erp-label">기간 {isPromotion && <RequiredMark />}</p>
            {isPromotion ? (
              <div className="flex items-center gap-[6px]">
                <div className="w-[160px]">
                  <DateField
                    aria-label="시작일"
                    disabled={locked}
                    value={startDate}
                    onChange={(v) => {
                      setStartDate(v);
                      clear("period");
                    }}
                  />
                </div>
                <span>~</span>
                <div className="w-[160px]">
                  <DateField
                    aria-label="종료일"
                    disabled={locked}
                    value={endDate}
                    onChange={(v) => {
                      setEndDate(v);
                      clear("period");
                    }}
                  />
                </div>
                {days !== null && <span className="text-[14px] text-erp-label">{days}일 동안</span>}
              </div>
            ) : (
              <p className="flex h-[34px] items-center text-[14px] text-erp-label">일반 가격 리스트는 기간 없이 늘 적용됩니다.</p>
            )}
            <FieldMessage id="price-period" message={errors.period} />
          </div>
          <div className="flex flex-col gap-[8px]">
            <label htmlFor="price-name" className="text-[14px] font-medium text-erp-label">
              가격 리스트 이름 <RequiredMark />
            </label>
            <TextField
              ref={nameRef}
              id="price-name"
              placeholder="가격 리스트 이름"
              value={name}
              disabled={locked}
              aria-invalid={!!errors.name}
              onChange={(e) => {
                if (nameLength(e.target.value) > NAME_MAX) return;
                setName(e.target.value);
                clear("name");
              }}
            />
            <FieldMessage id="price-name-message" message={errors.name} />
          </div>
          <div className="flex flex-col gap-[8px]">
            <label htmlFor="price-product-list" className="text-[14px] font-medium text-erp-label">
              상품 리스트 <RequiredMark />
            </label>
            <Select ref={listRef} id="price-product-list" disabled={locked} value={listId ?? ""} aria-invalid={!!errors.productList} onChange={(e) => handleChoiceChange({ type, listId: Number(e.target.value) || null })}>
              <option value="">선택</option>
              {lists.map((l) => (
                <option key={l.productListId} value={l.productListId}>
                  {l.isStandard ? `${l.name} · 상품 ${l.productCount}개 (단위 상품 · 프로모션만)` : `${l.name} · 상품 ${l.productCount}개${l.isActive ? "" : " (비활성)"}`}
                </option>
              ))}
            </Select>
            <FieldMessage id="price-product-list-message" message={errors.productList} />
          </div>
        </div>
      </FormGroup>

      {listId === null ? (
        <section className="flex flex-col gap-[12px]">
          <h3 className="text-[18px] font-semibold text-erp-ink">상품 가격</h3>
          <p className="flex h-[92px] items-center justify-center rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">상품 리스트를 선택해 주세요.</p>
        </section>
      ) : tableFailed ? (
        <div className="flex flex-col items-start gap-[8px]">
          <FailedBand message={tableFailed} />
          <Button variant="soft" onClick={() => setAttempt((n) => n + 1)}>
            다시 불러오기
          </Button>
        </div>
      ) : !table ? (
        <p className="flex h-[92px] items-center justify-center text-[14px] text-erp-muted">상품을 불러오는 중입니다.</p>
      ) : (
        <PriceTable
          key={listId}
          title="상품 가격"
          rows={rows}
          edits={edits}
          onEdit={setEdits}
          isPromotion={isPromotion}
          editable
          detail={false}
          referenceId={referenceId}
          onReferenceChange={setReferenceId}
          generalLists={table.generalPriceLists}
          services={services}
        />
      )}

      <ConfirmDialog
        open={pending !== null}
        title="상품 리스트를 바꾸시겠습니까?"
        confirmLabel="바꾸기"
        onConfirm={() => pending && handleChoiceChange(pending, true)}
        onCancel={() => setPending(null)}
      >
        <p>
          입력한 가격 {edits.size.toLocaleString("ko-KR")}개 상품의 값이 삭제됩니다.
          <br />
          가격은 상품 리스트에 포함된 상품마다 입력하기 때문입니다.
        </p>
      </ConfirmDialog>
    </PriceFrame>
  );
}
