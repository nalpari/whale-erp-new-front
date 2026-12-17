"use client";

import { Button, PageBar } from "@/components/common";

/**
 * 기초정보관리의 오류 화면(옵션 상품 · 상품 뱃지 목록, 상품 정보 관리 · 카테고리 정보 관리 전체의 error.tsx). 운영 빌드에서는 서버 오류 문구가 가려져 오므로 개발 서버에서만
 * 원인을 함께 보이고, 서버 로그와 맞춰 볼 오류 번호를 남긴다(관리자 관리 error.tsx 와 같다).
 */
export function ListError({ title, subject, what = `${subject} 목록을`, error, retry }: { title: string; subject: string; /** 불러오지 못한 것 - 목록이 아닌 화면도 쓰는 곳(상품 정보 관리 · 카테고리 정보 관리) */ what?: string; error: Error & { digest?: string }; retry: () => void }) {
  return (
    <>
      <PageBar title={title} />
      <div className="flex min-h-0 flex-1 p-[24px]">
        <section role="alert" className="flex flex-1 flex-col items-center justify-center gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[25px] text-[14px]">
          <p className="font-medium text-erp-ink">{what} 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
          {process.env.NODE_ENV === "development" ? <p className="text-erp-muted">{error.message}</p> : error.digest && <p className="text-erp-muted">오류 번호 {error.digest}</p>}
          <Button variant="off" onClick={retry}>
            다시 시도
          </Button>
        </section>
      </div>
    </>
  );
}
