"use client";

// 「픽업오더 앱 매장정보」 안내 배너 — 작은 앱 화면 · 안내 두 줄 · [미리보기](2026-12-30 사용자 지정).
// 미리보기는 입력한 값이 아니라 견본 이미지다. 이미지는 데모(docs/demo/src/pickup-preview.mjs)의 [미리보기]를 캡처했다 — 앱 화면이 바뀌면 데모를 고치고 다시 캡처한다.
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";

const SCREENS = [
  { title: "점포 메인", src: "/icons/pickup/preview-main.webp", height: 540, alt: "픽업오더 앱 점포 메인 화면 예시 — 점포 사진, 점포 소개, 점포 공지" },
  { title: "매장정보", src: "/icons/pickup/preview-info.webp", height: 1071, alt: "픽업오더 앱 매장정보 화면 예시 — 영업시간, 브레이크 타임, 휴무일, 점포 소개, 공지사항, 편의시설 및 서비스, SNS" },
];

/** bare — 상세 표의 첫 칸 안이라 상자 없이 내용만 둔다 */
export function PickupInfoBanner({ bare = false }: { bare?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`flex min-h-[72px] items-center gap-[16px] pt-[12px] ${bare ? "px-[12px]" : "rounded-[8px] border border-erp-panel-line bg-erp-thead-bg px-[16px]"}`}>
      <Image src="/icons/pickup/preview-thumb.webp" alt="" width={72} height={60} unoptimized className="shrink-0 self-end" />
      <div className="min-w-0 flex-1 pb-[12px] text-[14px] leading-[1.6] break-keep">
        <p className="font-medium text-erp-ink">{"픽업오더 앱에서 손님에게 보여줄 '점포 소개, 편의시설, 영업시간' 등의 정보를 관리합니다."}</p>
        <p className="text-erp-label">구독 전에도 정보를 미리 등록할 수 있습니다.</p>
      </div>
      <div className="shrink-0 pb-[12px]">
        <Button variant="outline" onClick={() => setOpen(true)}>
          미리보기
        </Button>
      </div>
      <WideDialog
        open={open}
        title="픽업오더 앱 미리보기"
        onClose={() => setOpen(false)}
        width="form"
        footer={
          <Button variant="off" onClick={() => setOpen(false)}>
            닫기
          </Button>
        }
      >
        <p className="text-erp-label">손님에게 보이는 앱 화면의 예시입니다.</p>
        <div className="flex min-h-0 gap-[24px]">
          {SCREENS.map((s) => (
            <figure key={s.title} className="flex min-h-0 min-w-0 flex-1 flex-col items-center gap-[10px]">
              <figcaption className="text-[14px] font-semibold text-erp-ink">{s.title}</figcaption>
              <div className="flex min-h-0 w-[320px] flex-col overflow-hidden rounded-[28px] border-[6px] border-erp-nav bg-white">
                <div tabIndex={0} role="region" aria-label={`${s.title} 화면`} className="h-[540px] min-h-0 overflow-y-auto">
                  <Image src={s.src} alt={s.alt} width={308} height={s.height} unoptimized className="block h-auto w-full" />
                </div>
              </div>
            </figure>
          ))}
        </div>
      </WideDialog>
    </div>
  );
}
