"use client";

// 점포 등록 · 수정의 「픽업오더 매장정보」 묶음 — 왼쪽 점포 소개 · 서브 이미지 · 편의시설 및 서비스 · SNS 링크(앱과 같은 순서), 오른쪽 정기휴무 · 영업시간 · 브레이크 타임.
// 모두 선택 입력이고 운영 전환 조건이 아니다(okf stores.md 「픽업오더 매장정보」). 데모 docs/demo/src/store-parts.mjs 의 pickupGroup.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmDialog, DayToggle, FormGroup, HelpTip, RowButton, SearchField, Textarea, TextField, TimeRangeField } from "@/components/common";
import type { EnumValue } from "@/lib/enums";
import { storeImageAccept, storeImageFileError, storeImageTypesText } from "@/lib/store-image";
import {
  BREAK_GROUPS,
  BREAK_GROUP_LABEL,
  DAYS,
  DAY_LABEL,
  INTRODUCTION_MAX,
  PICKUP_INFO_TITLE,
  SUB_IMAGE_MAX,
  breakFieldOf,
  copyFirstDayHours,
  firstOpenDay,
  isGroupClosed,
  hoursHint,
  type OperationField,
  type OperationForm,
  type TimeRange,
} from "@/lib/store-operation";
import type { StoreAmenity, StoreImageFileType, StoreSubImage, Weekday } from "@/lib/store-types";
import { FieldMessage } from "./store-parts";
import { PickupInfoBanner } from "./pickup-info-banner";
import { AmenityIcon } from "./store-operation-view";

type FieldProps = {
  /** 칸 오류 — 저장할 때 검사 · api 거절 문구 */
  errors: Partial<Record<OperationField, string>>;
  /** 오류 문구 id — aria-describedby 로 잇는다 */
  messageId: (key: OperationField) => string;
  disabled?: boolean;
};

const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px] leading-[1.6] text-erp-label">{children}</p>;
/** 도움말 안내 — 줄마다 가운뎃점 */
const tips = (items: string[]) => (
  <span className="flex flex-col gap-[6px] font-normal">
    {items.map((item) => (
      <span key={item} className="flex gap-[6px]">
        <span aria-hidden>·</span>
        <span>{item}</span>
      </span>
    ))}
  </span>
);
/**
 * 항목 제목 줄 — 14px 600 제목(묶음 제목 15px 보다 한 단계 아래)(+ 개수 · 도움말 i), 오른쪽 끝에 26px 버튼이나 글자 수. 버튼이 없어도 높이가 같아 두 단의 첫 칸이 나란히 선다.
 * 안내 글은 칸 아래에 늘어놓지 않고 도움말에 모은다 — 회색 글이 많아 입력할 칸이 안 보였다(2026-12-30 사용자 지정)
 */
const Title = ({ children, count, help, action }: { children: string; count?: string; help?: string[]; action?: ReactNode }) => (
  <span className="flex h-[26px] items-center gap-[6px]">
    <span className="text-[14px] font-semibold text-erp-ink">{children}</span>
    {count && <span className="text-[13px] text-erp-label">{count}</span>}
    {help && <HelpTip floating label={`${children} 도움말`} text={tips(help)} />}
    {action && <span className="ml-auto flex shrink-0">{action}</span>}
  </span>
);
/** 항목 하나 — 제목 줄과 칸 사이 10px. 항목끼리는 32px(ITEMS) */
const ITEM = "flex flex-col gap-[10px]";
const ITEMS = "flex min-w-0 flex-col gap-[32px]";

/** 영업시간 · 브레이크는 10분 단위다(정책 · api 와 같다) — 시간 판도 00 · 10 · … · 50 분만 보인다 */
const MINUTE_STEP = 10;
/** 정기휴무로 막힌 칸에 보이는 빈 값 */
const NO_TIME: TimeRange = { start: "", end: "" };
/** 브레이크 타임 칸 폭 — 넓은 창에서 영업시간과 멀어지지 않게 비율로 늘린다 */
const BREAK_CELL = "w-[38%] min-w-[202px] shrink-0";
/** 요일 칸 — 머리와 줄이 같이 쓴다. 세로선이 없으면 옆 빈 자리까지 요일 칸처럼 넓어 보였다(2026-12-30 사용자 지정) */
const DAY_CELL = "flex w-[40px] shrink-0 items-center justify-center self-stretch border-r border-erp-thead-line";

/** 표 한 줄 — 46px, 아래 표 선(마지막 줄 선이 표의 밑선이다) */
const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-[46px] items-center border-b border-erp-thead-line">{children}</div>
);

/**
 * 영업시간 한 요일 줄 — 「월 [07:30 ~ 21:00]」. 24시간 · 익일마감은 따로 고르지 않고 시각으로 가른다(2026-12-10 사용자 결정, 데모 operationGroup 과 같다):
 * 검사를 통과한 줄만 칸 오른쪽에 「24시간 영업」(00:00 ~ 00:00) · 「익일마감」(끝 < 시작)을 회색으로 붙여 어떻게 읽히는지 보인다(`hoursHint`)
 */
function HoursRow({ day, value, closed, invalid, describedBy, disabled, onChange }: {
  day: Weekday;
  value: TimeRange;
  /** 정기휴무 요일 — 칸을 비워 막고 칸 오른쪽에 「정기휴무」를 보인다. 넣어 둔 시각은 폼에 있어 휴무를 풀면 되살아난다(2026-12-30 사용자 지정) */
  closed: boolean;
  invalid: boolean;
  describedBy?: string;
  disabled?: boolean;
  onChange: (next: TimeRange) => void;
}) {
  const hint = closed ? "정기휴무" : hoursHint(value);
  return (
    <Row>
      <span className={`${DAY_CELL} text-[14px] font-medium text-erp-ink`}>{DAY_LABEL[day]}</span>
      {/* 시간 칸은 요일 바로 옆 왼쪽 — 가운데에 두면 오른쪽으로 쏠려 보였다(2026-12-30 사용자 지정). 안내는 칸 오른쪽 */}
      <div className="flex min-w-0 flex-1 pl-[12px]">
        <div className="relative">
          <TimeRangeField value={closed ? NO_TIME : value} onChange={onChange} minuteStep={MINUTE_STEP} aria-label={`${DAY_LABEL[day]} 영업`} aria-invalid={(invalid && !closed) || undefined} aria-describedby={describedBy} disabled={disabled || closed} />
          {hint && <span className="absolute inset-y-0 left-[calc(100%+6px)] flex items-center text-[13px] whitespace-nowrap text-erp-label">{hint}</span>}
        </div>
      </div>
    </Row>
  );
}

/**
 * 「픽업오더 매장정보」 묶음 — 층별정보 아래 카드 폭을 다 쓰는 두 단(2026-12-30 사용자 지정). 정기휴무로 고른 요일은 영업시간 칸을 막고 줄은 그대로 둔다(2026-12-30 사용자 지정).
 * 영업시간과 브레이크 타임은 한 표다 — 브레이크 칸이 월~금 · 토일 줄 옆에 이어져 어느 요일에 적용되는지 보인다(2026-12-30 사용자 지정, 저장은 전처럼 평일 · 주말 두 값).
 * [월요일 시간을 모든 요일에 적용]은 휴무가 아닌 맨 위 요일의 영업시간을 나머지 요일에 채운다 — 기준 요일을 버튼 이름에 보인다. 편의시설은 고른 것만 칩으로 두고 [편의시설 추가] 팝업에서 고른다
 */
export function StorePickupInfoGroup({
  value,
  onChange,
  amenityLabels,
  errors,
  messageId,
  disabled,
  subImages,
}: FieldProps & { value: OperationForm; onChange: (next: OperationForm, ...fields: OperationField[]) => void; amenityLabels: EnumValue[]; subImages: ReactNode }) {
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const describe = (key: OperationField) => (errors[key] ? messageId(key) : undefined);

  // 휴무를 바꾸면 막히거나 열리는 칸이 달라진다 — 영업시간 · 브레이크 오류와 [모든 요일에 적용] 안내를 함께 내린다(DESIGN.md 「오류 문구 내리기」)
  const setHolidays = (holidays: Weekday[]) => {
    setCopyMessage(null);
    onChange({ ...value, holidays }, "hours", "breakWeekday", "breakWeekend");
  };
  const toggleHoliday = (day: Weekday) => setHolidays(value.holidays.includes(day) ? value.holidays.filter((d) => d !== day) : [...value.holidays, day]);
  // [모든 요일에 적용]의 기준 — 월요일이 휴무면 화요일처럼 다음 영업 요일. 모두 휴무면 버튼이 없다
  const copyFrom = firstOpenDay(value.holidays);
  const handleCopy = () => {
    const next = copyFirstDayHours(value);
    if (!next) return setCopyMessage(copyFrom ? `${DAY_LABEL[copyFrom]}요일 영업 시작 · 종료 시간을 먼저 입력해 주세요.` : null);
    setCopyMessage(null);
    onChange(next, "hours");
  };

  return (
    <FormGroup title={PICKUP_INFO_TITLE} banner={<PickupInfoBanner />} roomy>
      {/* 두 단의 칸 끝 · 시작이 위 두 카드(점포 기본정보 | 사업자정보)의 입력칸과 같은 선에 서고, 세로선은 두 카드 사이 가운데다(2026-12-30 사용자 지정) */}
      <div className="grid grid-cols-2">
      <div className={`${ITEMS} pr-[29px]`}>
        <StoreIntroductionField value={value.introduction} onChange={(introduction) => onChange({ ...value, introduction }, "introduction")} errors={errors} messageId={messageId} disabled={disabled} />
        {subImages}
        <AmenityPicker value={value.amenities} labels={amenityLabels} disabled={disabled} onChange={(amenities) => onChange({ ...value, amenities })} />
        <StoreSnsUrlField value={value.snsUrl} onChange={(snsUrl) => onChange({ ...value, snsUrl }, "snsUrl")} errors={errors} messageId={messageId} disabled={disabled} />
      </div>
      <div className={`${ITEMS} border-l border-erp-divider pl-[28px]`}>
      <div role="group" aria-label="정기휴무" className={ITEM}>
        <Title help={["정기휴무로 선택한 요일은 영업시간을 입력할 수 없습니다.", "저장하면 정기휴무 요일에 등록된 영업시간은 삭제됩니다."]}>정기휴무</Title>
        {/* 고른 요일이 없는 상태가 연중무휴다 — 안내 글로만 알리던 것을 카드로 보인다. 누르면 고른 요일을 모두 푼다(2026-12-30 사용자 지정) */}
        <div className="flex flex-wrap gap-[6px]">
          <DayToggle wide label="연중무휴" selected={value.holidays.length === 0} onToggle={() => setHolidays([])} disabled={disabled} />
          {DAYS.map((day) => (
            <DayToggle key={day} label={DAY_LABEL[day]} selected={value.holidays.includes(day)} onToggle={() => toggleHoliday(day)} disabled={disabled} />
          ))}
        </div>
      </div>

      <div role="group" aria-label="영업시간 · 브레이크 타임" className={ITEM}>
        <Title
          action={
            copyFrom && (
              <RowButton onClick={handleCopy} disabled={disabled}>
                {`${DAY_LABEL[copyFrom]}요일 시간을 모든 요일에 적용`}
              </RowButton>
            )
          }
        >
          영업시간 · 브레이크 타임
        </Title>
        <div className="rounded-[2px] border border-b-0 border-erp-thead-line">
          <div className="flex h-[42px] items-center border-b border-erp-thead-line bg-erp-thead-bg">
            <span className={`${DAY_CELL} text-[14px] font-semibold text-erp-ink`}>요일</span>
            <div className="flex min-w-0 flex-1 justify-center">
              <Title
                help={[
                  "영업 시작 및 종료 시간은 10분 단위로 설정할 수 있습니다. (선택사항)",
                  "24시간 영업하는 경우 00:00 ~ 00:00으로 설정해 주세요.",
                  "다음 날 마감하는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 18:00 ~ 02:00)",
                  "영업시간을 등록해야 앱에 정기휴무와 브레이크 타임도 표시됩니다.",
                ]}
              >
                영업시간
              </Title>
            </div>
            <div className={`${BREAK_CELL} flex justify-center`}>
              <Title
                help={[
                  "입력하지 않으면 브레이크 타임이 없는 것으로 표시됩니다.",
                  "자정을 넘기는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 23:30 ~ 00:30)",
                  "자정을 넘기는 브레이크 타임은 해당 요일의 영업시간이 모두 익일마감 또는 24시간 영업인 경우에만 설정할 수 있습니다.",
                  "24시간 영업인 경우 다음 날도 00:00부터 영업을 시작해야 합니다.",
                ]}
              >
                브레이크 타임
              </Title>
            </div>
          </div>
          {(["weekday", "weekend"] as const).map((group) => {
            const key = breakFieldOf(group);
            const closed = isGroupClosed(group, value.holidays);
            return (
              <div key={group} className="flex">
                <div className="min-w-0 flex-1">
                  {BREAK_GROUPS[group].map((day) => (
                    <HoursRow
                      key={day}
                      day={day}
                      value={value.hours[day]}
                      closed={value.holidays.includes(day)}
                      invalid={Boolean(errors.hours)}
                      describedBy={describe("hours")}
                      disabled={disabled}
                      onChange={(hours) => {
                        setCopyMessage(null);
                        onChange({ ...value, hours: { ...value.hours, [day]: hours } }, "hours");
                      }}
                    />
                  ))}
                </div>
                <div className={`${BREAK_CELL} flex flex-col items-center justify-center gap-[6px] border-b border-l border-erp-thead-line px-[12px] py-[6px]`}>
                  <span className="flex items-center gap-[8px] text-[14px] font-medium text-erp-ink">
                    {BREAK_GROUP_LABEL[group].name}
                    {closed && <span className="text-[13px] font-normal text-erp-label">정기휴무</span>}
                  </span>
                  <TimeRangeField
                    value={closed ? NO_TIME : value.breaks[group]}
                    onChange={(range) => onChange({ ...value, breaks: { ...value.breaks, [group]: range } }, key)}
                    minuteStep={MINUTE_STEP}
                    aria-label={`${BREAK_GROUP_LABEL[group].name} 브레이크`}
                    aria-invalid={(Boolean(errors[key]) && !closed) || undefined}
                    aria-describedby={describe(key)}
                    disabled={disabled || closed}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {copyMessage && <p className="text-[13px] leading-[1.5] text-erp-off">{copyMessage}</p>}
        <FieldMessage id={messageId("hours")} message={errors.hours} />
        <FieldMessage id={messageId("breakWeekday")} message={errors.breakWeekday} />
        <FieldMessage id={messageId("breakWeekend")} message={errors.breakWeekend} />
      </div>
      </div>
      </div>
    </FormGroup>
  );
}

/**
 * 편의시설 — 고른 것만 칩(× 로 빼기), [편의시설 추가] 팝업에서 전체 목록을 이름으로 검색해 체크하고 [추가]로 더한다.
 * 팝업은 지금 고른 것을 체크한 채 연다(2026-11-30 사용자 지정). 목록 · 한글 · 순서는 GET /enums/StoreAmenity
 */
function AmenityPicker({ value, labels, disabled, onChange }: { value: StoreAmenity[]; labels: EnumValue[]; disabled?: boolean; onChange: (next: StoreAmenity[]) => void }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const labelOf = (v: string) => labels.find((l) => l.value === v)?.label ?? v;
  const options = labels.filter((l) => !query.trim() || l.label.includes(query.trim()));

  const handleOpen = () => {
    setChecked(value);
    setQuery("");
    setOpen(true);
  };

  return (
    <div role="group" aria-label="편의시설 및 서비스" className={ITEM}>
      <Title
        action={
          <RowButton onClick={handleOpen} disabled={disabled || !labels.length}>
            편의시설 추가
          </RowButton>
        }
      >
        편의시설 및 서비스
      </Title>
      {value.length ? (
        <div className="flex flex-wrap gap-[6px]">
          {value.map((v) => (
            <span key={v} className="flex h-[34px] items-center gap-[6px] rounded-[2px] border border-erp-brand bg-erp-thead-bg pr-[6px] pl-[12px] text-[14px] font-medium text-erp-ink">
              <AmenityIcon value={v} />
              {labelOf(v)}
              <button
                type="button"
                aria-label={`${labelOf(v)} 빼기`}
                disabled={disabled}
                onClick={() => onChange(value.filter((x) => x !== v))}
                className="grid size-[22px] place-items-center rounded-[2px] text-[16px] leading-none text-erp-label hover:text-erp-ink"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[14px] text-erp-muted">선택한 편의시설이 없습니다.</p>
      )}
      {!labels.length && <Note>편의시설 목록을 불러오지 못해 지금은 선택할 수 없습니다. 새로고침해 주세요.</Note>}
      <ConfirmDialog
        open={open}
        title="편의시설 추가"
        confirmLabel="추가"
        wide="large"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          // enum 순서로 둔다 — 목록에 없는 옛 값도 지우지 않는다
          onChange([...labels.map((l) => l.value).filter((v) => checked.includes(v)), ...checked.filter((v) => !labels.some((l) => l.value === v))] as StoreAmenity[]);
          setOpen(false);
        }}
      >
        <div className="flex flex-col gap-[12px]">
          <SearchField value={query} onValueChange={setQuery} placeholder="편의시설 이름으로 찾기" aria-label="편의시설 검색" />
          {options.length ? (
            <div className="grid max-h-[320px] grid-cols-2 gap-[6px] overflow-y-auto">
              {options.map((l) => (
                <label
                  key={l.value}
                  className="flex h-[42px] cursor-pointer items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white px-[12px] text-[14px] text-erp-ink transition-colors duration-150 hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:checked]:font-medium"
                >
                  <input
                    type="checkbox"
                    className="size-[16px] accent-erp-brand"
                    checked={checked.includes(l.value)}
                    onChange={(e) => setChecked((c) => (e.target.checked ? [...c, l.value] : c.filter((x) => x !== l.value)))}
                  />
                  <AmenityIcon value={l.value} />
                  {l.label}
                </label>
              ))}
            </div>
          ) : (
            <p className="py-[24px] text-center text-[14px] text-erp-muted">조건에 맞는 편의시설이 없습니다.</p>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}

/** SNS 링크 — 점포마다 1개, 선택(2026-12-30 사용자 지정, 전엔 「SNS URL」) */
function StoreSnsUrlField({ value, onChange, errors, messageId, disabled }: FieldProps & { value: string; onChange: (next: string) => void }) {
  return (
    <label className={ITEM}>
      <Title>SNS 링크</Title>
      <TextField
        type="url"
        value={value}
        placeholder="예: https://www.instagram.com/계정이름"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={errors.snsUrl ? true : undefined}
        aria-describedby={errors.snsUrl ? messageId("snsUrl") : undefined}
        disabled={disabled}
      />
      <FieldMessage id={messageId("snsUrl")} message={errors.snsUrl} />
    </label>
  );
}

/** 점포 소개 — 500자, 줄바꿈 보존 */
function StoreIntroductionField({ value, onChange, errors, messageId, disabled }: FieldProps & { value: string; onChange: (next: string) => void }) {
  return (
    <label className={ITEM}>
      <Title action={<span className="text-[13px] text-erp-label">{value.length} / {INTRODUCTION_MAX}</span>}>점포 소개</Title>
      <Textarea
        rows={4}
        value={value}
        maxLength={INTRODUCTION_MAX}
        placeholder={`${INTRODUCTION_MAX}자 이내로 입력해 주세요.`}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={errors.introduction ? true : undefined}
        aria-describedby={errors.introduction ? messageId("introduction") : undefined}
        disabled={disabled}
      />
      <FieldMessage id={messageId("introduction")} message={errors.introduction} />
    </label>
  );
}

/** 서브 이미지 한 칸 — 저장된 것(fileId) 또는 새로 고른 것(저장할 때 올린다) */
export type SubImageSlot =
  | { key: string; kind: "saved"; fileId: number; url: string | null; fileName: string }
  | { key: string; kind: "new"; file: File; previewUrl: string };

/** 저장된 서브 이미지를 순서대로 칸으로. api 가 서브 이미지를 싣기 전 배포와 섞여도 깨지지 않게 없으면 빈 목록이다 */
export const savedSubImageSlots = (images: readonly StoreSubImage[] | undefined): SubImageSlot[] =>
  [...(images ?? [])].sort((a, b) => a.displayOrder - b.displayOrder).map((i) => ({ key: `saved-${i.fileId}`, kind: "saved", fileId: i.fileId, url: i.url, fileName: i.fileName }));

let slotSeq = 0;

/**
 * 서브 이미지 — 최대 9장, 끌어서 순서를 바꾼다(앱 사진은 대표 → 서브 순서). 형식 · 용량은 대표 이미지와 같다.
 * 고른 파일 · 지운 것 · 순서는 점포를 저장한 뒤 이어서 보낸다(대표 이미지와 같은 방식)
 */
export function StoreSubImagesField({
  slots,
  onChange,
  imageTypes,
  disabled,
  idPrefix,
}: {
  slots: SubImageSlot[];
  onChange: (next: SubImageSlot[]) => void;
  imageTypes: readonly StoreImageFileType[];
  disabled?: boolean;
  idPrefix: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  // 새로 고른 파일의 미리보기 주소는 브라우저 메모리를 잡는다 — 빠지거나 화면을 떠나면 놓는다
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const live = new Set(slots.flatMap((s) => (s.kind === "new" ? [s.previewUrl] : [])));
    for (const url of previews.current) if (!live.has(url)) URL.revokeObjectURL(url);
    previews.current = live;
  }, [slots]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const locked = disabled || imageTypes.length === 0;
  const handlePick = (files: FileList | null) => {
    if (!files?.length) return;
    const room = SUB_IMAGE_MAX - slots.length;
    const picked = [...files];
    // 형식 · 용량에 걸린 파일은 모두 「파일명 — 까닭」으로, 9장을 넘겨 뺀 것은 따로 한 줄로 알린다 — 말없이 빠지는 파일이 없게
    const rejected = picked.flatMap((f) => {
      const why = storeImageFileError(f, imageTypes);
      return why ? [`${f.name} — ${why}`] : [];
    });
    const ok = picked.filter((f) => !storeImageFileError(f, imageTypes));
    const added: SubImageSlot[] = ok.slice(0, room).map((file) => ({ key: `new-${++slotSeq}`, kind: "new", file, previewUrl: URL.createObjectURL(file) }));
    const lines = [...rejected, ...(ok.length > room ? [`추가 이미지는 ${SUB_IMAGE_MAX}장까지 올릴 수 있습니다. ${ok.length - room}장은 넣지 않았습니다.`] : [])];
    setError(lines.length ? lines.join("\n") : null);
    if (added.length) onChange([...slots, ...added]);
    if (input.current) input.current.value = "";
  };
  const moveTo = (fromKey: string, toKey: string) => {
    if (fromKey === toKey) return;
    const from = slots.findIndex((s) => s.key === fromKey);
    const to = slots.findIndex((s) => s.key === toKey);
    if (from < 0 || to < 0) return;
    const next = [...slots];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };
  const move = (index: number, step: -1 | 1) => {
    const target = index + step;
    if (target < 0 || target >= slots.length) return;
    moveTo(slots[index].key, slots[target].key);
  };

  return (
    <div role="group" aria-label="추가 이미지" className={ITEM}>
      <Title
        count={`${slots.length} / ${SUB_IMAGE_MAX}`}
        help={
          imageTypes.length
            ? [
                `추가 이미지는 최대 ${SUB_IMAGE_MAX}장까지 등록할 수 있습니다. (${storeImageTypesText(imageTypes).replaceAll(" · ", "·")}, 장당 최대 5MB)`,
                "앱에서 대표 이미지 다음에 표시되며, 드래그하여 표시 순서를 변경할 수 있습니다.",
              ]
            : undefined
        }
        action={
          slots.length < SUB_IMAGE_MAX && (
            <RowButton onClick={() => input.current?.click()} disabled={locked}>
              이미지 올리기
            </RowButton>
          )
        }
      >
        추가 이미지
      </Title>
      {!slots.length && <p className="text-[14px] text-erp-muted">등록한 추가 이미지가 없습니다.</p>}
      <div className="flex flex-wrap items-center gap-[6px] empty:hidden">
        {slots.map((slot, index) => {
          const url = slot.kind === "new" ? slot.previewUrl : slot.url;
          const name = slot.kind === "new" ? slot.file.name : slot.fileName;
          return (
            <div
              key={slot.key}
              draggable={!locked}
              onDragStart={(e) => {
                // Firefox 는 dataTransfer 에 값이 없으면 끌기를 시작하지 않는다
                e.dataTransfer.setData("text/plain", slot.key);
                e.dataTransfer.effectAllowed = "move";
                setDragKey(slot.key);
              }}
              onDragEnd={() => setDragKey(null)}
              onDragOver={(e) => {
                if (dragKey) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragKey) moveTo(dragKey, slot.key);
                setDragKey(null);
              }}
              onKeyDown={(e) => {
                // 끌기를 못 쓰는 사람을 위해 방향키로도 옮긴다
                if (locked) return;
                if (e.key === "ArrowLeft") move(index, -1);
                if (e.key === "ArrowRight") move(index, 1);
              }}
              tabIndex={locked ? -1 : 0}
              aria-label={`추가 이미지 ${index + 1} — ${name}. 좌우 방향키로 순서를 바꿉니다.`}
              title={name}
              className={`relative grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-[8px] bg-erp-thead-bg text-erp-label outline-none focus-visible:ring-2 focus-visible:ring-erp-brand ${locked ? "" : "cursor-grab"} ${dragKey === slot.key ? "opacity-40" : ""}`}
            >
              {url ? (
                // eslint-disable-next-line @next/next/no-img-element -- 서명 주소 · 미리보기(blob:) 라 next/image 최적화를 쓸 수 없다
                <img src={url} alt="" className="size-full object-cover" draggable={false} />
              ) : (
                <span className="text-[12px]">미리보기 없음</span>
              )}
              <span className="absolute top-[4px] left-[4px] rounded-[2px] bg-white/90 px-[4px] text-[11px] font-semibold text-erp-ink">{index + 1}</span>
              {!locked && (
                <button
                  type="button"
                  aria-label={`추가 이미지 ${index + 1} 빼기`}
                  onClick={() => onChange(slots.filter((s) => s.key !== slot.key))}
                  className="absolute top-[4px] right-[4px] grid size-[18px] place-items-center rounded-full bg-white/90 text-[12px] leading-none text-erp-ink"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      {error && (
        <p id={`${idPrefix}-sub-images`} role="alert" className="text-[13px] leading-[1.5] whitespace-pre-line text-erp-off">
          {error}
        </p>
      )}
      {!imageTypes.length && <Note>올릴 수 있는 형식을 불러오지 못해 지금은 이미지를 변경할 수 없습니다.</Note>}
      <input ref={input} type="file" hidden multiple accept={storeImageAccept(imageTypes)} onChange={(e) => handlePick(e.target.files)} aria-label="추가 이미지 파일" />
    </div>
  );
}
