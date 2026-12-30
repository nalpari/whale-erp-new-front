/**
 * 요일 카드 — 여러 요일을 켜고 끈다(근로계약 근무요일 · 점포 정기 휴무). 34px 정사각형이고 고르면 회청 테두리 · 옅은 바탕에 오른쪽 위 작은 체크를 붙여
 * 여러 개를 고르는 칸임을 보인다(2026-11-19 사용자 지정 B안). 체크는 칸 밖으로 5px 나오지만 줄 높이는 그대로다. 하나만 고르는 주휴일은 role 이 달라 따로 그린다.
 * wide 는 요일이 아닌 카드(정기 휴무 「연중무휴」) — 높이는 같고 폭만 글자에 맞춘다
 */
export function DayToggle({ label, selected, onToggle, disabled, wide }: { label: string; wide?: boolean; selected: boolean; onToggle: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className={`relative grid h-[34px] ${wide ? "px-[12px]" : "w-[34px]"} shrink-0 place-items-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] text-erp-ink transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand disabled:pointer-events-none disabled:opacity-40 aria-pressed:border-erp-brand aria-pressed:bg-erp-thead-bg aria-pressed:font-medium`}
    >
      {label}
      {selected && (
        <span aria-hidden className="absolute -top-[5px] -right-[5px] grid size-[12px] place-items-center rounded-full bg-erp-brand">
          <svg width="8" height="8" viewBox="0 0 8 8">
            <path d="M1.5 4.2 3.3 6 6.5 2.3" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </button>
  );
}
