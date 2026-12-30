// 가격 리스트 등록. 목업 docs/mockup/master/prices-new.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 이름 · 유형(일반 · 프로모션) · 상품 리스트(등록 뒤 바꿀 수 없음) · 프로모션 기간 · 상품 가격을 한 화면에서 넣는다(PL-31 ~ 35).
// 배치(2026-11-30 사용자 지정): 맨 위 줄 왼쪽 「유형」 카드, 오른쪽 「기간」(프로모션일 때만 — 일반이면 사라지고 유형 자리는 그대로),
// 둘째 줄 「가격 리스트 이름 | 상품 리스트」. 상품 리스트를 고르면 그 상품이 아래 가격 표에 펼쳐진다. [취소] · [등록]은 제목 줄 오른쪽.
// render 의 state: in(일반 입력 중, 이 화면) · promo(프로모션 입력 중, prices-new-promotion.mjs) · miss(모두 비우고 [등록]을 누른 모양, prices-new-error.mjs).
// [등록]을 누르면 걸린 칸 바로 아래 빨간 문구를 보이고 첫 오류 칸으로 옮긴다. 통과하면 상세로 간다.
// 2026-12-09 기초정보 회의(만들기로 함): 프로모션이면 상품 리스트에 「표준 상품 리스트」(단위 상품이 자동으로 담긴다. 점포 상품 관리에서 기본 · 기간 상품 리스트로 표준 상품 리스트를 건 점포가 쓴다 - 2026-12-11 사용자 결정)도 고를 수 있다.
// 프로모션 가격 표의 기준가격은 표준가격 · 일반 가격 리스트 중에서 고른다(master-price-parts gridShell).
// 2026-12-10 회의: 고른 기준가격은 [등록] 때 함께 저장한다 — 등록 뒤 상세에서 같은 기준가격이 보인다.
import * as ui from "../../ui.mjs";
import { group, req } from "../../biz-form.mjs";
import { erpHeader } from "../../site.mjs";
import { href, priceHref, productHref } from "../../master-parts.mjs";
import { LIST_ITEMS, errSlot, gridItems, gridScript, gridShell, listName } from "../../master-price-parts.mjs";

const SAMPLES = {
  in: { type: "general", name: "상권 특가", list: "summer", from: "", to: "", prices: { PD000001: 3200, PD000002: 3700 } },
  promo: { type: "promotion", name: "12월 연말 할인", list: "basic", from: "2026-12-01", to: "2026-12-31", prices: { PD000001: 2700, PD000004: 3800 } },
  miss: { type: "general", name: "", list: "", from: "", to: "", prices: {}, submit: true },
};
// 상품 리스트 선택지 — 이름 · 상품 수
const LIST_KEYS = ["basic", "summer", "fall", "std"];
const listOption = (k) => `${listName(k)} · 상품 ${LIST_ITEMS[k].length}개${k === "std" ? " (단위 상품 · 프로모션만)" : ""}`;

export const render = ({ A, R }, { state = "in" } = {}) => {
  const s = SAMPLES[state];
  const promo = s.type === "promotion";

  // 유형 — 두 장의 선택 카드(고르면 회청 테두리 · 옅은 바탕). 46px 높이 체계 안에서 라디오 동그라미 + 이름
  const typeCard = (value, label) =>
    `<label class="flex h-[46px] cursor-pointer items-center gap-[10px] rounded-[4px] border border-erp-panel-line bg-white px-[16px] text-[15px] font-medium text-erp-ink transition-colors duration-150 ease-out hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-erp-brand">` +
    `<span class="relative grid size-[20px] shrink-0 place-items-center"><input type="radio" name="price-type" value="${value}" class="peer absolute inset-0 appearance-none rounded-full border border-erp-field-line bg-white transition-[border-color] duration-150 ease-out checked:border-erp-brand"${s.type === value ? " checked" : ""}><span class="pointer-events-none size-[8px] scale-75 rounded-full bg-erp-brand opacity-0 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:scale-100 peer-checked:opacity-100"></span></span>${label}</label>`;
  const typeField = group(req("유형"), `<div role="radiogroup" aria-label="유형" class="grid grid-cols-2 gap-[12px]">${typeCard("general", "일반")}${typeCard("promotion", "프로모션")}</div>`);

  // 기간 — 시작 · 종료 필수, 종료일은 시작일 이후. 며칠 동안인지 옆에 센다
  const periodField = `<div data-period${promo ? "" : " hidden"} class="flex min-w-px flex-col gap-[8px]">${group(
    req("기간"),
    `<div class="flex items-center gap-[10px]"><div data-from class="w-[160px]">${ui.dateField(A, { label: "시작일", value: s.from })}</div><span class="text-erp-label">~</span><div data-to class="w-[160px]">${ui.dateField(A, { label: "종료일", value: s.to })}</div><span data-days class="text-[14px] text-erp-label"></span></div>`,
  )}${errSlot("period")}</div>`;

  const nameField = `<div class="flex min-w-px flex-col gap-[8px]">${group(req("가격 리스트 이름"), ui.textField({ id: "pn-name", value: s.name, maxlength: 30, placeholder: "가격 리스트 이름", autocomplete: "off", "aria-label": "가격 리스트 이름" }))}${errSlot("name")}</div>`;
  const listField = `<div class="flex min-w-px flex-col gap-[8px]">${group(
    req("상품 리스트"),
    ui.select(["선택", ...LIST_KEYS.map(listOption)], { id: "pn-list", value: s.list ? listOption(s.list) : "선택", "aria-label": "상품 리스트" }),
  )}${errSlot("list")}</div>`;

  // 두 줄을 따로 둔다 — 기간이 사라져도 둘째 줄(이름 | 상품 리스트)이 첫 줄로 올라오지 않고, 기간은 상품 리스트와 같은 열에 선다
  const twoCols = (a, b) => `<div class="grid grid-cols-2 items-start gap-[24px]">${a}${b}</div>`;
  const basic = ui.formGroup("기본 정보", twoCols(typeField, periodField), twoCols(nameField, listField));

  // 상품 가격 — 상품 리스트를 고르기 전엔 빈 안내, 고르면 가격 표
  const prices =
    `<div data-grid-box${s.list ? "" : " hidden"}>${gridShell(A, { title: "상품 가격", right: '<span data-pn-filled class="text-[14px] text-erp-ink"></span>', isNew: true })}</div>` +
    `<section data-grid-empty${s.list ? " hidden" : ""} class="flex flex-col gap-[12px]"><h3 class="flex min-h-[34px] items-center text-[15px] font-semibold text-erp-ink">상품 가격</h3><p class="flex h-[92px] items-center justify-center border border-erp-thead-line text-[14px] text-erp-muted">상품 리스트를 선택해 주세요.</p></section>`;

  const cfg = {
    state: s,
    keys: LIST_KEYS,
    lists: Object.fromEntries(LIST_KEYS.map((k) => [k, gridItems(k)])),
    productHref: productHref(R, "act"),
    done: { general: priceHref(R, "yeok"), promotion: priceHref(R, "win") },
  };
  const PAGE_SCRIPT = `<script type="application/json" id="price-cfg">${JSON.stringify(cfg)}</script><script>
document.addEventListener("DOMContentLoaded", () => {
  const cfg = JSON.parse(document.getElementById("price-cfg").textContent);
  const $ = (s) => document.querySelector(s);
  const name = $("#pn-name"), list = $("#pn-list"), fromIn = $("[data-from] input"), toIn = $("[data-to] input");
  let grid = null;
  const promo = () => document.querySelector('input[name="price-type"]:checked').value === "promotion";
  const key = () => cfg.keys[list.selectedIndex - 1];
  const err = (k, msg) => { const e = $('[data-err="' + k + '"]'); e.textContent = msg || ""; e.hidden = !msg; };
  const info = () => { if (grid) $("[data-pn-filled]").innerHTML = '가격 입력한 상품 <b class="font-semibold">' + grid.filled() + " / " + grid.size() + "</b>개"; };
  // 상품 리스트 · 유형이 바뀌면 표를 새로 그린다(빈 칸 글자가 유형마다 다르다). prices 는 견본 값
  const paint = (prices) => {
    const k = key();
    $("[data-grid-box]").hidden = !k;
    $("[data-grid-empty]").hidden = !!k;
    grid = k ? PriceGrid.mount($("[data-pg]"), { promo: promo(), isNew: true, productHref: cfg.productHref, items: cfg.lists[k].map((it) => ({ ...it, base: prices && prices[it.code] != null ? prices[it.code] : null })), onChange: info }) : null;
    info();
  };
  // 표준 상품 리스트는 프로모션만 — 일반을 고르면 선택지를 숨기고, 골라 둔 것은 풀린다
  const stdOpt = () => {
    const o = list.options[cfg.keys.indexOf("std") + 1];
    o.hidden = o.disabled = !promo();
    if (!promo() && key() === "std") list.selectedIndex = 0;
  };
  stdOpt();
  const days = () => {
    const n = Math.round((new Date(toIn.value) - new Date(fromIn.value)) / 864e5) + 1;
    $("[data-days]").textContent = isNaN(n) || n < 1 ? "" : n + "일 동안";
  };
  document.addEventListener("change", (e) => {
    if (e.target.name === "price-type") { $("[data-period]").hidden = !promo(); err("period"); stdOpt(); paint(); }
    if (e.target === list) { err("list"); paint(); }
  });
  ["input", "change"].forEach((t) => document.addEventListener(t, (e) => {
    if (e.target === name) err("name");
    if (e.target === fromIn || e.target === toIn) { err("period"); days(); }
  }));
  // 화면 순서대로 검사한다 — 유형 · 기간 줄이 이름 · 상품 리스트 줄보다 먼저다
  const submit = () => {
    let first = null;
    if (promo()) {
      const f = fromIn.value.trim(), t = toIn.value.trim();
      if (!f || !t) { err("period", "기간을 입력해 주세요."); first = first || (f ? toIn : fromIn); }
      else if (t < f) { err("period", "종료일은 시작일 이후로 선택해 주세요."); first = first || toIn; }
    }
    if (!name.value.trim()) { err("name", "가격 리스트 이름을 입력해 주세요."); first = first || name; }
    if (!key()) { err("list", "상품 리스트를 선택해 주세요."); first = first || list; }
    if (first) { first.scrollIntoView({ block: "center" }); first.focus({ preventScroll: true }); return; }
    window.erpToast && window.erpToast("가격 리스트를 등록했습니다.");
    // 프로모션은 고른 기준가격을 함께 저장한다 — 상세가 같은 기준가격으로 열린다(2026-12-10 회의, 데모라 주소 ?ref= 로 넘긴다)
    setTimeout(() => (location.href = promo() ? cfg.done.promotion + "?ref=" + encodeURIComponent(grid ? grid.ref() : "") : cfg.done.general), 900);
  };
  document.addEventListener("click", (e) => { if (e.target.closest("[data-submit]")) submit(); });
  paint(cfg.state.prices);
  days();
  if (cfg.state.submit) submit();
});
</script>`;

  const cancel = ui.button("취소", { variant: "off", href: href(R, promo ? "prices-promotion.html" : "prices.html") });
  const submit = ui.button("등록", { "data-submit": true });
  const body = ui.detailBody(
    ui.sectionHead("가격 리스트 등록", cancel + submit) + `<div class="flex flex-col gap-[24px]">${basic}${prices}</div>` + gridScript(A) + PAGE_SCRIPT,
  );
  const title = { in: "가격 리스트 등록", promo: "가격 리스트 등록 · 프로모션", miss: "가격 리스트 등록 · 필수 누락" }[state];
  return { title, html: ui.erpFrame({ header: erpHeader(A, R), title: "가격 정보 관리", body }) };
};

export default (ctx) => render(ctx);
