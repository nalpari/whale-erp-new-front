import { NoticeBand, PageBar } from "@/components/common";
import { deniedMessageOf } from "@/lib/api";
import { TITLE } from "./category-model";

/** 조회 실패 가운데 api 의 거절(BP 를 고르지 않음 400 · 권한 403 · 없는 BP 404)은 그 문장({ notice }). 나머지는 그대로 던져 error.tsx 가 받는다 */
export function categoryDenied(error: unknown): { notice: string } {
  const notice = deniedMessageOf(error);
  if (notice === null) throw error;
  return { notice };
}

export function DeniedPage({ notice }: { notice: string }) {
  return (
    <>
      <PageBar title={TITLE} />
      <div className="p-[24px]">
        <NoticeBand title={notice} />
      </div>
    </>
  );
}
