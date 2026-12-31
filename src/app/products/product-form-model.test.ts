import assert from "node:assert/strict";
import { test } from "node:test";
import type { ProductDetail } from "../../lib/products.ts";
import { changeCount, previewOf, startCountOf, totalOf } from "./order-preview-model.ts";
import {
  NAME_MAX,
  productListCopyName,
  addFavorite,
  canAddFavorite,
  COMMON,
  bodyOf,
  bundleOfError,
  blockedCategoryIds,
  categoryNamesOf,
  categoryOptionsOf,
  categoryStateOf,
  mergeCategoryIds,
  pickedCategoryOf,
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
  isSameToSave,
  retiredCountOf,
  setsOf,
  settleMax,
  syncOptions,
  type OptionForm,
  type ProductForm,
  solvedOptions,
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
});

test("쓰지 않는 값은 폼에 남아 있어도 보내지 않는다 - 전체 점포면 점포, 단일 상품이면 연결 상품", () => {
  const { stores, components } = formOf(detail());
  const body = bodyOf({ ...emptyForm(), isAllStores: true, stores, productType: "SINGLE", components });
  assert.deepEqual([stores.length, components.length, body.storeIds, body.components], [1, 1, [], []]);
});

test("수정 저장 - 고치지 않은 값은 그대로 돌려보낸다", () => {
  const category = (categoryId: number) => ({ categoryId, parentName: "커피", childName: null, isUsed: true });
  const set = { ...setDto(20, [optionDto({ isActive: false })]), isRequired: true, isMultiple: false, isActive: false };
  const body = bodyOf(formOf(detail({ taxType: "EXEMPT", standardPriceAmount: 1234567, nameZhHans: "简", nameZhHant: "繁", categories: [category(3), category(1)], optionSets: [set] })));
  assert.deepEqual([body.taxType, body.standardPriceAmount, body.categoryIds], ["EXEMPT", 1234567, [3, 1]]);
  assert.deepEqual([body.nameEn, body.nameJa, body.nameZhHans, body.nameZhHant, body.description], ["Morning", null, "简", "繁", "든든한 아침"]);
  const [saved] = body.optionSets;
  assert.deepEqual([saved.isRequired, saved.isMultiple, saved.isActive, saved.options[0].isActive], [true, false, false, false]);
  assert.equal(body.components[0].componentProductId, 7);
});

test("새 탭에서 바꾼 옵션 상품 - 따르는 가격만 새 값으로, 새로 등록된 이름은 그 옵션으로, 활성이 된 옵션은 비활성 표시를 뗀다", () => {
  const rows = [
    pickOption(option({ key: "picked" }), SHOT),
    changePrice(pickOption(option({ key: "custom" }), SHOT), "900"),
    option({ key: "typed", name: "휘 핑" }),
    changePrice(option({ key: "typedPrice", name: "휘핑" }), "100"),
    { ...setsOf([setDto(1, [optionDto({ optionProductId: 77, name: "옛 옵션", isOptionProductActive: false })])])[0].options[0], key: "retired" },
  ];
  const choices = [{ ...SHOT, extraPriceAmount: 700 }, { optionProductId: 5, name: "휘핑", extraPriceAmount: 500 }, { optionProductId: 77, name: "옛 옵션", extraPriceAmount: 0 }];
  const next = syncOptions({ ...emptyForm(), optionSets: [{ ...emptySet(), options: rows }] }, choices).optionSets[0].options;
  assert.deepEqual(next.map((o) => [o.optionProductId, o.price, isRetired(o)]), [[1, "700", false], [1, "900", false], [5, "500", false], [5, "100", false], [77, "700", false]]);
});

test("폼이 저장하는 값이 같은 상세인가 - 다르면 다른 관리자가 고친 것이라 새 updatedAt 을 쓰지 않는다", () => {
  const followed = optionDto({ isPriceOverridden: false, extraPriceAmount: 500 });
  const before = detail({ optionSets: [setDto(20, [followed])], image: { url: "a?sign=1" } as ProductDetail["image"] });
  const after = { ...before, updatedAt: "2026-12-17T00:00:00.000Z", updatedByName: "나", image: { url: "a?sign=2" } as ProductDetail["image"], optionSets: [setDto(20, [{ ...followed, name: "샷", baseExtraPriceAmount: 700, extraPriceAmount: 700 }])] };
  assert.equal(isSameToSave(before, after), true);
  assert.equal(isSameToSave(before, { ...after, name: "다른 이름" }), false);
  // 뱃지의 이름 · 색은 상품 뱃지 관리의 값이고, 어느 뱃지를 달았는지는 이 폼의 값이다
  const badge = { productBadgeId: 1, name: "NEW", color: "#00875f", isActive: true };
  assert.equal(isSameToSave({ ...before, badges: [badge] }, { ...after, badges: [{ ...badge, name: "신상", isActive: false }] }), true);
  assert.equal(isSameToSave(before, { ...after, badges: [badge] }), false);
  assert.equal(isSameToSave(detail(), detail({ optionSets: [setDto(20, [optionDto({ extraPriceAmount: 800 })])] })), false);
  // 카테고리 배정은 카테고리 정보 관리에서도 바뀐다 - 폼에 합치므로 같은 것으로 본다
  const coffee = { categoryId: 3, parentName: "커피", childName: null, isUsed: true };
  assert.equal(isSameToSave(before, { ...after, categories: [coffee] }), true);
});

test("카테고리 정보 관리에서 바뀐 배정을 폼에 합친다 - 폼에서 넣고 뺀 것은 지킨다", () => {
  assert.deepEqual(mergeCategoryIds([1, 5], [1, 2], [2, 3]), [5, 3]);
  // 폼에서 뺀 2는 되살리지 않고, 폼에 이미 넣은 3은 두 번 넣지 않는다
  assert.deepEqual(mergeCategoryIds([3], [1, 2], [1, 2, 3]), [3]);
});

test("새 탭에서 비활성으로 바꾼 옵션 - 저장돼 있던 줄도 방금 고른 줄도 비활성으로 보인다", () => {
  const rows = [setsOf([setDto(1, [optionDto({ optionProductId: 77, name: "옛 옵션" })])])[0].options[0], pickOption(option({ key: "picked" }), SHOT), option({ key: "typed", name: "새 옵션" })];
  assert.deepEqual(rows.map(isRetired), [false, false, false]);
  const next = syncOptions({ ...emptyForm(), optionSets: [{ ...emptySet(), options: rows }] }, [SYRUP]).optionSets[0].options;
  assert.deepEqual(next.map(isRetired), [true, true, false]);
  assert.equal(isRetired(pickOption(next[0], SYRUP)), false);
});

test("새 옵션에 먼저 친 가격은 이름이 등록된 옵션을 지나도 남는다 - 안 쳤으면 그 옵션의 가격을 채웠다 비운다", () => {
  const shot = { ...SHOT, name: "샷" };
  const filled = pickOption(option(), shot).price;
  const typing = (start: OptionForm) => {
    let row = start;
    return ["샷", "샷 추", "샷 추가"].map((name) => {
      row = renameOption(row, name, [shot]);
      return [row.optionProductId, row.price];
    });
  };
  assert.deepEqual(typing(changePrice(option(), "500")), [[1, "500"], [null, "500"], [null, "500"]]);
  assert.deepEqual(typing(option()), [[1, filled], [null, ""], [null, ""]]);
  // 쳤다가 지운 가격은 친 것이 아니다
  assert.equal(renameOption(changePrice(changePrice(option(), "500"), ""), "샷", [shot]).price, filled);
});

test("직접 친 가격은 저장돼 있던 줄 · 가져온 줄에서도 이름을 치는 동안 남는다", () => {
  const shot = { ...SHOT, name: "샷" };
  for (const copy of [false, true]) {
    const [row] = setsOf([setDto(1, [optionDto({ optionProductId: SHOT.optionProductId, name: "샷" })])], copy)[0].options;
    let next = changePrice(renameOption(row, "", [shot]), "900");
    for (const name of ["샷", "샷 추", "샷 추가"]) next = renameOption(next, name, [shot]);
    assert.deepEqual([next.optionProductId, next.price], [null, "900"]);
  }
});

test("아직 가져오지 않은 묶음도 새 탭에서 바꾼 가격 · 상태에 맞춘다", () => {
  const ask = [setDto(1, [optionDto({ optionProductId: 1, isPriceOverridden: false, extraPriceAmount: 500 }), optionDto({ optionProductId: 77 })])];
  const form = { ...emptyForm(), components: [{ ...formOf(detail()).components[0], ask }] };
  const synced = syncOptions(form, [{ ...SHOT, extraPriceAmount: 800 }]).components[0].ask as typeof ask;
  assert.deepEqual(synced[0].options.map((o) => [o.extraPriceAmount, o.isOptionProductActive]), [[800, true], [optionDto().extraPriceAmount, false]]);
  assert.equal(setsOf(synced, true)[0].options.length, 1);
});

test("필수 묶음은 옵션이 1개 이상 있어야 저장한다", () => {
  const form = (over = {}): ProductForm => ({ ...emptyForm(), name: "a", price: "0", optionSets: [{ ...emptySet(), key: "s", name: "사이즈", isRequired: true, ...over }] });
  assert.deepEqual(Object.keys(problemsOf(form())), ["options:s"]);
  assert.deepEqual(Object.keys(problemsOf(form({ options: [] }))), ["options:s"]);
  assert.equal(bundleOfError(form(), "options:s"), COMMON);
  assert.deepEqual(problemsOf(form({ isRequired: false })), {});
  assert.deepEqual(problemsOf(form({ options: [pickOption(option(), SHOT)] })), {});
});

test("세트 - 옵션을 가져올지 답하기 전에는 저장하지 않는다", () => {
  const form = formOf(detail());
  const asking = (ask: "loading" | []) => problemsOf({ ...form, components: [{ ...form.components[0], key: "k", ask }] })["ask:k"];
  assert.match(asking("loading"), /불러오는 중/);
  assert.match(asking([]), /가져올지/);
  assert.deepEqual(problemsOf(form), {});
});

test("기본 선택만 켠 줄은 빈 줄로 버리지 않고 이름을 묻는다 - 즐겨찾기는 그 줄을 채운다", () => {
  const row = option({ key: "d", isDefault: true });
  const form: ProductForm = { ...emptyForm(), name: "a", price: "0", optionSets: [{ ...emptySet(), name: "추가", options: [row] }] };
  assert.deepEqual(Object.keys(problemsOf(form)), ["option:d"]);
  assert.deepEqual(addFavorite([row], SHOT).map((o) => [o.optionProductId, o.isDefault]), [[1, true]]);
});

test("추가 가격 - 따르는 줄은 보내지 않고, 따로 바꾼 줄은 기본 가격과 같아도 보낸다", () => {
  const amountsOf = (...options: OptionForm[]) => bodyOf({ ...emptyForm(), optionSets: [{ ...emptySet(), name: "추가", options }] }).optionSets[0].options.map((o) => o.extraPriceAmount);
  const picked = pickOption(option(), SHOT);
  assert.deepEqual(amountsOf(picked, changePrice(picked, "700"), changePrice(picked, "")), [undefined, 700, 0]);
  const saved = (over = {}) => setsOf([setDto(1, [optionDto(over)])])[0].options[0];
  assert.deepEqual(amountsOf(saved({ extraPriceAmount: 500, isPriceOverridden: false }), saved({ extraPriceAmount: 500 })), [undefined, 500]);
  // 새 옵션은 비우면 0 - 빼면 다른 묶음에 같은 이름으로 먼저 적은 가격이 들어간다
  assert.deepEqual(amountsOf(option({ name: "새 옵션" }), changePrice(option({ name: "새 옵션2" }), "")), [0, 0]);
  // 이미 고른 옵션을 목록에서 다시 눌러도 바꾼 가격을 지키고, 다른 옵션을 거쳐 돌아와도 저장된 가격이다
  assert.deepEqual(amountsOf(pickOption(saved(), SHOT), pickOption(pickOption(saved(), SYRUP), SHOT)), [700, 700]);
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
  // 같은 상품을 두 줄 넣고 둘 다 가져와도 열쇠가 겹치지 않는다
  const [again] = setsOf(sets, true);
  assert.notEqual(again.key, copied.key);
  assert.notEqual(again.options[0].key, copied.options[0].key);
  assert.equal(copied.options[0].isPriceFollowed, false);
  assert.equal(retiredCountOf(sets), 1);
});

test("검사 - 걸린 칸", () => {
  assert.deepEqual(Object.keys(problemsOf(emptyForm())), ["name", "price"]);
  const ok: ProductForm = { ...emptyForm(), name: "a", price: "0", description: "b" };
  assert.deepEqual(problemsOf(ok), {});
  assert.deepEqual(Object.keys(problemsOf({ ...ok, productType: "SET" })), ["components"]);
  assert.deepEqual(Object.keys(problemsOf({ ...ok, isAllStores: false })), ["stores"]);
  assert.deepEqual(problemsOf({ ...ok, isAllStores: false }, { canEmptyStores: true }), {});
  // 영업 점포를 빼서 폐점 점포만 남기는 것은 api 가 400 이다 - 처음부터 폐점 점포뿐일 때만 비워 둘 수 있다
  const [open, closed] = [{ storeStatusCode: "OPERATING" }, { storeStatusCode: "CLOSED" }];
  assert.deepEqual([isClosedOnly([closed]), isClosedOnly([open, closed]), isClosedOnly([])], [true, false, false]);
  // 상품소개는 선택이고 앞뒤 공백을 뺀 50자까지
  for (const description of ["", "  ", "가".repeat(50), ` ${"가".repeat(50)} `]) assert.deepEqual(problemsOf({ ...ok, description }), {});
  assert.equal(bodyOf({ ...ok, description: "  " }).description, null);
  assert.equal(formOf(detail({ description: null })).description, "");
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

test("고르던 분류 - 새 탭에서 지우거나 미사용으로 바꿨으면 고르지 않은 것으로 보고 그렇다고 알린다", () => {
  const options = categoryOptionsOf([
    { categoryId: 1, name: "커피", isActive: true, children: [{ categoryId: 11, name: "라떼", isActive: true }] },
    { categoryId: 2, name: "디저트", isActive: true, children: [] },
  ]);
  const pick = (parent: string, child = "") => pickedCategoryOf(options, { parent, child });
  assert.deepEqual([pick(""), pick("2"), pick("1"), pick("1", "11")], [{ categoryId: null, isGone: false }, { categoryId: 2, isGone: false }, { categoryId: null, isGone: false }, { categoryId: 11, isGone: false }]);
  assert.deepEqual([pick("9"), pick("1", "12")], [{ categoryId: null, isGone: true }, { categoryId: null, isGone: true }]);
});

test("넣은 분류의 상태와 이름 - 저장하면 api 가 거절할 것만 막는다", () => {
  const categories = [
    { categoryId: 1, name: "커피", isActive: true, children: [{ categoryId: 11, name: "라떼", isActive: true }] },
    { categoryId: 2, name: "단종", isActive: false, children: [{ categoryId: 21, name: "옛 메뉴", isActive: true }] },
    { categoryId: 3, name: "디저트", isActive: true, children: [] },
  ];
  assert.deepEqual([11, 21, 1, 3, 9].map((id) => categoryStateOf(categories, id)), ["ok", "unused", "needsChild", "ok", "deleted"]);
  assert.deepEqual(blockedCategoryIds(categories, [11, 21, 1, 9], []), [21, 1, 9]);
  // 저장돼 있던 미사용 분류는 둘 수 있고, 지워진 것은 늘 막는다
  assert.deepEqual(blockedCategoryIds(categories, [21, 9], [21, 9]), [9]);
  assert.deepEqual(categoryNamesOf(categories)[11], "커피 › 라떼");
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

test("미리보기 - 세트 공통과 연결 상품을 모두 더하고, 끈 묶음 · 비활성 옵션은 뺀다", () => {
  const form = formOf(detail({ standardPriceAmount: 4000 }));
  form.optionSets = [
    { ...emptySet(), name: "컵", options: [option({ key: "a", name: "A", price: "500", isDefault: true }), option({ key: "b", name: "B", price: "300" })] },
    { ...emptySet(), name: "끔", isActive: false, options: [option({ key: "c", name: "C", price: "900", isDefault: true })] },
  ];
  const retired = setsOf([setDto(1, [optionDto({ isOptionProductActive: false })])])[0].options[0];
  form.components = [
    { ...form.components[0], optionSets: [{ ...emptySet(), name: "추가", options: [option({ key: "x", name: "샷", price: "500" }), retired] }] },
    { ...form.components[0], key: "second", optionSets: [] },
  ];
  const product = previewOf(form, []);
  assert.deepEqual(product.groups.flatMap((g) => g.sets.map((s) => s.options.map((o) => o.name))), [["A", "B"], ["샷"]]);
  assert.equal(totalOf(product, {}), 4500);
  assert.equal(totalOf(product, changeCount({}, product.groups[0].sets[0], product.groups[0].sets[0].options[1], 1)), 4300);
  assert.equal(totalOf(product, { x: 1 }), 5000);
});

test("옵션이 다 찼을 때 즐겨찾기는 빈 줄이 있어야 넣는다 - 이름만 지운 줄은 빈 줄이 아니다", () => {
  const full = Array.from({ length: 50 }, (_, i) => option({ key: String(i), name: `옵션 ${i}` }));
  assert.equal(canAddFavorite(full), false);
  assert.equal(canAddFavorite([...full.slice(1), option({ key: "price", price: "500" })]), false);
  assert.equal(canAddFavorite([...full.slice(1), option({ key: "blank" })]), true);
});

test("이미지만 실패한 안내", () => {
  assert.match(imageFailureText("put-503") ?? "", /저장하지 못했습니다.*이미지만 다시/);
  assert.match(imageFailureText("put-409") ?? "", /다른 관리자/);
  assert.match(imageFailureText("delete-409") ?? "", /다른 관리자/);
  assert.match(imageFailureText("put-400") ?? "", /다른 파일/);
  assert.match(imageFailureText("put-error") ?? "", /확인하지 못했습니다.*다르면/);
  // 빼기가 실패했는데 다시 올리라고 하지 않는다
  assert.match(imageFailureText("delete-503") ?? "", /다시 빼/);
  assert.match(imageFailureText("delete-error") ?? "", /남아 있으면/);
  assert.equal(imageFailureText("x"), null);
  assert.equal(imageFailureText(undefined), null);
});

test("중복 문구는 다른 줄을 고치거나 빼서 풀려도 내린다", () => {
  const [a, b, blank] = [{ ...emptyOption(), name: "샷" }, { ...emptyOption(), name: "샷" }, { ...emptyOption(), isDefault: true }];
  const before = [a, b, blank];
  assert.deepEqual(solvedOptions(before, before), [`option:${a.key}`]);
  assert.ok(solvedOptions(before, [{ ...a, name: "시럽" }, b, blank]).includes(`option:${b.key}`));
  assert.ok(solvedOptions(before, [b, blank]).includes(`option:${b.key}`));
  // 이름이 빈 다른 줄의 문구는 남긴다
  assert.ok(!solvedOptions(before, [b, blank]).includes(`option:${blank.key}`));
});

test("상품 리스트 복사본 기본 이름 - 짧으면 뒤에 「 복사본」을 붙인다", () => {
  assert.equal(productListCopyName("여름 메뉴"), "여름 메뉴 복사본");
});

test("상품 리스트 복사본 기본 이름 - 50자 원본은 원본 쪽을 잘라 50자에 맞춘다", () => {
  const copied = productListCopyName("가".repeat(NAME_MAX));
  assert.equal(copied.length, NAME_MAX);
  assert.equal(copied, "가".repeat(NAME_MAX - 4) + " 복사본");
});

test("상품 리스트 복사본 기본 이름 - 자른 자리의 끝 공백은 지운다", () => {
  assert.equal(productListCopyName("가".repeat(45) + " 나나나나"), "가".repeat(45) + " 복사본");
});

test("상품 리스트 복사본 기본 이름 - 46자는 자르지 않고 47자부터 잘라 늘 50자 이하다", () => {
  assert.equal(productListCopyName("가".repeat(46)), "가".repeat(46) + " 복사본");
  assert.equal(productListCopyName("가".repeat(47)), "가".repeat(46) + " 복사본");
  for (let n = 1; n <= NAME_MAX; n++) assert.ok(productListCopyName("가".repeat(n)).length <= NAME_MAX);
});

test("상품 리스트 복사본 기본 이름 - 자른 자리에 걸린 이모지는 반쪽을 남기지 않는다", () => {
  const out = productListCopyName("가".repeat(45) + "😀😀");
  assert.equal(out, "가".repeat(45) + " 복사본");
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(out));
});
