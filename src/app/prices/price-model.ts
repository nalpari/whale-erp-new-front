// 가격 표의 계산 - 기준가 · 대비 % · 일괄 적용 · 저장할 항목. api 가 계산하지 않는 것만 여기서 한다(요청서 「화면에서 계산할 것」).
// node --test 가 직접 읽으므로 next/* · 경로 별칭을 import 하지 않는다.

/**
 * 부가서비스 코드 - api enum SalesService 의 값. 열 · 순서 · 이름은 GET /enums/SalesService 를 따른다 - enum 에 값이 늘어도 화면을 고치지 않는다(naming.md).
 * 그래서 코드 목록을 여기 두지 않고 문자열로 다룬다.
 */
export type SalesService = string;

/** 가격 칸 한 줄의 값. null 은 빈 칸(다음 순위 가격), 0 은 무료 */
export interface PriceCells {
  base: number | null;
  services: Partial<Record<SalesService, number>>;
}

/** 가격 표 한 줄 - 상품과 저장된 값 */
export interface PriceRow extends PriceCells {
  productId: number;
  productCode: string;
  name: string;
  isActive: boolean;
  standardPriceAmount: number;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface GeneralPriceList {
  priceListId: number;
  name: string;
  prices: { productId: number; basePriceAmount: number }[];
}

/** 가격 한 칸의 최댓값 - api 와 같다 */
export const AMOUNT_MAX = 999_999_999;
/** 한 번에 보낼 수 있는 상품 수 - 넘으면 나눠 보낸다 */
export const ITEMS_MAX = 1000;

/** 입력칸 글자 → 값. 콤마는 뗀다. 빈 칸은 null, 숫자가 아니거나 한도를 넘으면 undefined(받지 않는다) */
export function amountOf(text: string): number | null | undefined {
  const digits = text.replace(/,/g, "").trim();
  if (digits === "") return null;
  if (!/^\d{1,9}$/.test(digits)) return undefined;
  const value = Number(digits);
  return value <= AMOUNT_MAX ? value : undefined;
}

export const amountText = (value: number | null | undefined) => (value === null || value === undefined ? "" : value.toLocaleString("ko-KR"));
export const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;

/**
 * 한 상품의 기준가. 일반 가격 리스트는 표준가격, 프로모션은 고른 기준가격(referencePriceListId) - null 이면 표준가격이고,
 * 고른 일반 가격 리스트에 값이 없는 상품도 표준가격이다(api 는 값이 있는 상품만 prices 에 싣는다).
 */
export function basisOf(row: Pick<PriceRow, "productId" | "standardPriceAmount">, referenceId: number | null, generalLists: GeneralPriceList[]): number {
  return referencePricesOf(referenceId, generalLists).get(row.productId) ?? row.standardPriceAmount;
}

/** 고른 기준 일반 가격 리스트의 상품별 값. 표준가격이거나 리스트가 없으면 빈 Map */
export function referencePricesOf(referenceId: number | null, generalLists: GeneralPriceList[]): Map<number, number> {
  const list = referenceId === null ? undefined : generalLists.find((l) => l.priceListId === referenceId);
  return new Map((list?.prices ?? []).map((p) => [p.productId, p.basePriceAmount]));
}

/** 비고 칸 - 빈 칸이면 없음, 0 이면 무료, 그 밖에는 기준가 대비 %(반올림). 기준가가 0 이면 비율을 셀 수 없어 없음 */
export function remarkOf(amount: number | null, basis: number): { kind: "free" } | { kind: "ratio"; percent: number } | null {
  if (amount === null) return null;
  if (amount === 0) return { kind: "free" };
  if (basis === 0) return null;
  return { kind: "ratio", percent: Math.round(((amount - basis) / basis) * 100) };
}

export const percentText = (percent: number) => `${percent > 0 ? "+" : ""}${percent}%`;

export type BulkMethod = "FIXED" | "RATE" | "SET";
export const BULK_METHODS: { value: BulkMethod; label: string }[] = [
  { value: "FIXED", label: "정액 할인" },
  { value: "RATE", label: "정률 할인" },
  { value: "SET", label: "지정가" },
];

/** 일괄 적용 한 칸 - 정액 = 기준가 − 값, 정률 = 기준가 × (1 − 값%) 원 미만 버림, 지정가 = 값. 0 아래로 내려가지 않는다 */
export function bulkAmountOf(method: BulkMethod, value: number, basis: number): number {
  if (method === "SET") return value;
  if (method === "FIXED") return Math.max(0, basis - value);
  return Math.max(0, Math.floor((basis * (100 - value)) / 100));
}

/** 일괄 적용을 막는 이유 - 잘못 친 값이 0원(무료)이 되지 않게. 막지 않으면 null */
export function bulkBlockOf(method: BulkMethod, value: number, bases: number[]): string | null {
  if (method === "RATE" && value > 100) return "할인율은 100% 이하로 입력해 주세요.";
  if (method === "FIXED") {
    const over = bases.filter((b) => value > b).length;
    if (over) return `할인 금액이 기준 가격보다 큰 상품이 ${over}개 있습니다. 금액을 줄이거나 그 상품의 체크를 풀어 주세요.`;
  }
  return null;
}

/** 일괄 적용 대상 칸 - 적용 가격, 부가서비스 하나, 부가서비스 모두 */
export type BulkTarget = "BASE" | "ALL_SERVICES" | SalesService;

/** serviceCodes - 「부가서비스 모두」가 채울 칸(enum 의 모든 부가서비스) */
export function withBulk(cells: PriceCells, target: BulkTarget, amount: number, serviceCodes: readonly SalesService[]): PriceCells {
  if (target === "BASE") return { ...cells, base: amount };
  const codes = target === "ALL_SERVICES" ? serviceCodes : [target];
  return { ...cells, services: { ...cells.services, ...Object.fromEntries(codes.map((c) => [c, amount])) } };
}

/** 두 줄에 있는 부가서비스 코드 */
const codesOf = (a: PriceCells, b: PriceCells) => [...new Set([...Object.keys(a.services), ...Object.keys(b.services)])];

/** 두 줄의 값이 같은가 */
/**
 * 고친 칸 맞추기 - 고칠 때의 줄(before)과 같은 칸은 손대지 않은 칸이라 새로 받은 줄(after) 값을 따른다.
 * 고친 줄은 줄 전체를 담으므로, 이것 없이 다시 저장하면 그 사이 다른 관리자가 바꾼 칸을 옛 값으로 되돌렸다
 */
export function rebaseCells(cells: PriceCells, before: PriceCells, after: PriceCells): PriceCells {
  const services: PriceCells["services"] = {};
  for (const c of new Set([...codesOf(cells, before), ...Object.keys(after.services)])) {
    const v = cells.services[c] === before.services[c] ? after.services[c] : cells.services[c];
    if (v !== undefined) services[c] = v;
  }
  return { base: cells.base === before.base ? after.base : cells.base, services };
}

export function isSameCells(a: PriceCells, b: PriceCells): boolean {
  return a.base === b.base && codesOf(a, b).every((c) => a.services[c] === b.services[c]);
}

/** 바뀐 칸 수 - 적용 가격 + 부가서비스 칸마다 하나 */
export function changedCellCount(saved: PriceCells, edited: PriceCells): number {
  return (saved.base === edited.base ? 0 : 1) + codesOf(saved, edited).filter((c) => saved.services[c] !== edited.services[c]).length;
}

export const hasServicePrice = (cells: PriceCells) => Object.values(cells.services).some((v) => v !== undefined);
export const hasAnyPrice = (cells: PriceCells) => cells.base !== null || hasServicePrice(cells);

export interface SaveItem {
  productId: number;
  basePriceAmount: number | null;
  servicePrices?: { serviceCode: SalesService; priceAmount: number }[];
}

/**
 * 저장할 한 줄. basePriceAmount 는 늘 지금 값을 보낸다(api 가 부가서비스만 바뀌어도 이 값으로 다시 쓴다).
 * 프로모션은 servicePrices 에 값이 있는 칸을 모두 싣는다 - 빠진 칸은 비워진다. 일반은 부가서비스별 가격이 없어 아예 뺀다(보내면 400).
 */
export function saveItemOf(productId: number, cells: PriceCells, isPromotion: boolean): SaveItem {
  if (!isPromotion) return { productId, basePriceAmount: cells.base };
  return {
    productId,
    basePriceAmount: cells.base,
    servicePrices: Object.entries(cells.services).flatMap(([c, v]) => (v === undefined ? [] : [{ serviceCode: c, priceAmount: v }])),
  };
}

/** 등록할 줄 - 가격을 입력한 상품만 */
export function createItemsOf(rows: { productId: number }[], edited: Map<number, PriceCells>, isPromotion: boolean): SaveItem[] {
  return rows.flatMap((r) => {
    const cells = edited.get(r.productId);
    if (!cells || !(isPromotion ? hasAnyPrice(cells) : cells.base !== null)) return [];
    return [saveItemOf(r.productId, cells, isPromotion)];
  });
}

/** 상세에서 저장할 줄 - 바꾼 상품만 */
export function changedItemsOf(rows: PriceRow[], edited: Map<number, PriceCells>, isPromotion: boolean): SaveItem[] {
  return rows.flatMap((r) => {
    const cells = edited.get(r.productId);
    return cells && !isSameCells(r, cells) ? [saveItemOf(r.productId, cells, isPromotion)] : [];
  });
}

/** ITEMS_MAX 개씩 나눈다. 비어 있어도 한 묶음(기준가격만 바꾼 저장) */
export function chunksOf<T>(items: T[], size = ITEMS_MAX): T[][] {
  if (!items.length) return [[]];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** 받침이 있는가(한글 끝 글자). 끝의 닫는 따옴표 · 괄호(「」 등)는 떼고 본다. 한글이 아니면 숫자 · 영문 읽기를 셈하지 않고 받침 없음으로 본다 */
function finalOf(word: string): number | null {
  const text = word.replace(/[\s」』"'”’)\]}>》〉]+$/u, "");
  const code = text.charCodeAt(text.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;
  return null;
}

/** 목적격 조사 - 받침이 있으면 「을」 */
export const objectParticle = (word: string) => ((finalOf(word) ?? 0) > 0 ? "을" : "를");
/** 방향 조사 - 받침이 없거나 ㄹ 받침이면 「로」, 그 밖에는 「으로」 */
export const directionParticle = (word: string) => {
  const f = finalOf(word) ?? 0;
  return f === 0 || f === 8 ? "로" : "으로";
};

/** 기간 일수(양끝 포함). 날짜가 아니거나 거꾸로면 null */
export function daysOf(start: string, end: string): number | null {
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return null;
  return Math.round((e - s) / 86_400_000) + 1;
}

/** 한국 날짜 오늘(YYYY-MM-DD) - api 가 상태를 세는 기준과 같다 */
export const kstToday = (now = new Date()) => new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);

/** 기간의 상태 - 양끝 포함. api PromotionStatus 값 */
export function promotionStatusOf(start: string, end: string, today: string): "SCHEDULED" | "ONGOING" | "ENDED" {
  if (today < start) return "SCHEDULED";
  return today > end ? "ENDED" : "ONGOING";
}

/** 상세 응답의 줄 → 가격 표 한 줄 */
export function rowOf(item: {
  productId: number;
  productCode: string;
  name: string;
  isActive: boolean;
  standardPriceAmount: number;
  basePriceAmount: number | null;
  servicePrices: { serviceCode: string; priceAmount: number }[];
  updatedAt: string | null;
  updatedByName: string | null;
}): PriceRow {
  const services: Partial<Record<SalesService, number>> = {};
  for (const s of item.servicePrices) services[s.serviceCode] = s.priceAmount;
  return { ...item, base: item.basePriceAmount, services };
}
