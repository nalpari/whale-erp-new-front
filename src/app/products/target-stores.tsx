"use client";

import { useId } from "react";
import { FailedBand, FieldMessage, Radio } from "@/components/common";
import { StoreMappingPicker } from "@/components/site/store-mapping-picker";
import type { ProductChoices, ProductStore } from "@/lib/products";
import type { StoreRef } from "./product-form-model";
import { ClosedStores } from "./product-parts";

export interface TargetStores {
  isAllStores: boolean;
  stores: StoreRef[];
}

/**
 * 대상 점포 고르기(등록 · 수정 폼과 상세의 [대상 점포 설정]). 전체 / 고른 점포를 라디오로 가른다 - 전체로 저장하면 api 가 폐점한 점포의 매핑까지 지우므로,
 * 고른 점포를 모두 뺀 것을 전체로 바꿔 저장하지 않는다.
 */
export function TargetStoresField({
  value,
  closed,
  options,
  loading,
  failed,
  error,
  onChange,
}: {
  value: TargetStores;
  closed: ProductStore[];
  options: ProductChoices["stores"];
  loading?: boolean;
  failed?: string | null;
  error?: string;
  onChange: (next: TargetStores) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-[12px]">
      <div role="radiogroup" aria-label="대상 점포" className="flex gap-[24px]">
        <Radio label="전체 점포" name={id} checked={value.isAllStores} onChange={() => onChange({ ...value, isAllStores: true })} />
        <Radio label="점포 선택" name={id} checked={!value.isAllStores} onChange={() => onChange({ ...value, isAllStores: false })} />
      </div>
      {value.isAllStores ? (
        <p className="text-[13px] text-erp-label">
          표준 상품 리스트를 쓰는 모든 점포에 보입니다.
          {closed.length > 0 && ` 전체로 저장하면 폐점한 점포 ${closed.length}곳의 설정도 함께 지워집니다.`}
        </p>
      ) : (
        <>
          <p className="text-[13px] text-erp-label">표준 상품 리스트를 쓰는 점포 중 고른 점포에만 보입니다.</p>
          {failed && <FailedBand message={`점포를 불러오지 못했습니다. ${failed}`} />}
          <div id="field-stores" tabIndex={-1} className="flex flex-col gap-[8px] outline-none">
            <StoreMappingPicker
              panelOpen
              short
              options={options}
              picked={value.stores}
              onChange={(stores) => onChange({ ...value, stores })}
              loading={loading}
              failed={!!failed}
              describedBy={error ? `${id}-error` : undefined}
            />
            <FieldMessage id={`${id}-error`} message={error} />
          </div>
          {closed.length > 0 && <ClosedStores stores={closed} />}
        </>
      )}
    </div>
  );
}
