// 주문 화면 미리보기의 값 · 금액 규칙(등록 · 수정 · 상세가 같이 쓴다). node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import { amountOf, COMMON, componentLabels, isRetired, type BadgeRef, type OptionSetForm, type ProductForm } from "./product-form-model.ts";

export interface PreviewOption {
  key: string;
  name: string;
  price: number;
  /** 0 이면 수량 선택 없음 */
  max: number;
  defaultQuantity: number;
  isDefault: boolean;
}
export interface PreviewSet {
  key: string;
  name: string;
  isRequired: boolean;
  isMultiple: boolean;
  options: PreviewOption[];
}
export interface PreviewProduct {
  name: string;
  description: string;
  price: number;
  badges: BadgeRef[];
  groups: { key: string; title: string; sets: PreviewSet[] }[];
}
/** 고른 수 - 옵션 열쇠마다. 수량이 없는 옵션은 0 · 1 */
export type PreviewCounts = Record<string, number>;

/** 손님에게 보이는 것만 - 끈 묶음 · 끈 옵션 · 비활성 옵션 상품은 뺀다 */
const previewSetsOf = (sets: readonly OptionSetForm[]): PreviewSet[] =>
  sets
    .filter((s) => s.isActive && (s.name.trim() || s.options.some((o) => o.name.trim())))
    .map((s) => ({
      key: s.key,
      name: s.name.trim() || "(이름 없는 묶음)",
      isRequired: s.isRequired,
      isMultiple: s.isMultiple,
      options: s.options
        .filter((o) => o.isActive && !isRetired(o) && o.name.trim())
        .map((o) => ({ key: o.key, name: o.name.trim(), price: amountOf(o.price), max: Number(o.max) || 0, defaultQuantity: Number(o.defaultQuantity) || 0, isDefault: o.isDefault })),
    }));

export function previewOf(form: ProductForm, badges: readonly BadgeRef[]): PreviewProduct {
  const isSet = form.productType === "SET" && form.components.length > 0;
  const common = previewSetsOf(form.optionSets);
  const labels = componentLabels(form.components);
  return {
    name: form.name.trim() || "상품명",
    description: form.description.trim(),
    price: amountOf(form.price),
    badges: badges.filter((b) => b.isActive && form.badgeIds.includes(b.productBadgeId)),
    groups: [
      ...(common.length ? [{ key: COMMON, title: isSet ? "세트 공통" : "옵션", sets: common }] : []),
      ...(isSet ? form.components.map((c, i) => ({ key: c.key, title: labels[i], sets: previewSetsOf(c.optionSets) })) : []),
    ],
  };
}

/** 처음 고른 수 - 수량 옵션은 기본 수량(없으면 0), 나머지는 기본 선택이면 1 */
export const startCountOf = (o: PreviewOption) => (o.max ? Math.min(o.max, o.defaultQuantity) : o.isDefault ? 1 : 0);
/** 내릴 수 있는 가장 적은 수 - 기본 수량이 있으면 1 */
export const minCountOf = (o: PreviewOption) => (o.defaultQuantity ? 1 : 0);

/** 옵션 하나의 수를 바꾼다. 하나만 고르는 묶음이면 다른 옵션을 0 으로 비운다 */
export function changeCount(counts: PreviewCounts, set: PreviewSet, option: PreviewOption, count: number): PreviewCounts {
  const next = option.max ? Math.max(minCountOf(option), Math.min(option.max, count)) : count;
  const others = !set.isMultiple && next > 0 ? Object.fromEntries(set.options.map((o) => [o.key, 0])) : {};
  return { ...counts, ...others, [option.key]: next };
}

/**
 * 결제 금액 = 표준가격 + 고른 옵션의 추가 가격. 기본 수량이 있는 옵션은 기본 수량만큼이 가격에 들어 있어 넘긴 개수만큼만 더하고,
 * 기본 수량이 없으면 수량을 올려도 한 번만 더한다(2026-12-10 사용자 지정 - 데모와 같다).
 */
export function totalOf(product: Pick<PreviewProduct, "price" | "groups">, counts: PreviewCounts): number {
  return product.groups
    .flatMap((g) => g.sets.flatMap((s) => s.options))
    .reduce((sum, o) => {
      const n = counts[o.key] ?? startCountOf(o);
      if (!n) return sum;
      return sum + o.price * (o.max && o.defaultQuantity ? Math.max(0, n - o.defaultQuantity) : 1);
    }, product.price);
}
