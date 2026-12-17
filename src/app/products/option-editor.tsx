"use client";

import type { ReactNode } from "react";
import { Button, Checkbox, FieldMessage, RowButton, Tag, TextField, Toggle } from "@/components/common";
import type { ProductChoices } from "@/lib/products";
import {
  addFavorite,
  canAddFavorite,
  changeDefault,
  changeDefaultQuantity,
  changePrice,
  emptyOption,
  emptySet,
  formatQuantity,
  isRetired,
  nameKey,
  OPTION_MAX,
  OPTION_NAME_MAX,
  OPTION_SET_MAX,
  pickOption,
  renameOption,
  SET_NAME_MAX,
  type OptionForm,
  type OptionSetForm,
  type ProductErrors,
  settleMax,
  solvedOptions,
} from "./product-form-model";
import { won } from "./product-parts";
import { SearchCombo } from "./search-combo";

type Choices = ProductChoices["optionProducts"];
/** 옵션 한 줄의 칸 - 이름 · 추가 가격 · 수량 · 기본 선택 · 사용 · 빼기 */
const COLS = "grid grid-cols-[minmax(140px,1fr)_126px_204px_60px_36px_26px] items-center gap-[8px]";

/** 한 자리(단일 상품 · 세트 공통 · 연결 상품 하나)의 옵션 묶음들 */
export function OptionEditor({ sets, choices, errors, onChange }: { sets: OptionSetForm[]; choices: Choices; errors: ProductErrors; onChange: (next: OptionSetForm[], ...cleared: string[]) => void }) {
  // 옵션이나 「필수」를 바꾸면 「필수 묶음에는 옵션을 …」 문구도 내린다
  const change = (key: string, next: Partial<OptionSetForm>, cleared: string[]) =>
    onChange(
      sets.map((s) => (s.key === key ? { ...s, ...next } : s)),
      ...cleared,
      ...(next.options ? solvedOptions(sets.find((s) => s.key === key)?.options ?? [], next.options) : []),
      ...(next.options || next.isRequired !== undefined ? [`options:${key}`] : []),
    );
  return (
    <div className="flex flex-col gap-[12px]">
      {sets.length ? (
        sets.map((set) => (
          <SetCard key={set.key} set={set} choices={choices} errors={errors} onChange={(next, ...cleared) => change(set.key, next, cleared)} onRemove={() => onChange(sets.filter((s) => s.key !== set.key))} />
        ))
      ) : (
        <div className="rounded-[4px] border border-dashed border-erp-field-line py-[20px] text-center text-[14px] text-erp-muted">옵션이 없습니다.</div>
      )}
      <div>
        <Button variant="soft" disabled={sets.length >= OPTION_SET_MAX} onClick={() => onChange([...sets, emptySet()])}>
          옵션 묶음 만들기
        </Button>
      </div>
    </div>
  );
}

function SetCard({ set, choices, errors, onChange, onRemove }: { set: OptionSetForm; choices: Choices; errors: ProductErrors; onChange: (next: Partial<OptionSetForm>, ...cleared: string[]) => void; onRemove: () => void }) {
  const field = `set:${set.key}`;
  const title = set.name.trim() || "옵션 묶음";
  const setOption = (key: string, next: OptionForm) => onChange({ options: set.options.map((o) => (o.key === key ? next : o)) }, `option:${key}`);
  const have = new Set(set.options.map((o) => nameKey(o.name)));
  const favorites = choices.filter((c) => c.favoriteOrder !== null).sort((a, b) => (a.favoriteOrder ?? 0) - (b.favoriteOrder ?? 0));
  const left = favorites.filter((c) => !have.has(nameKey(c.name)));
  const isFull = set.options.length >= OPTION_MAX;

  return (
    <section aria-label={title} className={`flex flex-col gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[14px] transition-opacity duration-150 ease-out ${set.isActive ? "" : "opacity-60"}`}>
      <div className="flex flex-col gap-[8px]">
        <div className="flex items-center gap-[14px]">
          <div className="min-w-0 flex-1">
            <TextField
              id={`field-${field}`}
              aria-label="옵션 묶음 이름"
              placeholder="옵션 묶음 이름"
              maxLength={SET_NAME_MAX}
              autoComplete="off"
              aria-invalid={!!errors[field]}
              aria-describedby={errors[field] ? `field-${field}-error` : undefined}
              value={set.name}
              onChange={(e) => onChange({ name: e.target.value }, field)}
            />
          </div>
          <Toggle label="필수" checked={set.isRequired} onChange={(e) => onChange({ isRequired: e.target.checked })} />
          <Toggle label="다중선택" checked={set.isMultiple} onChange={(e) => onChange({ isMultiple: e.target.checked })} />
          <Toggle label="사용" checked={set.isActive} onChange={(e) => onChange({ isActive: e.target.checked })} />
          <RowButton aria-label={`${title} 묶음 삭제`} onClick={onRemove}>
            묶음 삭제
          </RowButton>
        </div>
        <FieldMessage id={`field-${field}-error`} message={errors[field]} />
      </div>
      <div aria-hidden="true" className={`${COLS} border-b border-erp-divider pb-[8px] text-[13px] font-medium text-erp-label`}>
        <span>옵션 이름</span>
        <span>추가 가격</span>
        <span>수량</span>
        <span className="text-center">기본 선택</span>
        <span className="text-center">사용</span>
        <span />
      </div>
      <div className="flex flex-col gap-[8px]">
        {set.options.map((option) => (
          <OptionRow
            key={option.key}
            option={option}
            choices={choices}
            error={errors[`option:${option.key}`]}
            onChange={(next) => setOption(option.key, next)}
            onDefaultQuantity={(value) => onChange({ options: changeDefaultQuantity(set.options, option.key, value) })}
            onDefault={(isDefault) => onChange({ options: changeDefault(set.options, option.key, isDefault) })}
            onRemove={() => onChange({ options: set.options.filter((o) => o.key !== option.key) }, `option:${option.key}`)}
          />
        ))}
      </div>
      {favorites.length > 0 && (
        <div className="flex flex-wrap items-center gap-[6px]">
          <span className="text-[13px] font-medium text-erp-label">즐겨찾기 옵션</span>
          {left.length ? (
            left.map((c) => (
              <button
                key={c.optionProductId}
                type="button"
                disabled={!canAddFavorite(set.options)}
                onClick={() => onChange({ options: addFavorite(set.options, c) })}
                className="inline-flex h-[26px] max-w-full items-center gap-[6px] rounded-[2px] border border-dashed border-erp-brand-soft bg-white px-[10px] text-[13px] text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle disabled:opacity-40"
              >
                <span className="truncate">+ {c.name}</span>
                <span className="shrink-0 text-erp-label">{c.extraPriceAmount.toLocaleString("ko-KR")}</span>
              </button>
            ))
          ) : (
            <span className="text-[13px] text-erp-muted">모두 넣었습니다.</span>
          )}
        </div>
      )}
      <div className="flex flex-col items-start gap-[8px]">
        <RowButton
          id={`field-options:${set.key}`}
          aria-describedby={errors[`options:${set.key}`] ? `field-options:${set.key}-error` : undefined}
          disabled={isFull}
          onClick={() => onChange({ options: [...set.options, emptyOption()] })}
        >
          + 옵션 직접 추가
        </RowButton>
        <FieldMessage id={`field-options:${set.key}-error`} message={errors[`options:${set.key}`]} />
      </div>
    </section>
  );
}

function OptionRow({
  option,
  choices,
  error,
  onChange,
  onDefaultQuantity,
  onDefault,
  onRemove,
}: {
  option: OptionForm;
  choices: Choices;
  error?: string;
  onChange: (next: OptionForm) => void;
  onDefaultQuantity: (value: string) => void;
  onDefault: (isDefault: boolean) => void;
  onRemove: () => void;
}) {
  const id = `field-option:${option.key}`;
  const typed = nameKey(option.name);
  const isNew = !!typed && option.optionProductId === null;
  // 바뀔 것이 없으면 부르지 않는다 - 칸을 지나가기만 해도 저장 실패 띠가 사라진다
  const handleMaxBlur = () => {
    const settled = settleMax(option);
    if (settled.defaultQuantity !== option.defaultQuantity) onChange(settled);
  };
  const name = option.name.trim() || "옵션";
  // 이미 고른 이름 그대로면 다른 옵션으로 바꿀 수 있게 모두 펼친다
  const matches = choices.filter((c) => !typed || !isNew || nameKey(c.name).includes(typed));
  return (
    <div role="group" aria-label={name} className="flex flex-col gap-[8px]">
      <div className={COLS}>
        <div className="flex min-w-0 items-center gap-[6px]">
          <SearchCombo
            id={id}
            aria-label="옵션 이름"
            placeholder="옵션 이름"
            maxLength={OPTION_NAME_MAX}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
            value={option.name}
            onChange={(value) => onChange(renameOption(option, value, choices))}
            note="등록된 옵션이 없습니다. 이름을 쓰면 새 옵션으로 등록됩니다."
            items={[
              ...matches.map((c) => ({ key: c.optionProductId, label: c.name, aside: won(c.extraPriceAmount), onPick: () => onChange(pickOption(option, c)) })),
              ...(isNew ? [{ key: "new", label: `+ 「${name}」 새 옵션으로 등록`, onPick: () => {} }] : []),
            ]}
          />
          {isNew && <Tag>새 옵션</Tag>}
          {isRetired(option) && <Tag>비활성</Tag>}
        </div>
        <Unit before="+" after="원" width="w-[84px]">
          <TextField aria-label={`${name} 추가 가격`} inputMode="numeric" placeholder="0" autoComplete="off" value={option.price} onChange={(e) => onChange(changePrice(option, e.target.value))} />
        </Unit>
        <span className="flex items-center gap-[8px]">
          <Unit before="최대" after="개" width="w-[44px]">
            <TextField aria-label={`${name} 최대 수량(비우면 수량 없음)`} inputMode="numeric" placeholder="-" autoComplete="off" value={option.max} onChange={(e) => onChange({ ...option, max: formatQuantity(e.target.value) })} onBlur={handleMaxBlur} />
          </Unit>
          {option.max && (
            <Unit before="기본" after="개" width="w-[44px]">
              <TextField aria-label={`${name} 기본 수량`} inputMode="numeric" placeholder="-" autoComplete="off" value={option.defaultQuantity} onChange={(e) => onDefaultQuantity(e.target.value)} />
            </Unit>
          )}
        </span>
        <span className="flex justify-center">
          <Checkbox label="" aria-label={`${name} 기본 선택`} checked={option.isDefault} onChange={(e) => onDefault(e.target.checked)} />
        </span>
        <Toggle label="" aria-label={`${name} 사용`} checked={option.isActive} onChange={(e) => onChange({ ...option, isActive: e.target.checked })} />
        <button type="button" aria-label={`${name} 빼기`} onClick={onRemove} className="grid size-[26px] place-items-center rounded-[2px] text-[16px] leading-none text-erp-label transition-colors duration-150 ease-out hover:bg-erp-subtle hover:text-erp-ink">
          ×
        </button>
      </div>
      <FieldMessage id={`${id}-error`} message={error} />
    </div>
  );
}

/** 앞뒤에 단위를 둔 좁은 숫자 칸. 숫자는 오른쪽 정렬 */
function Unit({ before, after, width, children }: { before: string; after: string; width: "w-[84px]" | "w-[44px]"; children: ReactNode }) {
  return (
    <span className="flex items-center gap-[4px] text-[14px] text-erp-ink">
      {before}
      <span className={`${width} shrink-0 [&>input]:pr-[8px] [&>input]:pl-[4px] [&>input]:text-right`}>{children}</span>
      {after}
    </span>
  );
}
