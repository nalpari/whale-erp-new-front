// 단위 상품 등록 · 수정 폼의 값 · 검사 · 저장 본문. 화면 조각과 갈라 시험한다 - node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { ProductChoices, ProductDetail, ProductOptionSet, ProductTaxType, ProductType, SaveProductInput } from "../../lib/products.ts";

export const NAME_MAX = 50;
/** 상품소개 글자 수 - 2026-12-16 사용자 지정(api 검사 · DB 제약은 아직 200자) */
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
  /** 저장돼 있던 옵션 상품이 비활성이다 - 그 옵션인 동안 주문 화면에 보이지 않는다 */
  isOriginRetired: boolean;
  price: string;
  /** 추가 가격을 따로 바꾸지 않았다 - 저장할 때 가격을 보내지 않아 옵션 상품의 기본 추가 가격을 계속 따른다(PL-45) */
  isPriceFollowed: boolean;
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
}

export interface BadgeRef {
  productBadgeId: number;
  name: string;
  color: string;
  isActive: boolean;
}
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
  isOriginRetired: false,
  price: "",
  isPriceFollowed: true,
  max: "",
  defaultQuantity: "",
  isDefault: false,
  isActive: true,
});
export const emptySet = (): OptionSetForm => ({ key: newKey(), name: "", isRequired: false, isMultiple: false, isActive: true, options: [emptyOption()] });

/** 지금 이 줄이 비활성 옵션 상품인가 */
export const isRetired = (o: OptionForm) => o.isOriginRetired && o.optionProductId === o.origin?.optionProductId;

/** 0원은 빈 칸으로 - 추가 금액이 없으면 비워 둔다 */
const priceText = (amount: number) => (amount ? amount.toLocaleString("ko-KR") : "");

/** 옵션 상품을 고른 줄 - 그 옵션의 기본 추가 가격을 채운다 */
export const pickOption = (row: OptionForm, choice: OptionRef): OptionForm => ({
  ...row,
  name: choice.name,
  optionProductId: choice.optionProductId,
  price: priceText(choice.extraPriceAmount),
  isPriceFollowed: true,
});

/** 이름을 직접 친 줄 - 같은 이름의 옵션이 있으면 그 옵션, 없으면 새 옵션. 다른 옵션으로 바뀔 때만 가격을 다시 채운다(새 옵션이면 비우고, 저장돼 있던 옵션으로 돌아오면 저장된 가격) */
export function renameOption(row: OptionForm, name: string, choices: readonly OptionRef[]): OptionForm {
  const key = nameKey(name);
  const known = key ? [...(row.origin ? [row.origin] : []), ...choices].find((c) => nameKey(c.name) === key) : undefined;
  if ((known?.optionProductId ?? null) === row.optionProductId) return { ...row, name };
  if (!known) return { ...row, name, optionProductId: null, price: "", isPriceFollowed: true };
  const picked = { ...pickOption(row, known), name };
  return row.origin && known === row.origin ? { ...picked, price: row.origin.price, isPriceFollowed: row.origin.isPriceFollowed } : picked;
}

/** 추가 가격을 직접 바꾼 줄 - 이제 기본 추가 가격을 따르지 않는다 */
export const changePrice = (row: OptionForm, value: string): OptionForm => ({ ...row, price: formatPrice(value), isPriceFollowed: false });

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

/** 아무것도 쓰지 않은 줄 - 저장할 때 뺀다. 저장돼 있던 줄은 이름만 지워도 빈 줄이 아니다(지우려면 [×]) - 말없이 사라지지 않게 이름을 묻는다 */
export const isBlank = (o: OptionForm) => !o.origin && !o.name.trim() && !o.price && !o.max;

/** 즐겨찾기 옵션을 묶음에 넣는다 - 빈 줄이 있으면 그 줄에, 없으면 맨 뒤에 */
export function addFavorite(options: readonly OptionForm[], choice: OptionRef): OptionForm[] {
  const blank = options.findIndex(isBlank);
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
        isOriginRetired: !o.isOptionProductActive,
        price: priceText(o.extraPriceAmount),
        isPriceFollowed: !o.isPriceOverridden,
        max: o.maxQuantity?.toString() ?? "",
        defaultQuantity: o.defaultQuantity?.toString() ?? "",
        isDefault: o.isDefault,
        isActive: o.isActive,
      })),
  }));
}
/** 가져올 때 빠지는 비활성 옵션 상품 수 */
export const retiredCountOf = (sets: readonly ProductOptionSet[]) => sets.reduce((n, s) => n + s.options.filter((o) => !o.isOptionProductActive).length, 0);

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
  description: d.description,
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

/** 검사에 걸린 칸 → 문구. 묶음 이름은 set:열쇠, 옵션 이름은 option:열쇠 */
export type ProductErrors = Record<string, string>;

/** 옵션 묶음이 있는 자리 - 「세트 공통」(COMMON)이나 연결 상품 줄의 열쇠 */
export const COMMON = "common";
export const bundlesOf = (form: ProductForm): { key: string; sets: OptionSetForm[] }[] => [
  { key: COMMON, sets: form.optionSets },
  ...(form.productType === "SET" ? form.components.map((c) => ({ key: c.key, sets: c.optionSets })) : []),
];

/** 화면 순서대로 걸린 칸. canEmptyStores 는 점포를 고르지 않아도 되는가(isClosedOnly) */
export function problemsOf(form: ProductForm, { canEmptyStores = false } = {}): ProductErrors {
  const errors: ProductErrors = {};
  if (!form.name.trim()) errors.name = "상품명을 입력해 주세요.";
  if (!form.price) errors.price = "표준가격을 입력해 주세요.";
  if (!form.description.trim()) errors.description = "상품소개를 입력해 주세요.";
  // 저장된 상품소개가 50자를 넘을 수 있다(api 는 200자까지 받는다) - 칸의 maxLength 는 이미 든 글자를 자르지 않는다
  else if (form.description.trim().length > DESCRIPTION_MAX) errors.description = `상품소개는 ${DESCRIPTION_MAX}자까지 입력할 수 있습니다.`;
  if (form.productType === "SET" && !form.components.length) errors.components = "세트에 넣을 상품을 1개 이상 골라 주세요.";
  for (const { sets } of bundlesOf(form))
    for (const set of sets) {
      if (!set.name.trim()) errors[`set:${set.key}`] = "옵션 묶음 이름을 입력해 주세요.";
      const seen = new Set<string>();
      for (const option of set.options) {
        if (isBlank(option)) continue;
        const key = nameKey(option.name);
        if (!key) errors[`option:${option.key}`] = "옵션 이름을 입력해 주세요.";
        else if (seen.has(key)) errors[`option:${option.key}`] = "같은 옵션이 이 묶음에 이미 있습니다.";
        seen.add(key);
      }
    }
  if (!form.isAllStores && !form.stores.length && !canEmptyStores) errors.stores = "대상 점포를 골라 주세요.";
  return errors;
}

/** 걸린 옵션 칸이 있는 자리(탭) - 그 탭을 열어야 칸이 보인다 */
export const bundleOfError = (form: ProductForm, field: string): string | null =>
  bundlesOf(form).find(({ sets }) => sets.some((s) => field === `set:${s.key}` || s.options.some((o) => field === `option:${o.key}`)))?.key ?? null;

const optionBodiesOf = (set: OptionSetForm): SaveProductInput["optionSets"][number]["options"] =>
  set.options
    .filter((o) => !isBlank(o))
    .map(settleMax)
    .map((o) => ({
      ...(o.optionProductId === null ? { newOptionName: o.name.trim() } : { optionProductId: o.optionProductId }),
      // 빼면 api 가 저장하는 때의 기본 추가 가격을 쓴다. 따로 바꾼 가격은 기본 가격과 같아도 보낸다 - 빼면 바꾼 표시가 풀린다
      ...(o.isPriceFollowed || (o.optionProductId === null && !o.price) ? {} : { extraPriceAmount: amountOf(o.price) }),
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
  description: form.description.trim(),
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

// ---------- 이미지 저장 실패 ----------
/** 상품은 저장했는데 목록 이미지만 실패했을 때 상세에 띄울 문구. 주소에는 HTTP 상태(모르면 error)만 싣는다 */
export function imageFailureText(status: string | string[] | undefined): string | null {
  if (typeof status !== "string" || !status) return null;
  if (status === "503") return "이미지 저장소를 지금 쓸 수 없어 목록 이미지를 저장하지 못했습니다. 상품은 저장되었으니 잠시 뒤 수정에서 이미지만 다시 올려 주세요.";
  if (status === "400") return "목록 이미지 파일을 받을 수 없었습니다(형식 · 크기). 상품은 저장되었으니 수정에서 다른 파일로 올려 주세요.";
  if (status === "error") return "목록 이미지 저장 결과를 확인하지 못했습니다. 상품은 저장되었으니, 이 화면에 이미지가 없으면 수정에서 이미지만 다시 올려 주세요.";
  return "목록 이미지를 저장하지 못했습니다. 상품은 저장되었으니 수정에서 이미지만 다시 올려 주세요.";
}
