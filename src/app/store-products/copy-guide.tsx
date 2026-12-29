// 다른 점포에 복사의 「적용 시작」 안내(데모 copyModeGuide) — 오늘부터 · 익일부터를 고를 때 어떻게 적용되는지 예시 일정을 날짜 막대로 보인다.
// 창 안을 밀어내지 않게 네이티브 popover 로 띄운다 — 바깥을 누르거나 Esc 로 닫힌다(2026-12-23 사용자 지정). 예시 날짜는 고정이다.

/** 적용 시작 선택지 — api CopyStoreApplyDto.applyFrom */
export const APPLY_FROM_OPTIONS = [
  {
    value: "TODAY",
    label: "오늘부터 적용",
    note: "선택한 점포의 지난 기간은 유지되고, 진행 중인 기간은 어제 날짜로 종료됩니다. 오늘부터 기준 점포의 일정이 적용됩니다.",
  },
  {
    value: "TOMORROW",
    label: "익일부터 적용",
    note: "선택한 점포의 지난 기간은 유지되고, 진행 중인 기간은 오늘 종료됩니다. 익일부터 기준 점포의 일정이 적용됩니다.",
  },
] as const;
export type ApplyFrom = (typeof APPLY_FROM_OPTIONS)[number]["value"];

const FROM = "2026-12-01";
const DAYS = 62;
const TODAY = "2026-12-23";
const day = (d: string) =>
  (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${FROM}T00:00:00Z`)) / 864e5;
const pct = (n: number) => `${(n / DAYS) * 100}%`;

type Tone = "end" | "now" | "soon";
type Bar = [name: string, from: string, to: string, tone: Tone, note?: string];
const TONE: Record<Tone, string> = {
  end: "bg-erp-thead-line text-erp-ink",
  now: "bg-erp-on text-white",
  soon: "border border-erp-brand bg-white text-erp-ink",
};
const SOURCE: Bar[] = [
  ["여름 메뉴", "2026-12-05", "2026-12-20", "end"],
  ["겨울 메뉴", "2026-12-21", "2027-01-05", "now"],
  ["여름 메뉴", "2027-01-16", "2027-01-28", "soon"],
];
const TARGET: Bar[] = [
  ["크리스마스", "2026-12-10", "2026-12-18", "end"],
  ["연말 메뉴", "2026-12-22", "2026-12-27", "now"],
  ["신년 메뉴", "2027-01-02", "2027-01-10", "soon"],
];
const OPTIONS: {
  n: number;
  title: string;
  start: string;
  desc: string;
  bars: Bar[];
}[] = [
  {
    n: 1,
    title: "오늘부터 적용",
    start: "2026-12-23",
    desc: "판교점의 지난 기간은 그대로 유지되고, 진행 중인 기간은 어제 날짜로 종료됩니다. 오늘부터 강남점 일정이 적용됩니다 — 강남점의 진행 중인 기간은 오늘부터 종료일까지 복사하며, 종료된 기간은 복사하지 않습니다.",
    bars: [
      TARGET[0],
      ["연말 메뉴", "2026-12-22", "2026-12-22", "end", "어제 종료"],
      ["겨울 메뉴", "2026-12-23", "2027-01-05", "now"],
      SOURCE[2],
    ],
  },
  {
    n: 2,
    title: "익일부터 적용",
    start: "2026-12-24",
    desc: "판교점의 지난 기간은 그대로 유지되고, 진행 중인 기간은 오늘 종료됩니다. 익일부터 강남점 일정이 적용됩니다 — 오늘은 지금 판매하던 일정 그대로입니다.",
    bars: [
      TARGET[0],
      ["연말 메뉴", "2026-12-22", "2026-12-23", "now", "오늘 종료"],
      ["겨울 메뉴", "2026-12-24", "2027-01-05", "soon"],
      SOURCE[2],
    ],
  },
];

function Lane({
  label,
  bars,
  start,
}: {
  label: string;
  bars: Bar[];
  start?: string;
}) {
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-[8px] border-b border-erp-thead-line py-[4px]">
      <span className="text-[12px] font-medium text-erp-label">{label}</span>
      <div className="relative h-[36px]">
        {/* 그날부터 오른쪽 — 기준 점포 일정이 적용되는 구간 */}
        {start && (
          <span
            className="absolute -top-[4px] right-0 -bottom-[4px] border-l-2 border-dashed border-erp-brand bg-erp-subtle"
            style={{ left: pct(day(start)) }}
          />
        )}
        {bars.map(([name, from, to, tone, note], i) => (
          <span
            key={i}
            title={`${name} ${from.slice(5)} ~ ${to.slice(5)}${note ? ` · ${note}` : ""}`}
            className={`absolute top-[3px] flex h-[30px] flex-col justify-center overflow-hidden rounded-[2px] px-[5px] text-[11px] leading-[1.25] whitespace-nowrap ${TONE[tone]}`}
            style={{
              left: pct(day(from)),
              width: pct(day(to) - day(from) + 1),
            }}
          >
            <b className="font-medium">{name}</b>
            <span>
              {from.slice(5)} ~ {to.slice(5)}
            </span>
          </span>
        ))}
        <span
          className="absolute -top-[4px] -bottom-[4px] w-[2px] bg-erp-off"
          style={{ left: pct(day(TODAY) + 0.5) }}
        />
      </div>
    </div>
  );
}

function Axis() {
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-[8px] text-[11px] text-erp-label">
      <span />
      <div className="relative h-[16px]">
        {["2026-12-01", "2026-12-10", "2027-01-15"].map((d) => (
          <span
            key={d}
            className="absolute -translate-x-1/2"
            style={{ left: pct(day(d)) }}
          >
            {d.slice(5)}
          </span>
        ))}
        <span
          className="absolute font-semibold text-erp-off"
          style={{ left: pct(day(TODAY) + 0.5) }}
        >
          &nbsp;오늘 12-23
        </span>
      </div>
    </div>
  );
}

export function CopyGuide({ id }: { id: string }) {
  return (
    <div
      id={id}
      popover="auto"
      role="dialog"
      aria-label="상품 리스트 일정 복사 방식 안내"
      className="m-auto max-h-[85dvh] w-[600px] flex-col gap-[14px] overflow-y-auto rounded-[6px] border border-erp-brand bg-white p-[16px] text-left shadow-[0_2px_6px_rgba(40,47,55,0.08)] [&:popover-open]:flex"
    >
      <div className="flex items-center justify-between border-b border-erp-thead-line pb-[8px]">
        <p className="text-[14px] font-semibold text-erp-ink">
          복사 방식 안내{" "}
          <span className="text-[12px] font-normal text-erp-label">
            · 예: 오늘 12-23, 강남점 → 판교점
          </span>
        </p>
        <button
          type="button"
          aria-label="안내 닫기"
          popoverTarget={id}
          popoverTargetAction="hide"
          className="grid size-[24px] place-items-center rounded-[2px] text-erp-label hover:text-erp-ink"
        >
          ✕
        </button>
      </div>
      <div className="flex flex-col gap-[6px]">
        <p className="text-[13px] font-semibold text-erp-ink">복사 전</p>
        <p className="text-[13px] leading-[1.6] text-erp-label">
          회색은 종료, 파랑은 진행 중, 흰 막대는 예정 기간입니다.
        </p>
        <Axis />
        <Lane label="강남점" bars={SOURCE} />
        <Lane label="판교점" bars={TARGET} />
      </div>
      {OPTIONS.map((o) => (
        <div
          key={o.n}
          className="flex flex-col gap-[6px] rounded-[4px] border border-erp-brand-soft p-[12px]"
        >
          <p className="flex items-center gap-[8px] text-[14px] font-semibold text-erp-ink">
            <span className="rounded-[2px] bg-erp-brand px-[6px] py-[1px] text-[12px] font-medium text-white">
              선택 {o.n}
            </span>
            {o.title}
            <span className="ml-auto inline-flex items-center gap-[6px] text-[12px] font-medium text-erp-label">
              <i
                aria-hidden="true"
                className="inline-block h-[12px] w-[14px] border-l-2 border-dashed border-erp-brand bg-erp-subtle"
              />
              강남점 일정 적용 시작{" "}
              <b className="font-semibold text-erp-ink">{o.start.slice(5)}</b>
            </span>
          </p>
          <p className="text-[13px] leading-[1.6] text-erp-label">{o.desc}</p>
          <Axis />
          <Lane label="판교점" bars={o.bars} start={o.start} />
        </div>
      ))}
    </div>
  );
}
