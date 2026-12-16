/** 상품 뱃지 모양 - 고른 색을 바탕 · 테두리에 칠하고 글자는 흰색, 알약형(사용자 지정 디자인 2026-12-15). 색은 BP 가 고른 값이라 토큰이 아니다. 색을 고르기 전이면 테두리만 */
export function BadgePill({ name, color }: { name: string; color?: string }) {
  return (
    <span
      className={`inline-flex h-[22px] max-w-full items-center rounded-full border px-[8px] align-middle text-[12px] font-semibold ${color ? "text-white" : "border-erp-button-line text-erp-muted"}`}
      style={color ? { borderColor: color, backgroundColor: color } : undefined}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}
