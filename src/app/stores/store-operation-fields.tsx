"use client";

// 점포 등록 · 수정의 「픽업오더 앱 매장정보」 묶음 — 왼쪽 점포 소개 · 서브 이미지 · SNS 링크 · 편의시설, 오른쪽 정기 휴무 · 영업시간 · 브레이크 타임.
// 모두 선택 입력이고 운영 전환 조건이 아니다(okf stores.md 「픽업오더 앱 매장정보」). 데모 docs/demo/src/store-parts.mjs 의 pickupGroup.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Checkbox, ConfirmDialog, FormGroup, SearchField, Textarea, TextField, TimeField } from "@/components/common";
import type { EnumValue } from "@/lib/enums";
import { storeImageAccept, storeImageFileError, storeImageTypesText } from "@/lib/store-image";
import {
  BREAK_GROUP_LABEL,
  DAYS,
  DAY_LABEL,
  INTRODUCTION_MAX,
  SUB_IMAGE_MAX,
  breakFieldOf,
  copyFirstDayHours,
  hoursHint,
  type OperationField,
  type OperationForm,
  type TimeRange,
} from "@/lib/store-operation";
import type { StoreAmenity, StoreImageFileType, StoreSubImage, Weekday } from "@/lib/store-types";
import { FieldMessage } from "./store-parts";
import { AmenityIcon, PICKUP_INFO_TITLE, PickupInfoNote } from "./store-operation-view";

type FieldProps = {
  /** 칸 오류 — 저장할 때 검사 · api 거절 문구 */
  errors: Partial<Record<OperationField, string>>;
  /** 오류 문구 id — aria-describedby 로 잇는다 */
  messageId: (key: OperationField) => string;
  disabled?: boolean;
};

const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px] leading-[1.6] text-erp-label">{children}</p>;
/** 안내가 여러 줄이면 가운뎃점 줄로 나눈다 — 한 문단에 섞으면 읽기 어려웠다(2026-12-30 사용자 지정) */
const NoteList = ({ items }: { items: string[] }) => (
  <ul className="text-[13px] leading-[1.6] text-erp-label">
    {items.map((item) => (
      <li key={item} className="flex gap-[6px]">
        <span aria-hidden>·</span>
        <span>{item}</span>
      </li>
    ))}
  </ul>
);
/** 오른쪽에 버튼(34px)이 있을 때만 그 높이를 갖는다 — 없으면 왼쪽 단 「점포 소개」와 첫 줄 높이가 어긋났다 */
const Label = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <span className={`flex ${action ? "min-h-[34px]" : ""} items-center justify-between gap-[10px] text-[14px] font-medium text-erp-label`}>
    <span>{children}</span>
    {action}
  </span>
);
const Tilde = () => <span className="shrink-0 text-[14px] text-erp-label">~</span>;

/** 영업시간 · 브레이크는 10분 단위다(정책 · api 와 같다) — 시간 판도 00 · 10 · … · 50 분만 보인다 */
const MINUTE_STEP = 10;

/** 시작 ~ 끝 두 칸 */
function RangeInputs({ value, label, invalid, describedBy, disabled, onChange }: {
  value: TimeRange;
  label: string;
  invalid: boolean;
  describedBy?: string;
  disabled?: boolean;
  onChange: (next: TimeRange) => void;
}) {
  return (
    <div className="flex items-center gap-[6px]">
      <div className="w-[132px] shrink-0">
        <TimeField value={value.start} onChange={(start) => onChange({ ...value, start })} minuteStep={MINUTE_STEP} aria-label={`${label} 시작`} aria-invalid={invalid || undefined} aria-describedby={describedBy} disabled={disabled} />
      </div>
      <Tilde />
      <div className="w-[132px] shrink-0">
        <TimeField value={value.end} onChange={(end) => onChange({ ...value, end })} minuteStep={MINUTE_STEP} aria-label={`${label} 끝`} aria-invalid={invalid || undefined} aria-describedby={describedBy} disabled={disabled} />
      </div>
    </div>
  );
}

/** 표 한 줄 — 46px, 아래 표 선(마지막 줄은 없음) */
const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-[46px] items-center gap-[12px] border-b border-erp-thead-line px-[12px] py-[6px] last:border-b-0">{children}</div>
);

/**
 * 영업시간 한 요일 줄 — 「월 [07:30] ~ [21:00]」. 24시간 · 익일 마감은 따로 고르지 않고 시각으로 가른다(2026-12-10 사용자 결정, 데모 operationGroup 과 같다):
 * 검사를 통과한 줄만 줄 끝에 「24시간 영업」(00:00 ~ 00:00) · 「익일 마감」(끝 < 시작)을 회색으로 붙여 어떻게 읽히는지 보인다(`hoursHint`)
 */
function HoursRow({ day, value, invalid, describedBy, disabled, onChange }: {
  day: Weekday;
  value: TimeRange;
  invalid: boolean;
  describedBy?: string;
  disabled?: boolean;
  onChange: (next: TimeRange) => void;
}) {
  const hint = hoursHint(value);
  return (
    <Row>
      <span className="w-[24px] shrink-0 text-[14px] font-medium text-erp-ink">{DAY_LABEL[day]}</span>
      <RangeInputs value={value} label={`${DAY_LABEL[day]} 영업`} invalid={invalid} describedBy={describedBy} disabled={disabled} onChange={onChange} />
      {hint && <span className="shrink-0 text-[13px] text-erp-label">{hint}</span>}
    </Row>
  );
}

/**
 * 「픽업오더 앱 매장정보」 묶음 — 공간정보 아래 카드 폭을 다 쓰는 두 단(2026-12-30 사용자 지정). 정기 휴무는 앱에 보여 주는 표시라 영업시간 입력을 막지 않는다 — 휴무 요일도 영업시간 줄을 둔다(2026-12-01 사용자 지정).
 * [모든 요일에 같게]는 맨 위 요일(월)의 영업시간을 나머지 요일에 채운다. 편의시설은 고른 것만 칩으로 두고 [편의시설 추가] 팝업에서 고른다
 */
export function StorePickupInfoGroup({
  value,
  onChange,
  amenityLabels,
  errors,
  messageId,
  disabled,
  subImages,
}: FieldProps & { value: OperationForm; onChange: (next: OperationForm, field?: OperationField) => void; amenityLabels: EnumValue[]; subImages: ReactNode }) {
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const describe = (key: OperationField) => (errors[key] ? messageId(key) : undefined);

  const toggleHoliday = (day: (typeof DAYS)[number], checked: boolean) =>
    onChange({ ...value, holidays: checked ? [...value.holidays, day] : value.holidays.filter((d) => d !== day) });
  const handleCopy = () => {
    const next = copyFirstDayHours(value);
    if (!next) return setCopyMessage(`${DAY_LABEL[DAYS[0]]}요일 영업 시작 · 끝을 먼저 입력해 주세요.`);
    setCopyMessage(null);
    onChange(next, "hours");
  };

  return (
    <FormGroup title={PICKUP_INFO_TITLE} roomy>
      <PickupInfoNote />
      <div className="grid grid-cols-2 items-start gap-[32px]">
      <div className="flex min-w-0 flex-col gap-[24px]">
        <StoreIntroductionField value={value.introduction} onChange={(introduction) => onChange({ ...value, introduction }, "introduction")} errors={errors} messageId={messageId} disabled={disabled} />
        {subImages}
        <StoreSnsUrlField value={value.snsUrl} onChange={(snsUrl) => onChange({ ...value, snsUrl }, "snsUrl")} errors={errors} messageId={messageId} disabled={disabled} />
        <AmenityPicker value={value.amenities} labels={amenityLabels} disabled={disabled} onChange={(amenities) => onChange({ ...value, amenities })} />
      </div>
      <div className="flex min-w-0 flex-col gap-[24px]">
      <div role="group" aria-label="정기 휴무" className="flex flex-col gap-[8px]">
        <Label>정기 휴무</Label>
        <div className="flex flex-wrap gap-[18px]">
          {DAYS.map((day) => (
            <Checkbox key={day} label={DAY_LABEL[day]} checked={value.holidays.includes(day)} onChange={(e) => toggleHoliday(day, e.target.checked)} disabled={disabled} />
          ))}
        </div>
      </div>

      <div role="group" aria-label="영업시간" className="flex flex-col gap-[8px]">
        <Label
          action={
            <Button variant="soft" onClick={handleCopy} disabled={disabled}>
              모든 요일에 같게
            </Button>
          }
        >
          영업시간
        </Label>
        <div className="rounded-[2px] border border-erp-thead-line">
          {DAYS.map((day) => (
            <HoursRow
              key={day}
              day={day}
              value={value.hours[day]}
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
        {copyMessage && <p className="text-[13px] leading-[1.5] text-erp-off">{copyMessage}</p>}
        <FieldMessage id={messageId("hours")} message={errors.hours} />
        <NoteList
          items={[
            "영업 시작과 끝은 10분 단위로 입력합니다. (선택)",
            "24시간 영업은 00:00 ~ 00:00으로 입력합니다.",
            "다음 날 새벽에 마감하면 끝을 시작보다 이른 시각으로 입력합니다. (예: 18:00 ~ 02:00)",
            "정기 휴무는 영업시간과 별도로 표시됩니다. 선택한 요일이 없으면 「연중무휴」로 표시됩니다.",
          ]}
        />
      </div>

      <div role="group" aria-label="브레이크 타임" className="flex flex-col gap-[8px]">
        <Label>브레이크 타임</Label>
        <div className="rounded-[2px] border border-erp-thead-line">
          {(["weekday", "weekend"] as const).map((group) => {
            const key = breakFieldOf(group);
            return (
              <Row key={group}>
                <span className="w-[96px] shrink-0 text-[14px] font-medium text-erp-ink">
                  {BREAK_GROUP_LABEL[group].name} <span className="text-[13px] font-normal text-erp-label">{BREAK_GROUP_LABEL[group].days}</span>
                </span>
                <RangeInputs
                  value={value.breaks[group]}
                  label={`${BREAK_GROUP_LABEL[group].name} 브레이크`}
                  invalid={Boolean(errors[key])}
                  describedBy={describe(key)}
                  disabled={disabled}
                  onChange={(range) => onChange({ ...value, breaks: { ...value.breaks, [group]: range } }, key)}
                />
              </Row>
            );
          })}
        </div>
        <FieldMessage id={messageId("breakWeekday")} message={errors.breakWeekday} />
        <FieldMessage id={messageId("breakWeekend")} message={errors.breakWeekend} />
        <Note>입력하지 않으면 브레이크 타임이 없는 것으로 표시됩니다. 자정을 넘으면 끝을 시작보다 이른 시각으로 입력합니다(예: 23:30 ~ 00:30). 그 묶음에서 영업시간을 입력한 요일(정기 휴무 요일 포함)이 모두 익일 마감이거나 24시간일 때만 입력할 수 있고, 24시간 요일은 다음 날도 00:00 부터 이어서 영업해야 합니다.</Note>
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
    <div role="group" aria-label="편의시설" className="flex flex-col gap-[8px]">
      <Label
        action={
          <Button variant="soft" onClick={handleOpen} disabled={disabled || !labels.length}>
            편의시설 추가
          </Button>
        }
      >
        편의시설
      </Label>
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
        <p className="text-[14px] text-erp-muted">선택한 편의시설이 없습니다. [편의시설 추가]에서 선택하세요.</p>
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
    <label className="flex flex-col gap-[8px]">
      <span className="text-[14px] font-medium text-erp-label">SNS 링크</span>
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
    <label className="flex flex-col gap-[8px]">
      <span className="text-[14px] font-medium text-erp-label">점포 소개</span>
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
      <span className="flex items-start justify-between gap-[10px]">
        <FieldMessage id={messageId("introduction")} message={errors.introduction} />
        <span className="ml-auto shrink-0 text-[13px] text-erp-label">
          {value.length} / {INTRODUCTION_MAX}
        </span>
      </span>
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
    const lines = [...rejected, ...(ok.length > room ? [`서브 이미지는 ${SUB_IMAGE_MAX}장까지 올릴 수 있습니다. ${ok.length - room}장은 넣지 않았습니다.`] : [])];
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
    <div role="group" aria-label="서브 이미지" className="flex flex-col gap-[8px]">
      <span className="text-[14px] font-medium text-erp-label">
        서브 이미지 <span className="font-normal">{slots.length} / {SUB_IMAGE_MAX}</span>
      </span>
      <div className="flex flex-wrap items-center gap-[6px]">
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
              aria-label={`서브 이미지 ${index + 1} — ${name}. 좌우 방향키로 순서를 바꿉니다.`}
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
                  aria-label={`서브 이미지 ${index + 1} 빼기`}
                  onClick={() => onChange(slots.filter((s) => s.key !== slot.key))}
                  className="absolute top-[4px] right-[4px] grid size-[18px] place-items-center rounded-full bg-white/90 text-[12px] leading-none text-erp-ink"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        {slots.length < SUB_IMAGE_MAX && (
          <Button variant="soft" onClick={() => input.current?.click()} disabled={locked}>
            이미지 올리기
          </Button>
        )}
      </div>
      {error && (
        <p id={`${idPrefix}-sub-images`} role="alert" className="text-[13px] leading-[1.5] whitespace-pre-line text-erp-off">
          {error}
        </p>
      )}
      <Note>
        {imageTypes.length ? (
          <>
            점포 사진을 최대 {SUB_IMAGE_MAX}장까지 등록할 수 있습니다. ({storeImageTypesText(imageTypes)}, 5MB까지)
            <br />
            앱에서 대표 이미지 다음에 표시되며, 이미지를 끌어서 순서를 변경할 수 있습니다.
          </>
        ) : (
          "올릴 수 있는 형식을 불러오지 못해 지금은 이미지를 변경할 수 없습니다."
        )}
      </Note>
      <input ref={input} type="file" hidden multiple accept={storeImageAccept(imageTypes)} onChange={(e) => handlePick(e.target.files)} aria-label="서브 이미지 파일" />
    </div>
  );
}
