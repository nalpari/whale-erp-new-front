import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProductDetail } from "../../lib/products.ts";
import { changeCount, previewOf, startCountOf, totalOf } from "./order-preview-model.ts";
import {
  addFavorite,
  bodyOf,
  bundleOfError,
  categoryOptionsOf,
  changeDefault,
  changeDefaultQuantity,
  changePrice,
  componentLabels,
  emptyForm,
  emptyOption,
  emptySet,
  formatPrice,
  formatQuantity,
  formOf,
  imageFailureText,
  isRetired,
  pickOption,
  problemsOf,
  renameOption,
  isClosedOnly,
  retiredCountOf,
  setsOf,
  settleMax,
  type OptionForm,
  type ProductForm,
} from "./product-form-model.ts";

const SHOT = { optionProductId: 1, name: "샷 추가", extraPriceAmount: 500 };
const SYRUP = { optionProductId: 2, name: "바닐라 시럽", extraPriceAmount: 0 };
const CHOICES = [SHOT, SYRUP];
const option = (over: Partial<OptionForm> = {}): OptionForm => ({ ...emptyOption(), ...over });

const optionDto = (over = {}) => ({
  productOptionId: 100,
  optionProductId: 1,
  optionProductCode: "OP000001",
  name: "샷 추가",
  extraPriceAmount: 700,
  baseExtraPriceAmount: 500,
  isPriceOverridden: true,
  maxQuantity: 3,
  defaultQuantity: 1,
  isDefault: true,
  isActive: true,
  isOptionProductActive: true,
  ...over,
});
const setDto = (id: number, options = [optionDto()]) => ({ productOptionSetId: id, name: "추가", isRequired: false, isMultiple: true, isActive: true, options });
const detail = (over: Partial<ProductDetail> = {}): ProductDetail => ({
  productId: 5,
  productCode: "PD000005",
  productType: "SET",
  taxType: "TAXABLE",
  name: "아침 세트",
  nameEn: "Morning",
  nameJa: null,
  nameZhHans: null,
  nameZhHant: null,
  description: "든든한 아침",
  standardPriceAmount: 8000,
  isActive: true,
  image: null,
  categories: [],
  isUnassigned: true,
  badges: [{ productBadgeId: 9, name: "NEW", color: "#00875f", isActive: false }],
  components: [{ productComponentId: 30, componentProductId: 7, productCode: "PD000007", name: "아메리카노", isActive: true, optionSets: [setDto(21)] }],
  optionSets: [setDto(20)],
  isAllStores: false,
  stores: [
    { storeId: 1, storeCode: "ST000001", name: "강남", storeTypeCode: "DIRECT", storeStatusCode: "OPEN" },
    { storeId: 2, storeCode: "ST000002", name: "옛 점포", storeTypeCode: "DIRECT", storeStatusCode: "CLOSED" },
  ],
  productLists: [],
  categoryLists: [],
  priceLists: [],
  firstActivatedAt: null,
  setProductCount: 0,
  isDeletable: true,
  createdAt: "2026-12-16T00:00:00.000Z",
  createdByName: null,
  updatedAt: "2026-12-16T00:00:00.000Z",
  updatedByName: null,
  ...over,
});

test("숫자 칸", () => {
  assert.equal(formatPrice("12a345"), "12,345");
  assert.equal(formatPrice("1234567890"), "123,456,789");
  assert.equal(formatPrice(""), "");
  assert.equal(formatPrice("0"), "0");
  assert.equal(formatQuantity("0"), "");
  assert.equal(formatQuantity("123"), "12");
});

test("옵션 이름 - 같은 이름이면 그 옵션, 아니면 새 옵션", () => {
  const picked = renameOption(option(), "샷추가", CHOICES);
  assert.equal(picked.optionProductId, 1);
  assert.equal(picked.price, "500");
  // 같은 옵션인 채 글자만 바뀌면 고쳐 쓴 가격을 지킨다
  assert.equal(renameOption({ ...picked, price: "900" }, "샷 추가", CHOICES).price, "900");
  const fresh = renameOption(picked, "샷 추가2", CHOICES);
  assert.deepEqual([fresh.optionProductId, fresh.price], [null, ""]);
  assert.equal(pickOption(option(), SYRUP).price, "");
});

test("비활성이 된 옵션도 이름을 되돌리면 다시 짝지어진다", () => {
  const [set] = setsOf([setDto(1, [optionDto({ optionProductId: 77, name: "옛 옵션", isOptionProductActive: false })])]);
  assert.equal(isRetired(set.options[0]), true);
  const typed = renameOption(set.options[0], "옛 옵", CHOICES);
  assert.equal(typed.optionProductId, null);
  assert.equal(isRetired(typed), false);
  const back = renameOption(typed, "옛 옵션", CHOICES);
  assert.equal(back.optionProductId, 77);
  assert.equal(isRetired(back), true);
});

test("기본 선택은 묶음마다 하나이고 기본 수량은 최대 수량까지", () => {
  const a = option({ key: "a", max: "3" });
  const b = option({ key: "b", isDefault: true, max: "2", defaultQuantity: "2" });
  const set = changeDefaultQuantity([a, b], "a", "9");
  assert.deepEqual(set.map((o) => [o.isDefault, o.defaultQuantity]), [[true, "3"], [false, ""]]);
  assert.deepEqual(changeDefault(set, "a", false).map((o) => [o.isDefault, o.defaultQuantity]), [[false, ""], [false, ""]]);
  assert.equal(changeDefaultQuantity([option({ key: "c" })], "c", "2")[0].defaultQuantity, "");
  assert.equal(settleMax({ ...set[0], max: "2" }).defaultQuantity, "2");
  assert.equal(settleMax({ ...set[0], max: "" }).defaultQuantity, "");
  // 10 → 12 로 고치는 중의 「1」은 맞추지 않으므로 기본 수량이 남는다. 저장 본문은 늘 맞춘다
  assert.equal(settleMax({ ...set[0], max: "12" }).defaultQuantity, "3");
  const body = bodyOf({ ...emptyForm(), optionSets: [{ ...emptySet(), options: [option({ name: "a", max: "2", defaultQuantity: "3" })] }] });
  assert.equal(body.optionSets[0].options[0].defaultQuantity, 2);
});

test("즐겨찾기는 빈 줄부터 채운다", () => {
  const filled = addFavorite(emptySet().options, SHOT);
  assert.equal(filled.length, 1);
  assert.equal(addFavorite(filled, SYRUP).length, 2);
});

test("수정 저장 - 받은 ID 를 보내고 폐점한 점포는 보내지 않는다", () => {
  const body = bodyOf(formOf(detail()));
  assert.deepEqual(body.storeIds, [1]);
  assert.deepEqual(body.badgeIds, [9]);
  assert.equal(body.optionSets[0].productOptionSetId, 20);
  assert.equal(body.components[0].productComponentId, 30);
  assert.equal(body.components[0].optionSets[0].productOptionSetId, 21);
  assert.deepEqual(body.optionSets[0].options, [{ optionProductId: 1, extraPriceAmount: 700, maxQuantity: 3, defaultQuantity: 1, isDefault: true, isActive: true }]);
  assert.equal(body.nameJa, null);
});

test("새 옵션은 이름만, 빈 줄은 빼고, 새 묶음 · 줄은 ID 없이 보낸다", () => {
  const form: ProductForm = {
    ...emptyForm(),
    name: " 라떼 ",
    description: "고소한 라떼",
    price: "0",
    optionSets: [{ ...emptySet(), name: "추가", options: [changePrice(option({ name: " 오트 우유 " }), "1000"), option()] }],
  };
  const body = bodyOf(form);
  assert.equal(body.name, "라떼");
  assert.equal(body.standardPriceAmount, 0);
  assert.equal("productOptionSetId" in body.optionSets[0], false);
  assert.deepEqual(body.optionSets[0].options, [{ newOptionName: "오트 우유", extraPriceAmount: 1000, maxQuantity: null, defaultQuantity: null, isDefault: false, isActive: true }]);
  assert.deepEqual([body.storeIds, body.components], [[], []]);
});

test("추가 가격 - 따르는 줄은 보내지 않고, 따로 바꾼 줄은 기본 가격과 같아도 보낸다", () => {
  const amountsOf = (...options: OptionForm[]) => bodyOf({ ...emptyForm(), optionSets: [{ ...emptySet(), name: "추가", options }] }).optionSets[0].options.map((o) => o.extraPriceAmount);
  const picked = pickOption(option(), SHOT);
  assert.deepEqual(amountsOf(picked, changePrice(picked, "700"), changePrice(picked, "")), [undefined, 700, 0]);
  const saved = (over = {}) => setsOf([setDto(1, [optionDto(over)])])[0].options[0];
  assert.deepEqual(amountsOf(saved({ extraPriceAmount: 500, isPriceOverridden: false }), saved({ extraPriceAmount: 500 })), [undefined, 500]);
  // 새 옵션은 비우면 보내지 않는다 - 그 사이 같은 이름이 등록됐으면 그 옵션의 기본 가격을 쓴다
  assert.deepEqual(amountsOf(option({ name: "새 옵션" }), changePrice(option({ name: "새 옵션2" }), "")), [undefined, undefined]);
});

test("저장된 줄의 이름을 지웠다 되돌리면 바꿔 둔 가격도 돌아오고, 이름만 지우면 빈 줄로 버리지 않는다", () => {
  const [row] = setsOf([setDto(1)])[0].options;
  const cleared = renameOption(row, "", CHOICES);
  const back = renameOption(renameOption(cleared, "샷 추", CHOICES), "샷 추가", CHOICES);
  assert.deepEqual([back.price, back.isPriceFollowed], ["700", false]);
  const form: ProductForm = { ...emptyForm(), name: "a", price: "0", description: "b", optionSets: [{ ...emptySet(), name: "추가", options: [{ ...cleared, max: "" }] }] };
  assert.deepEqual(Object.values(problemsOf(form)), ["옵션 이름을 입력해 주세요."]);
});

test("옵션 가져오기 - ID 를 떼고 비활성 옵션 상품은 뺀다", () => {
  const sets = [setDto(8, [optionDto(), optionDto({ optionProductId: 3, isOptionProductActive: false })])];
  const [copied] = setsOf(sets, true);
  assert.equal("productOptionSetId" in copied, false);
  assert.equal(copied.options.length, 1);
  assert.equal(retiredCountOf(sets), 1);
});

test("검사 - 걸린 칸", () => {
  assert.deepEqual(Object.keys(problemsOf(emptyForm())), ["name", "price", "description"]);
  const ok: ProductForm = { ...emptyForm(), name: "a", price: "0", description: "b" };
  assert.deepEqual(problemsOf(ok), {});
  assert.deepEqual(Object.keys(problemsOf({ ...ok, productType: "SET" })), ["components"]);
  assert.deepEqual(Object.keys(problemsOf({ ...ok, isAllStores: false })), ["stores"]);
  assert.deepEqual(problemsOf({ ...ok, isAllStores: false }, { canEmptyStores: true }), {});
  // 영업 점포를 빼서 폐점 점포만 남기는 것은 api 가 400 이다 - 처음부터 폐점 점포뿐일 때만 비워 둘 수 있다
  const [open, closed] = [{ storeStatusCode: "OPERATING" }, { storeStatusCode: "CLOSED" }];
  assert.deepEqual([isClosedOnly([closed]), isClosedOnly([open, closed]), isClosedOnly([])], [true, false, false]);
  assert.equal(problemsOf({ ...ok, description: "가".repeat(51) }).description, "상품소개는 50자까지 입력할 수 있습니다.");
});

test("검사 - 옵션 묶음 이름 · 같은 옵션 · 이름 없는 옵션", () => {
  const form = formOf(detail());
  form.components[0].optionSets = [{ ...emptySet(), key: "s", options: [option({ key: "x", name: "샷 추가" }), option({ key: "y", name: "샷추가" }), option({ key: "z", price: "100" }), option()] }];
  assert.deepEqual(Object.keys(problemsOf(form)), ["set:s", "option:y", "option:z"]);
  assert.equal(bundleOfError(form, "option:y"), form.components[0].key);
  assert.equal(bundleOfError(form, "name"), null);
  // 단일 상품이면 연결 상품의 묶음은 보지 않는다
  assert.equal(problemsOf({ ...form, productType: "SINGLE" })["set:s"], undefined);
});

test("같은 상품이 여럿이면 번호를 붙인다", () => {
  assert.deepEqual(componentLabels([{ productId: 1, name: "아메리카노" }, { productId: 2, name: "쿠키" }, { productId: 1, name: "아메리카노" }]), ["아메리카노 1", "쿠키", "아메리카노 2"]);
});

test("고를 수 있는 카테고리 - 미사용은 빼고, 2단계가 있는 1단계는 바로 고르지 못한다", () => {
  const child = (categoryId: number, isActive: boolean) => ({ categoryId, name: `c${categoryId}`, isActive });
  const options = categoryOptionsOf([
    { categoryId: 1, name: "커피", isActive: true, children: [child(11, true), child(12, false)] },
    { categoryId: 2, name: "디저트", isActive: true, children: [] },
    { categoryId: 3, name: "단종", isActive: false, children: [] },
    { categoryId: 4, name: "시즌", isActive: true, children: [child(41, false)] },
  ]);
  assert.deepEqual(options.map((o) => [o.categoryId, o.isLeaf, o.children.length]), [[1, false, 1], [2, true, 0], [4, false, 0]]);
});

test("미리보기 금액 - 기본 수량을 넘긴 만큼만, 없으면 한 번", () => {
  const form = formOf(detail({ productType: "SINGLE", components: [], standardPriceAmount: 4000 }));
  form.optionSets[0].options = [
    option({ key: "shot", name: "샷", price: "500", max: "3", defaultQuantity: "1", isDefault: true }),
    option({ key: "ice", name: "얼음", price: "300", max: "2" }),
    option({ key: "off", name: "끔", price: "900", isDefault: true, isActive: false }),
  ];
  const product = previewOf(form, []);
  const set = product.groups[0].sets[0];
  const [shot, ice] = set.options;
  assert.deepEqual(set.options.map((o) => o.key), ["shot", "ice"]);
  assert.equal(totalOf(product, {}), 4000);
  let counts = changeCount({}, set, shot, 3);
  assert.equal(totalOf(product, counts), 5000);
  counts = changeCount(counts, set, ice, 2);
  assert.equal(totalOf(product, counts), 5300);
  // 기본 수량이 있으면 1 밑으로, 최대 수량을 넘겨 올리지 못한다
  assert.equal(changeCount({}, set, shot, 0).shot, 1);
  assert.equal(changeCount({}, set, shot, 9).shot, 3);
});

test("미리보기 - 하나만 고르는 묶음은 다른 옵션을 비운다", () => {
  const form = formOf(detail({ productType: "SINGLE", components: [] }));
  form.optionSets[0].isMultiple = false;
  form.optionSets[0].options = [option({ key: "a", name: "a", isDefault: true }), option({ key: "b", name: "b", price: "100" })];
  const set = previewOf(form, []).groups[0].sets[0];
  assert.equal(startCountOf(set.options[0]), 1);
  assert.deepEqual(changeCount({}, set, set.options[1], 1), { a: 0, b: 1 });
});

test("이미지만 실패한 안내", () => {
  assert.match(imageFailureText("503") ?? "", /저장소/);
  assert.match(imageFailureText("409") ?? "", /이미지만 다시/);
  assert.equal(imageFailureText(undefined), null);
});
