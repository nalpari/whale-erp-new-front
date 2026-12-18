"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Checkbox, ConfirmDialog, NoticeBand, useAction, useToast } from "@/components/common";
import { WarnBand } from "@/components/site/side-parts";
import { StorePicker, type PickedStore } from "@/components/site/store-picker";
import type { StoreApply, StoreProductStore } from "@/lib/store-products";
import { copyStoreApplyAction } from "./actions";
import type { DraftRow } from "./apply-model";
import { draftOf } from "./apply-model";
import { copyBandText } from "./copy-model";
import type { CopyBandValue } from "./store-products-view";

// 다른 점포에 복사(데모 copyDialog) — 기준 점포에 「저장된」 점포 적용을 고른 점포들에. 점포 적용은 늘 복사, 분류 사용 · 판매 상태 · 품절은 골라서.
// 모두 적용이면 토스트, 일부 적용이 있으면 화면 위 띠(copyBandText). 400 · 409 는 창 안 띠.
export function CopyDialog({
  apply,
  stores,
  labelOf,
  onClose,
  onCopied,
}: {
  apply: StoreApply;
  stores: StoreProductStore[];
  labelOf: (row: DraftRow) => string;
  onClose: () => void;
  onCopied: (band: CopyBandValue) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const copy = useAction(copyStoreApplyAction);
  const [includeCategory, setIncludeCategory] = useState(true);
  const [includeSales, setIncludeSales] = useState(false);
  const [picked, setPicked] = useState<PickedStore[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 후보: 기준 · 폐점 제외(본사는 GET /store-products/stores 가 이미 뺐다)
  const pool = stores.filter((s) => s.storeId !== apply.store.storeId && s.storeStatusCode !== "CLOSED");
  const saved = draftOf(apply);
  const rows: [string, DraftRow][] = [["기본", saved.base], ...saved.periods.map((r): [string, DraftRow] => ["기간", r])];

  const submit = async () => {
    setBusy(true);
    const result = await copy(apply.store.storeId, { targetStoreIds: picked.map((s) => s.storeId), includeCategory, includeSales, updatedAt: apply.updatedAt });
    setBusy(false);
    if (!result.ok) return setFailure(result.message);
    const band = copyBandText(result.results);
    onClose();
    if (band.lines.length) onCopied(band);
    else toast(band.title);
    router.refresh();
  };

  return (
    <ConfirmDialog open wide="large" title="다른 점포에 복사" confirmLabel="복사" busy={busy} confirmDisabled={picked.length === 0} onConfirm={() => void submit()} onCancel={onClose}>
      <div className="flex flex-col gap-[18px] text-left">
        <div className="flex flex-col gap-[8px]">
          <p className="text-[14px] font-medium text-erp-label">
            기준 점포 <b className="font-semibold text-erp-ink">{apply.store.name}</b>의 저장된 설정
          </p>
          <dl className="grid grid-cols-[72px_minmax(0,1fr)] gap-y-[6px] text-[14px]">
            {rows.map(([kind, row], i) => (
              <div key={i} className="contents">
                <dt className="text-erp-label">{kind}</dt>
                <dd className="text-erp-ink">
                  {labelOf(row)}
                  {row.startDate && row.endDate && <span className="text-erp-label"> · {row.startDate.replaceAll("-", ".")} ~ {row.endDate.replaceAll("-", ".")}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div role="group" aria-label="복사할 항목" className="flex flex-col gap-[8px]">
          <p className="text-[14px] font-medium text-erp-label">복사할 항목</p>
          <Checkbox label="점포 적용" checked disabled readOnly />
          <Checkbox label="카테고리 분류 사용 여부" checked={includeCategory} onChange={(e) => setIncludeCategory(e.target.checked)} />
          <Checkbox label="상품 판매 상태 · 품절" checked={includeSales} onChange={(e) => setIncludeSales(e.target.checked)} />
        </div>
        <div className="flex flex-col gap-[8px]">
          <p className="text-[14px] font-medium text-erp-label">
            대상 점포 <span className="text-erp-off">*</span>
          </p>
          <StorePicker picked={picked} pool={pool} onChange={setPicked} />
          {picked.length === 0 && <p className="text-[13px] text-erp-label">복사할 점포를 골라 주세요.</p>}
        </div>
        <WarnBand>{"고른 점포의 기존 설정은 기준 점포의 설정으로 바뀝니다.\n표준 상품 리스트는 모든 점포에 적용되고, 고른 점포에 매핑되지 않은 상품 리스트는 적용하지 못해 복사한 뒤에 알려 드립니다."}</WarnBand>
        {failure && <NoticeBand title={failure} />}
      </div>
    </ConfirmDialog>
  );
}
