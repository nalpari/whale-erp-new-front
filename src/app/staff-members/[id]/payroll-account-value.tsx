import { CopyButton } from "@/components/common";
import { TAX_PROFILE_UNAVAILABLE } from "./contract-summary";

/**
 * 「급여 계좌」 칸 값 — 직원 상세 근로계약 칸 · 근로계약 상세 「직원 정보」 · 급여명세서 상세 「급여 산정 기준」이 같이 쓴다.
 * 풀 수 없으면(TAX_PROFILE_UNAVAILABLE) 안내라 회색, 계좌가 보이면 뒤에 복사 아이콘(숫자만 복사, 2026-11-30 사용자 지정), 그 밖(「-」)은 글자 그대로.
 */
export function PayrollAccountValue({ text, digits }: { text: string; digits: string | null }) {
  if (text === TAX_PROFILE_UNAVAILABLE) return <span className="text-erp-label">{text}</span>;
  if (!digits) return text;
  return (
    <span className="flex min-w-0 items-center gap-[4px]">
      <span className="truncate">{text}</span>
      <CopyButton value={digits} label="계좌번호" />
    </span>
  );
}
