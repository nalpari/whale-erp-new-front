"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type TransitionStartFunction } from "react";
import { Badge, Blocked, Button, ConfirmDialog, DateField, FailedBand, FieldMessage, NoticeBand, SummaryStrip, Tag, useAction, useToast } from "@/components/common";
import { unknownResult } from "@/components/base-info/parts";
import { inUseBlockOf, inUseConflictOf, InUseStoresDialog, type InUseBlock } from "@/components/base-info/in-use-stores";
import { usePagePermission } from "@/components/site/session-gate";
import type { ActionResult } from "@/lib/api";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import type { PriceListDetail } from "@/lib/prices";
import { useBpPath } from "../../products/product-parts";
import { deletePriceListAction, savePriceItemsAction, savePricePeriodAction } from "../actions";
import { changedCellCount, changedItemsOf, chunksOf, daysOf, directionParticle, hasAnyPrice, isSameCells, ITEMS_MAX, kstToday, objectParticle, promotionStatusOf, rebaseCells, rowOf, type PriceCells, type PriceRow } from "../price-model";
import { PriceFrame, ProductListName, PromotionBadge } from "../price-parts";
import { cellsOf, PriceTable } from "../price-table";
import { isGoneMessage } from "../prices-query";

/** 저장 결과의 updatedAt 을 늘 마지막 값으로 - 가격 · 기간 저장이 같은 값을 쓴다. 새로 받은 상세가 더 새것이면 그것 */
const latest = (a: string, b: string) => (Date.parse(a) >= Date.parse(b) ? a : b);

/** 요약 띠의 기간 - 같은 해면 월-일만, 해를 넘으면 연도까지(12-20 ~ 01-10 이 헷갈리지 않게) */
const periodText = (start: string | null, end: string | null) => {
  if (!start || !end) return "-";
  return start.slice(0, 4) === end.slice(0, 4) ? `${start.slice(5)} ~ ${end.slice(5)}` : `${start} ~ ${end}`;
};

/** 가격 저장 · 기간 저장 · 삭제가 함께 쓰는 진행 상태 - 같은 updatedAt 을 쓰므로 하나가 도는 동안 다른 것을 막는다(동시에 보내면 하나는 409) */
type Saving = { busy: boolean; start: TransitionStartFunction };

/**
 * 가격 리스트 상세. 데모 docs/demo/src/pages/master/prices-detail.mjs. 정책서 PL-30 ~ 37.
 * 끝난 프로모션은 가격 · 기간을 고칠 수 없고(isEditable) 지우기만 된다. 409 는 api 문장을 그대로 알리고 새로 받는다.
 */
export function PriceDetailView({ detail, enums, backHref }: { detail: PriceListDetail; enums: { types: EnumValue[]; statuses: EnumValue[]; services: EnumValue[] }; backHref: string }) {
  const can = usePagePermission();
  const at = useBpPath();
  const [savedAt, setSavedAt] = useState(detail.updatedAt);
  const updatedAt = latest(savedAt, detail.updatedAt);
  const isPromotion = detail.priceListType === "PROMOTION";
  const editable = detail.isEditable && can.update;
  const [busy, start] = useTransition();
  const saving: Saving = { busy, start };
  const rows = useMemo(() => detail.items.map(rowOf), [detail.items]);
  const filled = rows.filter(hasAnyPrice).length;
  const reference = detail.generalPriceLists.find((l) => l.priceListId === detail.referencePriceListId);
  const openStores = detail.stores.filter((s) => !s.isClosed).length;

  return (
    <PriceFrame
      actions={
        <>
          {can.delete && <DeleteControl detail={detail} updatedAt={updatedAt} saving={saving} listHref={at(backHref)} />}
          <Button href={at(backHref)}>목록</Button>
        </>
      }
    >
      <div className="flex flex-col gap-[10px]">
        <h2 className="text-[20px] font-semibold text-erp-ink">{detail.name}</h2>
        <div className="flex flex-wrap items-center gap-[10px] text-[14px] text-erp-label">
          <Tag>{labelOf(enums.types, detail.priceListType)}</Tag>
          {isPromotion && (
            <>
              <PromotionBadge statuses={enums.statuses} status={detail.promotionStatus} />
              <span className="text-erp-ink">
                {detail.startDate} ~ {detail.endDate}
              </span>
            </>
          )}
          <Divider />
          <span className="flex min-w-0 items-center gap-[6px]">
            상품 리스트 <ProductListName productList={detail.productList} />
          </span>
          <Divider />
          <span className="flex min-w-0 flex-wrap items-center gap-[6px]">
            선택한 점포
            {detail.stores.length ? (
              detail.stores.map((s, i) => (
                <span key={s.storeId} className="inline-flex items-center gap-[4px] text-erp-ink">
                  {s.name}
                  {s.isClosed && <Badge tone="closed">폐점</Badge>}
                  {i < detail.stores.length - 1 && <span className="text-erp-label">·</span>}
                </span>
              ))
            ) : (
              <span className="text-erp-muted">없음</span>
            )}
          </span>
        </div>
      </div>

      {isPromotion && !detail.isEditable && <NoticeBand tone="info" title="기간이 끝나 어느 점포에도 적용되지 않습니다. 기간이 끝난 프로모션은 가격을 고칠 수 없습니다." />}

      <SummaryStrip
        cells={[
          { label: "상품", value: `${rows.length.toLocaleString("ko-KR")}개` },
          { label: "가격 입력한 상품", value: `${filled.toLocaleString("ko-KR")} / ${rows.length.toLocaleString("ko-KR")}` },
          { label: "선택한 점포", value: `${detail.stores.length.toLocaleString("ko-KR")}곳` },
          ...(isPromotion
            ? [
                { label: "기간", value: periodText(detail.startDate, detail.endDate) },
                { label: "기준가격", value: reference ? `일반 · ${reference.name}` : "표준가격" },
              ]
            : []),
          { label: "최종수정", value: formatDate(detail.updatedAt) },
        ]}
      />

      {isPromotion && (
        <PeriodSection key={`${detail.startDate}-${detail.endDate}`} detail={detail} updatedAt={updatedAt} editable={editable} statuses={enums.statuses} saving={saving} onSaved={setSavedAt} />
      )}

      <PriceSection
        detail={detail}
        rows={rows}
        updatedAt={updatedAt}
        saving={saving}
        editable={editable}
        openStores={openStores}
        services={enums.services}
        onSaved={setSavedAt}
      />
    </PriceFrame>
  );
}

const Divider = () => <span aria-hidden className="h-[11px] w-px bg-[#d9d9d9]" />;

/** 프로모션 기간 - 기간 저장은 가격 저장과 따로다. 지난 종료일로 저장하면 바로 끝나므로 묻고 저장한다(요청서 권장) */
function PeriodSection({
  detail,
  updatedAt,
  editable,
  statuses,
  saving,
  onSaved,
}: {
  detail: PriceListDetail;
  updatedAt: string;
  editable: boolean;
  statuses: EnumValue[];
  saving: Saving;
  onSaved: (at: string) => void;
}) {
  const toast = useToast();
  const save = useAction(savePricePeriodAction, { text: "기간을 저장하는 중입니다." });
  const { busy, start: startTransition } = saving;
  const [startDate, setStartDate] = useState(detail.startDate ?? "");
  const [endDate, setEndDate] = useState(detail.endDate ?? "");
  /** 칸 오류(검사 · api 400)는 날짜 칸 아래, 칸에 묶이지 않는 서버 실패 · 결과 모름은 띠(DESIGN.md 「오류 문구 자리」) */
  const [error, setError] = useState("");
  const [failedBand, setFailedBand] = useState("");
  const [asking, setAsking] = useState(false);
  const days = startDate && endDate ? daysOf(startDate, endDate) : null;
  const changed = startDate !== (detail.startDate ?? "") || endDate !== (detail.endDate ?? "");

  const handleConfirm = () => {
    setAsking(false);
    setFailedBand("");
    startTransition(async () => {
      const result = await save(detail.priceListId, { updatedAt, startDate, endDate }).catch(unknownResult("기간 저장"));
      if (!result.ok) return failed(result);
      onSaved(result.updatedAt);
      toast(`기간을 저장했습니다. 지금 상태: ${labelOf(statuses, promotionStatusOf(startDate, endDate, kstToday()))}`);
    });
  };
  const failed = (result: Exclude<ActionResult, { ok: true }>) => {
    if (result.status === 409) toast(result.message);
    else if (result.status === 400) setError(result.message);
    else setFailedBand(result.message);
  };
  const handleSave = () => {
    setError("");
    setFailedBand("");
    if (!startDate || !endDate) return setError("시작일과 종료일을 모두 입력해 주세요.");
    if (endDate < startDate) return setError("종료일은 시작일 이후로 선택해 주세요.");
    if (endDate < kstToday()) return setAsking(true);
    handleConfirm();
  };

  return (
    <section className="flex flex-col gap-[8px]">
      <h3 className="text-[18px] font-semibold text-erp-ink">기간</h3>
      {failedBand && <FailedBand message={failedBand} />}
      <div className="flex items-center gap-[6px]">
        {editable ? (
          <>
            <div className="w-[150px]">
              <DateField aria-label="시작일" value={startDate} onChange={(v) => { setStartDate(v); setError(""); }} />
            </div>
            <span>~</span>
            <div className="w-[150px]">
              <DateField aria-label="종료일" value={endDate} onChange={(v) => { setEndDate(v); setError(""); }} />
            </div>
            <Button variant="soft" disabled={busy || !changed} onClick={handleSave}>
              기간 저장
            </Button>
          </>
        ) : (
          <>
            <span className="text-[14px] text-erp-ink">
              {detail.startDate} ~ {detail.endDate}
            </span>
            {!detail.isEditable && (
              <Blocked reason="기간이 끝난 프로모션은 고칠 수 없습니다.">
                <Button variant="soft" disabled>
                  기간 저장
                </Button>
              </Blocked>
            )}
          </>
        )}
        {days !== null && <span className="text-[14px] text-erp-label">{days}일 동안</span>}
      </div>
      <FieldMessage id="price-period" message={error} />
      <ConfirmDialog open={asking} title="기간을 저장하시겠습니까?" confirmLabel="저장" busy={busy} onConfirm={handleConfirm} onCancel={() => setAsking(false)}>
        <p>
          종료일({endDate})이 지나 저장하면 이 프로모션은 바로 끝나고, 선택한 점포에 더는 적용되지 않습니다.
          <br />
          끝난 프로모션은 가격 · 기간을 다시 고칠 수 없습니다.
        </p>
      </ConfirmDialog>
    </section>
  );
}

/** 가격 표와 저장. 바꾼 상품만 보내고, 1,000개가 넘으면 나눠 보낸다 */
function PriceSection({
  detail,
  rows,
  updatedAt,
  saving,
  editable,
  openStores,
  services,
  onSaved,
}: {
  detail: PriceListDetail;
  rows: PriceRow[];
  updatedAt: string;
  saving: Saving;
  editable: boolean;
  openStores: number;
  services: EnumValue[];
  onSaved: (at: string) => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const save = useAction(savePriceItemsAction, { text: "가격을 저장하는 중입니다." });
  const { busy, start: startTransition } = saving;
  const [edits, setEdits] = useState<Map<number, PriceCells>>(new Map());
  // 새로 받은 가격과 같아졌거나 상품 리스트에서 빠진 상품은 고친 목록에서 뺀다 - 저장한 묶음이 화면에 들어오면 비워지고, 아직 보내지 않은 상품 · 409 로 못 보낸 상품은 남는다.
  // 화면을 다시 그려 모두 비우지 않는 것은 나눠 보내다 api 가 거절해 새로 받아도 남은 입력을 지키려는 것이다(렌더 중 상태 맞추기 - useEffect 를 쓰지 않는다).
  // 남기는 줄도 손대지 않은 칸은 새로 받은 값을 따른다(rebaseCells) - 줄 전체를 옛 값으로 들고 있으면 409 뒤 다시 저장할 때 그 사이 다른 관리자가 바꾼 칸을 되돌렸다
  const [seenRows, setSeenRows] = useState(rows);
  if (seenRows !== rows) {
    setSeenRows(rows);
    const kept = new Map<number, PriceCells>();
    for (const [id, cells] of edits) {
      const before = seenRows.find((r) => r.productId === id);
      const after = rows.find((r) => r.productId === id);
      if (!after) continue;
      const next = before ? rebaseCells(cells, before, after) : cells;
      if (!isSameCells(after, next)) kept.set(id, next);
    }
    setEdits(kept);
  }
  const [referenceId, setReferenceId] = useState<number | null>(detail.referencePriceListId);
  // 새로 받은 상세의 기준가격이 바뀌면(다른 관리자가 바꿨거나, 기준 리스트를 지워 api 가 비웠음) 손대지 않은 기준가격 · 이제 없는 리스트를 고른 기준가격은 따라간다 -
  // 안 따라가면 지운 id 를 계속 보내 409 가 되풀이되고, 확인창은 「표준가격으로 바꿉니다」라고 틀리게 말했다. 사장님이 다른 리스트로 바꿔 둔 것은 둔다
  const [seenReference, setSeenReference] = useState(detail.referencePriceListId);
  if (seenReference !== detail.referencePriceListId) {
    setSeenReference(detail.referencePriceListId);
    const gone = referenceId !== null && !detail.generalPriceLists.some((l) => l.priceListId === referenceId);
    if (referenceId === seenReference || gone) setReferenceId(detail.referencePriceListId);
  }
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState("");
  const isPromotion = detail.priceListType === "PROMOTION";
  const referenceChanged = isPromotion && referenceId !== detail.referencePriceListId;
  const cellCount = rows.reduce((n, r) => n + changedCellCount(r, cellsOf(r, edits)), 0);
  const dirty = referenceChanged || cellCount > 0;
  const referenceName = detail.generalPriceLists.find((l) => l.priceListId === referenceId)?.name;
  const referenceLabel = referenceName ? `일반 가격 「${referenceName}」` : "표준가격";

  const handleSave = () =>
    startTransition(async () => {
      setFailed("");
      const items = changedItemsOf(rows, edits, isPromotion);
      const chunks = chunksOf(items);
      let at = updatedAt;
      for (const [i, chunk] of chunks.entries()) {
        const result = await save(detail.priceListId, { updatedAt: at, ...(i === 0 && referenceChanged ? { referencePriceListId: referenceId } : {}), items: chunk }, i === chunks.length - 1).catch(
          unknownResult("가격 저장"),
        );
        if (!result.ok) {
          setAsking(false);
          if (result.status === 404 && isGoneMessage(result.message)) {
            toast("이미 지워진 가격 리스트입니다.");
            return router.refresh();
          }
          if (i > 0) {
            const saved = `상품 ${(i * ITEMS_MAX).toLocaleString("ko-KR")}개는 저장했습니다.`;
            // 결과 모름(끊김 · 5xx)이면 새로 받지 않는다 - 끊긴 채 새로 받으면 화면을 떠나고, api 가 불안정하면 오류 화면이 되어 남은 입력을 잃는다.
            // 고친 값은 모두 남고, 다시 저장하면 앞 묶음이 남긴 updatedAt 으로 나간다(그 묶음이 실은 저장됐으면 409 로 새로 받아 정리된다)
            if (result.status === undefined) return setFailed(`${saved} 그 뒤 가격 저장 결과를 확인하지 못했습니다. 바꾼 가격은 그대로 두었으니 다시 저장해 주세요.`);
            if (result.status === 503) return setFailed(`${saved} 바꾼 가격은 그대로 두었으니 잠시 뒤 다시 저장해 주세요. ${result.message}`);
            // api 가 거절했다 - 새로 받으면 저장한 상품은 고친 목록에서 빠지고 남은 상품만 고친 값으로 남는다(위 seenRows)
            setFailed(`${saved} 남은 가격은 그대로 두었으니 다시 저장해 주세요. ${result.message}`);
            return router.refresh();
          }
          if (result.status === 409) toast(result.message);
          else setFailed(result.message);
          return;
        }
        at = result.updatedAt;
        // 묶음마다 새 updatedAt 을 바로 넘긴다 - 뒤 묶음이 실패해도 다음 저장 · 기간 저장이 이 값으로 나간다
        onSaved(at);
      }
      setAsking(false);
      toast(cellCount ? `가격 ${cellCount}칸을 저장했습니다. 가격 변경 이력에 남았습니다.` : "기준가격을 저장했습니다.");
    });

  const head = editable && (
    <>
      <Button
        variant="off"
        disabled={!dirty || busy}
        onClick={() => {
          setEdits(new Map());
          setReferenceId(detail.referencePriceListId);
          toast("바꾼 가격을 모두 되돌렸습니다.");
        }}
      >
        되돌리기
      </Button>
      <Button disabled={!dirty || busy} onClick={() => setAsking(true)}>
        저장
      </Button>
    </>
  );

  return (
    <>
      {failed && <FailedBand message={failed} />}
      <PriceTable
        title="가격"
        headActions={head}
        rows={rows}
        edits={edits}
        onEdit={setEdits}
        isPromotion={isPromotion}
        editable={editable}
        detail
        referenceId={referenceId}
        onReferenceChange={editable ? setReferenceId : undefined}
        generalLists={detail.generalPriceLists}
        services={services}
      />
      <ConfirmDialog open={asking} title="가격을 저장하시겠습니까?" confirmLabel="저장" busy={busy} onConfirm={handleSave} onCancel={() => setAsking(false)}>
        <p>
          {referenceChanged && (
            <>
              기준가격을 <b className="font-semibold">{referenceLabel}</b>
              {directionParticle(referenceLabel)} 바꿉니다.{" "}
            </>
          )}
          {cellCount > 0 && (
            <>
              가격 <b className="font-semibold">{cellCount}칸</b>을 바꿉니다.{" "}
            </>
          )}
          {openStores ? `이 리스트를 선택한 점포 ${openStores}곳에 바로 적용됩니다.` : "이 리스트를 선택한 점포가 없어 점포에는 아직 적용되지 않습니다."}
        </p>
      </ConfirmDialog>
    </>
  );
}

/**
 * [삭제] - 확인창을 거쳐 지우고 목록으로 간다. 끝난 프로모션도 지울 수 있다.
 * 쓰는 점포(inUseStores - 기본 줄이나 적용 기간이 끝나지 않은 기간 줄로 선택한 점포)가 있으면 확인창 대신 「쓰는 점포」 팝업으로 막는다 - api 409 LIST_IN_USE_BY_STORES 도 같은 팝업이다.
 * 지울 수 있을 때 남은 선택(지난 기간 줄 · 폐점 점포)은 api 가 해제한다
 */
function DeleteControl({ detail, updatedAt, saving, listHref }: { detail: PriceListDetail; updatedAt: string; saving: Saving; listHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const remove = useAction(deletePriceListAction, { kind: "delete" });
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState<InUseBlock | null>(null);
  const [failed, setFailed] = useState("");
  const { busy, start: startTransition } = saving;
  const stores = detail.stores.length;
  const handleConfirm = () =>
    startTransition(async () => {
      setFailed("");
      const result = await remove(detail.priceListId, updatedAt).catch(unknownResult("삭제"));
      if (result.ok || (result.status === 404 && isGoneMessage(result.message))) {
        setAsking(false);
        toast(result.ok ? "deleted" : "이미 지워진 가격 리스트입니다.");
        router.push(listHref);
        router.refresh();
      } else if (result.status === 409) {
        setAsking(false);
        const conflict = inUseConflictOf("price", "delete", result);
        if (conflict) setBlocked(conflict);
        else toast(result.message);
        router.refresh();
      } else setFailed(result.message);
    });
  return (
    <>
      <Button
        variant="soft"
        disabled={busy && !asking}
        onClick={() => {
          const block = inUseBlockOf("price", "delete", detail.inUseStores);
          if (block) return setBlocked(block);
          setFailed("");
          setAsking(true);
        }}
      >
        삭제
      </Button>
      <InUseStoresDialog block={blocked} onClose={() => setBlocked(null)} />
      <ConfirmDialog open={asking} title={`${detail.name}${objectParticle(detail.name)} 삭제하시겠습니까?`} confirmLabel="삭제" busy={busy} onConfirm={handleConfirm} onCancel={() => setAsking(false)}>
        <div className="flex flex-col gap-[12px]">
          {failed && <FailedBand message={failed} />}
          <p>{stores ? `적용 기간이 끝났거나 폐점한 점포 ${stores}곳의 이 리스트 선택이 함께 해제됩니다. 삭제하면 복구할 수 없습니다.` : "이 리스트를 선택한 점포가 없습니다. 삭제하면 복구할 수 없습니다."}</p>
        </div>
      </ConfirmDialog>
    </>
  );
}
