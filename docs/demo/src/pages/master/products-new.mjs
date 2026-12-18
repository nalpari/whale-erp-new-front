// 상품 등록 · 수정. 목업 docs/mockup/master/products-new.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 위에서 아래로 상품 종류 → 기본 정보 → 세트 구성(세트 상품만) → 옵션 → 대상 점포(접어 둔 선택 묶음)를 채우고,
// 오른쪽에 스크롤을 따라오는 입력 진행 · 주문 화면 미리보기를 둔다. 취소 · 저장은 다른 등록 화면처럼 묶음 제목 줄 오른쪽이다(시설물 등록과 같다).
// render 의 mode: "create"(등록) · "edit"(수정 — ?edit=act|set), sample: "single"(바닐라 크림 콜드브루 입력 중) · "act"(아메리카노 PD000001) · "set"(세트 PD000012),
// errors: [저장]을 눌러 필수 칸이 걸린 견본(products-new-error.mjs) — 걸린 칸 바로 아래 빨간 문구만, 알럿 · 띠 없음.
// 근거: PL-10 ~ 15(상품 · 과세 · 새 상품 비활성), PL-20 ~ 22(표준 카테고리 배정), PL-44 ~ 47(옵션 SET · 세트 연결 상품), PL-48(상품 뱃지).
// 목업과 다른 점: 미사용 2단계 카테고리는 고를 수 없다(사용자 지정). 도움말 · 설명 문구와 단계 번호는 두지 않는다(사용자 지정) — 상품 뱃지 도움말 · 대상 점포 안내만 둔다.
// 2026-12-09 기초정보 회의: 노출 순서 칸을 없앴다(카테고리 정보 관리의 배정 상품 순서로 정한다).
// 2026-12-15 사용자 지정: 「마케팅 표시」 · 「온도」를 「상품 뱃지」(2026-12-16 이름 확정, 전 「뱃지 표시」) 한 칸으로 합쳤다. 값은 공통코드가 아니라 상품 뱃지 관리(product-badges)에서 BP 가 등록한
// 활성 뱃지이고, 등록한 순서로 한 줄에 그 뱃지 색으로 보인다(분류는 2026-12-16 사용자 지정으로 없앴다). 상품 하나에 최대 3개 - 다 고르면 나머지는 흐린 채 금지 커서로 막고, 누르면 토스트로 알린다. 비활성 뱃지는 새로 고를 수 없고 이미 단 것만 남는다. 판매 점포는 「대상 점포」로 — 기본은 전체, 고르면 고른 점포에만 보인다.
import * as ui from "../../ui.mjs";
import * as f from "../../biz-form.mjs";
import * as c from "../../config-parts.mjs";
import { erpHeader, STORES, link } from "../../site.mjs";
import { infoTip } from "../../staff-parts.mjs";
import { CATEGORIES, PRODUCTS, categoriesOf, href, productOf, thumb, OPTION_PRODUCTS, PRODUCT_OPTIONS, SET_OPTIONS, optionOf, BADGES, BADGE_MAX, PRODUCT_BADGES, badgeStyle } from "../../master-parts.mjs";

// 옵션 상품(옵션 상품 관리의 예시와 같다) [이름, 코드, 추가 가격]
// 넷째 값은 활성 여부 — 비활성 옵션은 자동완성 후보에서 빼고(새로 고를 수 없다), 이미 고른 줄의 값 찾기에는 그대로 쓴다
const OPTS = OPTION_PRODUCTS.map(([name, code, price, on]) => [name, code, price, on]);
// 즐겨찾기 옵션 — 옵션 상품 관리에서 ☆ 로 넣은 순서(2026-11-30 사용자 지정)
const FAV = ["OP000001", "OP000002", "OP000005", "OP000006", "OP000004"].map((code) => OPTS.find((o) => o[1] === code));

// 단일 상품이 가진 옵션 SET — 세트에 넣을 때 「가져오기」로 복사한다. 세트 상품은 세트 구성 후보에서 빠진다(PL-46)
// dq = 기본 수량(수량 옵션을 처음부터 골라 둘 수량, 0 = 기본 선택 아님)
const opt = (name, max = 0, dq = 0) => ({ name, price: OPTS.find((o) => o[0] === name)[2], max, dq, dflt: dq > 0 });
// 단일 상품의 옵션 SET — 공용 데이터(master-parts PRODUCT_OPTIONS)를 이 화면 모양으로 바꾼다
const SETS_OF = Object.fromEntries(
  Object.entries(PRODUCT_OPTIONS).map(([code, sets]) => [code, sets.map((st) => ({ name: st.name, req: st.req, multi: st.multi, opts: st.opts.map(([c, max, dq]) => opt(optionOf(c)[0], max, dq)) }))]),
);
const PRODS = PRODUCTS.filter((p) => p[2] === "SINGLE").map(([code, name]) => [name, code, SETS_OF[code] ?? []]);

// 대상 점포 후보 — 모든 점포를 고를 수 있다(목업 data-pool 과 같다). 상품은 표준 상품 리스트를 건 점포에만 보인다(2026-12-11 사용자 결정 - 상품 방식을 없애 흐린 점포도 없앴다)
const SALE_STORES = ["ST000001", "ST000002", "ST000005", "ST000006", "ST000007"].map((code) => {
  const s = STORES.find((x) => x[0] === code);
  return [s[1], s[0], s[2]];
});

// 화면 견본 — 기본 정보 값 · 옵션 SET(common = 세트 공통 또는 단일 상품의 옵션) · 세트 연결 상품
const SAMPLES = {
  single: {
    type: "single",
    name: "바닐라 크림 콜드브루",
    cat: ["커피", "콜드브루"],
    price: 4800,
    desc: "콜드브루 위에 바닐라 크림을 올린 음료입니다.",
    common: [
      { name: "추가", multi: true, opts: [opt("샷 추가", 3), opt("바닐라 시럽")] },
      { name: "얼음 양", opts: [opt("얼음 많이")] },
    ],
    links: [],
  },
  // 저장을 눌러 걸린 견본 — 2단계를 안 고른 카테고리 · 빈 표준가격 · 이름 없는 옵션 묶음
  error: {
    type: "single",
    name: "바닐라 크림 콜드브루",
    cat: ["커피", ""],
    price: "",
    desc: "",
    common: [{ name: "", multi: true, err: true, opts: [opt("샷 추가", 3)] }],
    links: [],
  },
};
// 수정 견본은 기초정보 공용 데이터(master-parts PRODUCTS)의 값을 쓴다 — 상세 · 목록과 이름 · 가격 · 카테고리가 맞게
const fromProduct = (code, extra) => {
  const p = productOf(code);
  const [, name, type, price, , cat] = p;
  const [c1 = "", c2 = ""] = cat ? cat.split(" › ") : [];
  // 카테고리는 여러 개 — 첫 번째는 cat, 모두는 cats(꼬리표로 둔다)
  return { type: type === "SET" ? "set" : "single", code, name, price, cat: [c1, c2], cats: categoriesOf(p).map((c) => c.split(" › ")), ...extra };
};
SAMPLES.act = fromProduct("PD000001", {
  desc: "에스프레소에 물을 더한 깔끔한 기본 커피입니다.",
  badges: PRODUCT_BADGES.PD000001,
  en: "Americano",
  common: SETS_OF.PD000001,
  links: [],
});
// 세트 상품은 카테고리 미배정(master-parts) - 수정 화면도 카테고리를 비워 둔다. 카테고리는 필수가 아니다(2026-12-10 회의)
SAMPLES.set = fromProduct("PD000012", {
  desc: "아메리카노 두 잔과 치즈케익 한 조각 세트입니다.",
  common: SET_OPTIONS.PD000012.common.map((st) => ({ name: st.name, req: st.req, multi: st.multi, opts: st.opts.map(([c, max]) => opt(optionOf(c)[0], max)) })),
  links: [
    { code: "PD000001", sets: SETS_OF.PD000001 },
    { code: "PD000001", sets: SETS_OF.PD000001 },
    { code: "PD000011", sets: [] },
  ],
});

// 공통 모양 조각
const SELECT_CLS = ui.select(["x"]).match(/class="([^"]+)"/)[1];
const RB = ui.rowButton("x").match(/class="([^"]+)"/)[1];
const RBP = ui.rowButton("x", { variant: "primary" }).match(/class="([^"]+)"/)[1];
const DROPDOWN =
  "absolute top-[calc(100%+4px)] right-0 left-0 z-20 max-h-[288px] overflow-y-auto overscroll-contain rounded-[2px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]";
// 넣은 카테고리 꼬리표 — 「커피 › 아메리카노 ×」(값은 「1단계|2단계」)
const CHIP_CLS = "inline-flex h-[28px] items-center gap-[6px] rounded-[2px] border border-erp-thead-line bg-erp-thead-bg pr-[4px] pl-[8px] text-[14px] text-erp-ink";
const CHIP_DEL_CLS = "grid size-[20px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 hover:bg-white hover:text-erp-ink";
const catChip = (a, b) =>
  `<li data-cat-chip="${a}|${b || ""}" class="${CHIP_CLS}">${b ? `${a} › ${b}` : a}<button type="button" data-cat-del aria-label="${b ? `${a} › ${b}` : a} 빼기" class="${CHIP_DEL_CLS}">×</button></li>`;
const ERR = (t, on) => `<p data-err role="alert" class="text-[13px] leading-[1.5] text-erp-off"${on ? "" : " hidden"}>${t}</p>`;
const label = (t, right = "") => `<span class="flex items-center gap-[6px] text-[14px] font-medium text-erp-label"><span class="truncate">${t}</span>${right}</span>`;
const counter = (id, value, max) => `<span class="ml-auto text-[13px] font-normal text-erp-muted" data-count="${id}">${String(value).length} / ${max}</span>`;
const fieldBox = (html) => `<div data-field class="flex min-w-px flex-1 flex-col gap-[8px]">${html}</div>`;
// 묶음 상자(1팀 FormGroup 모양) — 오른쪽 입력 진행에서 이 id 로 옮겨 온다
const section = (id, title, body, { hidden = false, right = "", help = "" } = {}) =>
  `<section id="${id}" class="flex w-full scroll-mt-[24px] flex-col gap-[10px]"${hidden ? " data-set-only hidden" : ""}><div class="flex items-center gap-[6px]"><h3 class="${help ? "" : "flex-1 "}text-[15px] font-semibold text-erp-ink">${title}</h3>${help ? `${help}<span class="flex-1"></span>` : ""}${right}</div><div class="flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">${body}</div></section>`;
// 옵션 도움말 - 「옵션」 제목 옆 i 아이콘에 마우스를 올리거나 키보드로 닿으면 쓰는 법을 그림과 함께 띄운다(2026-12-11 사용자 지정).
// 처음 쓰는 사람용이라 길다 - 최상위 레이어(popover)에 띄워 창 안에 맞추고, 상자 위로 마우스를 옮겨도 닫히지 않아 안에서 스크롤할 수 있다.
// 그림은 이 데모 상품 수정(아메리카노) 화면을 찍어 번호를 붙인 것이다 - assets/img/option-guide-edit.png · option-guide-preview.png
const OPTION_HELP_ROWS = [
  ["옵션 묶음 이름", "손님 주문 화면에 보이는 묶음 제목입니다. 예: 원두 선택, 추가, 사이즈"],
  ["필수", "켜면 손님이 이 묶음에서 옵션을 꼭 골라야 주문할 수 있습니다."],
  ["다중선택", "켜면 여러 개를 고를 수 있고, 끄면 하나만 고릅니다."],
  ["옵션 이름", "옵션 상품 관리에 등록한 옵션을 찾아 고릅니다. 없는 이름을 쓰면 「새 옵션」으로 함께 등록됩니다."],
  ["추가 가격", "이 옵션을 고르면 상품 가격에 더하는 금액입니다. 추가 금액이 없으면 비워 둡니다(0원)."],
  ["수량", "손님이 개수를 고르게 하려면 <b class=\"font-semibold\">최대</b>를 넣습니다. 비우면 개수 없이 고르기만 합니다. 최대를 넣으면 <b class=\"font-semibold\">기본</b> 칸이 생기고, 기본 수량은 가격에 포함됩니다 - 기본을 넘긴 개수만큼만 추가 가격을 더합니다. 기본을 비우면 개수와 상관없이 추가 가격은 한 번만 더합니다."],
  ["기본 선택", "주문 화면을 열 때 미리 골라 둘 옵션입니다. 묶음마다 하나만 됩니다."],
  ["사용", "끄면 지우지 않고 손님 화면에서만 숨깁니다. 묶음 줄의 사용은 묶음 전체를 숨깁니다."],
  ["즐겨찾기 옵션", "자주 쓰는 옵션을 눌러 바로 넣습니다. 옵션 상품 관리에서 ☆ 로 고릅니다."],
  ["옵션 직접 추가", "빈 줄을 하나 더 만들어 옵션을 넣습니다. 줄 끝 ×는 그 옵션을 뺍니다."],
];
const OPTION_HELP_NUM = "grid size-[20px] shrink-0 place-items-center rounded-full bg-[#4a7ae0] text-[12px] leading-none font-semibold text-white";
const OPTION_HELP_HEAD = "border-b border-erp-divider pb-[8px] text-[14px] font-semibold text-erp-ink";
const OPTION_HELP_DOT = `<span class="mt-[9px] size-[4px] shrink-0 rounded-full bg-erp-label"></span>`;
const optionHelp = (A) =>
  `<span class="relative inline-flex shrink-0" data-ohelp><button type="button" aria-label="옵션 도움말" aria-describedby="pf-ohelp" class="grid size-[16px] place-items-center rounded-full text-erp-muted transition-colors duration-150 hover:text-erp-brand focus-visible:text-erp-brand" data-ohelp-btn><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><rect x="7.3" y="7" width="1.4" height="5" rx="0.7" fill="#fff"/><circle cx="8" cy="4.8" r="0.9" fill="#fff"/></svg></button>` +
  `<div id="pf-ohelp" popover="manual" role="tooltip" data-ohelp-pop class="fixed inset-auto m-0 w-[min(880px,calc(100vw-32px))] translate-y-[4px] overflow-y-auto rounded-[6px] border border-erp-brand bg-white p-[20px] text-left text-[14px] leading-[1.6] font-normal text-erp-ink opacity-0 transition-[opacity,translate] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[open]:translate-y-0 data-[open]:opacity-100 motion-reduce:transition-none">` +
  `<div class="flex flex-col gap-[18px]">` +
  `<p class="border-b border-erp-divider pb-[10px] text-[15px] font-semibold">옵션 입력 방법</p>` +
  `<p class="rounded-[4px] border border-[#e8a33d]/50 bg-[#fff6e5] px-[14px] py-[10px] font-medium text-[#956013]">옵션은 손님이 주문할 때 함께 고르는 선택입니다. 「원두 선택」 · 「추가」처럼 같은 종류끼리 <b class="font-semibold">옵션 묶음</b>을 만들고, 묶음 안에 옵션을 넣습니다.</p>` +
  // 순서
  `<div class="flex flex-col gap-[8px]"><p class="${OPTION_HELP_HEAD}">이 순서로 씁니다</p><ol class="grid grid-cols-4 gap-[10px]">` +
  [
    `<b class="font-semibold">[옵션 묶음 만들기]</b>를 눌러 묶음을 만듭니다.`,
    `묶음 이름을 쓰고 <b class="font-semibold">필수 · 다중선택</b>을 정합니다.`,
    `묶음 안에 옵션을 넣고 가격 · 수량을 정합니다.`,
    `오른쪽 <b class="font-semibold">주문 화면 미리보기</b>로 손님 화면을 확인하고 저장합니다.`,
  ].map((t, i) => `<li class="flex flex-col gap-[2px] rounded-[4px] bg-erp-thead-bg px-[10px] py-[8px] text-[13px] leading-[1.5]"><span class="text-[12px] font-semibold text-[#4a7ae0]">STEP ${i + 1}</span><span>${t}</span></li>`).join("") +
  `</ol></div>` +
  // 칸마다
  `<div class="flex flex-col gap-[8px]"><p class="${OPTION_HELP_HEAD}">칸마다 이렇게 씁니다</p><div class="flex flex-col gap-[12px]">` +
  `<img src="${A}img/option-guide-edit.png" width="860" height="535" alt="옵션 묶음 입력 칸에 번호를 붙인 화면 - 원두 선택 묶음과 추가 묶음" class="h-auto w-full rounded-[4px] border border-erp-panel-line">` +
  `<ol class="grid grid-cols-2 gap-x-[24px] gap-y-[8px] text-[13px] leading-[1.5]">` +
  OPTION_HELP_ROWS.map(([name, text], i) => `<li class="flex gap-[8px]"><span class="${OPTION_HELP_NUM} mt-px">${i + 1}</span><span><b class="font-semibold">${name}</b> - ${text}</span></li>`).join("") +
  `</ol></div></div>` +
  // 손님 화면
  `<div class="flex flex-col gap-[8px]"><p class="${OPTION_HELP_HEAD}">위처럼 넣으면 손님 화면은 이렇습니다</p><div class="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-[18px]">` +
  `<img src="${A}img/option-guide-preview.png" width="300" height="327" alt="주문 화면 미리보기 - 원두 선택(필수)과 추가(여러 개, 샷 추가 1개 기본 선택)" class="rounded-[8px]">` +
  `<ul class="flex flex-col gap-[6px] text-[13px] leading-[1.5]">` +
  [
    `<b class="font-semibold">원두 선택</b>은 필수 · 하나만이라 손님이 꼭 하나를 골라야 합니다.`,
    `<b class="font-semibold">추가</b>는 다중선택이라 샷 추가와 바닐라 시럽을 함께 고를 수 있습니다.`,
    `<b class="font-semibold">샷 추가</b>는 최대 3 · 기본 1이라 처음부터 1개가 골라져 있고 3개까지 올립니다. 기본 1개는 가격에 포함되어, 2개로 올리면 500원, 3개면 1,000원이 더해집니다.`,
    `바닐라 시럽은 수량이 없어 고르면 500원이 한 번 더해집니다.`,
  ].map((t) => `<li class="flex gap-[8px]">${OPTION_HELP_DOT}<span>${t}</span></li>`).join("") +
  `</ul></div></div>` +
  // 세트 상품
  `<div class="flex flex-col gap-[8px]"><p class="${OPTION_HELP_HEAD}">세트 상품이면</p><ul class="flex flex-col gap-[6px] text-[13px] leading-[1.5]">` +
  [
    `옵션 위 버튼 줄에서 고칠 곳을 고릅니다. <b class="font-semibold">세트 공통</b>은 세트 전체에 한 번 묻는 옵션(예: 포장), 연결 상품 버튼은 그 상품에 붙는 옵션(예: 아메리카노 1의 원두 선택)입니다.`,
    `세트 구성에 상품을 넣을 때 그 상품의 옵션 묶음을 가져올 수 있습니다. 가져온 뒤에는 세트에서 따로 고칩니다.`,
  ].map((t) => `<li class="flex gap-[8px]">${OPTION_HELP_DOT}<span>${t}</span></li>`).join("") +
  `</ul></div>` +
  `</div></div></span>`;
// 옵션 도움말 열고 닫기 - 아이콘 · 상자 위에 있는 동안 열어 두고, 둘 다 벗어나면 조금 뒤에 닫는다. Esc 로도 닫힌다.
const OPTION_HELP_SCRIPT = String.raw`<script>
(() => {
  const wrap = document.querySelector("[data-ohelp]"); if (!wrap) return;
  const btn = wrap.querySelector("[data-ohelp-btn]"), pop = wrap.querySelector("[data-ohelp-pop]");
  let timer = 0;
  // 아이콘을 덮지 않게 아이콘 아래 · 위 중 넓은 쪽에 띄우고, 높이는 그 공간까지 - 넘치면 상자 안에서 스크롤한다
  const place = () => {
    const r = btn.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
    const below = vh - r.bottom - 24, above = r.top - 24, down = below >= above || below >= 600;
    pop.style.maxHeight = (down ? below : above) + "px";
    pop.style.top = pop.style.bottom = "auto";
    pop.style.left = Math.max(16, Math.min(r.left - 8, vw - pop.offsetWidth - 16)) + "px";
    if (down) pop.style.top = r.bottom + 8 + "px"; else pop.style.bottom = vh - r.top + 8 + "px";
  };
  const open = () => {
    clearTimeout(timer);
    if (pop.matches(":popover-open")) return;
    pop.showPopover();
    place();
    requestAnimationFrame(() => pop.toggleAttribute("data-open", true));
  };
  const close = () => { pop.removeAttribute("data-open"); if (pop.matches(":popover-open")) pop.hidePopover(); };
  const later = () => { clearTimeout(timer); timer = setTimeout(close, 150); };
  btn.addEventListener("mouseenter", open);
  btn.addEventListener("focus", open);
  btn.addEventListener("click", open);
  btn.addEventListener("mouseleave", later);
  btn.addEventListener("blur", later);
  pop.addEventListener("mouseenter", () => clearTimeout(timer));
  pop.addEventListener("mouseleave", later);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pop.matches(":popover-open")) { close(); btn.focus(); } });
  // 바깥을 굴리면 닫는다 - 상자 안을 굴리는 건 그대로 두고, 아이콘 · 상자 위에 마우스가 있으면(굴리다 아이콘에서 멈춤) 자리만 다시 잡는다
  addEventListener("scroll", (e) => {
    if (!pop.matches(":popover-open") || pop.contains(e.target)) return;
    if (btn.matches(":hover") || pop.matches(":hover")) place(); else close();
  }, true);
})();
</script>`;
// 접는 묶음(시설물 등록의 상세 정보 묶음과 같은 줄) — 이름 · 안에 든 항목 · 펼치기 / 접기
const chevron = `<svg viewBox="0 0 10 6" aria-hidden="true" class="size-[10px] shrink-0 stroke-erp-label transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open/fold:rotate-180 motion-reduce:transition-none"><path d="M1 1l4 4 4-4" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const fold = (title, hint, body, { attr = "", inner = "" } = {}) =>
  `<details ${attr} class="group/fold flex flex-col">` +
  `<summary class="flex h-[46px] cursor-pointer list-none items-center gap-[10px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] transition-colors duration-150 ease-out hover:border-erp-brand [&::-webkit-details-marker]:hidden">` +
  `<span class="shrink-0 text-[15px] font-semibold text-erp-ink">${title}</span><span class="shrink-0 text-[13px] font-medium text-erp-label">선택</span>` +
  `<span class="h-[11px] w-px shrink-0 bg-[#d9d9d9]"></span><span class="min-w-0 truncate text-[13px] text-erp-label"${inner}>${hint}</span>` +
  `<span class="ml-auto shrink-0 text-[13px] font-medium text-erp-label group-open/fold:hidden">펼치기</span><span class="ml-auto hidden shrink-0 text-[13px] font-medium text-erp-label group-open/fold:inline">접기</span>${chevron}</summary>` +
  `<div class="mt-[10px] flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">${body}</div></details>`;
// 뱃지 고르기 버튼 - 바탕 · 테두리는 그 뱃지 색, 글자는 흰색이고, 고르지 않으면 흐리게(40%), 고르면 또렷하게 앞에 체크를 붙인다(2026-12-15 사용자 지정)
const CHECK = `<svg viewBox="0 0 12 12" aria-hidden="true" class="hidden size-[11px] shrink-0 group-aria-pressed:block"><path d="M2.5 6.2l2.3 2.3 4.7-4.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const badgePick = ([code, name, color, on], picked, full) =>
  `<button type="button" aria-pressed="${picked}" data-badge="${code}" data-name="${name}" data-color="${color}"${on ? "" : ' title="비활성 뱃지 - 새로 고를 수 없습니다"'}${full && !picked ? ' aria-disabled="true"' : ""} class="group inline-flex h-[28px] items-center gap-[4px] rounded-full border px-[12px] text-[13px] font-semibold opacity-40 transition-opacity duration-150 ease-out hover:opacity-75 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-pressed:opacity-100" style="${badgeStyle(color)}">${CHECK}${name}${on ? "" : ' <span class="text-[12px] font-normal">(비활성)</span>'}</button>`;
// 등록한 순서로 — 활성 뱃지와, 비활성이어도 이미 단 뱃지
const badgeRow = (picked) => {
  const list = BADGES.filter((b) => b[3] || picked.includes(b[0]));
  const btns = list.length ? list.map((b) => badgePick(b, picked.includes(b[0]), picked.length >= BADGE_MAX)).join("") : `<span class="flex h-[30px] items-center text-[13px] text-erp-muted">등록된 활성 뱃지가 없습니다.</span>`;
  return `<div data-pick-many role="group" aria-label="상품 뱃지 · 최대 ${BADGE_MAX}개" class="flex flex-wrap gap-[6px]">${btns}</div>`;
};
// 상품 종류 카드(라디오)
const typeCard = (type, t, on) =>
  `<button type="button" role="radio" aria-checked="${on}" data-type="${type}" class="group flex h-[56px] items-center gap-[10px] rounded-[4px] border border-erp-panel-line bg-white px-[18px] text-left transition-colors duration-150 ease-out hover:border-erp-brand aria-checked:border-erp-brand aria-checked:bg-erp-thead-bg"><span class="grid size-[20px] shrink-0 place-items-center rounded-full border border-erp-field-line bg-white group-aria-checked:border-erp-brand"><span class="size-[8px] rounded-full bg-erp-brand opacity-0 transition-opacity duration-150 group-aria-checked:opacity-100"></span></span><b class="text-[16px] font-semibold text-erp-ink">${t}</b></button>`;
// 오른쪽 상자(DESIGN RoundBox 모양) — 미리보기 상자는 남는 높이를 채우고 안에서 스크롤한다
const sideBox = (title, right, body, grow = false) =>
  `<section class="flex ${grow ? "min-h-[240px] flex-1" : "shrink-0"} flex-col rounded-[8px] border border-[#c9d1de] bg-white px-[20px] py-[16px]"><div class="flex shrink-0 items-center gap-[6px] border-b border-[#c9d1de] pb-[12px]"><h3 class="flex-1 text-[15px] font-semibold text-erp-ink">${title}</h3>${right}</div><div class="flex min-h-0 flex-1 flex-col pt-[12px]">${body}</div></section>`;

const catOptions2 = (c1, c2) => {
  const kids = CATEGORIES.find((k) => k[0] === c1)?.[1] ?? [];
  return (
    `<option value="">${c1 && !kids.length ? "하위 분류 없음" : "2단계 선택"}</option>` +
    kids.map(([n, on]) => `<option value="${n}"${on ? "" : " disabled"}${n === c2 ? " selected" : ""}>${n}${on ? "" : " (미사용)"}</option>`).join("")
  );
};

export const render = ({ A, R }, { mode = "create", sample = "single", errors = false } = {}) => {
  const edit = mode === "edit";
  const s = SAMPLES[errors ? "error" : sample];
  const isSet = s.type === "set";

  // ① 상품 종류
  const kind = section("pf-s1", "상품 종류", `<div role="radiogroup" aria-label="상품 종류" class="grid grid-cols-2 gap-[12px]">${typeCard("single", "단일 상품", !isSet)}${typeCard("set", "세트 상품", isSet)}</div>`);

  // ② 기본 정보 - 필수 둘(상품명 · 표준가격)과 카테고리 · 과세 구분 · 상품소개(선택, 최대 50자 - 2026-12-16 사용자 지정, 전 「설명」 필수 200자), 나머지는 「더 입력하기」에 접는다.
  //   표준 카테고리는 필수가 아니다 - 비워도 저장된다. 1단계만 고르고 2단계를 비운 채면 막는다(2026-12-10 회의)
  const [c1, c2] = s.cat;
  const catErr = errors ? (c1 ? "카테고리 2단계를 선택해 주세요." : "카테고리를 선택해 주세요.") : "";
  // 표준 카테고리는 여러 개 넣는다 — 1 · 2단계를 고르고 [추가]하면 아래 꼬리표로 쌓이고 ×로 뺀다(2026-12-09 사용자 지정).
  // 수정 견본은 저장된 카테고리를 꼬리표로 두고 선택칸은 비운다. 오류 견본(2단계를 안 고름)은 선택칸에 그대로 둔다
  const kidsOf = (n) => CATEGORIES.find((k) => k[0] === n)?.[1] ?? [];
  const saved = s.cats ?? (!errors && c1 && (c2 || !kidsOf(c1).length) ? [[c1, c2]] : []);
  const [s1, s2] = saved.length ? ["", ""] : [c1, c2];
  const c1Opts = `<option value="">1단계 선택</option>` + CATEGORIES.map(([n]) => `<option value="${n}"${n === s1 ? " selected" : ""}>${n}</option>`).join("");
  const c2Kids = CATEGORIES.find((k) => k[0] === s1)?.[1] ?? [];
  const priceText = s.price === "" ? "" : Number(s.price).toLocaleString("ko-KR");
  const basic = section(
    "pf-s2",
    "기본 정보",
    fieldBox(
      label(f.req("상품명"), counter("pf-name", s.name, 50)) +
        `<input id="pf-name" class="${ui.FIELD}" maxlength="50" placeholder="상품명" aria-label="상품명" value="${s.name}" data-req="상품명을 입력해 주세요.">` +
        ERR("상품명을 입력해 주세요.", errors && !s.name),
    ) +
      fieldBox(
        label("카테고리", `<a class="ml-auto text-[13px] font-normal text-erp-link hover:underline" href="${href(R, "categories.html")}">카테고리 정보 관리 ›</a>`) +
          `<div class="grid grid-cols-[1fr_1fr_auto] gap-[6px]"><select id="pf-c1" aria-label="카테고리 1단계" class="${SELECT_CLS}">${c1Opts}</select><select id="pf-c2" aria-label="카테고리 2단계" class="${SELECT_CLS}"${c2Kids.length ? "" : " disabled"}>${catOptions2(s1, s2)}</select>${ui.button("추가", { variant: "soft", "data-cat-add": true })}</div>` +
          ERR(catErr || "카테고리를 선택해 주세요.", !!catErr) +
          `<ul data-cat-list data-chip-cls="${CHIP_CLS}" data-del-cls="${CHIP_DEL_CLS}" aria-label="넣은 카테고리" class="flex flex-wrap gap-[6px]"${saved.length ? "" : " hidden"}>${saved.map(([a, b]) => catChip(a, b)).join("")}</ul>` +
          `<p class="text-[13px] text-erp-label">여러 개 넣을 수 있습니다. 넣은 카테고리마다 그 분류에 상품이 보입니다.</p>`,
      ) +
      `<div class="grid grid-cols-2 items-start gap-[24px]">` +
      fieldBox(
        label(f.req("표준가격")) +
          `<span class="flex items-center gap-[6px] text-[14px] text-erp-ink"><span class="w-[200px]"><input id="pf-price" class="${ui.FIELD} pr-[10px] text-right" inputmode="numeric" maxlength="11" placeholder="0" aria-label="표준가격" value="${priceText}" data-req="표준가격을 입력해 주세요."></span>원</span>` +
          ERR("표준가격을 입력해 주세요.", errors && s.price === ""),
      ) +
      fieldBox(label(f.req("과세 구분")) + c.radios("pf-tax", ["과세", "면세", "비과세"], 0).replace('role="radiogroup"', 'role="radiogroup" aria-label="과세 구분"')) +
      `</div>` +
      fieldBox(
        label("상품소개", counter("pf-desc", s.desc, 50)) +
          ui.textarea({ id: "pf-desc", rows: 3, maxlength: 50, placeholder: "상품소개", "aria-label": "상품소개", value: s.desc }),
      ) +
      fold(
        "더 입력하기",
        "이미지 · 상품 뱃지 · 다국어 이름",
        fieldBox(label("목록 이미지") + `<div class="flex items-end gap-[12px]">${thumb(80)}${ui.button("이미지 올리기", { variant: "soft" })}</div>`) +
          fieldBox(
            label(
              "상품 뱃지",
              infoTip("상품 뱃지", "최대 3개(이미 단 비활성 뱃지 포함)까지 고를 수 있습니다.\n고른 뱃지는 주문 화면의 상품 이미지 또는 상품명에 그 색으로 보입니다.\n뱃지는 상품 뱃지 관리에서 등록합니다.") +
                `<span data-badge-n class="text-[13px] font-normal text-erp-muted">${(s.badges ?? []).length} / ${BADGE_MAX}</span>` +
                `<a class="ml-auto text-[13px] font-normal text-erp-link hover:underline" href="${href(R, "product-badges.html")}">상품 뱃지 관리 ›</a>`,
            ) + badgeRow(s.badges ?? []),
          ) +
          fieldBox(
            label("다국어 이름") +
              `<div class="grid grid-cols-2 gap-[6px]">${[
                ["영어", s.en ?? ""],
                ["일본어", ""],
                ["중국어 간체", ""],
                ["중국어 번체", ""],
              ]
                .map(([lang, v]) => ui.textField({ placeholder: lang, "aria-label": `${lang} 이름`, value: v }))
                .join("")}</div>`,
          ),
      ),
  );

  // ③ 세트 구성 — 세트 상품일 때만. 찾기 목록은 칸 아래로 떠서 아래 묶음 위에 겹친다(가려지지 않게 z-20)
  const setBox = section(
    "pf-s3",
    "세트 구성",
    `<div class="relative" data-ac="link"><input class="${ui.FIELD}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="세트에 넣을 상품" placeholder="상품명 또는 상품 코드" autocomplete="off"><div role="listbox" aria-label="단일 상품" hidden class="${DROPDOWN}"></div></div>` +
      `<ol data-links class="flex flex-col gap-[8px]"></ol>` +
      `<div data-links-empty class="rounded-[4px] border border-dashed border-erp-field-line py-[20px] text-center text-[14px] text-erp-muted">넣은 상품이 없습니다.</div>` +
      `<p data-links-err role="alert" class="text-[13px] leading-[1.5] text-erp-off" hidden>세트에 넣을 상품을 1개 이상 골라 주세요.</p>`,
    { hidden: !isSet },
  );

  // ④ 옵션 — 세트면 위 버튼 줄(세트 공통 · 연결 상품마다)로 고칠 곳을 고른다. SET 카드 · 옵션 줄은 스크립트가 그린다
  const options = section(
    "pf-s4",
    "옵션",
    `<div data-tabs role="group" aria-label="옵션을 고칠 곳" class="flex w-fit flex-wrap overflow-hidden rounded-[2px] border border-erp-button-line" hidden></div>` +
      `<div data-bundles class="flex flex-col gap-[12px]"></div>` +
      `<div class="flex items-center gap-[12px]">${ui.button("옵션 묶음 만들기", { variant: "soft", "data-set-add": true })}${ui.link("옵션 상품 관리 ›", href(R, "option-products.html"))}</div>`,
    { help: optionHelp(A) },
  );

  // ⑤ 대상 점포 — 선택. 비우면 표준 상품 리스트를 건 점포 전체, 고르면 그중 고른 점포에만 보인다(2026-12-11 사용자 결정). 접어 둔다
  const stores = `<section id="pf-s5" class="scroll-mt-[24px]">${fold(
    "대상 점포",
    "전체 점포",
    `<p class="text-[13px] leading-[1.6] text-erp-label">대상 점포를 고르지 않으면 표준 상품 리스트를 건 모든 점포에 보입니다. 점포를 고르면 그중 고른 점포에만 보입니다.</p>` +
    c.storePicker(A, { label: "대상 점포 찾기", clearLabel: "전체 제거", bulk: SALE_STORES, picked: [] }),
    { attr: "data-store-fold", inner: " data-store-hint" },
  )}</section>`;

  // 오른쪽 — 입력 진행 · 주문 화면 미리보기. 스크롤해도 본문 위에 붙어 따라온다
  const aside =
    `<aside class="sticky top-0 flex max-h-[calc(100dvh-298px)] min-h-0 flex-col gap-[12px] self-start">` +
    sideBox("입력 진행", `<span data-progress class="text-[13px] font-medium text-erp-label"></span>`, `<ul data-check class="flex flex-col divide-y divide-erp-divider"></ul>`) +
    sideBox(
      "주문 화면 미리보기",
      "",
      `<div data-pv class="flex min-h-0 flex-1 flex-col gap-[10px] overflow-y-auto"></div><div class="mt-[12px] flex shrink-0 items-baseline justify-between border-t border-erp-divider pt-[12px]"><span class="text-[14px] text-erp-label">손님 결제 금액</span><b data-total class="text-[18px] font-semibold text-erp-ink">0원</b></div>`,
      true,
    ) +
    `</aside>`;

  // 저장하면 상세로 — 새 상품은 활성 상품 상세, 수정은 그 상품의 상세
  // 새 상품은 비활성으로 만들어져(PL-13) 한 번도 활성 아닌 상품 상세로 간다
  const detail = href(R, edit ? (isSet ? "products-detail-set.html" : "products-detail.html") : "products-detail-never.html");
  const save = ui.button("저장", { href: detail, "data-save": true });
  const cancel = ui.button("취소", { variant: "off", href: edit ? detail : href(R, "products.html") });
  const title = edit ? `상품 수정${c.sub(s.code)}` : "상품 등록";

  const data = {
    opts: OPTS,
    fav: FAV,
    prods: PRODS,
    cats: CATEGORIES,
    common: s.common,
    links: (s.links ?? []).map((l) => ({ ...l, name: productOf(l.code)[1] })),
    field: ui.FIELD,
    rb: RB,
    rbp: RBP,
    dropdown: DROPDOWN,
    check: ui.checkbox(A, "", false, { "data-opt-dflt": true, "aria-label": "기본 선택" }),
  };

  const body = ui.detailBody(
    ui.sectionHead(title, cancel + save) +
      `<div class="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[24px]"><div class="flex min-w-0 flex-col gap-[24px]">${kind}${basic}${setBox}${options}${stores}</div>${aside}</div>` +
      `<script type="application/json" id="pf-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` +
      SCRIPT +
      OPTION_HELP_SCRIPT,
  );
  return {
    title: edit ? `상품 수정 · ${s.name}` : "상품 등록",
    html: ui.erpFrame({ header: erpHeader(A, R), title: "상품 정보 관리", body }),
  };
};

// 화면 동작 — 목업 products-new.html 의 스크립트를 데모 모양으로 옮겼다.
// 세트 구성 찾기 · 가져오기, 옵션 SET(필수 · 다중선택 · 사용 스위치, 기본 선택은 SET 마다 하나, 수량은 1~99 숫자 하나 · 비우면 수량 없음,
// 최대 수량을 넣으면 옆에 기본 수량 칸이 뜬다 — 넣으면 기본 선택이 켜지고 미리보기에 그 수량으로 골라진다, 최대 수량까지(2026-12-10 사용자 지정)),
// 즐겨찾기 옵션 칩, 옵션 이름 자동완성, 입력 진행, 주문 화면 미리보기(수량 [−] n [+] 은 최대 수량까지, 추가 가격은 수량과 상관없이 한 번), 저장 검사.
// 저장 검사에 걸리면 erp.js 의 공통 「저장」 처리(토스트 · 이동)보다 먼저 막는다 — 이 스크립트가 erp.js(defer)보다 먼저 붙는다.
const SCRIPT = String.raw`<script>
(() => {
  const D = JSON.parse(document.getElementById("pf-data").textContent);
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const norm = (s) => String(s).replace(/\s+/g, "").toLowerCase();
  const num = (s) => +(String(s || "").replace(/\D/g, "") || 0);
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const toast = (t) => window.erpToast && window.erpToast(t);
  const isSet = () => $('[data-type="set"]').getAttribute("aria-checked") === "true";
  let uid = 0;

  // ---------- 옵션 SET 카드 · 옵션 줄 ----------
  const COLS = "grid grid-cols-[minmax(200px,1fr)_150px_220px_64px_48px_26px] items-center gap-[10px]";
  const sw = (text, on, attr) =>
    '<label class="flex shrink-0 items-center gap-[8px] text-[14px] text-erp-ink">' + text +
    '<span class="relative inline-flex h-[20px] w-[36px] shrink-0"><input type="checkbox" role="switch" ' + attr + ' class="peer absolute inset-0 appearance-none rounded-full bg-erp-field-line transition-colors duration-150 ease-out checked:bg-erp-brand"' + (on ? " checked" : "") + '><span class="pointer-events-none absolute top-[2px] left-[2px] size-[16px] rounded-full bg-white transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:translate-x-[16px] motion-reduce:transition-none"></span></span></label>';
  const rb = (text, attr, primary) => '<button type="button" ' + attr + ' class="' + (primary ? D.rbp : D.rb) + '">' + text + "</button>";
  const known = (name) => D.opts.some((o) => norm(o[0]) === norm(name));
  function optRow(o) {
    o = o || {};
    const price = o.price != null && o.price !== "" ? Number(o.price).toLocaleString("ko-KR") : "";
    return '<div data-opt class="' + COLS + '">' +
      '<div class="flex min-w-0 items-center gap-[6px]"><div class="relative min-w-0 flex-1" data-ac="opt"><input class="' + D.field + '" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-label="옵션 이름" placeholder="옵션 이름" autocomplete="off" data-opt-name value="' + esc(o.name || "") + '"><div role="listbox" aria-label="옵션 상품" hidden class="' + D.dropdown + '"></div></div>' +
      '<span data-opt-new class="shrink-0 rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[4px] py-px text-[13px] font-medium text-erp-sub"' + (o.name && !known(o.name) ? "" : " hidden") + ">새 옵션</span></div>" +
      '<span class="flex items-center gap-[6px] text-[14px] text-erp-ink">+<span class="w-[96px]"><input class="' + D.field + ' pr-[10px] text-right" data-opt-price inputmode="numeric" maxlength="7" placeholder="0" aria-label="추가 가격" value="' + price + '"></span>원</span>' +
      // 수량 — 최대 수량을 넣으면 옆에 기본 수량 칸이 뜬다(2026-12-10 사용자 지정)
      '<span class="flex items-center gap-[12px] text-[14px] text-erp-ink"><span class="flex items-center gap-[6px]">최대<span class="w-[52px]"><input class="' + D.field + ' pr-[10px] text-right" data-opt-max inputmode="numeric" maxlength="2" placeholder="-" aria-label="최대 수량(비우면 수량 없음)" value="' + (o.max || "") + '"></span>개</span>' +
      '<span data-dq-wrap class="flex items-center gap-[6px]"' + (o.max > 0 ? "" : " hidden") + '>기본<span class="w-[52px]"><input class="' + D.field + ' pr-[10px] text-right" data-opt-dq inputmode="numeric" maxlength="2" placeholder="1" aria-label="기본 수량" value="' + (o.dq || "") + '"></span>개</span></span>' +
      '<div class="flex justify-center">' + (o.dflt ? D.check.replace('type="checkbox"', 'type="checkbox" checked') : D.check) + "</div>" +
      '<div class="flex justify-center">' + sw("", o.use !== false, 'aria-label="옵션 사용" data-opt-use') + "</div>" +
      '<button type="button" aria-label="옵션 빼기" data-opt-del class="grid size-[26px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 ease-out hover:bg-erp-subtle hover:text-erp-ink"><svg viewBox="0 0 8 8" class="size-[9px] stroke-current" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke-width="1.5" stroke-linecap="round" fill="none"></path></svg></button></div>';
  }
  function favChips(card) {
    const have = $$("[data-opt-name]", card).map((i) => norm(i.value));
    const left = D.fav.filter((o) => !have.includes(norm(o[0])));
    return '<span class="text-[13px] font-medium text-erp-label">즐겨찾기 옵션</span>' +
      (left.length
        ? left.map((o) => '<button type="button" data-fav-add="' + esc(o[1]) + '" class="inline-flex h-[26px] items-center gap-[6px] rounded-[2px] border border-dashed border-erp-brand-soft bg-white px-[10px] text-[13px] text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle">+ ' + esc(o[0]) + '<span class="text-erp-label">' + o[2].toLocaleString("ko-KR") + "</span></button>").join("")
        : '<span class="text-[13px] text-erp-muted">모두 넣었습니다.</span>');
  }
  function setCard(s) {
    s = s || {};
    return '<div data-set class="flex flex-col gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[16px] transition-opacity duration-150 ease-out data-[off]:opacity-50"' + (s.use === false ? " data-off" : "") + ">" +
      '<div class="flex items-center gap-[18px]"><span class="min-w-0 flex-1"><input class="' + D.field + ' font-semibold" data-set-name placeholder="옵션 묶음 이름" aria-label="옵션 묶음 이름" value="' + esc(s.name || "") + '"></span>' +
      sw("필수", !!s.req, 'data-rule-req') + sw("다중선택", !!s.multi, 'data-rule-multi') + sw("사용", s.use !== false, 'data-set-use') + rb("묶음 삭제", "data-set-del") + "</div>" +
      '<p data-set-err role="alert" class="-mt-[4px] text-[13px] leading-[1.5] text-erp-off"' + (s.err ? "" : " hidden") + ">옵션 묶음 이름을 입력해 주세요.</p>" +
      '<div class="' + COLS + ' border-b border-erp-divider pb-[8px] text-[13px] font-medium text-erp-label"><span>옵션 이름</span><span>추가 가격</span><span>수량</span><span class="text-center">기본 선택</span><span class="text-center">사용</span><span></span></div>' +
      '<div data-opts class="flex flex-col gap-[8px]">' + (s.opts && s.opts.length ? s.opts : [{}]).map(optRow).join("") + "</div>" +
      '<div data-fav class="flex flex-wrap items-center gap-[6px]"></div>' +
      "<div>" + rb("+ 옵션 직접 추가", "data-opt-add") + '</div><p data-opts-err role="alert" class="-mt-[4px] text-[13px] leading-[1.5] text-erp-off" hidden>필수 묶음에는 옵션을 1개 이상 넣어 주세요.</p></div>';
  }
  const refreshFav = (card) => ($("[data-fav]", card).innerHTML = favChips(card));

  // 묶음(세트 공통 · 연결 상품마다) — 단일 상품이면 common 하나만
  const bundleEl = (id) => $('[data-bundle="' + id + '"]');
  function ensureBundle(id) {
    if (!bundleEl(id)) $("[data-bundles]").insertAdjacentHTML("beforeend", '<div data-bundle="' + id + '" class="flex flex-col gap-[12px]"><div data-bempty class="rounded-[4px] border border-dashed border-erp-field-line py-[20px] text-center text-[14px] text-erp-muted">옵션이 없습니다.</div></div>');
    return bundleEl(id);
  }
  const syncBundle = (b) => ($("[data-bempty]", b).hidden = !!$("[data-set]", b));
  function addSet(id, s) {
    const b = ensureBundle(id);
    b.insertAdjacentHTML("beforeend", setCard(s));
    const card = b.lastElementChild;
    refreshFav(card);
    syncBundle(b);
    return card;
  }
  let cur = "common";
  function linkLabel(li) {
    const same = $$("[data-link]").filter((x) => x.dataset.code === li.dataset.code);
    return li.dataset.name + (same.length > 1 ? " " + (same.indexOf(li) + 1) : "");
  }
  const TAB = "flex h-[32px] items-center gap-[6px] border-erp-button-line px-[12px] text-[14px] transition-colors duration-150 ease-out [&+&]:border-l bg-white text-erp-label hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink";
  function drawTabs() {
    const tabs = $("[data-tabs]"), links = $$("[data-link]"), on = isSet() && links.length > 0;
    tabs.hidden = !on;
    if (!on || (cur !== "common" && !bundleEl(cur))) cur = "common";
    ensureBundle("common");
    const list = [["common", "세트 공통"]].concat(links.map((li) => [li.dataset.link, linkLabel(li)]));
    tabs.innerHTML = list.map((t) => {
      const b = bundleEl(t[0]), n = b ? $$("[data-set]", b).length : 0;
      return '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (t[0] === cur) + '" class="' + TAB + '">' + esc(t[1]) + '<span class="text-[12px] font-normal text-erp-label">' + (n ? "묶음 " + n : "옵션 없음") + "</span></button>";
    }).join("");
    $$("[data-bundle]").forEach((b) => (b.hidden = b.dataset.bundle !== cur));
    $$("[data-link]").forEach((li) => ($("[data-link-label]", li).textContent = linkLabel(li)));
  }

  // ---------- 세트 구성 ----------
  function addLink(p, sets) {
    const id = "L" + ++uid;
    const ask = sets === undefined && p[2].length;
    $("[data-links]").insertAdjacentHTML("beforeend",
      '<li data-link="' + id + '" data-code="' + p[1] + '" data-name="' + esc(p[0]) + '" class="flex flex-col gap-[8px] rounded-[4px] border border-erp-panel-line px-[12px] py-[10px]">' +
      '<div class="flex items-center gap-[10px]"><span data-num class="grid size-[22px] shrink-0 place-items-center rounded-full bg-erp-thead-bg text-[12px] font-semibold text-erp-sub"></span><b data-link-label class="text-[14px] font-semibold text-erp-ink"></b><span class="text-[13px] text-erp-label">' + p[1] + "</span>" +
      '<span class="ml-auto flex items-center gap-[6px]">' + rb("옵션 보기 · 고치기", "data-link-opts") + rb("빼기", "data-link-del") + "</span></div>" +
      (ask ? '<div data-ask class="flex flex-wrap items-center gap-[8px] rounded-[2px] bg-erp-thead-bg px-[10px] py-[8px] text-[13px] text-erp-ink"><span class="min-w-0 flex-1">「' + esc(p[0]) + "」에 옵션 묶음 " + p[2].length + "개(" + p[2].map((s) => esc(s.name)).join(" · ") + ")가 있습니다. 이 세트에도 가져올까요?</span>" + rb("가져오기", "data-ask-yes", true) + rb("옵션 없이", "data-ask-no") + "</div>" : "") +
      "</li>");
    ensureBundle(id);
    (sets || []).forEach((s) => addSet(id, s));
    renum(); drawTabs(); update();
    return $('[data-link="' + id + '"]');
  }
  function importSets(li) {
    const p = D.prods.find((x) => x[1] === li.dataset.code);
    p[2].forEach((s) => addSet(li.dataset.link, s));
    const a = $("[data-ask]", li); if (a) a.remove();
    cur = li.dataset.link; drawTabs(); update();
    toast("「" + linkLabel(li) + "」 옵션 묶음 " + p[2].length + "개를 가져왔습니다.");
  }
  function renum() {
    $$("[data-link]").forEach((li, i) => ($("[data-num]", li).textContent = i + 1));
    $("[data-links-empty]").hidden = $$("[data-link]").length > 0;
  }

  // ---------- 자동완성(세트에 넣을 상품 · 옵션 이름) ----------
  const OPT_CLS = "flex w-full items-center gap-[10px] rounded-[2px] px-[10px] py-[8px] text-left text-[14px] text-erp-ink hover:bg-erp-thead-bg aria-selected:bg-erp-thead-bg";
  function acItems(box) {
    const q = $("input", box).value.trim(), n = norm(q);
    if (box.dataset.ac === "link")
      return D.prods.filter((p) => !n || norm(p[0]).includes(n) || p[1].toLowerCase().includes(n)).map((p) => ({ p, html: '<span class="min-w-0 flex-1 truncate">' + esc(p[0]) + '</span><span class="shrink-0 text-[12px] text-erp-muted">' + p[1] + '</span><span class="w-[86px] shrink-0 text-right text-[12px] text-erp-muted">' + (p[2].length ? "옵션 묶음 " + p[2].length + "개" : "옵션 없음") + "</span>" }));
    const out = D.opts.filter((o) => o[3] !== false && (!n || norm(o[0]).includes(n))).map((o) => ({ o, html: '<span class="min-w-0 flex-1 truncate">' + esc(o[0]) + '</span><span class="shrink-0 text-[12px] text-erp-muted">' + o[1] + '</span><span class="w-[56px] shrink-0 text-right text-[12px] text-erp-muted">' + won(o[2]) + "</span>" }));
    if (n && !known(q)) out.push({ isNew: q, html: '<b class="w-[14px] shrink-0 text-center">+</b><span class="min-w-0 flex-1 truncate">「' + esc(q) + "」 새 옵션으로 등록</span>" });
    return out;
  }
  function acMark(box) {
    $$("[role=option]", box).forEach((o, k) => o.setAttribute("aria-selected", k === box._at));
  }
  function acOpen(box) {
    const list = $("[role=listbox]", box), its = acItems(box);
    box._its = its; box._at = its.length ? 0 : -1;
    list.innerHTML = its.length
      ? its.map((it, i) => '<button type="button" role="option" tabindex="-1" aria-selected="false" data-i="' + i + '" class="' + OPT_CLS + '">' + it.html + "</button>").join("")
      : '<p class="px-[10px] py-[14px] text-center text-[13px] text-erp-label">' + (box.dataset.ac === "link" ? "검색 결과가 없습니다." : "옵션 이름을 입력하세요.") + "</p>";
    acMark(box);
    list.hidden = false;
    $("input", box).setAttribute("aria-expanded", "true");
  }
  function acClose(box) { $("[role=listbox]", box).hidden = true; $("input", box).setAttribute("aria-expanded", "false"); }
  function acPick(box, it) {
    const inp = $("input", box);
    acClose(box);
    if (box.dataset.ac === "link") { inp.value = ""; $("[data-links-err]").hidden = true; addLink(it.p); return; }
    const row = box.closest("[data-opt]");
    inp.value = it.o ? it.o[0] : it.isNew;
    $("[data-opt-new]", row).hidden = !it.isNew;
    const pr = $("[data-opt-price]", row);
    if (it.o) pr.value = it.o[2].toLocaleString("ko-KR"); else { pr.value = ""; pr.focus(); }
    refreshFav(row.closest("[data-set]")); update();
  }
  document.addEventListener("focusin", (e) => { const b = e.target.closest("[data-ac]"); if (b && e.target.matches("input")) acOpen(b); });
  document.addEventListener("mousedown", (e) => {
    const o = e.target.closest("[data-ac] [role=option]"), b = o && o.closest("[data-ac]");
    if (b) { e.preventDefault(); acPick(b, b._its[+o.dataset.i]); return; }
    $$("[data-ac]").forEach((x) => { if (!x.contains(e.target)) acClose(x); });
  });
  document.addEventListener("keydown", (e) => {
    const b = e.target.closest("[data-ac]"); if (!b || !b._its) return;
    const list = $("[role=listbox]", b);
    if (e.key === "Escape") { acClose(b); return; }
    if (list.hidden || !b._its.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      b._at = (b._at + (e.key === "ArrowDown" ? 1 : b._its.length - 1)) % b._its.length;
      acMark(b);
    } else if (e.key === "Enter") { e.preventDefault(); acPick(b, b._its[b._at]); }
  });

  // ---------- 입력칸 규칙 ----------
  function clearErr(el) {
    const fld = el.closest("[data-field]"); if (fld) { const er = $("[data-err]", fld); if (er) er.hidden = true; }
    const s = el.closest("[data-set]"); if (s && el.matches("[data-set-name]")) $("[data-set-err]", s).hidden = true;
  }
  // 기본 수량은 기본 선택일 때만 — 기본을 끄거나 다른 옵션으로 옮기면 비운다(2026-12-14, 단일선택 SET 에 둘이 골라지지 않게)
  const dropDq = (x) => { const q = $("[data-opt-dq]", x.closest("[data-opt]")); if (q) q.value = ""; };
  const clearDefaults = (card, keep) => $$("[data-opt-dflt]", card).forEach((x) => { if (x !== keep) { if (x.checked) dropDq(x); x.checked = false; } });
  document.addEventListener("input", (e) => {
    const t = e.target;
    const ac = t.closest("[data-ac]"); if (ac) acOpen(ac);
    if (t.id === "pf-price" || t.matches("[data-opt-price]")) { const d = t.value.replace(/\D/g, "").replace(/^0+(?=\d)/, ""); t.value = d ? (+d).toLocaleString("ko-KR") : ""; }
    if (t.matches("[data-digits]")) t.value = t.value.replace(/\D/g, "");
    // 수량은 1~99 숫자 하나 — 0 으로 시작하지 않고, 비우면 수량 없음
    if (t.matches("[data-opt-max]")) {
      t.value = t.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 2);
      // 최대 수량이 있으면 기본 수량 칸을 띄우고, 지우면 기본 수량도 비운다. 기본 수량은 최대 수량까지
      const r = t.closest("[data-opt]"), max = num(t.value), dq = $("[data-opt-dq]", r);
      $("[data-dq-wrap]", r).hidden = !max;
      if (!max) dq.value = "";
      else if (num(dq.value) > max) dq.value = max;
    }
    // 기본 수량 — 숫자만, 0 으로 시작하지 않고 최대 수량까지. 넣으면 그 옵션의 기본 선택을 켠다(같은 SET 의 다른 기본 선택은 풀린다 — SET 마다 하나)
    if (t.matches("[data-opt-dq]")) {
      const r = t.closest("[data-opt]"), max = num($("[data-opt-max]", r).value), ck = $("[data-opt-dflt]", r);
      t.value = t.value.replace(/\D/g, "").replace(/^0+/, "");
      if (num(t.value) > max) t.value = max;
      if (num(t.value) > 0 && !ck.checked) { ck.checked = true; clearDefaults(t.closest("[data-set]"), ck); }
    }
    const cnt = $('[data-count="' + t.id + '"]'); if (cnt) cnt.textContent = t.value.length + " / " + t.maxLength;
    if (t.matches("[data-opt-name]")) { const r = t.closest("[data-opt]"); $("[data-opt-new]", r).hidden = !t.value.trim() || known(t.value); refreshFav(t.closest("[data-set]")); }
    clearErr(t);
    update();
  });

  // ---------- 카테고리 — 1단계를 고르면 2단계를 다시 채운다. 미사용 2단계는 고를 수 없다 ----------
  function fillC2() {
    const c1 = $("#pf-c1").value, c2 = $("#pf-c2"), kids = (D.cats.find((k) => k[0] === c1) || [0, []])[1];
    c2.innerHTML = '<option value="">' + (c1 && !kids.length ? "하위 분류 없음" : "2단계 선택") + "</option>" +
      kids.map((k) => '<option value="' + esc(k[0]) + '"' + (k[1] ? "" : " disabled") + ">" + esc(k[0]) + (k[1] ? "" : " (미사용)") + "</option>").join("");
    c2.disabled = !kids.length;
  }
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "pf-c1") fillC2();
    if (t.id === "pf-c1" || t.id === "pf-c2") { clearErr(t); update(); }
    // 기본 선택은 SET 마다 하나 — 다중선택 SET 도 같다(2026-11-27 사용자 지정). 다시 누르면 풀린다
    if (t.matches("[data-opt-dflt]")) { if (t.checked) clearDefaults(t.closest("[data-set]"), t); else dropDq(t); }
    if (t.matches("[data-set-use]")) t.closest("[data-set]").toggleAttribute("data-off", !t.checked);
    if (t.closest("[data-set]")) update();
  });

  // ---------- 카테고리 여러 개 — [추가]로 꼬리표를 쌓고 ×로 뺀다 ----------
  function addCat(quiet) {
    const c1 = $("#pf-c1"), c2 = $("#pf-c2");
    if (!c1.value) { const er = $("[data-err]", c1.closest("[data-field]")); er.textContent = "카테고리를 선택해 주세요."; er.hidden = false; c1.focus(); return; }
    if (!c2.disabled && !c2.value) { const er = $("[data-err]", c2.closest("[data-field]")); er.textContent = "카테고리 2단계를 선택해 주세요."; er.hidden = false; c2.focus(); return; }
    const key = c1.value + "|" + (c2.disabled ? "" : c2.value);
    if (chips().some((li) => li.dataset.catChip === key)) { if (!quiet) toast("이미 넣은 카테고리입니다."); return; }
    const [a, b] = key.split("|"), label = b ? a + " › " + b : a;
    $("[data-cat-list]").insertAdjacentHTML("beforeend", '<li data-cat-chip="' + esc(key) + '" class="' + $("[data-cat-list]").dataset.chipCls + '">' + esc(label) + '<button type="button" data-cat-del aria-label="' + esc(label) + ' 빼기" class="' + $("[data-cat-list]").dataset.delCls + '">×</button></li>');
    $("[data-cat-list]").hidden = false;
    c1.value = ""; fillC2(); clearErr(c1); update();
  }

  // ---------- 누르는 동작 ----------
  // 뱃지를 다 골랐으면 나머지를 잠근다
  function syncBadges() {
    const all = $$("[data-pick-many] button"), n = all.filter((b) => b.getAttribute("aria-pressed") === "true").length;
    $("[data-badge-n]").textContent = n + " / ${BADGE_MAX}";
    all.forEach((b) => (n >= ${BADGE_MAX} && b.getAttribute("aria-pressed") !== "true" ? b.setAttribute("aria-disabled", "true") : b.removeAttribute("aria-disabled")));
  }
  document.addEventListener("click", (e) => {
    const t = e.target;
    let x;
    if (t.closest("[data-cat-add]")) { addCat(false); return; }
    if ((x = t.closest("[data-cat-del]"))) { x.closest("[data-cat-chip]").remove(); $("[data-cat-list]").hidden = !chips().length; update(); $("#pf-c1").focus(); return; }
    if ((x = t.closest("[data-type]"))) {
      if (x.dataset.type === "single" && $$("[data-link]").length) { toast("세트에 넣은 상품 " + $$("[data-link]").length + "개를 모두 빼야 단일 상품으로 바꿀 수 있습니다."); return; }
      $$("[data-type]").forEach((cd) => cd.setAttribute("aria-checked", cd === x));
      syncType(); return;
    }
    if ((x = t.closest("[data-pick-many] button"))) {
      // 비활성 뱃지는 이미 단 것을 뺄 수만 있다 — 다시 고르지 못한다
      if (x.getAttribute("aria-pressed") !== "true" && x.title) { toast("비활성 뱃지는 새로 고를 수 없습니다. 상품 뱃지 관리에서 활성으로 바꿔 주세요."); return; }
      if (x.getAttribute("aria-disabled") === "true") { toast("상품 뱃지는 ${BADGE_MAX}개까지 고를 수 있습니다."); return; }
      x.setAttribute("aria-pressed", x.getAttribute("aria-pressed") !== "true"); syncBadges(); update(); return;
    }
    if ((x = t.closest("[data-set-add]"))) { const card = addSet(cur, {}); drawTabs(); $("[data-set-name]", card).focus(); update(); return; }
    if ((x = t.closest("[data-set-del]"))) { const b = x.closest("[data-bundle]"); x.closest("[data-set]").remove(); syncBundle(b); drawTabs(); update(); return; }
    if ((x = t.closest("[data-opt-add]"))) { const cd = x.closest("[data-set]"); $("[data-opts]", cd).insertAdjacentHTML("beforeend", optRow({})); $("[data-opts] > :last-child [data-opt-name]", cd).focus(); update(); return; }
    if ((x = t.closest("[data-opt-del]"))) {
      const cd = x.closest("[data-set]");
      if ($$("[data-opt]", cd).length > 1) x.closest("[data-opt]").remove(); else x.closest("[data-opt]").outerHTML = optRow({});
      refreshFav(cd); update(); return;
    }
    if ((x = t.closest("[data-fav-add]"))) {
      const cd = x.closest("[data-set]"), o = D.fav.find((q) => q[1] === x.dataset.favAdd);
      const empty = $$("[data-opt]", cd).find((r) => !$("[data-opt-name]", r).value);
      const html = optRow({ name: o[0], price: o[2] });
      if (empty) empty.outerHTML = html; else $("[data-opts]", cd).insertAdjacentHTML("beforeend", html);
      refreshFav(cd); update(); return;
    }
    if ((x = t.closest("[data-tab]"))) { cur = x.dataset.tab; drawTabs(); return; }
    if ((x = t.closest("[data-ask-yes]"))) { importSets(x.closest("[data-link]")); return; }
    if ((x = t.closest("[data-ask-no]"))) { x.closest("[data-ask]").remove(); return; }
    if ((x = t.closest("[data-link-opts]"))) { cur = x.closest("[data-link]").dataset.link; drawTabs(); $("#pf-s4").scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if ((x = t.closest("[data-link-del]"))) {
      const li = x.closest("[data-link]"), bb = bundleEl(li.dataset.link), n = bb ? $$("[data-set]", bb).length : 0, nm = linkLabel(li);
      if (bb) bb.remove(); li.remove(); renum(); drawTabs(); update();
      if (n) toast("「" + nm + "」을(를) 빼면서 그 옵션 묶음 " + n + "개도 뺐습니다.");
      return;
    }
    if (t.closest('[data-check] a[href="#pf-s5"]')) $("[data-store-fold]").open = true;
    if ((x = t.closest("[data-save]")) && !valid()) { e.preventDefault(); e.stopImmediatePropagation(); }
  });
  function syncType() {
    $$("[data-set-only]").forEach((el) => (el.hidden = !isSet()));
    drawTabs(); update();
  }

  // ---------- 입력 진행 · 미리보기 ----------
  // 카테고리는 꼬리표가 하나 이상이면 채운 것 — 선택칸에 다 고르고 [추가]를 안 눌렀어도 저장할 때 넣는다
  const picked = () => { const c1 = $("#pf-c1").value; return !!c1 && ($("#pf-c2").disabled || !!$("#pf-c2").value); };
  const chips = () => $$("[data-cat-chip]");
  // 1단계만 고르고 2단계를 비운 채면 꼬리표가 있어도 막는다 — 넣으려던 카테고리가 말없이 빠지지 않게(리뷰 반영)
  const half = () => !!$("#pf-c1").value && !picked();
  const catDone = () => !half() && (chips().length > 0 || picked());
  // 카테고리는 필수가 아니다 - 필수 둘만 센다(2026-12-10 회의)
  const reqDone = () => [!!$("#pf-name").value.trim(), !!$("#pf-price").value.trim()].filter(Boolean).length;
  function readSets(b) {
    return b ? $$("[data-set]", b).map((card) => ({
      name: $("[data-set-name]", card).value.trim(),
      req: $("[data-rule-req]", card).checked,
      multi: $("[data-rule-multi]", card).checked,
      use: $("[data-set-use]", card).checked,
      opts: $$("[data-opt]", card).map((r) => ({ name: $("[data-opt-name]", r).value.trim(), price: num($("[data-opt-price]", r).value), max: num($("[data-opt-max]", r).value), dq: num($("[data-opt-dq]", r).value), dflt: $("[data-opt-dflt]", r).checked, use: $("[data-opt-use]", r).checked })).filter((o) => o.name),
    })) : [];
  }
  const TAG = "rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[4px] text-[12px] font-medium text-erp-sub";
  const STEP = "grid size-[22px] place-items-center rounded-[2px] border border-erp-button-line bg-white text-[14px] leading-none text-erp-ink disabled:cursor-not-allowed disabled:opacity-40";
  let pv = 0;
  function pvSet(s) {
    const grp = "pv" + ++pv, type = s.multi ? "checkbox" : "radio", opts = s.opts.filter((o) => o.use);
    return '<div class="flex flex-col gap-[6px]"><div class="flex items-center gap-[6px]"><span class="text-[13px] font-semibold text-erp-ink">' + esc(s.name || "(이름 없는 묶음)") + '</span><span class="' + TAG + '">' + (s.req ? "필수" : "선택") + "</span>" + (s.multi ? '<span class="text-[12px] text-erp-label">여러 개</span>' : "") + "</div>" +
      '<div class="flex flex-wrap gap-[6px]">' + (opts.length ? opts.map((o) => {
        const pr = o.price ? '<span class="text-erp-label">+' + o.price.toLocaleString("ko-KR") + "</span>" : "";
        if (o.max > 0) {
          // 기본 수량이 있으면 그 수로 시작하고 1 밑으로 내릴 수 없다. 기본 수량만큼은 금액에 들어 있어 넘겨 더한 개수만큼만 추가 가격을 더하고, 기본 수량 밑으로 내려도 금액은 줄지 않는다. 없으면 0 에서 시작하고 최대 수량까지 올려도 추가 가격은 한 번이다(2026-12-10 사용자 지정)
          const n0 = o.dq ? Math.min(o.max, o.dq) : 0;
          return '<span data-pvq data-max="' + o.max + '" data-min="' + (o.dq ? 1 : 0) + '" data-per="' + n0 + '" data-price="' + o.price + '" data-grp="' + grp + '" data-single="' + !s.multi + '"' + (n0 ? " data-on" : "") + ' class="inline-flex h-[30px] items-center gap-[6px] rounded-[2px] border border-erp-field-line px-[8px] text-[13px] text-erp-ink data-[on]:border-erp-brand">' + esc(o.name) + pr +
            '<button type="button" data-step-d="-1" aria-label="' + esc(o.name) + ' 빼기" class="' + STEP + '"' + (n0 > (o.dq ? 1 : 0) ? "" : " disabled") + ">−</button><b data-n class=\"w-[14px] text-center font-semibold\">" + n0 + '</b><button type="button" data-step-d="1" aria-label="' + esc(o.name) + ' 더하기" class="' + STEP + '"' + (n0 >= o.max ? " disabled" : "") + '>+</button><span data-maxt class="text-[12px] text-erp-label data-[max]:text-erp-off">최대 ' + o.max + "개</span></span>";
        }
        return '<label class="inline-flex h-[30px] items-center gap-[6px] rounded-[2px] border border-erp-field-line px-[8px] text-[13px] text-erp-ink has-checked:border-erp-brand"><input type="' + type + '" name="' + grp + '" class="accent-erp-brand" data-price="' + o.price + '" data-grp="' + grp + '" data-single="' + !s.multi + '"' + (o.dflt ? " checked" : "") + ">" + esc(o.name) + pr + "</label>";
      }).join("") : '<span class="text-[13px] text-erp-muted">옵션 없음</span>') + "</div></div>";
  }
  const ITEM = "flex flex-col gap-[10px] rounded-[4px] border border-erp-panel-line px-[12px] py-[10px]";
  function drawPreview() {
    const name = $("#pf-name").value.trim() || "상품명", price = num($("#pf-price").value), desc = $("#pf-desc").value.trim();
    // 고른 뱃지는 상품명 위에 그 색으로(2026-12-15 사용자 지정)
    const badges = $$('[data-pick-many] [aria-pressed="true"]').map((b) => '<span class="inline-flex h-[22px] items-center rounded-full border px-[8px] text-[12px] font-semibold" style="color:#fff;border-color:' + b.dataset.color + ";background-color:" + b.dataset.color + '">' + esc(b.dataset.name) + "</span>").join("");
    const out = ['<div class="flex flex-col gap-[4px] rounded-[4px] bg-erp-thead-bg px-[12px] py-[10px]">' + (badges ? '<span class="flex flex-wrap gap-[4px]">' + badges + "</span>" : "") + '<b class="text-[15px] font-semibold text-erp-ink">' + esc(name) + "</b>" + (desc ? '<span class="text-[13px] leading-[1.5] text-erp-label">' + esc(desc) + "</span>" : "") + '<b class="text-[14px] font-semibold text-erp-ink">' + won(price) + "</b></div>"];
    const common = readSets(bundleEl("common")).filter((s) => s.use && (s.name || s.opts.length));
    const links = isSet() ? $$("[data-link]") : [];
    if (common.length) out.push('<div class="' + ITEM + '"><b class="text-[14px] font-semibold text-erp-ink">' + (links.length ? "세트 공통" : "옵션") + "</b>" + common.map(pvSet).join("") + "</div>");
    links.forEach((li) => {
      const sets = readSets(bundleEl(li.dataset.link)).filter((s) => s.use);
      out.push('<div class="' + ITEM + '"><b class="text-[14px] font-semibold text-erp-ink">' + esc(linkLabel(li)) + "</b>" + (sets.length ? sets.map(pvSet).join("") : '<span class="text-[13px] text-erp-muted">고를 옵션이 없습니다.</span>') + "</div>");
    });
    $("[data-pv]").innerHTML = out.join("");
    total();
  }
  // 결제 금액 = 표준가격 + 고른 옵션의 추가 가격. 기본 수량이 없는 수량 옵션은 수량을 올려도 한 번(2026-11-27), 기본 수량이 있으면 넘겨 더한 개수만큼(2026-12-10 사용자 지정)
  function total() {
    let sum = num($("#pf-price").value);
    $$("[data-pv] input:checked").forEach((i) => (sum += +i.dataset.price));
    $$("[data-pv] [data-pvq]").forEach((q) => { const n = +$("[data-n]", q).textContent; if (n > 0) sum += +q.dataset.price * (+q.dataset.per ? Math.max(0, n - q.dataset.per) : 1); });
    $("[data-total]").textContent = won(sum);
  }
  // force — 단일선택 SET 에서 다른 옵션을 골라 비울 때는 기본 수량이 있어도 0 으로 내린다
  function setQty(q, n, force) {
    const max = +q.dataset.max, min = force ? 0 : +q.dataset.min; n = Math.max(min, Math.min(max, n));
    $("[data-n]", q).textContent = n;
    $('[data-step-d="-1"]', q).disabled = n <= +q.dataset.min;
    $('[data-step-d="1"]', q).disabled = n >= max;
    $("[data-maxt]", q).toggleAttribute("data-max", n >= max);
    q.toggleAttribute("data-on", n > 0);
  }
  function clearGrp(grp, keep) {
    $$('[data-pv] [data-grp="' + grp + '"]').forEach((el) => { if (el === keep) return; if (el.matches("[data-pvq]")) setQty(el, 0, true); else el.checked = false; });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pv] [data-step-d]"); if (!b) return;
    const q = b.closest("[data-pvq]"), n = +$("[data-n]", q).textContent + +b.dataset.stepD;
    if (n > 0 && q.dataset.single === "true") clearGrp(q.dataset.grp, q);
    setQty(q, n); total();
  });
  document.addEventListener("change", (e) => {
    const i = e.target.closest("[data-pv] input"); if (!i) return;
    if (i.checked && i.dataset.single === "true") clearGrp(i.dataset.grp, i);
    total();
  });
  const OK = "ml-auto text-[13px] font-semibold text-erp-on", BAD = "ml-auto text-[13px] font-semibold text-erp-off", MUTED = "ml-auto text-[13px] text-erp-label";
  function drawCheck() {
    const done = reqDone(), links = $$("[data-link]").length, sets = $$("[data-set]").length;
    const opts = $$("[data-opt-name]").filter((i) => i.value.trim()).length;
    const stores = $$("[data-spick-list] > [data-code]").length;
    const rows = [
      ["#pf-s1", "상품 종류", OK, isSet() ? "세트 상품" : "단일 상품"],
      ["#pf-s2", "기본 정보", done === 2 && !half() ? OK : BAD, done === 2 && !half() ? "완료" : "필수 " + done + " / 2"],
    ];
    if (isSet()) rows.push(["#pf-s3", "세트 구성", links ? OK : BAD, links ? "상품 " + links + "개" : "1개 이상 필요"]);
    rows.push(["#pf-s4", "옵션", sets ? OK : MUTED, sets ? "묶음 " + sets + " · 옵션 " + opts : "없음 (선택)"]);
    rows.push(["#pf-s5", "대상 점포", stores ? OK : MUTED, stores ? stores + "개점" : "전체"]);
    $("[data-store-hint]").textContent = stores ? stores + "개점에만 보임" : "전체 점포";
    $("[data-check]").innerHTML = rows.map((r) => '<li><a href="' + r[0] + '" class="flex h-[38px] items-center gap-[10px] text-[14px] text-erp-ink hover:underline">' + r[1] + '<span class="' + r[2] + '">' + r[3] + "</span></a></li>").join("");
    const need = isSet() ? 3 : 2, got = done + (isSet() && links ? 1 : 0);
    $("[data-progress]").textContent = "필수 " + got + " / " + need;
  }
  let raf = 0;
  function update() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { drawCheck(); drawPreview(); drawTabs(); }); }
  new MutationObserver(update).observe($("[data-spick-list]"), { childList: true });

  // 고를 것이 없는 필수 묶음(PL-12) - 옵션을 넣거나 「필수」를 끄면 문구를 내린다
  const noOpts = (card) => $("[data-rule-req]", card).checked && !$$("[data-opt-name]", card).some((i) => i.value.trim());
  const hideOptsErr = () => $$("[data-set]").forEach((card) => { if (!noOpts(card)) $("[data-opts-err]", card).hidden = true; });
  ["input", "change", "click"].forEach((type) => document.addEventListener(type, () => setTimeout(hideOptsErr, 0)));

  // ---------- 저장 — 빠진 칸 바로 아래 빨간 문구, 첫 칸으로 옮긴다 ----------
  function valid() {
    let first = null;
    const bad = (el, msg) => {
      const er = $("[data-err]", el.closest("[data-field]"));
      er.textContent = msg; er.hidden = false;
      if (!first) first = el;
    };
    if (!$("#pf-name").value.trim()) bad($("#pf-name"), "상품명을 입력해 주세요.");
    if (half()) bad($("#pf-c2"), "카테고리 2단계를 선택해 주세요.");
    else if (picked()) addCat(true);
    if (!$("#pf-price").value.trim()) bad($("#pf-price"), "표준가격을 입력해 주세요.");
    if (isSet() && !$$("[data-link]").length) { $("[data-links-err]").hidden = false; if (!first) first = $("[data-ac=link] input"); }
    $$("[data-set]").forEach((card) => {
      const nm = $("[data-set-name]", card);
      const named = !!nm.value.trim(), empty = noOpts(card);
      $("[data-opts-err]", card).hidden = !empty;
      if (named && !empty) return;
      if (!named) $("[data-set-err]", card).hidden = false;
      if (!first) { first = named ? $("[data-opt-add]", card) : nm; const bd = card.closest("[data-bundle]"); if (bd.hidden) { cur = bd.dataset.bundle; drawTabs(); } }
    });
    if (first) { first.scrollIntoView({ block: "center", behavior: "smooth" }); first.focus({ preventScroll: true }); }
    return !first;
  }

  // ---------- 처음 값 ----------
  ensureBundle("common");
  D.common.forEach((s) => addSet("common", s));
  D.links.forEach((l) => addLink(D.prods.find((p) => p[1] === l.code), l.sets));
  cur = "common";
  syncType();
})();
</script>`;

export default (ctx) => render(ctx);
