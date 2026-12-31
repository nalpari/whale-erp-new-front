"use client";

// 「픽업오더 매장정보」 안내 배너 — 작은 앱 화면 · 안내 한 줄 · 그 아래 [미리보기], 그림과 글 묶음은 세로 가운데(2026-12-30 사용자 지정). 상세는 세로선 오른쪽 절반에 구독 상태를 함께 보인다.
// 미리보기는 입력한 값이 아니라 견본 이미지다. 이미지는 데모(docs/demo/src/pickup-preview.mjs)의 [미리보기]를 캡처했다 — 앱 화면이 바뀌면 데모를 고치고 다시 캡처한다.
import Image from "next/image";
import { useState } from "react";
import { Badge, Button, RowButton, useToast } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";

const SCREENS = [
  { title: "점포 메인", src: "/icons/pickup/preview-main.webp", height: 521, alt: "픽업오더 앱 점포 메인 화면 예시 — 점포 사진, 점포 소개, 점포 공지. 추가 이미지 · 점포 소개 · 점포 공지에 파란색 표시" },
  { title: "매장정보", src: "/icons/pickup/preview-info.webp", height: 1191, alt: "픽업오더 매장정보 화면 예시 — 영업시간, 브레이크 타임, 휴무일, 점포 소개, 점포 공지, 편의시설 및 서비스, SNS 링크에 파란색 표시" },
];

/** 종료일이 없는 구독에 보이는 날짜 */
const NO_END_DATE = "2999-12-31";

/**
 * subscription — 상세에서만 준다. 1차는 모든 점포가 구독중이다.
 * endDate — 구독 종료일(YYYY-MM-DD). 없으면(null) 기한 없는 구독이라 2999-12-31 로 보인다(2026-12-30 사용자 지정). 점포 api 에 아직 이 값이 없어 부르는 쪽이 null 을 준다.
 * 구독중에도 [구독 관리]를 둔다 — 구독을 취소하러 가는 길이다. 구독 관리 화면이 아직 없어 토스트로 알린다(2026-12-30 사용자 지정)
 */
export function PickupInfoBanner({ subscription }: { subscription?: { canManage: boolean; endDate: string | null } }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <div className={`${subscription ? "grid grid-cols-2" : "flex"} items-center rounded-[8px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[8px]`}>
      <div className={`flex min-w-0 items-center gap-[12px] ${subscription ? "pr-[12px]" : ""}`}>
        <Image src="/icons/pickup/preview-thumb.webp" alt="" width={60} height={50} unoptimized className="shrink-0" />
        {/* 줄맞춤 — 문구 첫 줄(22px)과 「구독중」, [미리보기](26px)와 종료일이 같은 줄에 선다. 두 칸 모두 배너 안쪽 높이를 채우고 위 · 아래 끝에 붙인다(2026-12-30 사용자 지정) */}
        <div className="flex min-w-0 flex-col items-start justify-between gap-[4px] self-stretch">
          <p className="text-[14px] leading-[1.6] font-medium break-keep text-erp-ink">
            {"픽업오더 앱에서 손님에게 보여줄 '점포 소개, 편의시설, 영업시간' 등의 정보를 관리합니다."}
          </p>
          <RowButton onClick={() => setOpen(true)}>미리보기</RowButton>
        </div>
      </div>
      {subscription && (
        <div className="flex self-stretch">
          <div className="flex flex-1 items-center gap-[16px] border-l border-erp-bar-line pl-[24px]">
            <span className="flex flex-1 flex-col items-start justify-between self-stretch text-[14px]">
              <span className="flex h-[22px] items-center">
                <Badge tone="on">구독중</Badge>
              </span>
              <span className="flex h-[26px] items-center px-[4px] text-erp-label">{subscription.endDate ?? NO_END_DATE}까지</span>
            </span>
            {subscription.canManage && <RowButton onClick={() => toast("구독 관리 화면은 준비 중입니다.")}>구독 관리</RowButton>}
          </div>
        </div>
      )}
      <WideDialog
        open={open}
        title="픽업오더 앱 미리보기"
        onClose={() => setOpen(false)}
        width="preview"
        footer={
          <Button variant="off" onClick={() => setOpen(false)}>
            닫기
          </Button>
        }
      >
        <div className="flex flex-col gap-[6px] text-[14px] leading-[1.6]">
          <p className="text-erp-label">손님에게 보이는 앱 화면의 예시입니다.</p>
          <p className="font-medium text-erp-ink">
            <span className="mr-[2px] rounded-[4px] border border-erp-point bg-erp-point-bg px-[5px] py-[1px] text-erp-point">파란색 영역</span>은 점포 수정 · 점포 공지에서 입력하는 정보입니다.
          </p>
        </div>
        <div className="flex min-h-0 gap-[24px]">
          {SCREENS.map((s) => (
            <figure key={s.title} className="flex min-h-0 min-w-0 flex-1 flex-col items-center gap-[10px]">
              <figcaption className="text-[14px] font-semibold text-erp-ink">{s.title}</figcaption>
              <div className="flex min-h-0 w-[240px] flex-col overflow-hidden rounded-[21px] border-[5px] border-erp-nav bg-white">
                <div tabIndex={0} role="region" aria-label={`${s.title} 화면`} className="h-[405px] min-h-0 overflow-y-auto">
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
