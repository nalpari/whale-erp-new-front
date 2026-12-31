// 단위 상품 등록 · 수정 폼의 값 · 검사 · 저장 본문. 화면 조각과 갈라 시험한다 - node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { ProductChoices, ProductDetail, ProductOptionSet, ProductTaxType, ProductType, SaveProductInput } from "../../lib/products.ts";

export const NAME_MAX = 50;

/** 상품 리스트 복사본 기본 이름 - 「원본 복사본」을 50자에 맞춰 원본 쪽을 자른다. 이름 중복은 api 가 막지 않아(등록과 같다) 같은 이름의 복사본이 여럿 생길 수 있다 */
export const productListCopyName = (name: string) => {
  const suffix = " 복사본";
  let head = name.slice(0, NAME_MAX - suffix.length);
  // 자른 자리가 이모지 같은 서로게이트 쌍 가운데면 앞 반쪽도 뺀다 - 깨진 글자가 기본 이름에 들어가지 않게
  if (/[\uD800-\uDBFF]$/.test(head)) head = head.slice(0, -1);
  return head.trimEnd() + suffix;
};
/** 상품소개 글자 수 - 선택 입력이다(2026-12-16 사용자 지정) */
export const DESCRIPTION_MAX = 50;
export const TRANSLATED_NAME_MAX = 100;
export const OPTION_NAME_MAX = 30;
export const SET_NAME_MAX = 30;
export const BADGE_MAX = 3;
/** api 가 한 번에 받는 줄 수(product.dto.ts) */
export const COMPONENT_MAX = 30;
export const OPTION_SET_MAX = 30;
export const OPTION_MAX = 50;

type OptionChoice = ProductChoices["optionProducts"][number];
/** 옵션 칸이 가리키는 옵션 상품. 이름이 같으면 이 옵션이고, 아니면 새 옵션이다 */
export type OptionRef = Pick<OptionChoice, "optionProductId" | "name" | "extraPriceAmount">;

/** 묶음 안의 옵션 한 줄. 가격 · 수량은 칸의 글자 그대로 둔다 */
export interface OptionForm {
  key: string;
  name: string;
  /** null 이면 새 옵션 - 저장할 때 옵션 상품으로 등록된다 */
  optionProductId: number | null;
  /** 저장돼 있던 줄의 옵션 상품과 가격. 비활성이라 선택지에 없어도 이름을 되돌리면 다시 짝지어지고 가격도 돌아온다 */
  origin: (OptionRef & Pick<OptionForm, "price" | "isPriceFollowed">) | null;
  /** 비활성인 옵션 상품 - 이 줄이 그 옵션인 동안 주문 화면에 보이지 않는다(isRetired) */
  retiredId: number | null;
  price: string;
  /** 추가 가격을 따로 바꾸지 않았다 - 저장할 때 가격을 보내지 않아 옵션 상품의 기본 추가 가격을 계속 따른다(PL-45) */
  isPriceFollowed: boolean;
  /** 이 화면에서 추가 가격을 직접 쳤다 - 이름을 바꿔 치는 동안 지킨다(renameOption) */
  isPriceTyped: boolean;
  max: string;
  defaultQuantity: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface OptionSetForm {
  key: string;
  productOptionSetId?: number;
  name: string;
  isRequired: boolean;
  isMultiple: boolean;
  isActive: boolean;
  options: OptionForm[];
}

/** 세트에 넣은 단일 상품 한 줄과 그 옵션 묶음 */
export interface ComponentForm {
  key: string;
  productComponentId?: number;
  productId: number;
  productCode: string;
  name: string;
  isActive: boolean;
  optionSets: OptionSetForm[];
  /** 이 상품의 옵션 묶음을 가져올지 아직 답하지 않았다 - 받는 중(loading)이거나 물어볼 묶음. 답해야 저장한다 - 옵션이 말없이 빠지지 않게 */
  ask?: "loading" | ProductOptionSet[];
}

export type BadgeRef = ProductDetail["badges"][number];
export interface StoreRef {
  storeId: number;
  name: string;
  storeCode: string;
}

export interface ProductForm {
  productType: ProductType;
  name: string;
  nameEn: string;
  nameJa: string;
  nameZhHans: string;
  nameZhHant: string;
  description: string;
  taxType: ProductTaxType;
  price: string;
  categoryIds: number[];
  badgeIds: number[];
  isAllStores: boolean;
  /** 고른 점포 - 폐점한 점포는 조회만 되어 넣지 않는다 */
  stores: StoreRef[];
  /** 단일 상품의 옵션, 세트 상품이면 「세트 공통」 */
  optionSets: OptionSetForm[];
  components: ComponentForm[];
}

let sequence = 0;
/** 화면 안에서 새로 만든 줄의 열쇠. 저장된 줄은 받은 ID 로 짓는다 - 서버와 브라우저가 같은 값을 그려야 한다 */
export const newKey = () => `row-${++sequence}`;

// ---------- 숫자 칸 ----------
export const digitsOf = (value: string) => value.replace(/\D/g, "");
/** 금액 칸 - 최대 9자리(999,999,999)에 쉼표를 단다. 비면 빈 글자 */
export function formatPrice(value: string): string {
  const digits = digitsOf(value).slice(0, 9);
  return digits ? Number(digits).toLocaleString("ko-KR") : "";
}
export const amountOf = (value: string) => Number(digitsOf(value) || 0);
/** 수량 칸 - 1~99. 0 은 비운 것으로 본다 */
export function formatQuantity(value: string): string {
  const n = Number(digitsOf(value).slice(0, 2) || 0);
  return n ? String(n) : "";
}

// ---------- 옵션 ----------
/** 옵션 이름 비교 - 공백 · 대소문자를 뺀다(api 의 같은 이름 판정과 같은 규칙) */
export const nameKey = (name: string) => name.replace(/\s+/g, "").toLowerCase();

export const emptyOption = (): OptionForm => ({
  key: newKey(),
  name: "",
  optionProductId: null,
  origin: null,
  retiredId: null,
  price: "",
  isPriceFollowed: true,
  isPriceTyped: false,
  max: "",
  defaultQuantity: "",
  isDefault: false,
  isActive: true,
});
export const emptySet = (): OptionSetForm => ({ key: newKey(), name: "", isRequired: false, isMultiple: false, isActive: true, options: [emptyOption()] });

/** 지금 이 줄이 비활성 옵션 상품인가 */
export const isRetired = (o: OptionForm) => o.retiredId !== null && o.retiredId === o.optionProductId;

/** 0원은 빈 칸으로 - 추가 금액이 없으면 비워 둔다 */
const priceText = (amount: number) => (amount ? amount.toLocaleString("ko-KR") : "");

/** 옵션 상품을 고른 줄 - 다른 옵션으로 바뀔 때만 그 옵션의 기본 추가 가격을 채운다. 저장돼 있던 옵션으로 돌아오면 저장된 가격이다 */
export function pickOption(row: OptionForm, choice: OptionRef): OptionForm {
  const next = { ...row, name: choice.name, optionProductId: choice.optionProductId };
  if (choice.optionProductId === row.optionProductId) return next;
  next.isPriceTyped = false;
  if (choice.optionProductId === row.origin?.optionProductId) return { ...next, price: row.origin.price, isPriceFollowed: row.origin.isPriceFollowed };
  return { ...next, price: priceText(choice.extraPriceAmount), isPriceFollowed: true };
}

/**
 * 이름을 직접 친 줄 - 같은 이름의 옵션이 있으면 그 옵션(pickOption), 없으면 새 옵션. 새 옵션이 되면 채워졌던 가격을 비운다.
 * 이 화면에서 직접 친 가격은 지킨다 - 「샷 추가」를 치다 「샷」을 지나는 사이 사라지면 모르고 0원으로 저장한다.
 */
export function renameOption(row: OptionForm, name: string, choices: readonly OptionRef[]): OptionForm {
  const key = nameKey(name);
  const known = key ? [...(row.origin ? [row.origin] : []), ...choices].find((c) => nameKey(c.name) === key) : undefined;
  if ((known?.optionProductId ?? null) === row.optionProductId) return { ...row, name };
  if (row.isPriceTyped) return { ...row, name, optionProductId: known?.optionProductId ?? null };
  return known ? { ...pickOption(row, known), name } : { ...row, name, optionProductId: null, price: "", isPriceFollowed: true };
}

/** 추가 가격을 직접 바꾼 줄 - 저장할 때 가격을 보낸다(새로 친 값이 기본 추가 가격과 같으면 api 가 따르는 줄로 저장한다) */
export const changePrice = (row: OptionForm, value: string): OptionForm => ({ ...row, price: formatPrice(value), isPriceFollowed: false, isPriceTyped: !!formatPrice(value) });

/**
 * 최대 수량에 맞춘 줄 - 비었으면 기본 수량도 비우고, 줄었으면 기본 수량도 그만큼 줄인다.
 * 칸을 떠날 때와 저장할 때 부른다 - 치는 도중에 맞추면 10 을 12 로 고치다 「1」을 지나며 기본 수량(가격에 포함되는 개수)이 줄어든다.
 */
export function settleMax(row: OptionForm): OptionForm {
  const kept = Math.min(Number(row.defaultQuantity || 0), Number(row.max || 0));
  return { ...row, defaultQuantity: kept ? String(kept) : "" };
}

/** 기본 선택은 묶음마다 하나 - 켜면 다른 줄을 끄고, 꺼지는 줄은 기본 수량도 비운다 */
export const changeDefault = (options: readonly OptionForm[], key: string, isDefault: boolean): OptionForm[] =>
  options.map((o) => {
    const on = o.key === key ? isDefault : !isDefault && o.isDefault;
    return on ? { ...o, isDefault: true } : { ...o, isDefault: false, defaultQuantity: "" };
  });

/** 묶음의 한 줄에 기본 수량을 넣는다 - 최대 수량까지만, 넣으면 그 줄이 기본 선택이 된다 */
export function changeDefaultQuantity(options: readonly OptionForm[], key: string, value: string): OptionForm[] {
  const max = Number(options.find((o) => o.key === key)?.max || 0);
  const quantity = Math.min(Number(formatQuantity(value) || 0), max);
  const next = options.map((o) => (o.key === key ? { ...o, defaultQuantity: quantity ? String(quantity) : "" } : o));
  return quantity ? changeDefault(next, key, true) : next;
}

/** 아무것도 쓰지 않은 줄 - 저장할 때 뺀다. 저장돼 있던 줄의 이름만 지웠거나 기본 선택을 켰으면 빈 줄이 아니다 - 말없이 사라지지 않게 이름을 묻는다 */
export const isBlank = (o: OptionForm) => !o.origin && !o.name.trim() && !o.price && !o.max && !o.isDefault;

/** 즐겨찾기가 채울 빈 줄 - 기본 선택만 켠 줄도 채운다. 없으면 -1 */
const blankIndexOf = (options: readonly OptionForm[]) => options.findIndex((o) => isBlank({ ...o, isDefault: false }));
/** 즐겨찾기를 더 넣을 수 있는가 - 옵션이 다 찼어도 빈 줄이 있으면 그 줄에 들어간다 */
export const canAddFavorite = (options: readonly OptionForm[]) => options.length < OPTION_MAX || blankIndexOf(options) >= 0;

/** 즐겨찾기 옵션을 묶음에 넣는다 - 빈 줄이 있으면 그 줄에, 없으면 맨 뒤에 */
export function addFavorite(options: readonly OptionForm[], choice: OptionRef): OptionForm[] {
  const blank = blankIndexOf(options);
  if (blank < 0) return [...options, pickOption(emptyOption(), choice)];
  return options.map((o, i) => (i === blank ? pickOption(o, choice) : o));
}

/** 상세의 옵션 묶음 → 폼. copy 면 새 묶음으로 쓴다([가져오기]) - ID 를 떼고, 새로 넣을 수 없는 비활성 옵션 상품은 뺀다 */
export function setsOf(sets: readonly ProductOptionSet[], copy = false): OptionSetForm[] {
  return sets.map((s) => ({
    key: copy ? newKey() : `set-${s.productOptionSetId}`,
    ...(copy ? {} : { productOptionSetId: s.productOptionSetId }),
    name: s.name,
    isRequired: s.isRequired,
    isMultiple: s.isMultiple,
    isActive: s.isActive,
    options: s.options
      .filter((o) => !copy || o.isOptionProductActive)
      .map((o) => ({
        key: copy ? newKey() : `option-${o.productOptionId}`,
        name: o.name,
        optionProductId: o.optionProductId,
        origin: { optionProductId: o.optionProductId, name: o.name, extraPriceAmount: o.baseExtraPriceAmount, price: priceText(o.extraPriceAmount), isPriceFollowed: !o.isPriceOverridden },
        retiredId: o.isOptionProductActive ? null : o.optionProductId,
        price: priceText(o.extraPriceAmount),
        isPriceFollowed: !o.isPriceOverridden,
        isPriceTyped: false,
        max: o.maxQuantity?.toString() ?? "",
        defaultQuantity: o.defaultQuantity?.toString() ?? "",
        isDefault: o.isDefault,
        isActive: o.isActive,
      })),
  }));
}
/** 가져올 때 빠지는 비활성 옵션 상품 수 */
export const retiredCountOf = (sets: readonly ProductOptionSet[]) => sets.reduce((n, s) => n + s.options.filter((o) => !o.isOptionProductActive).length, 0);

// ---------- 새 탭에서 바꾼 옵션 상품 ----------
/**
 * 새로 받은 선택지에 맞춘 묶음 - 폼을 쓰는 사이 옵션 상품 관리에서 바꾼 것을 줄에 옮긴다. 가격을 보내지 않는 줄은 api 가 저장하는 때의 기본 추가
 * 가격을 쓰므로, 맞추지 않으면 화면과 다른 가격이 저장된다. 새로 친 이름이 그 사이 등록됐으면 그 옵션으로 잇고, 직접 친 가격은 지킨다.
 * 선택지는 활성 옵션 전부라, 고른 옵션이 거기 없으면 그 사이 비활성이 된 것이다.
 */
const syncSets = (sets: readonly OptionSetForm[], choices: readonly OptionRef[]): OptionSetForm[] =>
  sets.map((s) => ({
    ...s,
    options: s.options.map((row) => {
      const originChoice = choices.find((c) => c.optionProductId === row.origin?.optionProductId);
      const origin = row.origin && originChoice ? { ...row.origin, ...originChoice, price: row.origin.isPriceFollowed ? priceText(originChoice.extraPriceAmount) : row.origin.price } : row.origin;
      const retiredId = [row.optionProductId, row.origin?.optionProductId ?? null].find((id) => id !== null && !choices.some((c) => c.optionProductId === id)) ?? null;
      const next = { ...row, origin, retiredId };
      const key = nameKey(row.name);
      const choice = choices.find((c) => (row.optionProductId === null ? !!key && nameKey(c.name) === key : c.optionProductId === row.optionProductId));
      if (!choice) return next;
      return { ...next, name: choice.name, optionProductId: choice.optionProductId, price: row.isPriceFollowed ? priceText(choice.extraPriceAmount) : row.price };
    }),
  }));
/** 아직 「가져올까요?」에 답하지 않은 묶음도 새 선택지에 맞춘다 - 나중에 가져올 때 옛 가격 · 옛 상태가 들어오지 않게 */
const syncAsked = (sets: readonly ProductOptionSet[], choices: readonly OptionRef[]): ProductOptionSet[] =>
  sets.map((s) => ({
    ...s,
    options: s.options.map((o) => {
      const choice = choices.find((c) => c.optionProductId === o.optionProductId);
      if (!choice) return { ...o, isOptionProductActive: false };
      return { ...o, isOptionProductActive: true, name: choice.name, baseExtraPriceAmount: choice.extraPriceAmount, extraPriceAmount: o.isPriceOverridden ? o.extraPriceAmount : choice.extraPriceAmount };
    }),
  }));
export const syncOptions = (form: ProductForm, choices: readonly OptionRef[]): ProductForm => ({
  ...form,
  optionSets: syncSets(form.optionSets, choices),
  components: form.components.map((c) => ({ ...c, optionSets: syncSets(c.optionSets, choices), ...(Array.isArray(c.ask) ? { ask: syncAsked(c.ask, choices) } : {}) })),
});

// ---------- 세트 구성 ----------
/** 연결 상품 이름 - 같은 상품이 여럿이면 「아메리카노 1 · 아메리카노 2」 */
export function componentLabels(components: readonly { productId: number; name: string }[]): string[] {
  const total = new Map<number, number>();
  for (const c of components) total.set(c.productId, (total.get(c.productId) ?? 0) + 1);
  const seen = new Map<number, number>();
  return components.map((c) => {
    const n = (seen.get(c.productId) ?? 0) + 1;
    seen.set(c.productId, n);
    return (total.get(c.productId) ?? 0) > 1 ? `${c.name} ${n}` : c.name;
  });
}

// ---------- 폼 ----------
export const CLOSED = "CLOSED";
/** 저장된 점포가 모두 폐점했는가 - 이때만 점포를 고르지 않고 저장할 수 있다(api resolveStores). 영업 점포를 빼서 폐점 점포만 남기는 것은 400 이다 */
export const isClosedOnly = (stores: readonly { storeStatusCode: string }[]) => stores.length > 0 && stores.every((s) => s.storeStatusCode === CLOSED);

export const emptyForm = (): ProductForm => ({
  productType: "SINGLE",
  name: "",
  nameEn: "",
  nameJa: "",
  nameZhHans: "",
  nameZhHant: "",
  description: "",
  taxType: "TAXABLE",
  price: "",
  categoryIds: [],
  badgeIds: [],
  isAllStores: true,
  stores: [],
  optionSets: [],
  components: [],
});

export const formOf = (d: ProductDetail): ProductForm => ({
  productType: d.productType,
  name: d.name,
  nameEn: d.nameEn ?? "",
  nameJa: d.nameJa ?? "",
  nameZhHans: d.nameZhHans ?? "",
  nameZhHant: d.nameZhHant ?? "",
  description: d.description ?? "",
  taxType: d.taxType,
  price: d.standardPriceAmount.toLocaleString("ko-KR"),
  categoryIds: d.categories.map((c) => c.categoryId),
  badgeIds: d.badges.map((b) => b.productBadgeId),
  isAllStores: d.isAllStores,
  stores: d.stores.filter((s) => s.storeStatusCode !== CLOSED),
  optionSets: setsOf(d.optionSets),
  components: d.components.map((c) => ({
    key: `component-${c.productComponentId}`,
    productComponentId: c.productComponentId,
    productId: c.componentProductId,
    productCode: c.productCode,
    name: c.name,
    isActive: c.isActive,
    optionSets: setsOf(c.optionSets),
  })),
});

/** 검사에 걸린 칸 → 문구. 묶음 이름은 set:열쇠, 옵션 이름은 option:열쇠, 옵션을 가져올지 답하지 않은 연결 상품은 ask:열쇠 */
export type ProductErrors = Record<string, string>;

/** 옵션 묶음이 있는 자리 - 「세트 공통」(COMMON)이나 연결 상품 줄의 열쇠 */
export const COMMON = "common";
export const bundlesOf = (form: ProductForm): { key: string; sets: OptionSetForm[] }[] => [
  { key: COMMON, sets: form.optionSets },
  ...(form.productType === "SET" ? form.components.map((c) => ({ key: c.key, sets: c.optionSets })) : []),
];

/** 한 묶음의 옵션 이름 검사. 중복은 뒤쪽 줄에 붙는다 */
function optionProblemsOf(options: readonly OptionForm[]): ProductErrors {
  const errors: ProductErrors = {};
  const seen = new Set<string>();
  for (const option of options) {
    if (isBlank(option)) continue;
    const key = nameKey(option.name);
    if (!key) errors[`option:${option.key}`] = "옵션 이름을 입력해 주세요.";
    else if (seen.has(key)) errors[`option:${option.key}`] = "같은 옵션이 이 묶음에 이미 있습니다.";
    seen.add(key);
  }
  return errors;
}

/** 옵션을 바꿔 풀린 줄의 오류 열쇠 - 중복은 다른 줄을 고치거나 빼도 풀린다 */
export function solvedOptions(before: readonly OptionForm[], after: readonly OptionForm[]): string[] {
  const left = optionProblemsOf(after);
  return before.map((o) => `option:${o.key}`).filter((field) => !left[field]);
}

/** 화면 순서대로 걸린 칸. canEmptyStores 는 점포를 고르지 않아도 되는가(isClosedOnly) */
export function problemsOf(form: ProductForm, { canEmptyStores = false } = {}): ProductErrors {
  const errors: ProductErrors = {};
  if (!form.name.trim()) errors.name = "상품명을 입력해 주세요.";
  if (!form.price) errors.price = "표준가격을 입력해 주세요.";
  if (form.description.trim().length > DESCRIPTION_MAX) errors.description = `상품소개는 ${DESCRIPTION_MAX}자까지 입력할 수 있습니다.`;
  if (form.productType === "SET" && !form.components.length) errors.components = "세트에 넣을 상품을 1개 이상 골라 주세요.";
  if (form.productType === "SET")
    for (const { key, ask } of form.components) if (ask) errors[`ask:${key}`] = ask === "loading" ? "옵션을 불러오는 중입니다. 잠시 뒤 다시 저장해 주세요." : "옵션을 가져올지 골라 주세요.";
  for (const { sets } of bundlesOf(form))
    for (const set of sets) {
      if (!set.name.trim()) errors[`set:${set.key}`] = "옵션 묶음 이름을 입력해 주세요.";
      // 고를 것이 없는 필수 묶음은 주문을 막는다(PL-12)
      if (set.isRequired && set.options.every(isBlank)) errors[`options:${set.key}`] = "필수 묶음에는 옵션을 1개 이상 넣어 주세요.";
      Object.assign(errors, optionProblemsOf(set.options));
    }
  if (!form.isAllStores && !form.stores.length && !canEmptyStores) errors.stores = "대상 점포를 골라 주세요.";
  return errors;
}

/** 걸린 옵션 칸이 있는 자리(탭) - 그 탭을 열어야 칸이 보인다 */
export const bundleOfError = (form: ProductForm, field: string): string | null =>
  bundlesOf(form).find(({ sets }) => sets.some((s) => field === `set:${s.key}` || field === `options:${s.key}` || s.options.some((o) => field === `option:${o.key}`)))?.key ?? null;

const optionBodiesOf = (set: OptionSetForm): SaveProductInput["optionSets"][number]["options"] =>
  set.options
    .filter((o) => !isBlank(o))
    .map(settleMax)
    .map((o) => ({
      ...(o.optionProductId === null ? { newOptionName: o.name.trim() } : { optionProductId: o.optionProductId }),
      // 빼면 api 가 저장하는 때의 기본 추가 가격을 쓴다. 이미 따로 바꿔 저장된 가격은 지금 기본 가격과 같아도 보낸다 - 빼면 바꾼 표시가 풀린다.
      // 새 옵션은 비우면 0 이다(PL-44) - 빼면 같은 이름을 먼저 등록한 다른 묶음의 가격이 들어간다
      ...(o.isPriceFollowed && o.optionProductId !== null ? {} : { extraPriceAmount: amountOf(o.price) }),
      maxQuantity: Number(o.max) || null,
      defaultQuantity: Number(o.defaultQuantity) || null,
      isDefault: o.isDefault,
      isActive: o.isActive,
    }));

const setBodiesOf = (sets: readonly OptionSetForm[]): SaveProductInput["optionSets"] =>
  sets.map((s) => ({
    ...(s.productOptionSetId === undefined ? {} : { productOptionSetId: s.productOptionSetId }),
    name: s.name.trim(),
    isRequired: s.isRequired,
    isMultiple: s.isMultiple,
    isActive: s.isActive,
    options: optionBodiesOf(s),
  }));

/** 저장 본문 - 화면 전체. 배열 순서가 노출 순서다 */
export const bodyOf = (form: ProductForm): SaveProductInput => ({
  productType: form.productType,
  name: form.name.trim(),
  nameEn: form.nameEn.trim() || null,
  nameJa: form.nameJa.trim() || null,
  nameZhHans: form.nameZhHans.trim() || null,
  nameZhHant: form.nameZhHant.trim() || null,
  description: form.description.trim() || null,
  taxType: form.taxType,
  standardPriceAmount: amountOf(form.price),
  categoryIds: form.categoryIds,
  badgeIds: form.badgeIds,
  isAllStores: form.isAllStores,
  storeIds: form.isAllStores ? [] : form.stores.map((s) => s.storeId),
  components:
    form.productType === "SET"
      ? form.components.map((c) => ({
          ...(c.productComponentId === undefined ? {} : { productComponentId: c.productComponentId }),
          componentProductId: c.productId,
          optionSets: setBodiesOf(c.optionSets),
        }))
      : [],
  optionSets: setBodiesOf(form.optionSets),
});

// ---------- 카테고리 ----------
/** 고를 수 있는 분류 - 쓰는 것만. 2단계가 하나라도 있는 1단계는 2단계를 골라야 한다 */
export interface CategoryOption {
  categoryId: number;
  name: string;
  /** 바로 고를 수 있는가(2단계가 없다) */
  isLeaf: boolean;
  children: { categoryId: number; name: string }[];
}
export const categoryOptionsOf = (categories: ProductChoices["categories"]): CategoryOption[] =>
  categories
    .filter((c) => c.isActive)
    .map((c) => ({ categoryId: c.categoryId, name: c.name, isLeaf: !c.children.length, children: c.children.filter((x) => x.isActive) }));

/** 분류 이름 - 「커피 › 에스프레소」 */
export const categoryLabel = (c: { parentName: string; childName: string | null }) => (c.childName ? `${c.parentName} › ${c.childName}` : c.parentName);

/** 분류마다 이름(「커피 › 에스프레소」) - 새 탭에서 지워도 넣어 둔 꼬리표의 이름을 잃지 않게 한 번 받은 것을 남긴다 */
export const categoryNamesOf = (categories: ProductChoices["categories"]): Record<number, string> =>
  Object.fromEntries(categories.flatMap((c) => [[c.categoryId, c.name], ...c.children.map((x) => [x.categoryId, categoryLabel({ parentName: c.name, childName: x.name })])]));

export const CATEGORY_GONE = "고른 카테고리가 지워졌거나 미사용으로 바뀌었습니다. 다시 선택해 주세요.";

/** 1 · 2단계 칸에서 고르던 분류. 새 탭에서 지우거나 미사용으로 바꿔 선택지에 없으면 isGone - 칸은 비어 보여 사용자는 고른 줄 모른다 */
export function pickedCategoryOf(options: CategoryOption[], picking: { parent: string; child: string }): { categoryId: number | null; isGone: boolean } {
  if (!picking.parent) return { categoryId: null, isGone: false };
  const parent = options.find((c) => String(c.categoryId) === picking.parent);
  if (!parent) return { categoryId: null, isGone: true };
  if (parent.isLeaf) return { categoryId: parent.categoryId, isGone: false };
  if (!picking.child) return { categoryId: null, isGone: false };
  const child = parent.children.find((c) => String(c.categoryId) === picking.child);
  return { categoryId: child?.categoryId ?? null, isGone: !child };
}

/** 넣은 분류의 지금 상태 - 지워짐 · 미사용(자신이나 상위) · 그 사이 2단계가 생긴 1단계(2단계를 골라야 한다) */
export function categoryStateOf(categories: ProductChoices["categories"], id: number): "ok" | "deleted" | "unused" | "needsChild" {
  for (const c of categories) {
    if (c.categoryId === id) return c.children.length ? "needsChild" : c.isActive ? "ok" : "unused";
    const child = c.children.find((x) => x.categoryId === id);
    if (child) return child.isActive && c.isActive ? "ok" : "unused";
  }
  return "deleted";
}

/** 저장하면 api 가 거절할 분류. 지워진 것은 늘, 미사용 · 2단계가 생긴 것은 새로 넣은 것만 - 저장돼 있던 미사용 분류는 그대로 둘 수 있다 */
export const blockedCategoryIds = (categories: ProductChoices["categories"], ids: number[], savedIds: number[]) =>
  ids.filter((id) => {
    const state = categoryStateOf(categories, id);
    return state === "deleted" || (state !== "ok" && !savedIds.includes(id));
  });

/** 카테고리 정보 관리에서 바뀐 이 상품의 배정(before → after)을 폼에 합친다 - 폼에서 넣고 뺀 것은 그대로 둔다 */
export function mergeCategoryIds(ids: number[], before: number[], after: number[]): number[] {
  const dropped = before.filter((id) => !after.includes(id));
  const added = after.filter((id) => !before.includes(id) && !ids.includes(id));
  return [...ids.filter((id) => !dropped.includes(id)), ...added];
}

// ---------- 이미지 저장 실패 ----------
/**
 * 두 상세에서 이 폼이 저장하는 값이 카테고리 말고 같은가. 옵션 상품의 가격을 바꾸거나 카테고리 정보 관리에서 이 상품의 배정을 바꾸면 api 가 상품의
 * updatedAt 도 올려 혼자 쓰는데도 저장이 409 로 막힌다 - 같을 때만 새 updatedAt 으로 저장하고, 바뀐 배정은 폼에 합친다(mergeCategoryIds).
 * 그 밖의 값이 다르면 다른 관리자가 고친 것이라 409 로 둔다. 뱃지 · 옵션의 이름처럼 다른 화면의 값은 보지 않는다.
 */
export function isSameToSave(a: ProductDetail, b: ProductDetail): boolean {
  const saved = (d: ProductDetail) => JSON.stringify([bodyOf(formOf({ ...d, categories: [] })), d.image?.productImageFileId]);
  return saved(a) === saved(b);
}

/**
 * 상품은 저장했는데 목록 이미지만 실패했을 때 상세에 띄울 문구. 주소에는 한 일(put 올리기 · delete 빼기)과 HTTP 상태(모르면 error)만 싣는다 - put-503.
 * 503 은 이미지 저장소 장애와 저장이 몰린 것 둘 다라 원인을 말하지 않는다.
 */
export function imageFailureText(code: string | string[] | undefined): string | null {
  const [, work, status] = (typeof code === "string" && /^(put|delete)-(\d{3}|error)$/.exec(code)) || [];
  if (!work) return null;
  if (work === "delete")
    return status === "409"
      ? "그 사이 다른 관리자가 이 상품을 고쳐 목록 이미지는 빼지 않았습니다. 지금 이미지를 확인한 뒤 수정에서 다시 빼 주세요."
      : status === "error"
      ? "목록 이미지를 뺀 결과를 확인하지 못했습니다. 상품은 저장되었으니, 이 화면에 이미지가 남아 있으면 수정에서 다시 빼 주세요."
      : "목록 이미지를 빼지 못했습니다. 상품은 저장되었으니 잠시 뒤 수정에서 다시 빼 주세요.";
  if (status === "409") return "그 사이 다른 관리자가 이 상품을 고쳐 목록 이미지는 저장하지 않았습니다. 지금 이미지를 확인한 뒤 바꾸려면 수정에서 다시 올려 주세요.";
  if (status === "error") return "목록 이미지 저장 결과를 확인하지 못했습니다. 상품은 저장되었으니, 이 화면의 이미지가 방금 올린 것과 다르면 수정에서 이미지만 다시 올려 주세요.";
  if (status === "400") return "목록 이미지 파일을 받을 수 없었습니다(깨진 파일 · 형식 · 크기). 상품은 저장되었으니 수정에서 다른 파일로 올려 주세요.";
  return "목록 이미지를 저장하지 못했습니다. 상품은 저장되었으니 잠시 뒤 수정에서 이미지만 다시 올려 주세요.";
}
