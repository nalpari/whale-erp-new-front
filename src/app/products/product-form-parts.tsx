"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Button, FieldMessage, GuideNote, useFilePreviews } from "@/components/common";
import { FieldBox } from "@/components/base-info/parts";
import type { ProductDetail } from "@/lib/products";
import { storeImageAccept, storeImageFileError, storeImageTypesText } from "@/lib/store-image";
import type { StoreImageFileType } from "@/lib/store-types";
import { NoImage, ProductPicture } from "./product-parts";

/** 묶음 상자(FormGroup 모양) - 입력 진행에서 이 id 로 옮겨 오고, 제목 줄에 도움말 · 이동 링크를 둔다 */
export function Section({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="flex w-full scroll-mt-[24px] flex-col gap-[10px]">
      <div className="flex items-center gap-[10px]">
        <h3 className="text-[15px] font-semibold text-erp-ink">{title}</h3>
        {aside}
      </div>
      <div className="flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">{children}</div>
    </section>
  );
}

/** 접어 두는 선택 묶음 */
export function Fold({ title, note, open, onToggle, children }: { title: string; note: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="rounded-[2px] border border-erp-panel-line bg-white">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-[42px] w-full items-center gap-[10px] px-[16px] text-left text-[14px] text-erp-label transition-colors duration-150 ease-out hover:bg-erp-thead-bg">
        <span className="text-[15px] font-semibold text-erp-ink">{title}</span>
        <span className="rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[4px] text-[12px] font-medium">선택</span>
        <span className="truncate">{note}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true" className={`ml-auto size-[12px] shrink-0 fill-none stroke-current transition-transform duration-150 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </button>
      {open && <div className="flex flex-col gap-[18px] border-t border-erp-panel-line px-[16px] py-[20px]">{children}</div>}
    </div>
  );
}

/** 새로 고른 파일과, 저장된 이미지를 뺐는지 */
export interface ImageValue {
  file: File | null;
  removed: boolean;
}

/** 목록 이미지 한 장 - 고르면 미리보기만 하고, 상품을 저장한 뒤 올린다. blocked 는 수정 권한이 없는가 - 등록 화면에서도 이미지 저장은 수정 권한으로 한다(api) */
export function ImageField({ saved, types, blocked, value, onChange }: { saved: ProductDetail["image"]; types: StoreImageFileType[]; blocked: boolean; value: ImageValue; onChange: (next: ImageValue) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  // 배열이 그릴 때마다 새로 만들어지면 미리보기 주소를 계속 다시 만든다
  const files = useMemo(() => (value.file ? [{ key: "image", file: value.file }] : []), [value.file]);
  const preview = useFilePreviews(files).get("image");
  const kept = value.removed ? null : saved;
  const fileName = value.file?.name ?? kept?.fileName;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const problem = storeImageFileError(file, types);
    setError(problem ?? "");
    if (!problem) onChange({ file, removed: false });
  };

  return (
    <FieldBox label="목록 이미지">
      <div className="flex items-center gap-[12px]">
        {!value.file ? (
          <ProductPicture url={kept?.url ?? null} alt="목록 이미지" size="size-[64px]" />
        ) : preview ? (
          // 브라우저 안 주소(blob:)라 next/image 를 거치지 않는다
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="고른 목록 이미지" className="size-[64px] shrink-0 rounded-[8px] border border-erp-thead-line object-cover" />
        ) : (
          <NoImage size="size-[64px]" />
        )}
        <div className="flex min-w-0 flex-col gap-[8px]">
          <div className="flex items-center gap-[6px]">
            <Button variant="soft" disabled={blocked || !types.length} onClick={() => input.current?.click()}>
              {fileName ? "이미지 바꾸기" : "이미지 올리기"}
            </Button>
            {fileName && (
              <>
                <Button
                  variant="off"
                  onClick={() => {
                    setError("");
                    // 새로 고른 파일만 취소한다 - 저장돼 있던 이미지는 한 번 더 눌러야 뺀다
                    onChange({ file: null, removed: !value.file });
                  }}
                >
                  빼기
                </Button>
                <span className="truncate text-[13px] text-erp-label">{fileName}</span>
              </>
            )}
          </div>
          {blocked ? <GuideNote>이미지는 상품 수정 권한이 있는 관리자만 올릴 수 있습니다.</GuideNote> : types.length ? <p className="text-[13px] text-erp-label">{storeImageTypesText(types)} · 5MB까지 1장</p> : <GuideNote>올릴 수 있는 형식을 불러오지 못해 지금은 이미지를 올릴 수 없습니다.</GuideNote>}
        </div>
        <input
          ref={input}
          type="file"
          hidden
          aria-label="목록 이미지 파일"
          accept={storeImageAccept(types)}
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            // 같은 파일을 다시 골라도 바뀐 것으로 받게
            e.target.value = "";
          }}
        />
      </div>
      <FieldMessage id="field-image-error" message={error} />
    </FieldBox>
  );
}
