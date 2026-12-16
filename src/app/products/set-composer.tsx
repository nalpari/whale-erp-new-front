"use client";

import { useState } from "react";
import { FieldMessage, GuideNote, RowButton, Tag, useToast } from "@/components/common";
import { bff, isSessionExpired } from "@/lib/bff";
import type { ProductDetail, ProductItem, ProductOptionSet } from "@/lib/products";
import { COMPONENT_MAX, componentLabels, newKey, retiredCountOf, setsOf, type ComponentForm, type OptionSetForm } from "./product-form-model";
import { ProductFinder } from "./search-combo";

/** 세트 구성 - 단일 상품을 찾아 넣는다. 같은 상품을 두 번 넣으면 두 줄이다. 넣은 상품에 옵션이 있으면 가져올지 묻는다 */
export function SetComposer({
  selfId,
  components,
  error,
  onAdd,
  onImport,
  onRemove,
  onOpenOptions,
}: {
  /** 지금 고치는 상품 - 자기 자신은 넣을 수 없다 */
  selfId?: number;
  components: ComponentForm[];
  error?: string;
  onAdd: (component: ComponentForm) => void;
  onImport: (key: string, sets: OptionSetForm[]) => void;
  onRemove: (key: string) => void;
  onOpenOptions: (key: string) => void;
}) {
  const toast = useToast();
  // 가져올지 아직 답하지 않은 줄의 원래 옵션 묶음
  const [asks, setAsks] = useState<Record<string, ProductOptionSet[]>>({});
  const labels = componentLabels(components);
  const isFull = components.length >= COMPONENT_MAX;
  const answer = (key: string) => setAsks((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));

  const handlePick = async (product: ProductItem) => {
    const key = newKey();
    onAdd({ key, productId: product.productId, productCode: product.productCode, name: product.name, isActive: product.isActive, optionSets: [] });
    if (!product.optionSetCount) return;
    try {
      const detail = await bff<ProductDetail>(`/products/${product.productId}`);
      if (detail.optionSets.length) setAsks((prev) => ({ ...prev, [key]: detail.optionSets }));
    } catch (e) {
      if (isSessionExpired(e)) return;
      console.error("옵션 묶음 조회 실패", product.productId, e);
      toast(`「${product.name}」의 옵션을 불러오지 못했습니다. 가져오려면 상품을 뺐다 다시 넣어 주세요.`);
    }
  };
  const handleImport = (key: string, label: string) => {
    const sets = asks[key];
    const retired = retiredCountOf(sets);
    onImport(key, setsOf(sets, true));
    answer(key);
    toast(`「${label}」 옵션 묶음 ${sets.length}개를 가져왔습니다.${retired ? ` 비활성 옵션 ${retired}개는 뺐습니다.` : ""}`);
  };

  return (
    <>
      <div className="flex flex-col gap-[8px]">
        <div className="flex">
          <ProductFinder
            id="field-components"
            label="세트에 넣을 상품"
            placeholder="단일 상품의 상품명 또는 상품 코드로 찾기"
            onlySingle
            disabled={isFull}
            isDisabled={(p) => p.productId === selfId}
            asideOf={(p) => (p.optionSetCount ? `옵션 묶음 ${p.optionSetCount}개` : "옵션 없음")}
            onPick={(p) => void handlePick(p)}
            aria-invalid={!!error}
            aria-describedby={error ? "field-components-error" : undefined}
          />
        </div>
        <FieldMessage id="field-components-error" message={error} />
        {isFull && <GuideNote>세트에는 상품을 {COMPONENT_MAX}개까지 넣을 수 있습니다.</GuideNote>}
      </div>
      {components.length ? (
        <ol className="flex flex-col gap-[8px]">
          {components.map((c, i) => (
            <li key={c.key} className="flex flex-col gap-[8px] rounded-[4px] border border-erp-panel-line px-[12px] py-[10px]">
              <div className="flex items-center gap-[10px]">
                <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-erp-thead-bg text-[12px] font-semibold text-erp-sub">{i + 1}</span>
                <b className="truncate text-[14px] font-semibold text-erp-ink">{labels[i]}</b>
                <span className="shrink-0 text-[13px] text-erp-label">{c.productCode}</span>
                {!c.isActive && <Tag>비활성</Tag>}
                <span className="ml-auto flex shrink-0 items-center gap-[6px]">
                  <RowButton aria-label={`${labels[i]} 옵션 보기 · 고치기`} onClick={() => onOpenOptions(c.key)}>
                    옵션 보기 · 고치기
                  </RowButton>
                  <RowButton
                    aria-label={`${labels[i]} 빼기`}
                    onClick={() => {
                      answer(c.key);
                      onRemove(c.key);
                    }}
                  >
                    빼기
                  </RowButton>
                </span>
              </div>
              {asks[c.key] && (
                <div className="flex items-center gap-[8px] rounded-[2px] bg-erp-thead-bg px-[10px] py-[8px] text-[13px] text-erp-ink">
                  <span className="min-w-0 flex-1 break-all">
                    「{c.name}」에 옵션 묶음 {asks[c.key].length}개({asks[c.key].map((s) => s.name).join(" · ")})가 있습니다. 이 세트에도 가져올까요?
                  </span>
                  <RowButton variant="primary" onClick={() => handleImport(c.key, labels[i])}>
                    가져오기
                  </RowButton>
                  <RowButton onClick={() => answer(c.key)}>옵션 없이</RowButton>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="rounded-[4px] border border-dashed border-erp-field-line py-[20px] text-center text-[14px] text-erp-muted">넣은 상품이 없습니다.</div>
      )}
    </>
  );
}
