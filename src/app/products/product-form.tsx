"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button, FieldMessage, HelpTip, NoticeBand, Radio, RoundBox, Select, Textarea, TextField, useAction, useToast } from "@/components/common";
import { FieldBox, unknownResult } from "@/components/base-info/parts";
import { useCanOpen, usePagePermission } from "@/components/site/session-gate";
import { bff, BffError, isSessionExpired } from "@/lib/bff";
import type { EnumValue } from "@/lib/enums";
import type { ProductChoices, ProductDetail, ProductTaxType, ProductType } from "@/lib/products";
import type { StoreImageFileType } from "@/lib/store-types";
import { BadgePill } from "../product-badges/badge-pill";
import { createProductAction, deleteProductImageAction, putProductImageAction, updateProductAction } from "./actions";
import { OptionEditor } from "./option-editor";
import { OptionHelpDialog } from "./option-help";
import { OrderPreview } from "./order-preview";
import { previewOf } from "./order-preview-model";
import { Fold, ImageField, Section, type ImageValue } from "./product-form-parts";
import {
  BADGE_MAX,
  blockedCategoryIds,
  bodyOf,
  bundleOfError,
  CATEGORY_GONE,
  categoryLabel,
  categoryNamesOf,
  categoryOptionsOf,
  categoryStateOf,
  CLOSED,
  COMMON,
  componentLabels,
  DESCRIPTION_MAX,
  emptyForm,
  formatPrice,
  formOf,
  isBlank,
  isClosedOnly,
  NAME_MAX,
  isSameToSave,
  mergeCategoryIds,
  pickedCategoryOf,
  problemsOf,
  syncOptions,
  TRANSLATED_NAME_MAX,
  type BadgeRef,
  type OptionSetForm,
  type ProductErrors,
  type ProductForm,
} from "./product-form-model";
import { useBpPath } from "./product-parts";
import { isGoneMessage, withBack } from "./products-query";
import { SetComposer } from "./set-composer";
import { TargetStoresField } from "./target-stores";

const TRANSLATED = [["nameEn", "영어"], ["nameJa", "일본어"], ["nameZhHans", "중국어 간체"], ["nameZhHant", "중국어 번체"]] as const;
const TYPE_NOTE: Record<ProductType, string> = { SINGLE: "상품 하나를 팝니다. 옵션을 붙일 수 있습니다.", SET: "단일 상품을 여러 개 묶어 팝니다." };
const SIDE_LINK = "ml-auto text-[13px] font-normal text-erp-link hover:underline";

type Failure = { title: string; detail?: string };

/** 단위 상품 등록 · 수정 폼. product 가 없으면 등록이다 */
export function ProductFormView({
  product: loadedProduct,
  choices: loaded,
  enums,
  imageTypes,
  backHref,
}: {
  product?: ProductDetail;
  choices: ProductChoices;
  enums: { types: EnumValue[]; taxTypes: EnumValue[] };
  imageTypes: StoreImageFileType[];
  backHref: string;
}) {
  // 폼을 연 때의 상세로 고정한다 - 알림 종의 router.refresh() 로 화면이 다시 그려져 새 상세가 와도 폼은 옛 값이라, 새 상세와 비교하면 다른 관리자가 고친 것을 모르고 덮어쓴다
  const [product] = useState(loadedProduct);
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const can = usePagePermission();
  const canOpenBadges = useCanOpen("/product-badges");
  const canOpenOptions = useCanOpen("/option-products");
  const canOpenCategories = useCanOpen("/categories");
  const create = useAction(createProductAction, { kind: "create" });
  const update = useAction(updateProductAction, { kind: "update" });
  const putImage = useAction(putProductImageAction, { text: "목록 이미지를 저장하는 중입니다." });
  const deleteImage = useAction(deleteProductImageAction, { text: "목록 이미지를 저장하는 중입니다." });

  const [form, setForm] = useState<ProductForm>(() => (product ? formOf(product) : emptyForm()));
  const { choices, seenBadges, seenCategoryNames, savedCategoryIds, updatedAt, isStale, settle } = useFresh(loaded, product, {
    onOptions: (optionProducts) => setForm((prev) => syncOptions(prev, optionProducts)),
    onCategories: (before, after) => {
      setForm((prev) => ({ ...prev, categoryIds: mergeCategoryIds(prev.categoryIds, before, after) }));
      toast("카테고리 정보 관리에서 바뀐 이 상품의 카테고리를 반영했습니다.");
    },
  });
  const [errors, setErrors] = useState<ProductErrors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  // 저장을 마치고 옮기는 동안에도 잠가 둔다 - 다시 눌리면 새 상품이 하나 더 생긴다
  const saving = useRef(false);
  const [bundle, setBundle] = useState(COMMON);
  const [picking, setPicking] = useState({ parent: "", child: "" });
  const [image, setImage] = useState<ImageValue>({ file: null, removed: false });
  const [extraOpen, setExtraOpen] = useState(() => !!product && (!!product.image || product.badges.length > 0 || TRANSLATED.some(([key]) => product[key])));
  const [storesOpen, setStoresOpen] = useState(() => !!product && !product.isAllStores);
  const [helpOpen, setHelpOpen] = useState(false);

  const closedStores = product?.stores.filter((s) => s.storeStatusCode === CLOSED) ?? [];
  // 활성 뱃지 + 이미 단 비활성 뱃지(빼기만 된다). 폼을 연 뒤 비활성이 된 뱃지도 고른 것이면 남겨야 뺄 수 있다
  const badges: BadgeRef[] = choices.badges.map((b) => ({ ...b, isActive: true }));
  for (const b of [...(product?.badges ?? []), ...seenBadges]) if (!badges.some((x) => x.productBadgeId === b.productBadgeId)) badges.push({ ...b, isActive: false });
  const categories = categoryOptionsOf(choices.categories);
  const parent = categories.find((c) => String(c.categoryId) === picking.parent);
  const isSet = form.productType === "SET";
  const labels = componentLabels(form.components);
  const bundles = [
    { key: COMMON, title: "세트 공통", sets: form.optionSets },
    ...(isSet ? form.components.map((c, i) => ({ key: c.key, title: labels[i], sets: c.optionSets })) : []),
  ];
  const current = bundles.find((b) => b.key === bundle) ?? bundles[0];

  /** 값을 바꾸고, 그 칸의 오류와 저장 실패 띠를 내린다 */
  const change = (next: Partial<ProductForm> | ((prev: ProductForm) => Partial<ProductForm>), ...fields: string[]) => {
    setForm((prev) => ({ ...prev, ...(typeof next === "function" ? next(prev) : next) }));
    setFailure(null);
    if (fields.length) setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !fields.includes(key))));
  };
  const setBundleSets = (key: string, sets: OptionSetForm[], ...fields: string[]) =>
    change((prev) => (key === COMMON ? { optionSets: sets } : { components: prev.components.map((c) => (c.key === key ? { ...c, optionSets: sets } : c)) }), ...fields);

  const handleType = (productType: ProductType) => {
    if (productType === form.productType) return;
    if (productType === "SINGLE" && form.components.length) return toast(`세트에 넣은 상품 ${form.components.length}개를 모두 빼야 단일 상품으로 바꿀 수 있습니다.`);
    if (productType === "SET" && product?.setProductCount) return toast(`세트 상품 ${product.setProductCount}개에 연결된 상품이라 세트 상품으로 바꿀 수 없습니다.`);
    setBundle(COMMON);
    change({ productType }, "components");
  };

  // ---------- 카테고리 ----------
  const categoryNameOf = (id: number) => seenCategoryNames[id] ?? "(이름을 알 수 없는 카테고리)";
  // 저장돼 있던 미사용 분류는 꼬리표만 「미사용」이고 막지 않는다 - 새로 넣은 것 · 지워진 것만 저장 전에 막는다(blockedCategoryIds)
  const CATEGORY_STATE = { deleted: "삭제됨", unused: "미사용", needsChild: "2단계 선택 필요" } as const;
  /** 지금 고른 분류. 고르다 말았거나 그 사이 지워졌으면 null */
  const picked = pickedCategoryOf(categories, picking);
  const pickedCategory = picked.categoryId;
  const withPicked = (ids: number[]) => (pickedCategory === null || ids.includes(pickedCategory) ? ids : [...ids, pickedCategory]);
  const handlePicking = (next: typeof picking) => {
    setPicking(next);
    change({}, "category");
  };
  const handleAddCategory = () => {
    if (picked.isGone) {
      setPicking({ parent: "", child: "" });
      return setErrors((prev) => ({ ...prev, category: CATEGORY_GONE }));
    }
    if (pickedCategory === null) return setErrors((prev) => ({ ...prev, category: picking.parent ? "카테고리 2단계를 선택해 주세요." : "카테고리를 선택해 주세요." }));
    change((prev) => ({ categoryIds: withPicked(prev.categoryIds) }), "category");
    setPicking({ parent: "", child: "" });
  };

  const handleBadge = (badge: BadgeRef) => {
    const isOn = form.badgeIds.includes(badge.productBadgeId);
    if (!isOn && form.badgeIds.length >= BADGE_MAX) return toast(`상품 뱃지는 ${BADGE_MAX}개까지 고를 수 있습니다.`);
    change({ badgeIds: isOn ? form.badgeIds.filter((id) => id !== badge.productBadgeId) : [...form.badgeIds, badge.productBadgeId] });
  };

  // ---------- 저장 ----------
  const [queued, setQueued] = useState(0);
  const handleSave = async () => {
    if (saving.current) return;
    setFailure(null);
    // 새 탭에서 돌아와 바뀐 값을 받는 중이면 다 받은 뒤 새 값으로 저장한다 - 옛 값으로 나가면 화면과 다른 가격이 저장되거나 혼자 쓰는데도 409 가 난다
    if (isStale()) {
      saving.current = true;
      setBusy(true);
      const isFresh = await settle();
      saving.current = false;
      setBusy(false);
      if (isFresh) setQueued((n) => n + 1);
      else setFailure({ title: "바뀐 카테고리 · 뱃지 · 옵션을 불러오지 못해 저장하지 않았습니다. 잠시 뒤 다시 저장해 주세요." });
      return;
    }
    // [추가]를 누르지 않은 카테고리 - 다 골랐으면 함께 저장하고, 2단계를 안 골랐으면 막는다
    const next = { ...form, categoryIds: withPicked(form.categoryIds) };
    const { name, ...rest } = problemsOf(next, { canEmptyStores: isClosedOnly(product?.stores ?? []) });
    const blocked = blockedCategoryIds(choices.categories, next.categoryIds, savedCategoryIds);
    const category = picked.isGone
      ? CATEGORY_GONE
      : picking.parent && pickedCategory === null
        ? "카테고리 2단계를 선택해 주세요."
        : blocked.length
          ? `${blocked.map((id) => `「${categoryNameOf(id)}」`).join(", ")}을(를) 빼고 저장해 주세요. 지워졌거나 새로 넣을 수 없는 카테고리입니다.`
          : null;
    // 사라진 선택은 비운다 - 칸은 이미 비어 보여 다시 골라도 바뀌지 않는다
    if (picked.isGone) setPicking({ parent: "", child: "" });
    const found: ProductErrors = {
      ...(name ? { name } : {}),
      ...(category ? { category } : {}),
      ...rest,
    };
    const [first] = Object.keys(found);
    if (first) {
      // 걸린 칸이 다른 옵션 탭 · 접힌 묶음 안이면 먼저 펼쳐야 옮길 수 있다
      flushSync(() => {
        setErrors(found);
        const errorBundle = bundleOfError(next, first);
        if (errorBundle) setBundle(errorBundle);
        if (found.stores) setStoresOpen(true);
      });
      const el = document.getElementById(`field-${first}`);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
      return;
    }
    saving.current = true;
    setBusy(true);
    setErrors({});
    const stop = (failed: Failure) => {
      saving.current = false;
      setBusy(false);
      setFailure(failed);
    };
    let id: number;
    let saved: string;
    if (product) {
      const result = await update(product.productId, { ...bodyOf(next), updatedAt: updatedAt ?? product.updatedAt }).catch(unknownResult("저장"));
      if (!result.ok && result.status === 404 && isGoneMessage(result.message)) {
        toast("이미 지워진 상품입니다.");
        return router.push(at(backHref));
      }
      if (!result.ok)
        return stop({
          title: result.message,
          // 409 는 그 사이 다른 관리자가 고친 것 말고도 있다(비활성 옵션 · 연결된 상품 등) - 그때는 이유만 보인다
          detail: result.message.startsWith("다른 관리자가 먼저") ? "입력한 값은 그대로 두었습니다. 상세 화면에서 바뀐 내용을 확인한 뒤 다시 수정해 주세요." : undefined,
        });
      id = product.productId;
      saved = result.updatedAt;
    } else {
      const result = await create(bodyOf(next)).catch(unknownResult("등록"));
      if (!result.ok) return stop({ title: result.message });
      id = result.productId;
      saved = result.updatedAt;
    }
    // 상품은 저장됐다 - 이미지가 실패해도 다시 등록하지 않고, 상세로 가서 이미지만 다시 올리게 안내한다
    // 저장됐다는 것은 먼저 알린다 - 이미지를 올리다 로그인이 만료되면 여기서 멈춰, 저장되지 않은 줄 알고 또 등록할 수 있다
    toast("saved");
    const failed = await saveImage(id, saved);
    router.push(at(withBack(`/products/${id}${failed ? `?imageFailed=${failed}` : ""}`, backHref)));
  };

  /** 목록 이미지 저장. savedAt 은 방금 저장한 상품의 updatedAt - 그 사이 다른 관리자가 바꾼 이미지를 덮어쓰지 않게 보낸다. 실패하면 한 일과 HTTP 상태(모르면 error)를 돌려준다(imageFailureText) */
  const saveImage = async (id: number, savedAt: string): Promise<string | null> => {
    if (!image.file && !(image.removed && product?.image)) return null;
    const data = new FormData();
    if (image.file) data.append("file", image.file, image.file.name);
    const result = await (image.file ? putImage(id, data, savedAt) : deleteImage(id, savedAt)).catch(unknownResult("목록 이미지 저장"));
    if (result.ok) return null;
    return `${image.file ? "put" : "delete"}-${result.status ?? "error"}`;
  };

  // 새 값을 받느라 미룬 저장 - 받은 값이 폼에 들어간 다음 그림에서 다시 부른다
  const saveQueued = useEffectEvent(() => void handleSave());
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(() => saveQueued());
    return () => clearTimeout(timer);
  }, [queued]);

  // ---------- 입력 진행 ----------
  const basicLeft = [form.name.trim(), form.price].filter((v) => !v).length;
  const need = isSet ? 3 : 2;
  const got = 2 - basicLeft + (isSet && form.components.length ? 1 : 0);
  const allSets = bundles.flatMap((b) => b.sets);
  const optionCount = allSets.reduce((n, s) => n + s.options.filter((o) => !isBlank(o)).length, 0);
  const storeText = form.isAllStores ? "전체" : `${(form.stores.length + closedStores.length).toLocaleString("ko-KR")}개점`;
  const progress: { href: string; label: string; text: string; isMissing?: boolean }[] = [
    { href: "#product-type", label: "상품 종류", text: enums.types.find((t) => t.value === form.productType)?.label ?? form.productType },
    { href: "#product-basic", label: "기본 정보", text: basicLeft ? `필수 ${2 - basicLeft} / 2` : "완료", isMissing: basicLeft > 0 },
    ...(isSet ? [{ href: "#product-set", label: "세트 구성", text: form.components.length ? `상품 ${form.components.length}개` : "1개 이상 필요", isMissing: !form.components.length }] : []),
    { href: "#product-options", label: "옵션", text: allSets.length ? `묶음 ${allSets.length} · 옵션 ${optionCount}` : "없음 (선택)" },
    { href: "#product-stores", label: "대상 점포", text: storeText },
  ];

  const describe = (field: string) => ({ id: `field-${field}`, "aria-invalid": !!errors[field], "aria-describedby": errors[field] ? `field-${field}-error` : undefined });
  const message = (field: string) => <FieldMessage id={`field-${field}-error`} message={errors[field]} />;

  return (
    <>
      <div className="flex items-center gap-[6px]">
        <h2 className="mr-auto text-[18px] font-semibold text-erp-ink">
          상품 {product ? "수정" : "등록"}
          {product && <span className="ml-[8px] text-[14px] font-medium text-erp-label">{product.productCode}</span>}
        </h2>
        <Button variant="off" disabled={busy} onClick={() => router.push(at(product ? withBack(`/products/${product.productId}`, backHref) : backHref))}>
          취소
        </Button>
        <Button disabled={busy} onClick={() => void handleSave()}>
          저장
        </Button>
      </div>
      {failure && <NoticeBand title={failure.title} detail={failure.detail} />}

      <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-[24px]">
        <div className="flex min-w-0 flex-col gap-[24px]">
          <Section id="product-type" title="상품 종류">
            <div role="radiogroup" aria-label="상품 종류" className="grid grid-cols-2 gap-[12px]">
              {enums.types.map((type) => {
                const value = type.value as ProductType;
                const isOn = form.productType === value;
                return (
                  <label
                    key={value}
                    className={`flex cursor-pointer flex-col gap-[4px] rounded-[4px] border px-[16px] py-[12px] transition-colors duration-150 ease-out has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-erp-brand ${isOn ? "border-erp-brand bg-erp-thead-bg" : "border-erp-field-line bg-white hover:border-erp-brand"}`}
                  >
                    <Radio label={type.label} name="productType" value={value} checked={isOn} onChange={() => handleType(value)} />
                    <span className="text-[13px] text-erp-label">{TYPE_NOTE[value]}</span>
                  </label>
                );
              })}
            </div>
          </Section>

          <Section id="product-basic" title="기본 정보">
            <FieldBox id="field-name" label="상품명" required aside={<Count length={form.name.length} max={NAME_MAX} />}>
              <TextField {...describe("name")} placeholder="상품명" maxLength={NAME_MAX} autoComplete="off" value={form.name} onChange={(e) => change({ name: e.target.value }, "name")} />
              {message("name")}
            </FieldBox>
            <FieldBox
              id="field-category"
              label="카테고리"
              aside={
                canOpenCategories && (
                  <Link href={at("/categories")} target="_blank" rel="noopener" className={SIDE_LINK}>
                    카테고리 정보 관리 ›
                  </Link>
                )
              }
            >
              <div className="grid grid-cols-[1fr_1fr_auto] gap-[6px]">
                <Select {...describe("category")} aria-label="카테고리 1단계" disabled={!categories.length} value={picking.parent} onChange={(e) => handlePicking({ parent: e.target.value, child: "" })}>
                  <option value="">{categories.length ? "1단계 선택" : "등록된 카테고리가 없습니다."}</option>
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select aria-label="카테고리 2단계" disabled={!parent || parent.isLeaf} value={picking.child} onChange={(e) => handlePicking({ ...picking, child: e.target.value })}>
                  <option value="">{parent?.isLeaf ? "하위 분류 없음" : "2단계 선택"}</option>
                  {parent?.children.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Button variant="soft" disabled={!categories.length} onClick={handleAddCategory}>
                  추가
                </Button>
              </div>
              {message("category")}
              {form.categoryIds.length > 0 && (
                <ul aria-label="넣은 카테고리" className="flex flex-wrap gap-[6px]">
                  {form.categoryIds.map((id) => (
                    <li key={id} className="inline-flex h-[28px] items-center gap-[6px] rounded-[2px] border border-erp-thead-line bg-erp-thead-bg pr-[4px] pl-[8px] text-[14px] text-erp-ink">
                      {categoryNameOf(id)}
                      {categoryStateOf(choices.categories, id) !== "ok" && <span className="text-[13px] text-erp-label">{CATEGORY_STATE[categoryStateOf(choices.categories, id) as keyof typeof CATEGORY_STATE]}</span>}
                      <button
                        type="button"
                        aria-label={`${categoryNameOf(id)} 빼기`}
                        onClick={() => change({ categoryIds: form.categoryIds.filter((x) => x !== id) }, "category")}
                        className="grid size-[20px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 hover:bg-white hover:text-erp-ink"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[13px] text-erp-label">여러 개 넣을 수 있습니다. 넣은 카테고리마다 그 분류에 상품이 보입니다.</p>
            </FieldBox>
            <div className="grid grid-cols-2 items-start gap-[24px]">
              <FieldBox id="field-price" label="표준가격" required>
                <span className="flex items-center gap-[6px] text-[14px] text-erp-ink">
                  <span className="w-[200px] [&>input]:text-right">
                    <TextField {...describe("price")} inputMode="numeric" placeholder="0" autoComplete="off" value={form.price} onChange={(e) => change({ price: formatPrice(e.target.value) }, "price")} />
                  </span>
                  원
                </span>
                {message("price")}
              </FieldBox>
              <FieldBox label="과세 구분" required>
                <div role="radiogroup" aria-label="과세 구분" className="flex h-[34px] items-center gap-[18px]">
                  {enums.taxTypes.map((t) => (
                    <Radio key={t.value} label={t.label} name="taxType" checked={form.taxType === t.value} onChange={() => change({ taxType: t.value as ProductTaxType })} />
                  ))}
                </div>
              </FieldBox>
            </div>
            <FieldBox id="field-description" label="상품소개" aside={<Count length={form.description.length} max={DESCRIPTION_MAX} />}>
              <Textarea {...describe("description")} rows={3} placeholder="상품소개" maxLength={DESCRIPTION_MAX} value={form.description} onChange={(e) => change({ description: e.target.value }, "description")} />
              {message("description")}
            </FieldBox>

            <Fold title="더 입력하기" note="이미지 · 상품 뱃지 · 다국어 이름" open={extraOpen} onToggle={() => setExtraOpen(!extraOpen)}>
              <ImageField saved={product?.image ?? null} types={imageTypes} blocked={!can.update} value={image} onChange={setImage} />
              <FieldBox
                label="상품 뱃지"
                aside={
                  <>
                    <HelpTip
                      floating
                      label="상품 뱃지 도움말"
                      text={`최대 ${BADGE_MAX}개(이미 단 비활성 뱃지 포함)까지 고를 수 있습니다.\n고른 뱃지는 주문 화면의 상품 이미지 또는 상품명에 그 색으로 보입니다.\n뱃지는 상품 뱃지 관리에서 등록합니다.`}
                    />
                    <span className="text-[13px] font-normal text-erp-muted">
                      {form.badgeIds.length} / {BADGE_MAX}
                    </span>
                    {canOpenBadges && (
                      <Link href={at("/product-badges")} target="_blank" rel="noopener" className={SIDE_LINK}>
                        상품 뱃지 관리 ›
                      </Link>
                    )}
                  </>
                }
              >
                {badges.length ? (
                  <div role="group" aria-label="상품 뱃지" className="flex flex-wrap gap-[6px]">
                    {badges.map((b) => {
                      const isOn = form.badgeIds.includes(b.productBadgeId);
                      // 비활성 뱃지는 빼고 나면 다시 달 수 없어 감춘다
                      if (!b.isActive && !isOn) return null;
                      const off = form.badgeIds.length >= BADGE_MAX ? "cursor-not-allowed opacity-40" : "hover:border-erp-brand";
                      return (
                        <button
                          key={b.productBadgeId}
                          type="button"
                          aria-pressed={isOn}
                          onClick={() => handleBadge(b)}
                          className={`inline-flex max-w-full items-center gap-[4px] rounded-[2px] border p-[5px] text-[13px] transition-colors duration-150 ease-out ${isOn ? "border-erp-brand bg-erp-thead-bg" : `border-erp-field-line bg-white ${off}`}`}
                        >
                          <BadgePill name={b.name} color={b.color} />
                          {!b.isActive && <span className="text-erp-label">비활성</span>}
                          {isOn && <span aria-hidden="true">×</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[14px] text-erp-muted">등록된 상품 뱃지가 없습니다.</p>
                )}
              </FieldBox>
              <FieldBox label="다국어 이름">
                <div className="grid grid-cols-2 gap-[6px]">
                  {TRANSLATED.map(([key, language]) => (
                    <TextField key={key} aria-label={`${language} 이름`} placeholder={language} maxLength={TRANSLATED_NAME_MAX} autoComplete="off" value={form[key]} onChange={(e) => change({ [key]: e.target.value })} />
                  ))}
                </div>
              </FieldBox>
            </Fold>
          </Section>

          {isSet && (
            <Section id="product-set" title="세트 구성">
              <SetComposer
                selfId={product?.productId}
                components={form.components}
                errors={errors}
                onAdd={(component) => change((prev) => ({ components: [...prev.components, component] }), "components")}
                onAsk={(key, ask) => change((prev) => ({ components: prev.components.map((c) => (c.key === key ? { ...c, ask } : c)) }), `ask:${key}`)}
                onImport={(key, sets) => {
                  change((prev) => ({ components: prev.components.map((c) => (c.key === key ? { ...c, ask: undefined, optionSets: [...c.optionSets, ...sets] } : c)) }), `ask:${key}`);
                  setBundle(key);
                }}
                onRemove={(key) => change((prev) => ({ components: prev.components.filter((c) => c.key !== key) }), `ask:${key}`)}
                onOpenOptions={(key) => {
                  setBundle(key);
                  document.getElementById("product-options")?.scrollIntoView({ block: "start" });
                }}
              />
            </Section>
          )}

          <Section
            id="product-options"
            title="옵션"
            aside={
              <>
                <button type="button" onClick={() => setHelpOpen(true)} className="text-[13px] font-medium text-erp-link hover:underline">
                  옵션 입력 방법
                </button>
                {canOpenOptions && (
                  <Link href={at("/option-products")} target="_blank" rel="noopener" className={SIDE_LINK}>
                    옵션 상품 관리 ›
                  </Link>
                )}
              </>
            }
          >
            {isSet && form.components.length > 0 && (
              <div role="group" aria-label="옵션을 고칠 곳" className="flex w-fit max-w-full flex-wrap overflow-hidden rounded-[2px] border border-erp-button-line">
                {bundles.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    aria-pressed={b.key === current.key}
                    onClick={() => setBundle(b.key)}
                    className="flex h-[32px] items-center gap-[6px] border-erp-button-line bg-white px-[12px] text-[14px] text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink [&+&]:border-l"
                  >
                    {b.title}
                    <span className="text-[12px] font-normal text-erp-label">{b.sets.length ? `묶음 ${b.sets.length}` : "옵션 없음"}</span>
                  </button>
                ))}
              </div>
            )}
            <OptionEditor
              key={current.key}
              sets={current.sets}
              choices={choices.optionProducts}
              errors={errors}
              onChange={(sets, ...fields) => setBundleSets(current.key, sets, ...fields)}
            />
          </Section>

          <section id="product-stores" className="scroll-mt-[24px]">
            <Fold title="대상 점포" note={form.isAllStores ? "전체 점포" : storeText} open={storesOpen} onToggle={() => setStoresOpen(!storesOpen)}>
              <TargetStoresField value={form} closed={closedStores} options={choices.stores} error={errors.stores} onChange={({ isAllStores, stores }) => change({ isAllStores, stores }, "stores")} />
            </Fold>
          </section>
        </div>

        {/* 스크롤해도 따라오고, 화면보다 길면 이 안에서 스크롤한다. 298 = 헤더 · 제목 줄 · 본문 여백 */}
        <aside className="sticky top-0 flex max-h-[calc(100dvh-298px)] min-h-[320px] flex-col gap-[12px] overflow-y-auto">
          <RoundBox title="입력 진행" action={<span className="text-[13px] font-medium text-erp-label">필수 {got} / {need}</span>}>
            <ul className="flex flex-col">
              {progress.map((p) => (
                <li key={p.href} className="border-t border-erp-divider">
                  <a href={p.href} className="flex h-[38px] items-center text-[14px] text-erp-label hover:text-erp-ink">
                    {p.label}
                    <span className={`ml-auto font-medium ${p.isMissing ? "text-erp-off" : "text-erp-ink"}`}>{p.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </RoundBox>
          <OrderPreview product={previewOf(form, badges)} />
        </aside>
      </div>
      <OptionHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}

/**
 * 카테고리 정보 · 상품 뱃지 · 옵션 상품 관리는 새 탭으로 연다 - 같은 탭으로 옮기면 쓰던 값을 모두 잃는다. 다른 탭 · 창에서 돌아오면(그 링크로 연 탭이 아니어도) 카테고리 · 뱃지 · 옵션 선택지를 새로 받고,
 * 이미 넣은 옵션 줄도 새 값에 맞춘다(onOptions). 수정이면 상세도 받아, 이 폼이 저장하는 값이 카테고리 말고 그대로일 때 새 updatedAt 으로 저장하고
 * 카테고리 정보 관리에서 바뀐 배정을 폼에 합친다(isSameToSave · onCategories). 비교 기준(saved)도 그 상세로 바꾼다. 받는 중이거나 받지 못했으면 isStale 이고, settle 은 다 받을 때까지 기다린다(못 받았으면 다시 받는다).
 * router.refresh() 는 쓰지 않는다 - 다른 관리자가 먼저 고친 것을 모르고 덮어쓰게 된다.
 */
function useFresh(
  loaded: ProductChoices,
  product: ProductDetail | undefined,
  { onOptions, onCategories }: { onOptions: (optionProducts: ProductChoices["optionProducts"]) => void; onCategories: (before: number[], after: number[]) => void },
) {
  const [fresh, setFresh] = useState<Pick<ProductChoices, "badges" | "categories" | "optionProducts"> | null>(null);
  // 한 번이라도 받은 뱃지 - 고른 뒤 비활성 · 삭제돼 선택지에서 빠져도 폼에서 뺄 수 있게 남긴다
  const [seenBadges, setSeenBadges] = useState(loaded.badges);
  // 한 번이라도 본 분류 이름 - 새 탭에서 지운 분류도 넣어 둔 꼬리표는 이름을 보인다
  const [seenCategoryNames, setSeenCategoryNames] = useState(() => ({ ...namesOf(product), ...categoryNamesOf(loaded.categories) }));
  // 저장된 상세 - 새 상세와 견줄 기준이고, 저장돼 있던 분류는 미사용이어도 그대로 둘 수 있다
  const [saved, setSaved] = useState(product);
  const [updatedAt, setUpdatedAt] = useState(product?.updatedAt);
  const toast = useToast();
  // 창에 돌아온 뒤 새 값을 다 받아 폼에 맞추기 전까지 true
  const stale = useRef(false);
  const loading = useRef<Promise<boolean> | null>(null);
  const turn = useRef(0);
  const productId = product?.productId;
  /** 새로 받아 폼에 맞춘다 - 맞췄으면 true. 받는 사이 다시 시작했으면 나중 것의 결과를 따른다 */
  const load = () => {
    const mine = ++turn.current;
    const run = (async (): Promise<boolean> => {
      try {
        // 상세를 먼저 받는다 - 나중에 받으면 선택지를 받은 뒤 바뀐 가격을 화면이 모른 채 저장한다
        const detail = productId === undefined ? undefined : await bff<ProductDetail>(`/products/${productId}`);
        const { badges, categories, optionProducts } = await bff<ProductChoices>("/products/choices");
        if (turn.current !== mine) return loading.current ?? !stale.current;
        setFresh({ badges, categories, optionProducts });
        setSeenBadges((prev) => [...badges, ...prev.filter((b) => !badges.some((x) => x.productBadgeId === b.productBadgeId))]);
        onOptions(optionProducts);
        setSeenCategoryNames((prev) => ({ ...prev, ...namesOf(detail), ...categoryNamesOf(categories) }));
        if (saved && detail && isSameToSave(saved, detail)) {
          const [before, after] = [saved, detail].map((d) => d.categories.map((c) => c.categoryId).sort((a, b) => a - b)); // 순서는 api 가 카테고리 화면 순서로 다시 정렬해 내려오므로 집합으로 견준다
          if (before.join() !== after.join()) onCategories(before, after);
          setUpdatedAt(detail.updatedAt);
          setSaved(detail);
        }
        loading.current = null;
        stale.current = false;
        return true;
      } catch (e) {
        if (turn.current !== mine) return loading.current ?? !stale.current;
        loading.current = null;
        if (isSessionExpired(e)) return false;
        // 그 사이 지워진 상품 - 저장을 막지 않는다. 저장이 404 를 받아 안내하고 목록으로 보낸다(handleSave)
        if (e instanceof BffError && e.status === 404 && isGoneMessage(e.message)) {
          stale.current = false;
          return true;
        }
        console.error("상품 선택지 다시 받기 실패", e);
        toast("바뀐 카테고리 · 뱃지 · 옵션을 불러오지 못했습니다. 다른 창에 다녀오면 다시 불러옵니다.");
        return false;
      }
    })();
    loading.current = run;
    return run;
  };
  const handleFocus = useEffectEvent(() => {
    stale.current = true;
    void load();
  });
  useEffect(() => {
    const listen = () => handleFocus();
    // 화면을 떠나면 받던 값은 버린다
    const drop = () => {
      turn.current += 1;
      loading.current = null;
    };
    window.addEventListener("focus", listen);
    return () => {
      drop();
      window.removeEventListener("focus", listen);
    };
  }, []);
  return {
    choices: fresh ? { ...loaded, ...fresh } : loaded,
    seenBadges,
    seenCategoryNames,
    savedCategoryIds: saved?.categories.map((c) => c.categoryId) ?? [],
    updatedAt,
    isStale: () => stale.current,
    settle: () => loading.current ?? load(),
  };
}

const namesOf = (detail: ProductDetail | undefined): Record<number, string> => Object.fromEntries(detail?.categories.map((c) => [c.categoryId, categoryLabel(c)]) ?? []);

const Count = ({ length, max }: { length: number; max: number }) => (
  <span className="ml-auto text-[13px] font-normal text-erp-muted">
    {length} / {max}
  </span>
);
