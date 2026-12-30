import assert from "node:assert/strict";
import { test } from "node:test";
import {
  amountOf,
  basisOf,
  bulkAmountOf,
  bulkBlockOf,
  changedCellCount,
  changedItemsOf,
  chunksOf,
  createItemsOf,
  daysOf,
  directionParticle,
  kstToday,
  objectParticle,
  percentText,
  promotionStatusOf,
  remarkOf,
  rowOf,
  withBulk,
  type PriceCells,
  type PriceRow,
  rebaseCells,
} from "./price-model.ts";

const row = (productId: number, standard: number, cells: Partial<PriceCells> = {}): PriceRow => ({
  productId,
  productCode: `P${productId}`,
  name: `상품${productId}`,
  isActive: true,
  standardPriceAmount: standard,
  base: null,
  services: {},
  updatedAt: null,
  updatedByName: null,
  ...cells,
});

test("입력칸 글자 - 콤마를 떼고 빈 칸은 null, 0 은 무료로 남고 숫자가 아니거나 한도를 넘으면 받지 않는다", () => {
  assert.equal(amountOf(""), null);
  assert.equal(amountOf(" "), null);
  assert.equal(amountOf("0"), 0);
  assert.equal(amountOf("3,000"), 3000);
  assert.equal(amountOf("999,999,999"), 999_999_999);
  assert.equal(amountOf("1,000,000,000"), undefined);
  assert.equal(amountOf("-1"), undefined);
  assert.equal(amountOf("1.5"), undefined);
});

test("기준가 - 표준가격, 고른 일반 가격 리스트의 값, 그 리스트에 없는 상품은 표준가격", () => {
  const lists = [{ priceListId: 7, name: "기본가", prices: [{ productId: 1, basePriceAmount: 2500 }] }];
  assert.equal(basisOf(row(1, 3000), null, lists), 3000);
  assert.equal(basisOf(row(1, 3000), 7, lists), 2500);
  assert.equal(basisOf(row(2, 4000), 7, lists), 4000);
  assert.equal(basisOf(row(1, 3000), 99, lists), 3000);
});

test("비고 - 빈 칸은 없음, 0 은 무료, 그 밖에는 기준가 대비 반올림 %", () => {
  assert.equal(remarkOf(null, 3000), null);
  assert.deepEqual(remarkOf(0, 3000), { kind: "free" });
  assert.deepEqual(remarkOf(3300, 3000), { kind: "ratio", percent: 10 });
  assert.deepEqual(remarkOf(2700, 3000), { kind: "ratio", percent: -10 });
  assert.deepEqual(remarkOf(1000, 3000), { kind: "ratio", percent: -67 });
  assert.equal(remarkOf(500, 0), null);
  assert.equal(percentText(10), "+10%");
  assert.equal(percentText(0), "0%");
  assert.equal(percentText(-5), "-5%");
});

test("일괄 적용 - 정액 · 정률(원 미만 버림) · 지정가, 0 아래로 내려가지 않는다", () => {
  assert.equal(bulkAmountOf("FIXED", 500, 3000), 2500);
  assert.equal(bulkAmountOf("FIXED", 5000, 3000), 0);
  assert.equal(bulkAmountOf("RATE", 10, 3000), 2700);
  assert.equal(bulkAmountOf("RATE", 15, 3333), 2833);
  assert.equal(bulkAmountOf("RATE", 100, 3000), 0);
  assert.equal(bulkAmountOf("SET", 1234, 3000), 1234);
});

test("일괄 적용을 막는 경우 - 할인율 100% 초과, 기준가보다 큰 정액 할인", () => {
  assert.equal(bulkBlockOf("RATE", 101, [3000]), "할인율은 100% 이하로 입력해 주세요.");
  assert.equal(bulkBlockOf("RATE", 100, [3000]), null);
  assert.equal(bulkBlockOf("FIXED", 3500, [3000, 4000, 2000]), "할인 금액이 기준 가격보다 큰 상품이 2개 있습니다. 금액을 줄이거나 그 상품의 체크를 풀어 주세요.");
  assert.equal(bulkBlockOf("FIXED", 3000, [3000]), null);
  assert.equal(bulkBlockOf("SET", 99999, [3000]), null);
});

const CODES = ["POS", "KIOSK", "TABLE_ORDER", "PICK_UP_ORDER", "QR_ORDER"];

test("일괄 적용 칸 - 적용 가격, 부가서비스 하나, 부가서비스 모두(enum 의 모든 부가서비스)", () => {
  const cells: PriceCells = { base: 1000, services: { POS: 900 } };
  assert.deepEqual(withBulk(cells, "BASE", 800, CODES), { base: 800, services: { POS: 900 } });
  assert.deepEqual(withBulk(cells, "KIOSK", 700, CODES), { base: 1000, services: { POS: 900, KIOSK: 700 } });
  assert.deepEqual(withBulk(cells, "ALL_SERVICES", 500, CODES).services, { POS: 500, KIOSK: 500, TABLE_ORDER: 500, PICK_UP_ORDER: 500, QR_ORDER: 500 });
  assert.deepEqual(cells, { base: 1000, services: { POS: 900 } }, "원래 값은 그대로다");
});

test("바뀐 칸 수 - 목록에 없던 부가서비스 코드도 센다", () => {
  assert.equal(changedCellCount({ base: 1, services: {} }, { base: 1, services: { DELIVERY: 3 } }), 1);
});

test("바뀐 칸 수 - 적용 가격과 부가서비스 칸마다 하나", () => {
  assert.equal(changedCellCount({ base: 1000, services: {} }, { base: 1000, services: {} }), 0);
  assert.equal(changedCellCount({ base: 1000, services: { POS: 900 } }, { base: null, services: { KIOSK: 900 } }), 3);
});

test("등록할 줄 - 가격을 입력한 상품만. 일반은 부가서비스별 가격을 아예 빼고, 프로모션은 부가서비스만 적어도 보낸다", () => {
  const rows = [row(1, 0), row(2, 0), row(3, 0)];
  const edited = new Map<number, PriceCells>([
    [1, { base: 0, services: {} }],
    [2, { base: null, services: { KIOSK: 2000 } }],
    [3, { base: null, services: {} }],
  ]);
  assert.deepEqual(createItemsOf(rows, edited, false), [{ productId: 1, basePriceAmount: 0 }]);
  assert.deepEqual(createItemsOf(rows, edited, true), [
    { productId: 1, basePriceAmount: 0, servicePrices: [] },
    { productId: 2, basePriceAmount: null, servicePrices: [{ serviceCode: "KIOSK", priceAmount: 2000 }] },
  ]);
});

test("상세에서 저장할 줄 - 바꾼 상품만. 부가서비스만 바꿔도 지금 적용 가격과 값이 있는 칸을 모두 싣는다", () => {
  const rows = [row(1, 3000, { base: 2500, services: { POS: 2400, KIOSK: 2300 } }), row(2, 3000, { base: 2000 })];
  const edited = new Map<number, PriceCells>([
    [1, { base: 2500, services: { POS: 2400, QR_ORDER: 2200 } }],
    [2, { base: 2000, services: {} }],
  ]);
  assert.deepEqual(changedItemsOf(rows, edited, true), [
    {
      productId: 1,
      basePriceAmount: 2500,
      servicePrices: [
        { serviceCode: "POS", priceAmount: 2400 },
        { serviceCode: "QR_ORDER", priceAmount: 2200 },
      ],
    },
  ]);
  assert.deepEqual(changedItemsOf([row(1, 3000, { base: 2500 })], new Map([[1, { base: null, services: {} }]]), false), [{ productId: 1, basePriceAmount: null }]);
});

test("나눠 보내기 - 1,000개씩, 비어 있어도 한 묶음", () => {
  assert.deepEqual(chunksOf([]), [[]]);
  const items = Array.from({ length: 2001 }, (_, i) => i);
  assert.deepEqual(
    chunksOf(items).map((c) => c.length),
    [1000, 1000, 1],
  );
});

test("조사 - 받침에 따라 을 · 를, 으로 · 로(ㄹ 받침은 로)", () => {
  assert.equal(objectParticle("역세권가"), "를");
  assert.equal(objectParticle("여름 행사"), "를");
  assert.equal(objectParticle("기본 가격"), "을");
  assert.equal(objectParticle("Summer"), "를");
  assert.equal(directionParticle("표준가격"), "으로");
  assert.equal(directionParticle("일반 가격 · 기본가"), "로");
  assert.equal(directionParticle("가을"), "로");
  assert.equal(directionParticle("일반 가격 「봄할인」"), "으로");
  assert.equal(directionParticle("일반 가격 「여름특가」"), "로");
  assert.equal(objectParticle("「기본 가격」 "), "을");
});

test("기간 일수와 상태 - 양끝 포함, 한국 날짜 기준", () => {
  assert.equal(daysOf("2026-12-01", "2026-12-31"), 31);
  assert.equal(daysOf("2026-12-01", "2026-12-01"), 1);
  assert.equal(daysOf("2026-12-02", "2026-12-01"), null);
  assert.equal(promotionStatusOf("2026-12-18", "2026-12-31", "2026-12-17"), "SCHEDULED");
  assert.equal(promotionStatusOf("2026-12-17", "2026-12-17", "2026-12-17"), "ONGOING");
  assert.equal(promotionStatusOf("2026-12-01", "2026-12-16", "2026-12-17"), "ENDED");
  assert.equal(kstToday(new Date("2026-12-16T15:00:00Z")), "2026-12-17");
  assert.equal(kstToday(new Date("2026-12-16T14:59:59Z")), "2026-12-16");
});

test("상세 응답의 줄 - enum 에 새로 생긴 부가서비스도 그대로 담는다", () => {
  const r = rowOf({
    productId: 1,
    productCode: "P1",
    name: "a",
    isActive: true,
    standardPriceAmount: 3000,
    basePriceAmount: 0,
    servicePrices: [
      { serviceCode: "KIOSK", priceAmount: 100 },
      { serviceCode: "DELIVERY", priceAmount: 5 },
    ],
    updatedAt: null,
    updatedByName: null,
  });
  assert.equal(r.base, 0);
  assert.deepEqual(r.services, { KIOSK: 100, DELIVERY: 5 });
});

test("무료(0원) 부가서비스 칸 - 빈 칸과 다르게 저장 · 비교한다(0 을 빈 칸으로 보면 무료로 정한 가격이 지워진다)", () => {
  assert.deepEqual(changedItemsOf([row(1, 3000, { base: 2500 })], new Map([[1, { base: 2500, services: { KIOSK: 0 } }]]), true), [
    { productId: 1, basePriceAmount: 2500, servicePrices: [{ serviceCode: "KIOSK", priceAmount: 0 }] },
  ]);
  assert.equal(changedCellCount(row(1, 3000, { base: 1 }), { base: 1, services: { KIOSK: 0 } }), 1);
  assert.deepEqual(createItemsOf([row(1, 3000)], new Map([[1, { base: null, services: { POS: 0 } }]]), true), [
    { productId: 1, basePriceAmount: null, servicePrices: [{ serviceCode: "POS", priceAmount: 0 }] },
  ]);
});

test("부가서비스를 모두 비운 프로모션 저장은 빈 servicePrices 를 보낸다(빼면 api 가 옛 부가서비스 가격을 그대로 둔다)", () => {
  assert.deepEqual(changedItemsOf([row(1, 3000, { base: 2500, services: { POS: 2400 } })], new Map([[1, { base: 2500, services: {} }]]), true), [
    { productId: 1, basePriceAmount: 2500, servicePrices: [] },
  ]);
});

test("나누기 경계 - 정확히 1,000개는 한 묶음, 1,001개는 1,000 · 1", () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => i);
  assert.deepEqual(chunksOf(items(1000)).map((c) => c.length), [1000]);
  assert.deepEqual(chunksOf(items(1001)).map((c) => c.length), [1000, 1]);
});

test("기준가 - 일반 가격 리스트의 0원(무료)은 표준가격으로 바꾸지 않는다", () => {
  const lists = [{ priceListId: 7, name: "기본가", prices: [{ productId: 1, basePriceAmount: 0 }] }];
  assert.equal(basisOf(row(1, 3000), 7, lists), 0);
  assert.equal(remarkOf(500, 0), null);
});

test("rebaseCells - 손대지 않은 칸은 새로 받은 값을 따르고 고친 칸은 남긴다", () => {
  const before = { base: 2500, services: { KIOSK: 2400, DELIVERY: 2600 } };
  const after = { base: 2500, services: { KIOSK: 2200, TABLE_ORDER: 2100 } };
  // 적용 가격만 고쳤다 - 키오스크 · 테이블오더는 남의 새 값, 남이 비운 배달은 비운다
  assert.deepEqual(rebaseCells({ base: 2300, services: { KIOSK: 2400, DELIVERY: 2600 } }, before, after), { base: 2300, services: { KIOSK: 2200, TABLE_ORDER: 2100 } });
  // 고친 칸(배달 비움 · 키오스크 2000)은 그대로
  assert.deepEqual(rebaseCells({ base: 2500, services: { KIOSK: 2000 } }, before, after), { base: 2500, services: { KIOSK: 2000, TABLE_ORDER: 2100 } });
});
