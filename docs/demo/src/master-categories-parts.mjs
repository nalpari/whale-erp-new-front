// 카테고리 정보 관리 데모 — 표준 카테고리 · 카테고리 리스트 두 탭이 같이 쓰는 틀과 동작.
// 목업 docs/mockup/master/categories.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음). 근거 정책 PL-20 ~ 27.
// 화면은 두 단이다 — 왼쪽 분류 트리(380px), 오른쪽 분류 설정 · 배정 상품. 목록 틀(listBody)이 아니라 카드 하나 안에 두 단을 둔다.
// 트리 · 설정 · 배정은 값이 바뀔 때마다 다시 그려야 해서 처음 값(JSON)을 화면 끝 스크립트가 그린다. 생김새는 ui.mjs 부품의 마크업을 틀(__자리__)로 받아 쓴다.
// 2026-12-09 기초정보 회의 반영: 배정 상품 표 「순서」 열 · [등록순으로] · 순서 안내, 표준 카테고리 미배정은 분류가 삭제되었거나 미사용인 상품도 센다.
// 2026-12-10 회의 반영: 리스트 정보 제목 줄 [복사](2026-12-30 「리스트 복사」에서 이름 변경) — 분류 구조 · 상품 배정을 그대로 가진 새 카테고리 리스트를 만든다(상품 리스트를 바꾸면 그 리스트에 없는 상품의 배정은 빠진다).
// 2026-12-22 사용자 지정: 쓰는 점포(연결된 상품 리스트를 점포 상품 관리의 끝나지 않은 기본 · 기간 줄에서 선택한 폐점 아닌 점포 - 2026-12-30 api 로 좁혔다)가 있는 카테고리 리스트는 사용 → 미사용 [저장] · [삭제]를
//   확인창 대신 「쓰는 점포」 팝업(master-parts inUseDialog)으로 막는다. 이미 미사용인 리스트 저장 · 사용 그대로 이름만 바꾸기 · 사용으로 바꾸기는 막지 않는다.
//   여름 · 기본 카테고리는 쓰는 점포가 있고, 시즌 한정 카테고리는 없다(리스트 삭제 확인창 견본).
// render 의 state: 고른 분류(sel) · 처음 열린 확인창(open: del-node · subblock · del-list(시즌 한정 카테고리) · inuse-del(여름 카테고리 「쓰는 점포」 팝업) · new-list · copy-list) · 비우기(empty: 분류 없음 · 리스트 없음).
import * as ui from "./ui.mjs";
import * as x from "./extra.mjs";
import { req } from "./biz-form.mjs";
import { erpHeader } from "./site.mjs";
import { CATEGORIES, PRODUCTS, PRODUCT_LISTS, categoriesOf, err, href, inUseDialog, linkTabs, nameWithCode, productHref, tag } from "./master-parts.mjs";

// 카테고리 리스트 — 상품 리스트와 1:1(PL-25). 이름 · 코드 · 분류는 목업과 같다. 상품 범위(pool)는 그 상품 리스트의 상품
// inUse: 쓰는 점포 - 연결된 상품 리스트를 점포 상품 관리에서 선택한 폐점 아닌 점포(상품 리스트 상세의 쓰는 점포와 같다, 2026-12-22 사용자 지정)
const LISTS = {
  summer: {
    code: "CT000002", prefix: "CL", seq: 30, sel: "s0",
    inUse: ["모리커피 을지로점", "모리커피 연남점", "모리커피 청담점"],
    order: ["s0", "s1"],
    nodes: {
      s0: ["아이스 커피", "CL0001", 1, null, [], ["s0_0", "s0_1"]],
      s0_0: ["아메리카노", "CL0011", 2, "s0", ["PD000001"]],
      s0_1: ["콜드브루", "CL0012", 2, "s0", ["PD000004"]],
      s1: ["라떼", "CL0002", 1, null, [], ["s1_0"]],
      s1_0: ["카페라떼", "CL0021", 2, "s1", ["PD000002"]],
    },
    pool: ["PD000001", "PD000002", "PD000003", "PD000004", "PD000005"],
  },
  basic: {
    code: "CT000001", prefix: "CL", seq: 60, sel: "b0",
    inUse: ["모리커피 서초점", "모리커피 성수점"],
    order: ["b0", "b1"],
    nodes: {
      b0: ["커피", "CL0101", 1, null, [], ["b0_0", "b0_1"]],
      b0_0: ["아메리카노", "CL0111", 2, "b0", ["PD000001"]],
      b0_1: ["콜드브루", "CL0112", 2, "b0", ["PD000004"]],
      b1: ["라떼", "CL0102", 1, null, ["PD000002", "PD000003", "PD000005"]],
    },
    pool: ["PD000001", "PD000002", "PD000003", "PD000004", "PD000005"],
  },
};
// 쓰는 점포가 없는 카테고리 리스트 - 이 화면에서만 쓴다(점포에 적용하지 않은 상품 리스트 「시즌 한정 메뉴」에 연결). 리스트 삭제 확인창 견본이 이 리스트로 열린다
const SEASON = {
  name: "시즌 한정 카테고리", plist: "시즌 한정 메뉴", code: "CT000003", prefix: "CL", seq: 70, sel: "t0", inUse: [],
  order: ["t0"],
  nodes: { t0: ["시즌 음료", "CL0201", 1, null, ["PD000001", "PD000002"]] },
  pool: ["PD000001", "PD000002"],
};
// 카테고리 리스트가 아직 없는 상품 리스트의 상품(등록 때 고른다)
const FREE_POOL = { fall: ["PD000001", "PD000002", "PD000010"] };

// 분류 안 상품 순서는 처음엔 상품 등록순(상품 코드 오름차순)이고, 배정 상품 표의 ▲ ▼ 로 바꾼다 — 상품 정보의 노출 순서 칸은 없앴다(2026-12-09 기초정보 회의)
const node = ([name, code, lvl, parent, items = [], kids = [], use = true]) => ({ name, code, lvl, parent, items: [...items].sort(), kids, use });

// 표준 카테고리 — master-parts 의 CATEGORIES 와 상품의 카테고리 글자(1단계 › 2단계)로 만든다
function standard() {
  const nodes = {};
  const order = [];
  const itemsOf = (path) => PRODUCTS.filter((p) => categoriesOf(p).includes(path)).map((p) => p[0]);
  CATEGORIES.forEach(([name, subs], i) => {
    const id = `c${i}`;
    order.push(id);
    nodes[id] = node([name, `SC000${i + 1}`, 1, null, subs.length ? [] : itemsOf(name), subs.map((_, j) => `${id}_${j}`)]);
    subs.forEach(([sub, use], j) => (nodes[`${id}_${j}`] = node([sub, `SC00${i + 1}${j + 1}`, 2, id, itemsOf(`${name} › ${sub}`), [], use])));
  });
  return { prefix: "SC", seq: 30, order, nodes, sel: "c0", pool: PRODUCTS.map((p) => p[0]) };
}

// 스크립트가 쓰는 클래스 — 문자열이 이 파일에 그대로 있어야 Tailwind 가 erp.css 에 넣는다
const C = {
  row: "group/row relative flex h-[42px] cursor-pointer items-center gap-[8px] border-b border-erp-thead-line pr-[12px] text-[14px] text-erp-ink outline-none transition-colors duration-150 ease-out hover:bg-erp-thead-bg focus-visible:bg-erp-thead-bg",
  row1: "pl-[10px] font-semibold",
  row2: "pl-[44px]",
  rowCur: "bg-erp-subtle! shadow-[inset_3px_0_0_var(--color-erp-brand)]",
  dropBefore: "before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:bg-erp-brand",
  dropAfter: "after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-erp-brand",
  dropNo: "cursor-not-allowed",
  dragging: "opacity-40",
  grip: "grid w-[14px] shrink-0 cursor-grab place-items-center text-[13px] font-normal tracking-[-2px] text-erp-muted select-none group-hover/row:text-erp-brand",
  caret: "grid size-[20px] shrink-0 place-items-center text-erp-brand",
  caretSvg: "size-[14px] fill-none stroke-current transition-transform duration-150 ease-out",
  name: "flex min-w-0 flex-1 items-center gap-[6px]",
  nameText: "truncate",
  nameOff: "text-erp-label",
  branch: "font-normal text-erp-muted",
  folded: "shrink-0 text-[12px] font-normal text-erp-label",
  count: "w-[40px] shrink-0 text-right text-[13px] font-normal text-erp-label tabular-nums",
  mini: "grid size-[24px] shrink-0 place-items-center rounded-[2px] border border-erp-button-line bg-white text-erp-sub opacity-0 transition-[opacity,border-color] duration-150 ease-out hover:border-erp-brand focus-visible:opacity-100 group-hover/row:opacity-100",
  miniOn: "opacity-100",
  addRow: "flex items-center gap-[6px] border-b border-erp-thead-line py-[6px] pr-[12px]",
  treeEmpty: "flex h-[92px] items-center justify-center border-b border-erp-thead-line text-[14px] text-erp-muted",
  sideEmpty: "flex h-[92px] items-center justify-center text-[14px] text-erp-muted",
  useText: "text-[14px] text-erp-ink",
  useOff: "font-semibold text-erp-off",
  path: "min-w-0 truncate text-[13px] font-normal text-erp-label",
  chips: "flex flex-wrap items-center gap-[6px]",
  chipCount: "ml-[4px] text-erp-label",
  missChip: "inline-flex h-[30px] items-center gap-[8px] rounded-[2px] border border-erp-button-line bg-white pr-[3px] pl-[10px] text-[14px] text-erp-ink",
  missText: "text-[14px] text-erp-ink",
  missNum: "font-semibold text-erp-off",
  opt: "flex cursor-pointer items-center gap-[8px] rounded-[8px] px-[12px] py-[8px] text-[14px] text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-thead-bg aria-selected:bg-erp-thead-bg aria-disabled:cursor-default aria-disabled:opacity-40",
  optCur: "font-semibold",
  optSub: "block text-[12px] font-normal text-erp-label",
  optEnd: "ml-auto flex shrink-0 items-center gap-[4px] text-[12px] text-erp-label",
  optNone: "px-[12px] py-[14px] text-center text-[13px] text-erp-muted",
  mark: "bg-transparent font-semibold text-erp-link",
  pickSub: "truncate text-[13px] font-normal text-erp-label",
};

// 작은 버튼(24px) — 앱 theme.ts SMALL_BUTTON 과 같다(store-filter.mjs 와 같은 값)
const SMALL_BUTTON =
  "inline-flex h-[24px] shrink-0 items-center rounded-[2px] border border-erp-brand-soft bg-erp-brand-soft px-[8px] text-[12px] font-medium whitespace-nowrap text-white transition-[background-color,border-color,color] duration-150 ease-out hover:border-erp-brand hover:bg-white hover:text-erp-ink";
// 회색 머리 줄 안 버튼(26px outline) — DESIGN.md Buttons 「회색 머리 줄 안 버튼」
const HEAD_BUTTON =
  "inline-flex h-[26px] shrink-0 items-center rounded-[2px] border border-erp-brand bg-white px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle disabled:pointer-events-none disabled:opacity-40";
// 순서 옮기기 버튼(22px) — 배정 상품 표 순서 칸
// 회색 제목 줄(42px) — DetailTable 머리와 같은 모양
const headBar = (title, right = "", attrs = "") =>
  `<div${attrs} class="flex h-[42px] shrink-0 items-center gap-[8px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]"><h3 class="flex min-w-0 flex-1 items-center gap-[8px] text-[15px] font-semibold text-erp-ink">${title}</h3>${right}</div>`;
const ICON_PLUS = '<svg viewBox="0 0 16 16" class="size-[12px] fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';
const ICON_DOWN = '<svg viewBox="0 0 16 16" class="size-[14px] shrink-0 fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
const ICON_SEARCH = '<svg viewBox="0 0 16 16" class="size-[14px] fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>';
// 느낌표 동그라미(GuideIcon — 회청) — 리스트 복사 확인창의 배정 빠짐 안내 앞(2026-12-10 회의)
const ICON_GUIDE = '<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" class="shrink-0"><circle cx="10" cy="10" r="10" fill="var(--color-erp-brand)"/><rect x="9.1" y="4.8" width="1.8" height="6.6" rx="0.9" fill="#fff"/><circle cx="10" cy="14.4" r="1.1" fill="#fff"/></svg>';
// 느낌표 동그라미(GuideIcon risk 와 같은 모양) — 미배정 띠 앞
const ICON_WARN = '<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" class="shrink-0"><circle cx="10" cy="10" r="10" fill="var(--color-erp-off)"/><rect x="9.1" y="4.8" width="1.8" height="6.6" rx="0.9" fill="#fff"/><circle cx="10" cy="14.4" r="1.1" fill="#fff"/></svg>';

// 찾기 칸(검색 아이콘 + 입력칸)
const findInput = (a) => `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-[10px] -translate-y-1/2 text-erp-label">${ICON_SEARCH}</span><input${a} autocomplete="off" class="${ui.FIELD} pl-[32px]!"></div>`;
const POP = "absolute top-[calc(100%+4px)] right-0 left-0 z-20 flex flex-col gap-[6px] rounded-[12px] border border-erp-field-line bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]";

export function render({ A, R }, { tab = "std", sel, open = "", empty = false } = {}) {
  const isList = tab === "list";

  // 처음 값
  const std = standard();
  if (!isList && sel) std.sel = sel;
  if (!isList && empty) Object.assign(std, { order: [], nodes: {}, sel: null });
  const lists = {};
  if (!(isList && empty))
    PRODUCT_LISTS.filter(([key]) => LISTS[key]).forEach(([key, plist, , , catList]) => {
      const l = LISTS[key];
      lists[key] = { name: catList, plist, code: l.code, use: true, inUse: l.inUse, prefix: l.prefix, seq: l.seq, pool: l.pool, order: l.order, sel: l.sel, nodes: Object.fromEntries(Object.entries(l.nodes).map(([id, n]) => [id, node(n)])) };
    });
  if (!(isList && empty)) lists.season = { ...SEASON, use: true, nodes: Object.fromEntries(Object.entries(SEASON.nodes).map(([id, n]) => [id, node(n)])) };
  if (isList && sel && lists.summer) lists.summer.sel = sel;
  const freePl = PRODUCT_LISTS.filter(([key]) => !LISTS[key]).map(([key, name]) => ({ key, name, pool: FREE_POOL[key] ?? [] }));
  if (isList && empty) PRODUCT_LISTS.filter(([key]) => LISTS[key]).forEach(([key, name]) => freePl.push({ key, name, pool: LISTS[key].pool }));

  const T = {
    badgeOff: ui.badge("off", "미사용"),
    // 복사할 카테고리 체크 상자 — 공통 체크 상자에 「일부 선택」(–) 모양을 더했다(앱 Checkbox indeterminate)
    lcChk: ui
      .checkbox(A, "__L__", false, { "data-lc-id": "__I__" })
      .replace("checked:bg-erp-brand\"", "checked:bg-erp-brand indeterminate:border-erp-brand indeterminate:bg-erp-brand\"")
      .replace("peer-checked:opacity-100", "peer-checked:opacity-100 peer-indeterminate:hidden")
      .replace("</span>__L__", '<span class="pointer-events-none absolute h-[2px] w-[10px] rounded-[1px] bg-white opacity-0 peer-indeterminate:opacity-100"></span></span>__L__'),
    badgeMiss: ui.badge("off", "미배정 __N__"),
    tag: tag("__T__"),
    active: ui.badge("on", "활성"),
    inactive: ui.badge("closed", "비활성"),
    product: nameWithCode("__N__", "__C__", "__U__"),
    chip: ui.rowButton("__L__", { "data-go-node": "__ID__" }),
    row: ui.tableRow([{}, { align: "left" }, {}, {}, {}], ["__O__", "__0__", "__1__", "__2__", "__3__"]).replace(/ title="__(\d|O)__"/g, ""),
    empty: ui.tableEmptyRow([1, 2, 3, 4, 5], "배정된 상품이 없습니다."),
    // 순서 칸 — 손잡이(⋮⋮) + 순번. 손잡이를 잡아 줄을 끌어 옮긴다(카테고리 순서와 같은 방식, 2026-12-09 사용자 지정)
    order: `<span class="inline-flex items-center gap-[6px]"><span data-asg-grip tabindex="0" role="button" aria-label="__N__ 순서 옮기기(Alt+↑ · ↓)" title="끌어서 순서를 바꿉니다" class="grid w-[14px] cursor-grab place-items-center text-[13px] tracking-[-2px] text-erp-muted outline-none select-none hover:text-erp-brand focus-visible:text-erp-brand">⋮⋮</span><b class="w-[18px] text-right font-semibold">__I__</b></span>`,
    unassign: ui.rowButton("빼기", { "data-unassign": "__C__" }),
    input: ui.textField({ "data-node-name": true, maxlength: 30, "aria-label": "분류명", value: "__VAL__" }),
    toggleOn: x.toggle("", true).replace('type="checkbox"', 'type="checkbox" data-node-use aria-label="분류 상태"'),
    toggleOff: x.toggle("", false).replace('type="checkbox"', 'type="checkbox" data-node-use aria-label="분류 상태"'),
    err: err("__T__"),
    addInput: ui.textField({ "data-add-input": true, "data-parent": "__P__", maxlength: 30, placeholder: "__PH__", "aria-label": "새 분류 이름" }),
    addOk: ui.button("추가", { "data-add-ok": true }),
    addCancel: ui.button("취소", { variant: "off", "data-add-cancel": true }),
    quick: `<button type="button" class="${SMALL_BUTTON}" data-quick-assign="__C__">배정</button>`,
    missLink: ui.link("__T__", "__U__"),
    plistLink: ui.link("__T__", "__U__"),
    // 느낌표 안내(GuideNote) — 리스트 복사 확인창에서 상품 리스트를 바꿔 배정이 빠질 때(2026-12-10 회의)
    guide: `<p class="flex items-center gap-[6px] text-[13px] font-medium text-erp-ink">${ICON_GUIDE}<span>__T__</span></p>`,
    dt: "flex min-h-[46px] w-[110px] shrink-0 items-center truncate border-b border-l border-erp-thead-line bg-white p-[12px] text-[14px] font-medium text-erp-label",
    dd: "flex min-h-[46px] min-w-px flex-1 items-center gap-[10px] border-r border-b border-erp-thead-line bg-white px-[12px] py-[5px] text-[14px] text-erp-ink",
  };
  const productUrl = Object.fromEntries(PRODUCTS.map((p) => [p[0], productHref(R, p[8])]));
  const plistUrl = Object.fromEntries(PRODUCT_LISTS.map(([key]) => [key, href(R, key === "fall" ? "product-lists-detail-nocat.html" : "product-lists-detail.html")]));
  const data = {
    tab,
    open,
    P: Object.fromEntries(PRODUCTS.map((p) => [p[0], [p[1], p[4]]])),
    productUrl,
    plistUrl,
    miss: isList ? href(R, "product-lists-detail.html") : href(R, "products-unassigned.html"),
    std,
    lists,
    // 리스트 삭제 확인창 견본은 쓰는 점포가 없는 시즌 한정 카테고리로 연다
    cur: open === "del-list" && lists.season ? "season" : (Object.keys(lists)[0] ?? null),
    freePl,
    C,
    T,
  };

  const tabs = linkTabs(
    [
      ["std", "표준 카테고리", href(R, "categories.html")],
      ["list", "카테고리 리스트", href(R, "categories-list.html"), Object.keys(lists).length],
    ],
    isList ? "list" : "std",
  ).replace('<span class="text-[13px]', '<span data-lists-count class="text-[13px]');

  // 카테고리 리스트 고르기 — 찾기 선택칸(누르면 찾기 칸 + 목록, 리스트명 · 상품 리스트 · 코드로 거른다)
  const picker = isList
    ? `<div data-lpick-row class="flex items-center gap-[10px]"><span class="text-[14px] font-medium text-erp-label">카테고리 리스트</span>` +
      `<div data-lpick class="relative w-[420px]"><button type="button" data-lpick-btn aria-haspopup="listbox" aria-expanded="false" aria-label="카테고리 리스트 고르기" class="flex h-[34px] w-full items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white px-[10px] text-left text-[14px] text-erp-ink transition-colors duration-150 ease-out hover:border-erp-brand aria-expanded:border-erp-brand"><span data-lpick-label class="flex min-w-0 flex-1 items-center gap-[8px]"></span><span class="text-erp-label">${ICON_DOWN}</span></button>` +
      `<div data-lpick-pop hidden class="${POP}">${findInput(' data-lpick-q role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="cat-lpick-list" placeholder="리스트명 · 상품 리스트 · 코드" aria-label="카테고리 리스트 찾기"')}` +
      `<p data-lpick-count class="px-[6px] text-[12px] text-erp-label"></p><div id="cat-lpick-list" role="listbox" aria-label="카테고리 리스트" data-lpick-list class="flex max-h-[300px] flex-col overflow-y-auto"></div></div></div></div>`
    : "";

  // 리스트 정보 — 리스트명 · 상태는 여기서 바로 고친다
  const dl = (cells) =>
    `<dl class="grid grid-cols-2">${cells
      .map(([label, value], i) => `<div class="flex"><dt class="${T.dt}${i % 2 ? " border-l-0!" : ""}">${label}</dt><dd class="${T.dd}">${value}</dd></div>`)
      .join("")}</dl>`;
  const listInfo = isList
    ? `<section data-listinfo class="flex flex-col">${headBar(
        "리스트 정보",
        // [복사] — 누르면 새 리스트 이름 · 상품 리스트를 정하는 확인창(2026-12-10 회의)
        x.dialogTrigger("복사", "cat-list-copy", "soft") + ui.button("삭제", { variant: "soft", "data-list-del": true }) + ui.button("저장", { "data-list-save": true, "data-toast": "" }),
      )}${dl([
        [req("리스트명"), `<div class="flex w-full flex-col gap-[4px]"><div class="w-[320px]">${ui.textField({ "data-list-name": true, maxlength: 30, "aria-label": "리스트명" })}</div><div data-list-err></div></div>`],
        ["상태", `${x.toggle("", true).replace('type="checkbox"', 'type="checkbox" data-list-use aria-label="카테고리 리스트 상태"')}<span data-list-usetext></span>`],
        ["상품 리스트", `<span data-list-pl></span>`],
        ["리스트 코드", `<span data-list-code></span>`],
      ])}</section>`
    : "";

  // 두 단 — 왼쪽 트리, 오른쪽 분류 설정 · 배정 상품
  const tree =
    `<section class="flex w-[380px] shrink-0 flex-col">${headBar(
      `<span data-tree-title class="truncate"></span><span data-tree-n></span>`,
      `<div class="flex shrink-0 items-center gap-[6px] text-[13px] font-medium text-erp-sub"><button type="button" data-fold-all="open" class="transition-colors duration-150 hover:text-erp-brand">모두 펼치기</button><span aria-hidden="true" class="text-erp-muted">·</span><button type="button" data-fold-all="close" class="transition-colors duration-150 hover:text-erp-brand">모두 접기</button></div>`,
    )}` +
    `<div data-tree role="tree" aria-label="분류" class="flex flex-col border-x border-erp-thead-line"></div>` +
    `<button type="button" data-add-root class="flex h-[42px] items-center gap-[6px] rounded-b-[2px] border-x border-b border-erp-thead-line bg-white px-[12px] text-left text-[14px] font-medium text-erp-sub transition-colors duration-150 ease-out hover:bg-erp-thead-bg">${ICON_PLUS}1단계 분류 추가</button></section>`;

  const setting =
    `<section class="flex flex-col">${headBar(
      `분류 설정<span data-lvl></span><span data-path class="${C.path}"></span>`,
      ui.button("분류 삭제", { variant: "soft", "data-node-del": true }) + ui.button("저장", { "data-node-save": true, "data-toast": "" }),
    )}<div data-setting></div></section>`;

  const assignCols = [
    { header: "순서", width: "w-[96px]" },
    { header: "상품", align: "left" },
    { header: "분류", width: "w-[160px]" },
    { header: "상태", width: "w-[90px]" },
    { header: "", width: "w-[80px]" },
  ];
  const assign =
    `<section data-asg-panel class="flex flex-col">${headBar(
      `배정 상품<span data-asg-n></span>`,
      `<button type="button" data-order-reset class="${HEAD_BUTTON}">등록순으로</button><button type="button" data-unassign-all class="${HEAD_BUTTON}">모두 빼기</button>`,
    )}<div class="flex flex-col gap-[12px] rounded-b-[2px] border-x border-b border-erp-thead-line p-[16px]">` +
    `<div data-asg-ac class="relative w-[460px]">${findInput(' role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cat-asg-list" aria-label="상품 배정" placeholder="상품명 또는 상품 코드로 배정"')}<div id="cat-asg-list" role="listbox" aria-label="배정할 수 있는 상품" hidden class="${POP} max-h-[280px] overflow-y-auto"></div></div>` +
    ui.dataTable(assignCols, []).replace(/<tbody class="text-erp-ink">.*<\/tbody>/, '<tbody data-asg class="text-erp-ink"></tbody>') +
    `</div></section>`;

  const grid = `<div data-grid class="flex items-start gap-[24px]">${tree}<div class="flex min-w-0 flex-1 flex-col gap-[24px]">${setting}${assign}</div></div>`;
  const noscope = isList
    ? `<div data-noscope hidden class="flex min-h-[240px] flex-1 flex-col items-center justify-center gap-[18px] border border-erp-thead-line text-[14px] text-erp-muted"><p>등록된 카테고리 리스트가 없습니다.</p>${x.dialogTrigger("카테고리 리스트 등록", "cat-list-new")}</div>`
    : "";
  const miss = `<div data-miss hidden class="flex flex-wrap items-center gap-[8px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[10px]"></div>`;

  // 확인창 — 삭제(분류 · 리스트), 알림(2단계 추가 막힘 · 모두 빼기), 리스트 등록
  const dialogs =
    x.dialog(
      "cat-del",
      `<span data-del-title></span>`,
      `<div class="flex flex-col gap-[6px]"><p data-del-msg></p><p data-del-sub class="text-erp-label"></p></div>`,
      ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { "data-close": true, "data-del-yes": true }),
      "w-[460px]",
    ) +
    x.dialog(
      "cat-ask",
      `<span data-ask-title></span>`,
      `<div class="flex flex-col gap-[6px]"><p data-ask-msg></p><p data-ask-sub class="text-erp-label"></p></div>`,
      ui.button("취소", { variant: "off", "data-close": true }) + ui.button("", { "data-close": true, "data-ask-yes": true }),
      "w-[460px]",
    ).replace('<dialog id="cat-ask"', '<dialog id="cat-ask" role="alertdialog"') +
    (isList
      ? x.dialog(
          "cat-list-new",
          "카테고리 리스트 등록",
          `<div class="flex flex-col gap-[18px]">` +
            `<div class="flex flex-col gap-[8px]"><label for="cat-ln-name" class="text-[14px] font-medium text-erp-label">${req("리스트명")}</label>${ui.textField({ id: "cat-ln-name", maxlength: 30, placeholder: "예: 가을 카테고리" })}<div data-ln-err></div></div>` +
            `<div class="flex flex-col gap-[8px]"><label for="cat-ln-q" class="text-[14px] font-medium text-erp-label">${req("상품 리스트")}</label>${findInput(' id="cat-ln-q" placeholder="상품 리스트 찾기" aria-controls="cat-ln-list"')}` +
            `<div id="cat-ln-list" role="listbox" aria-label="카테고리 리스트가 없는 상품 리스트" class="flex max-h-[180px] flex-col overflow-y-auto rounded-[2px] border border-erp-field-line p-[4px]"></div><div data-ln-plerr></div></div></div>`,
          ui.button("취소", { variant: "off", "data-close": true }) + ui.button("등록", { "data-ln-yes": true, "data-toast": "" }),
          "w-[460px]",
        ) +
        // 「쓰는 점포」 팝업 - 처음 리스트마다 미사용 · 삭제 두 개(등록 · 복사로 새로 만든 리스트는 점포가 없어 두지 않는다)
        Object.entries(lists)
          .filter(([, l]) => l.inUse.length)
          .map(([key, l]) => inUseDialog(`cat-inuse-${key}-off`, "category", "off", l.inUse) + inUseDialog(`cat-inuse-${key}-delete`, "category", "delete", l.inUse))
          .join("")
      : "") +
    // 카테고리 리스트 · 표준 카테고리 복사 — 새 리스트명(기본 「원래 이름 복사본」) · 복사할 카테고리(체크 트리, 처음엔 모두 체크 - 2026-12-30 api 요청) ·
    // 붙일 상품 리스트(카테고리 리스트가 아직 없는 것만, 처음엔 선택하지 않음 - 2026-12-14 사용자 결정)를 정한다(2026-12-10 회의)
    x.dialog(
      "cat-list-copy",
      "카테고리 리스트 복사",
      `<div class="flex flex-col gap-[18px]"><p data-lc-src></p>` +
        `<div class="flex flex-col gap-[8px]"><label for="cat-lc-name" class="text-[14px] font-medium text-erp-label">${req("리스트명")}</label>${ui.textField({ id: "cat-lc-name", maxlength: 30 })}<div data-lc-err></div></div>` +
        `<div class="flex flex-col gap-[8px]"><div class="flex items-center gap-[6px] text-[14px] font-medium text-erp-label"><p>${req("복사할 카테고리")}</p><span data-lc-count class="ml-auto text-[13px] font-normal text-erp-muted"></span></div>` +
        `<ul data-lc-tree aria-label="복사할 카테고리" class="flex max-h-[240px] flex-col overflow-y-auto rounded-[2px] border border-erp-field-line px-[10px] py-[4px]"></ul><div data-lc-terr></div></div>` +
        `<div class="flex flex-col gap-[8px]"><label for="cat-lc-q" class="text-[14px] font-medium text-erp-label">${req("상품 리스트")}</label>${findInput(' id="cat-lc-q" placeholder="상품 리스트 찾기" aria-controls="cat-lc-list"')}` +
        `<div id="cat-lc-list" role="listbox" aria-label="상품 리스트" class="flex max-h-[180px] flex-col overflow-y-auto rounded-[2px] border border-erp-field-line p-[4px]"></div><div data-lc-plerr></div><div data-lc-drop></div></div></div>`,
      ui.button("취소", { variant: "off", "data-close": true }) + ui.button("복사", { "data-lc-yes": true, "data-toast": "" }),
      "w-[460px]",
    );

  const body =
    `<div class="flex min-h-0 flex-1 p-[24px]"><main data-scope class="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">` +
    tabs +
    picker +
    listInfo +
    miss +
    grid +
    noscope +
    `</main></div>` +
    dialogs +
    `<script>window.CAT_DATA=${JSON.stringify(data).replace(/</g, "\\u003c")};</script>` +
    SCRIPT;

  return {
    title: isList ? "카테고리 정보 관리 · 카테고리 리스트" : "카테고리 정보 관리",
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "카테고리 정보 관리",
      // 카테고리 리스트 탭의 등록은 제목 줄 오른쪽(상품 리스트 등록과 같다). 표준 카테고리는 하나뿐이라 등록이 없다(PL-23)
      // 표준 카테고리는 [표준 카테고리 복사]로 새 카테고리 리스트를 만든다(2026-12-30 api 요청)
      titleRight: isList ? x.dialogTrigger("카테고리 리스트 등록", "cat-list-new") : x.dialogTrigger("표준 카테고리 복사", "cat-list-copy", "soft"),
      body,
    }),
  };
}

// 동작 — 목업 스크립트를 데모 마크업으로 옮겼다. 트리 · 설정 · 배정 · 미배정 띠 · 리스트 고르기 · 확인창을 처음 값(CAT_DATA)으로 그린다
const SCRIPT = `<script>
(() => {
  const D = window.CAT_DATA, C = D.C, T = D.T, P = D.P, K = D.tab;
  const S = { std: D.std, lists: D.lists, cur: D.cur, freePl: D.freePl };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const fill = (t, m) => Object.entries(m).reduce((a, [k, v]) => a.split("__" + k + "__").join(v), t);
  const toast = (t) => window.erpToast && window.erpToast(t);
  const root = $("[data-scope]");
  const sc = () => (K === "std" ? S.std : S.lists[S.cur]);
  const ids = (s) => s.order.flatMap((id) => [id, ...s.nodes[id].kids]);
  const assigned = (s) => { const m = {}; ids(s).forEach((id) => s.nodes[id].items.forEach((c) => (m[c] = m[c] || []).push(s.nodes[id].name))); return m; };
  const countOf = (s, id) => { const n = s.nodes[id]; return n.items.length + n.kids.reduce((t, k) => t + s.nodes[k].items.length, 0); };
  // 미배정 상품 — 카테고리 리스트는 어느 분류에도 배정되지 않은 상품. 표준 카테고리는 어느 분류에도 배정되지 않았거나
  // (상품 등록 때 고르지 않음 · 분류 삭제로 배정이 풀림) 배정된 분류가 미사용인 상품이다 — 배정된 분류가 모두 미사용이거나 상위 1단계가 미사용이면 센다(2026-12-09 기초정보 회의)
  const missOf = (s) => {
    if (K !== "std") { const m = assigned(s); return s.pool.filter((c) => !m[c]); }
    const live = {};
    ids(s).forEach((id) => { const n = s.nodes[id], par = n.parent ? s.nodes[n.parent] : null; if (n.use && (!par || par.use)) n.items.forEach((c) => (live[c] = true)); });
    return s.pool.filter((c) => !live[c]);
  };
  const offBadge = (u) => (u ? "" : T.badgeOff);
  const stBadge = (code) => (P[code][1] ? T.active : T.inactive);
  let adding = null; // 입력 줄: "root" 또는 1단계 id
  const closed = {}; // 접은 1단계(리스트별)
  const fkey = (id) => (K === "list" ? S.cur + ":" : "") + id;
  const folded = (id) => !!closed[fkey(id)];
  const setFold = (id, v) => (closed[fkey(id)] = v);

  /* ---------- 그리기 ---------- */
  function draw() {
    const s = sc(), none = K === "list" && !s;
    if (K === "list") drawLists();
    $("[data-grid]").hidden = none;
    $("[data-miss]").hidden = true;
    if (K === "list") { $("[data-noscope]").hidden = !none; $("[data-listinfo]").hidden = none; $("[data-lpick-row]").hidden = none; }
    if (none) return;
    if (s.sel && !s.nodes[s.sel]) s.sel = s.order[0] || null;
    drawTree(); drawSide(); drawMiss();
    // 분류가 없으면 복사할 것이 없어 [복사] · [표준 카테고리 복사]를 감춘다 - 빈 리스트는 [카테고리 리스트 등록]으로 만든다(앱과 같다)
    $$('button[data-dialog="cat-list-copy"]').forEach((b) => (b.hidden = !s.order.length));
  }
  function drawLists() {
    const keys = Object.keys(S.lists), l = S.lists[S.cur];
    $("[data-lists-count]").textContent = keys.length;
    if (!l) return;
    $("[data-lpick-label]").innerHTML = '<b class="shrink-0 font-semibold">' + esc(l.name) + '</b><span class="' + C.pickSub + '">' + esc(l.plist) + " · " + l.code + "</span>" + offBadge(l.use);
    $("[data-list-name]").value = l.name;
    $("[data-list-err]").innerHTML = "";
    $("[data-list-use]").checked = l.use;
    useText($("[data-list-usetext]"), l.use);
    $("[data-list-pl]").innerHTML = fill(T.plistLink, { T: esc(l.plist) + " ›", U: D.plistUrl[l.plistKey || "summer"] || "#" });
    $("[data-list-code]").textContent = l.code;
  }
  function useText(el, on) { el.className = C.useText + (on ? "" : " " + C.useOff); el.textContent = on ? "사용" : "미사용"; }
  function drawTree() {
    const s = sc(), out = [];
    $("[data-tree-title]").textContent = K === "std" ? "표준 카테고리" : s.name + " 분류";
    $("[data-tree-n]").innerHTML = fill(T.tag, { T: "분류 " + ids(s).length });
    const row = (id) => {
      const n = s.nodes[id], open = !folded(id), cur = id === s.sel, one = n.lvl === 1;
      return '<div role="treeitem" aria-level="' + n.lvl + '"' + (one && n.kids.length ? ' aria-expanded="' + open + '"' : "") + ' aria-selected="' + cur + '" class="' + C.row + " " + (one ? C.row1 : C.row2) + (cur ? " " + C.rowCur : "") + '" data-node="' + id + '" draggable="true" tabindex="0" title="끌어서 순서를 바꿉니다 (Alt + ↑ ↓)">' +
        '<span class="' + C.grip + '" data-grip aria-hidden="true">⋮⋮</span>' +
        (one ? '<button type="button" tabindex="-1" class="' + C.caret + (n.kids.length ? "" : " invisible") + '" data-fold aria-label="' + esc(n.name) + (open ? " 접기" : " 펼치기") + '"><svg viewBox="0 0 16 16" class="' + C.caretSvg + (open ? "" : " -rotate-90") + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>' : "") +
        '<span class="' + C.name + '">' + (one ? "" : '<span class="' + C.branch + '" aria-hidden="true">└</span>') + '<span class="' + C.nameText + (n.use ? "" : " " + C.nameOff) + '">' + esc(n.name) + "</span>" + offBadge(n.use) +
        (one && !open && n.kids.length ? '<span class="' + C.folded + '">하위 ' + n.kids.length + "</span>" : "") + "</span>" +
        '<span class="' + C.count + '">' + countOf(s, id) + "개</span>" +
        (one ? '<button type="button" class="' + C.mini + (cur ? " " + C.miniOn : "") + '" data-add-sub aria-label="' + esc(n.name) + ' 아래에 2단계 분류 추가" title="2단계 분류 추가">${ICON_PLUS.replace(/"/g, '\\"')}</button>' : "") +
        "</div>";
    };
    const addRow = (lvl, parent) => '<div class="' + C.addRow + " " + (lvl === 1 ? C.row1 : C.row2) + '">' + fill(T.addInput, { P: parent || "", PH: (lvl === 1 ? "1단계" : "2단계") + " 분류 이름" }) + T.addOk + T.addCancel + "</div>";
    s.order.forEach((id) => {
      out.push(row(id));
      if (folded(id) && adding !== id) return;
      s.nodes[id].kids.forEach((kid) => out.push(row(kid)));
      if (adding === id) out.push(addRow(2, id));
    });
    if (adding === "root") out.push(addRow(1));
    if (!s.order.length && adding !== "root") out.push('<p class="' + C.treeEmpty + '">등록된 분류가 없습니다.</p>');
    $("[data-tree]").innerHTML = out.join("");
    const inp = $("[data-add-input]"); if (inp) inp.focus();
  }
  function drawSide() {
    const s = sc(), n = s.nodes[s.sel], box = $("[data-setting]");
    $$("[data-node-del], [data-node-save]").forEach((b) => (b.disabled = !n));
    if (!n) {
      $("[data-lvl]").innerHTML = ""; $("[data-path]").textContent = "";
      box.innerHTML = '<p class="' + C.sideEmpty + ' rounded-b-[2px] border-x border-b border-erp-thead-line">' + (s.order.length ? "왼쪽에서 분류를 고르세요." : "1단계 분류를 추가하세요.") + "</p>";
      $("[data-asg-panel]").hidden = true;
      return;
    }
    const par = n.parent ? s.nodes[n.parent] : null;
    $("[data-lvl]").innerHTML = fill(T.tag, { T: n.lvl + "단계" });
    $("[data-path]").textContent = (K === "list" ? s.name + " › " : "") + (par ? par.name + " › " : "") + n.name;
    const r = (label, value) => '<div class="flex"><dt class="' + T.dt + '">' + label + '</dt><dd class="' + T.dd + '">' + value + "</dd></div>";
    const kids = n.lvl === 1 && n.kids.length
      ? '<div class="' + C.chips + '">' + n.kids.map((kid) => fill(T.chip, { ID: kid, L: esc(s.nodes[kid].name) + " " + '<span class="' + C.chipCount + '">' + s.nodes[kid].items.length + "개</span>" + (s.nodes[kid].use ? "" : " · 미사용") })).join("") + "</div>"
      : '<span class="text-erp-muted">-</span>';
    box.innerHTML = '<dl class="flex flex-col">' +
      r('분류명 <span aria-hidden="true" class="text-[#e93737]">*</span>', '<div class="flex w-full flex-col gap-[4px]"><div class="w-[360px]">' + fill(T.input, { VAL: esc(n.name) }) + '</div><div data-node-err></div></div>') +
      r("상태", (n.use ? T.toggleOn : T.toggleOff) + '<span data-node-usetext></span>') +
      r("분류 코드", n.code) +
      r("상위 분류", par ? esc(par.name) : '<span class="text-erp-muted">-</span>') +
      r("하위 분류", kids) + "</dl>";
    useText($("[data-node-usetext]"), n.use);
    /* 2단계가 있는 1단계는 상품을 배정하지 않는다 — 배정 상품 칸을 숨기고 2단계에서만 배정한다 */
    const parentOnly = n.lvl === 1 && n.kids.length > 0;
    $("[data-asg-panel]").hidden = parentOnly;
    if (parentOnly) return;
    drawAsg();
  }
  // 배정 표만 다시 그린다 — 순서 바꾸기 · 등록순으로는 분류 설정 칸(저장 안 한 분류명 · 상태)을 건드리지 않는다(리뷰 반영)
  function drawAsg() {
    const s = sc(), n = s.nodes[s.sel];
    $("[data-asg-n]").innerHTML = fill(T.tag, { T: n.items.length + "개" });
    $("[data-unassign-all]").disabled = !n.items.length;
    $("[data-order-reset]").disabled = n.items.length < 2;
    $("[data-asg]").innerHTML = n.items.length
      ? n.items.map((c, i) => fill(T.row, { O: fill(T.order, { I: i + 1, N: esc(P[c][0]) }), 0: fill(T.product, { N: esc(P[c][0]), C: c, U: D.productUrl[c] }), 1: esc(n.name), 2: stBadge(c), 3: fill(T.unassign, { C: c }) })).join("")
      : T.empty;
    $$("[data-asg] tr").forEach((tr, k) => { if (n.items[k]) { tr.draggable = true; tr.dataset.asgRow = n.items[k]; } });
  }
  function drawMiss() {
    const s = sc(), miss = missOf(s), el = $("[data-miss]");
    el.hidden = !miss.length;
    if (!miss.length) return (el.innerHTML = "");
    const LIMIT = 3;
    el.innerHTML = '${ICON_WARN.replace(/'/g, "\\'")}' + '<span class="' + C.missText + '">' + (K === "std" ? "분류가 삭제되었거나 미사용인 상품 " : "카테고리에 배정되지 않은 상품 ") + '<b class="' + C.missNum + '">' + miss.length + "개</b>" + (K === "std" ? "는 표준 상품 리스트를 건 점포에" : "는 이 리스트를 쓰는 점포에") + " 보이지 않습니다.</span>" +
      miss.slice(0, LIMIT).map((c) => '<span class="' + C.missChip + '">' + esc(P[c][0]) + fill(T.quick, { C: c }) + "</span>").join("") +
      fill(T.missLink, { T: (miss.length > LIMIT ? "외 " + (miss.length - LIMIT) + "개 · " : "") + "모두 보기 ›", U: D.miss });
  }

  /* ---------- 확인창 ---------- */
  let askFn = null, pending = null;
  /* 쓰는 점포 팝업 - 리스트에 쓰는 점포가 있으면 그 팝업(action: off · delete), action 없이 부르면 있는지만 본다 */
  function inUseOf(key, action) { const l = S.lists[key]; if (!l || !(l.inUse || []).length) return null; return document.getElementById("cat-inuse-" + key + "-" + (action || "delete")); }
  function ask(title, msg, sub, yes, fn) {
    $("[data-ask-title]").textContent = title; $("[data-ask-msg]").textContent = msg; $("[data-ask-sub]").textContent = sub || "";
    $("[data-ask-yes]").textContent = yes; askFn = fn; $("#cat-ask").showModal();
  }
  /* 2단계 추가 — 1단계에 직접 배정한 상품이 있으면 막고 알린다. [상품 모두 빼고 2단계 추가]를 누르면 상품을 모두 빼고 입력 줄을 연다 */
  function openSub(pid) { sc().sel = pid; adding = pid; setFold(pid, false); drawTree(); drawSide(); drawMiss(); }
  function addSub(pid) {
    const n = sc().nodes[pid];
    if (!n.items.length) return openSub(pid);
    sc().sel = pid; drawTree(); drawSide();
    ask("2단계 분류를 만들 수 없습니다", "「" + n.name + "」에 배정된 상품 " + n.items.length + "개를 모두 빼야 2단계 분류를 만들 수 있습니다.", "뺀 상품은 2단계 분류를 만든 뒤 다시 배정해 주세요.", "상품 모두 빼고 2단계 추가", () => {
      const cnt = n.items.length; n.items = []; openSub(pid); toast("「" + n.name + "」에서 상품 " + cnt + "개를 뺐습니다. 2단계 분류 이름을 입력하세요.");
    });
  }
  function askDel(kind) {
    const t = $("[data-del-title]"), m = $("[data-del-msg]"), sub = $("[data-del-sub]");
    if (kind === "node") {
      const s = sc(), n = s.nodes[s.sel], total = countOf(s, s.sel);
      t.textContent = "「" + n.name + "」 분류를 삭제하시겠습니까?";
      m.textContent = (n.kids.length ? "하위 분류 " + n.kids.length + "개가 함께 삭제되고, " : "") + "배정된 상품 " + total + "개의 배정이 풀립니다.";
      sub.textContent = "상품 자체는 지워지지 않습니다.";
    } else {
      const l = S.lists[S.cur];
      t.textContent = "「" + l.name + "」를 삭제하시겠습니까?";
      m.textContent = "카테고리 리스트가 실제로 삭제되고, 분류 " + ids(l).length + "개와 배정된 상품 " + Object.keys(assigned(l)).length + "개의 배정이 함께 지워집니다.";
      sub.textContent = "삭제하면 복구할 수 없습니다.";
    }
    pending = kind; $("#cat-del").showModal();
  }
  function doDel() {
    if (pending === "node") {
      const s = sc(), id = s.sel, n = s.nodes[id], nm = n.name;
      n.kids.forEach((kid) => delete s.nodes[kid]);
      if (n.parent) { const ks = s.nodes[n.parent].kids; ks.splice(ks.indexOf(id), 1); s.sel = n.parent; }
      else { s.order.splice(s.order.indexOf(id), 1); s.sel = s.order[0] || null; }
      delete s.nodes[id]; draw(); toast("「" + nm + "」 분류를 삭제했습니다.");
    } else if (pending === "list") {
      const l = S.lists[S.cur];
      delete S.lists[S.cur]; S.cur = Object.keys(S.lists)[0] || null;
      /* 그 상품 리스트를 쓰는 카테고리 리스트가 더 없을 때만 등록 후보로 돌린다 — 복사로 한 상품 리스트에 둘이 붙을 수 있다(2026-12-10 회의) */
      if (!Object.values(S.lists).some((o) => o.plistKey === l.plistKey)) S.freePl.push({ key: l.plistKey, name: l.plist, pool: l.pool });
      draw(); toast("「" + l.name + "」를 삭제했습니다.");
    }
    pending = null;
  }
  function addNode(name, parent) {
    const s = sc(), id = "n" + ++s.seq, lvl = parent ? 2 : 1;
    s.nodes[id] = { name, code: s.prefix + String(s.seq).padStart(4, "0"), lvl, parent: parent || null, items: [], kids: [], use: true };
    if (parent) s.nodes[parent].kids.push(id); else s.order.push(id);
    s.sel = id; adding = null; draw();
    toast("「" + name + "」 " + lvl + "단계 분류를 추가했습니다.");
  }
  function assign(code) {
    const s = sc(), n = s.nodes[s.sel];
    if (!n) return toast("배정할 분류를 먼저 고르세요.");
    if (n.lvl === 1 && n.kids.length) return toast("「" + n.name + "」에는 2단계 분류가 있어 상품을 배정할 수 없습니다. 2단계 분류를 고른 뒤 배정하세요.");
    if (n.items.includes(code)) return;
    n.items.push(code); draw();
    toast("「" + P[code][0] + "」을(를) 「" + n.name + "」에 배정했습니다.");
  }

  document.addEventListener("click", (e) => {
    const t = e.target; let x;
    if (t.closest("[data-del-yes]")) return doDel();
    if (t.closest("[data-ask-yes]")) { const fn = askFn; askFn = null; return fn && fn(); }
    if (t.closest("[data-ln-yes]")) return registerList();
    if (t.closest('[data-dialog="cat-list-new"]')) return fillListNew();
    if (t.closest("[data-lc-yes]")) return copyList();
    if (t.closest('[data-dialog="cat-list-copy"]')) return fillListCopy();
    if (!t.closest("[data-scope]")) return;
    const s = sc(); if (!s) return;
    if ((x = t.closest("[data-fold]"))) { const id = x.closest("[data-node]").dataset.node; setFold(id, !folded(id)); return drawTree(); }
    if ((x = t.closest("[data-fold-all]"))) { s.order.forEach((id) => setFold(id, x.dataset.foldAll === "close")); return drawTree(); }
    if ((x = t.closest("[data-add-sub]"))) return addSub(x.closest("[data-node]").dataset.node);
    if (t.closest("[data-unassign-all]")) {
      const n = s.nodes[s.sel];
      return ask("「" + n.name + "」에 배정된 상품 " + n.items.length + "개를 모두 빼시겠습니까?", "이 분류에 직접 배정한 상품만 빠집니다.", "상품 자체는 지워지지 않습니다.", "모두 빼기", () => {
        const cnt = n.items.length; n.items = []; draw(); toast("「" + n.name + "」에서 상품 " + cnt + "개를 뺐습니다.");
      });
    }
    if (t.closest("[data-add-root]")) { adding = "root"; return drawTree(); }
    if (t.closest("[data-add-cancel]")) { adding = null; return drawTree(); }
    if (t.closest("[data-add-ok]")) { const inp = $("[data-add-input]"); return inp.value.trim() ? addNode(inp.value.trim(), inp.dataset.parent || null) : inp.focus(); }
    if (t.closest("[data-add-input]")) return;
    if ((x = t.closest("[data-node]"))) { s.sel = x.dataset.node; drawTree(); drawSide(); $('[data-node="' + s.sel + '"]').focus(); return; }
    if ((x = t.closest("[data-go-node]"))) { s.sel = x.dataset.goNode; drawTree(); return drawSide(); }
    if ((x = t.closest("[data-unassign]"))) { const n = s.nodes[s.sel], c = x.dataset.unassign; n.items.splice(n.items.indexOf(c), 1); draw(); return toast("「" + P[c][0] + "」을(를) 뺐습니다. 상품은 그대로 남습니다."); }
    if ((x = t.closest("[data-quick-assign]"))) return assign(x.dataset.quickAssign);
    if (t.closest("[data-order-reset]")) { const n = s.nodes[s.sel]; n.items.sort(); drawAsg(); return toast("「" + n.name + "」의 상품 순서를 등록순으로 되돌렸습니다."); }
    if (t.closest("[data-node-save]")) {
      const n = s.nodes[s.sel], inp = $("[data-node-name]"), er = $("[data-node-err]");
      if (!inp.value.trim()) { er.innerHTML = fill(T.err, { T: "분류명을 입력해 주세요." }); return inp.focus(); }
      n.name = inp.value.trim(); n.use = $("[data-node-use]").checked;
      draw(); return toast("「" + n.name + "」 분류를 저장했습니다.");
    }
    if (t.closest("[data-node-del]")) return askDel("node");
    if (t.closest("[data-list-save]")) {
      const l = S.lists[S.cur], inp = $("[data-list-name]");
      // 사용 → 미사용 저장은 쓰는 점포가 있으면 막는다 - 「쓰는 점포」 팝업(2026-12-22 사용자 지정)
      if (l.use && !$("[data-list-use]").checked && inUseOf(S.cur)) return inUseOf(S.cur, "off").showModal();
      if (!inp.value.trim()) { $("[data-list-err]").innerHTML = fill(T.err, { T: "리스트명을 입력해 주세요." }); return inp.focus(); }
      // 리스트명은 BP 안 고유(2026-12-15 사용자 결정) — 자기 자신은 빼고 본다
      if (Object.entries(S.lists).some(([k, o]) => k !== S.cur && o.name === inp.value.trim())) { $("[data-list-err]").innerHTML = fill(T.err, { T: "이미 있는 리스트명입니다." }); return inp.focus(); }
      l.name = inp.value.trim(); l.use = $("[data-list-use]").checked;
      draw(); return toast("「" + l.name + "」를 저장했습니다.");
    }
    if (t.closest("[data-list-del]")) return inUseOf(S.cur) ? inUseOf(S.cur, "delete").showModal() : askDel("list");
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-node-use]")) useText($("[data-node-usetext]"), e.target.checked);
    if (e.target.matches("[data-list-use]")) useText($("[data-list-usetext]"), e.target.checked);
  });
  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-node-name]")) $("[data-node-err]").innerHTML = "";
    if (e.target.matches("[data-list-name]")) $("[data-list-err]").innerHTML = "";
  });
  document.addEventListener("keydown", (e) => {
    const inp = e.target.closest && e.target.closest("[data-add-input]");
    if (inp) {
      if (e.key === "Enter") { e.preventDefault(); if (inp.value.trim()) addNode(inp.value.trim(), inp.dataset.parent || null); }
      else if (e.key === "Escape") { e.preventDefault(); adding = null; drawTree(); }
      return;
    }
    const r = e.target.matches && e.target.matches("[data-node]") ? e.target : null;
    if (!r) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); r.click(); return; }
    /* 키보드로 순서 바꾸기 — Alt + ↑ ↓ */
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const s = sc(), n = s.nodes[r.dataset.node], arr = n.parent ? s.nodes[n.parent].kids : s.order, i = arr.indexOf(r.dataset.node), j = i + (e.key === "ArrowUp" ? -1 : 1);
    if (j < 0 || j >= arr.length) return;
    moveNode(r.dataset.node, arr[j], e.key === "ArrowDown");
  });

  /* ---------- 순서 — 끌어다 놓기 ----------
     손잡이(⋮⋮)를 잡아 옮긴다. 1단계끼리 옮기고(하위 분류는 함께 따라간다), 2단계는 같은 1단계 안에서만 옮긴다.
     놓을 자리는 줄 위쪽 반이면 그 줄 앞, 아래쪽 반이면 그 줄 뒤 — 줄 위 · 아래 2px 선으로 보인다. 놓을 수 없는 줄은 금지 커서 */
  let drag = null, grabbed = false;
  const sameGroup = (s, a, b) => { const na = s.nodes[a], nb = s.nodes[b]; return na && nb && a !== b && na.lvl === nb.lvl && (na.parent || "") === (nb.parent || ""); };
  const marks = [C.dropBefore, C.dropAfter, C.dropNo].flatMap((c) => c.split(" "));
  const clearMarks = () => $$("[data-node]").forEach((r) => r.classList.remove(...marks));
  function moveNode(id, target, after) {
    const s = sc(), n = s.nodes[id], arr = n.parent ? s.nodes[n.parent].kids : s.order;
    arr.splice(arr.indexOf(id), 1);
    arr.splice(arr.indexOf(target) + (after ? 1 : 0), 0, id);
    drawTree();
    const moved = $('[data-node="' + id + '"]'); if (moved) moved.focus();
  }
  document.addEventListener("mousedown", (e) => (grabbed = !!(e.target.closest && e.target.closest("[data-grip]"))));
  document.addEventListener("dragstart", (e) => {
    const r = e.target.closest && e.target.closest("[data-node]"); if (!r) return;
    if (!grabbed) return e.preventDefault();
    drag = r.dataset.node; r.classList.add(...C.dragging.split(" "));
    e.dataTransfer.effectAllowed = "move";
    try { e.dataTransfer.setData("text/plain", drag); } catch (err) {}
  });
  document.addEventListener("dragover", (e) => {
    if (!drag) return;
    const r = e.target.closest && e.target.closest("[data-node]"); clearMarks();
    if (!r || r.dataset.node === drag) return;
    if (!sameGroup(sc(), drag, r.dataset.node)) return r.classList.add(...C.dropNo.split(" "));
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    const b = r.getBoundingClientRect();
    r.classList.add(...(e.clientY < b.top + b.height / 2 ? C.dropBefore : C.dropAfter).split(" "));
  });
  document.addEventListener("drop", (e) => {
    if (!drag) return;
    const r = e.target.closest && e.target.closest("[data-node]");
    if (r && sameGroup(sc(), drag, r.dataset.node)) { e.preventDefault(); const b = r.getBoundingClientRect(); moveNode(drag, r.dataset.node, e.clientY >= b.top + b.height / 2); }
    clearMarks();
  });
  document.addEventListener("dragend", () => { clearMarks(); $$("[data-node]").forEach((r) => r.classList.remove(...C.dragging.split(" "))); drag = null; grabbed = false; });

  /* 배정 상품 순서 — 손잡이(⋮⋮)를 잡아 줄을 끌어 놓는다(카테고리 순서와 같은 방식, 2026-12-09 사용자 지정).
     놓을 자리는 줄 위쪽 반이면 그 줄 앞, 아래쪽 반이면 뒤 — 줄 위 · 아래 2px 선. 키보드는 손잡이에서 Alt+↑ · ↓ */
  let asgDrag = null, asgGrabbed = false;
  const ASG_MARKS = ["[&>td]:shadow-[inset_0_2px_0_var(--color-erp-brand)]", "[&>td]:shadow-[inset_0_-2px_0_var(--color-erp-brand)]"];
  const asgClear = () => $$("[data-asg-row]").forEach((r) => r.classList.remove(...ASG_MARKS));
  function moveItem(c, target, after) {
    const s = sc(), it = s.nodes[s.sel].items;
    it.splice(it.indexOf(c), 1);
    it.splice(it.indexOf(target) + (after ? 1 : 0), 0, c);
    drawAsg();
    $('[data-asg-row="' + c + '"] [data-asg-grip]')?.focus();
  }
  document.addEventListener("mousedown", (e) => (asgGrabbed = !!(e.target.closest && e.target.closest("[data-asg-grip]"))));
  document.addEventListener("dragstart", (e) => {
    const r = e.target.closest && e.target.closest("[data-asg-row]"); if (!r) return;
    if (!asgGrabbed) return e.preventDefault();
    asgDrag = r.dataset.asgRow; r.classList.add("opacity-40");
    e.dataTransfer.effectAllowed = "move";
    try { e.dataTransfer.setData("text/plain", asgDrag); } catch (err) {}
  });
  document.addEventListener("dragover", (e) => {
    if (!asgDrag) return;
    const r = e.target.closest && e.target.closest("[data-asg-row]"); asgClear();
    if (!r || r.dataset.asgRow === asgDrag) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    const b = r.getBoundingClientRect();
    r.classList.add(ASG_MARKS[e.clientY < b.top + b.height / 2 ? 0 : 1]);
  });
  document.addEventListener("drop", (e) => {
    if (!asgDrag) return;
    const r = e.target.closest && e.target.closest("[data-asg-row]");
    if (r && r.dataset.asgRow !== asgDrag) { e.preventDefault(); const b = r.getBoundingClientRect(); moveItem(asgDrag, r.dataset.asgRow, e.clientY >= b.top + b.height / 2); }
    asgClear();
  });
  document.addEventListener("dragend", () => { asgClear(); $$("[data-asg-row]").forEach((r) => r.classList.remove("opacity-40")); asgDrag = null; asgGrabbed = false; });
  document.addEventListener("keydown", (e) => {
    const g = e.target.closest && e.target.closest("[data-asg-grip]");
    if (!g || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const s = sc(), it = s.nodes[s.sel].items, c = g.closest("[data-asg-row]").dataset.asgRow, j = it.indexOf(c) + (e.key === "ArrowUp" ? -1 : 1);
    if (j >= 0 && j < it.length) moveItem(c, it[j], e.key === "ArrowDown");
  });

  /* ---------- 상품 배정 찾기 칸 — 표준은 모든 단위 상품, 리스트는 그 상품 리스트의 상품. 이 분류에 이미 있으면 흐리게 ---------- */
  const ac = $("[data-asg-ac]"), acInput = $("input", ac), acList = $("[role=listbox]", ac);
  let acIts = [], acAt = -1;
  function acOpen() {
    const s = sc(), n = s.nodes[s.sel], m = assigned(s), q = acInput.value.trim().toLowerCase();
    acIts = s.pool.filter((c) => !q || P[c][0].toLowerCase().includes(q) || c.toLowerCase().includes(q));
    acAt = acIts.findIndex((c) => !n.items.includes(c));
    acList.innerHTML = acIts.length
      ? acIts.map((c, i) => {
          const here = n.items.includes(c);
          return '<div role="option" id="cat-asg-' + i + '" data-i="' + i + '" aria-selected="' + (i === acAt) + '"' + (here ? ' aria-disabled="true"' : "") + ' class="' + C.opt + '"><span class="min-w-0 flex-1 truncate">' + esc(P[c][0]) + ' <span class="text-[12px] text-erp-label">' + c + '</span></span><span class="' + C.optEnd + '">' + (here ? "이 분류에 있음" : m[c] ? "배정됨 · " + esc(m[c].join(" · ")) : "미배정") + "</span></div>";
        }).join("")
      : '<p class="' + C.optNone + '">' + (K === "std" ? "맞는 단위 상품이 없습니다." : esc(s.plist) + "에 맞는 상품이 없습니다.") + "</p>";
    acList.hidden = false; acInput.setAttribute("aria-expanded", "true");
  }
  function acClose() { acList.hidden = true; acInput.setAttribute("aria-expanded", "false"); acInput.removeAttribute("aria-activedescendant"); }
  function acPick(c) { if (c == null || sc().nodes[sc().sel].items.includes(c)) return; acInput.value = ""; acClose(); assign(c); }
  acInput.addEventListener("input", acOpen);
  acInput.addEventListener("focus", acOpen);
  document.addEventListener("mousedown", (e) => {
    const o = e.target.closest("#cat-asg-list [role=option]");
    if (o) { e.preventDefault(); if (o.getAttribute("aria-disabled") !== "true") acPick(acIts[+o.dataset.i]); return; }
    if (!ac.contains(e.target)) acClose();
  });
  acInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return acClose();
    if (acList.hidden || !acIts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); acAt = (acAt + (e.key === "ArrowDown" ? 1 : acIts.length - 1)) % acIts.length;
      $$("[role=option]", acList).forEach((o, i) => o.setAttribute("aria-selected", i === acAt));
      acInput.setAttribute("aria-activedescendant", "cat-asg-" + acAt);
      const a = $("#cat-asg-" + acAt); if (a) a.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); acPick(acIts[acAt]); }
  });

  const mark = (t, q) => { if (!q) return esc(t); const i = t.toLowerCase().indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark class="' + C.mark + '">' + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); };

  /* ---------- 카테고리 리스트 찾기 선택칸 ---------- */
  if (K === "list") {
    const lp = { at: 0, keys: [] }, btn = $("[data-lpick-btn]"), pop = $("[data-lpick-pop]"), q = $("[data-lpick-q]");
    const lpDraw = () => {
      const v = q.value.trim().toLowerCase(), all = Object.keys(S.lists);
      lp.keys = all.filter((key) => { const l = S.lists[key]; return !v || (l.name + " " + l.plist + " " + l.code).toLowerCase().includes(v); });
      lp.at = Math.max(0, lp.keys.indexOf(S.cur));
      $("[data-lpick-count]").textContent = v ? "전체 " + all.length + "개 중 " + lp.keys.length + "개" : "전체 " + all.length + "개";
      $("[data-lpick-list]").innerHTML = lp.keys.length
        ? lp.keys.map((key, i) => {
            const l = S.lists[key], miss = missOf(l).length;
            return '<div role="option" id="cat-lpo-' + i + '" data-lpick-key="' + key + '" aria-selected="' + (i === lp.at) + '" class="' + C.opt + (key === S.cur ? " " + C.optCur : "") + '"><span class="min-w-0 flex-1">' + mark(l.name, v) + '<span class="' + C.optSub + '">' + mark(l.plist, v) + " · " + mark(l.code, v) + " · 분류 " + ids(l).length + '</span></span><span class="' + C.optEnd + '">' + offBadge(l.use) + (miss ? fill(T.badgeMiss, { N: miss }) : "") + "</span></div>";
          }).join("")
        : '<p class="' + C.optNone + '">조건에 맞는 카테고리 리스트가 없습니다.</p>';
      q.setAttribute("aria-activedescendant", lp.keys.length ? "cat-lpo-" + lp.at : "");
    };
    const lpOpen = () => { pop.hidden = false; btn.setAttribute("aria-expanded", "true"); q.value = ""; lpDraw(); q.focus(); };
    const lpClose = (back) => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute("aria-expanded", "false"); if (back) btn.focus(); };
    const lpPick = (key) => { if (!key) return; lpClose(true); if (key === S.cur) return; S.cur = key; adding = null; draw(); };
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-lpick-btn]")) return pop.hidden ? lpOpen() : lpClose(true);
      const o = e.target.closest("[data-lpick-key]"); if (o) return lpPick(o.dataset.lpickKey);
      if (!e.target.closest("[data-lpick]")) lpClose(false);
    });
    q.addEventListener("input", lpDraw);
    q.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); return lpClose(true); }
      if (!lp.keys.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); lp.at = (lp.at + (e.key === "ArrowDown" ? 1 : lp.keys.length - 1)) % lp.keys.length;
        $$("[data-lpick-list] [role=option]").forEach((o, i) => o.setAttribute("aria-selected", i === lp.at));
        q.setAttribute("aria-activedescendant", "cat-lpo-" + lp.at);
        const a = $("#cat-lpo-" + lp.at); if (a) a.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") { e.preventDefault(); lpPick(lp.keys[lp.at]); }
    });
  }

  /* ---------- 카테고리 리스트 등록 — 카테고리 리스트가 없는 상품 리스트만(PL-25), 찾기 칸으로 거른다 ---------- */
  let plSel = -1;
  function drawPl() {
    const v = $("#cat-ln-q").value.trim().toLowerCase();
    const rows = S.freePl.map((p, i) => [p, i]).filter(([p]) => !v || p.name.toLowerCase().includes(v));
    $("#cat-ln-list").innerHTML = rows.length
      ? rows.map(([p, i]) => '<div role="option" data-pl-i="' + i + '" aria-selected="' + (i === plSel) + '" class="' + C.opt + '"><span class="min-w-0 flex-1">' + mark(p.name, v) + '<span class="' + C.optSub + '">상품 ' + p.pool.length + "개</span></span>" + (i === plSel ? '<span class="' + C.optEnd + ' text-erp-brand">선택됨</span>' : "") + "</div>").join("")
      : '<p class="' + C.optNone + '">' + (S.freePl.length ? "조건에 맞는 상품 리스트가 없습니다." : "카테고리 리스트가 없는 상품 리스트가 없습니다.") + "</p>";
  }
  function fillListNew() {
    if (!$("#cat-ln-name")) return;
    $("#cat-ln-name").value = ""; $("[data-ln-err]").innerHTML = ""; $("[data-ln-plerr]").innerHTML = "";
    $("#cat-ln-q").value = ""; plSel = S.freePl.length === 1 ? 0 : -1; drawPl();
  }
  function registerList() {
    const nm = $("#cat-ln-name").value.trim();
    $("[data-ln-err]").innerHTML = ""; $("[data-ln-plerr]").innerHTML = "";
    if (!nm) { $("[data-ln-err]").innerHTML = fill(T.err, { T: "리스트명을 입력해 주세요." }); return $("#cat-ln-name").focus(); }
    if (Object.values(S.lists).some((l) => l.name === nm)) { $("[data-ln-err]").innerHTML = fill(T.err, { T: "이미 있는 리스트명입니다." }); return $("#cat-ln-name").focus(); }
    if (plSel < 0) { $("[data-ln-plerr]").innerHTML = fill(T.err, { T: S.freePl.length ? "상품 리스트를 골라 주세요." : "카테고리 리스트가 없는 상품 리스트가 없습니다." }); return; }
    const pl = S.freePl.splice(plSel, 1)[0], key = "L" + Date.now(); plSel = -1;
    S.lists[key] = { name: nm, code: "CT" + String(Object.keys(S.lists).length + 3).padStart(6, "0"), plist: pl.name, plistKey: pl.key, use: true, prefix: "CL", seq: 90, pool: pl.pool, order: [], sel: null, nodes: {} };
    S.cur = key; adding = "root";
    $("#cat-list-new").close();
    draw(); toast("「" + nm + "」를 등록했습니다. 1단계 분류부터 추가하세요.");
  }
  if ($("#cat-ln-q")) {
    $("#cat-ln-q").addEventListener("input", drawPl);
    document.addEventListener("click", (e) => { const o = e.target.closest("[data-pl-i]"); if (o) { plSel = +o.dataset.plI; $("[data-ln-plerr]").innerHTML = ""; drawPl(); } });
  }

  /* ---------- 카테고리 리스트 복사(2026-12-10 회의) ----------
     분류 구조(1 · 2단계, 사용 여부, 순서) · 상품 배정 · 상품 순서 · 리스트 상태를 그대로 가진 새 리스트를 만든다. 리스트 코드 · 분류 코드는 새로 채번한다.
     붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 고른다(PL-25 1:1, 2026-12-14 사용자 결정 — 카테고리 정보만 복사하고 원래 상품 리스트 연결은 복사하지 않는다). 처음엔 고르지 않은 상태다.
     고른 상품 리스트에 없는 상품의 배정은 빠지고, 그 상품 리스트에만 있는 상품은 미배정으로 남는다.
     리스트명 검사는 등록과 같고(필수 · 30자) 같은 이름은 막는다. */
  let lcSel = null, lcChk = new Set();
  // 원본 - 표준 카테고리 탭이면 표준 카테고리, 리스트 탭이면 보고 있는 리스트
  const lcSrc = () => (K === "std" ? S.std : S.lists[S.cur]);
  const lcName = () => (K === "std" ? "표준 카테고리" : lcSrc().name);
  /* 복사할 카테고리 — 1단계를 켜고 끄면 2단계도 함께, 2단계가 있는 1단계는 2단계가 하나라도 체크돼 있을 때만 복사한다(api 는 2단계를 받으면 상위 1단계도 함께 복사).
     2단계 일부만 체크하면 1단계는 「일부 선택」. 하나도 체크하지 않으면 [복사]를 막고 「복사할 분류를 선택해 주세요.」(2026-12-30 api 요청) */
  function lcToggle(id, on) {
    const s = lcSrc(), n = s.nodes[id], set = (x) => (on ? lcChk.add(x) : lcChk.delete(x));
    set(id);
    if (n.lvl === 1) n.kids.forEach(set);
    else if (n.parent) s.nodes[n.parent].kids.some((k) => lcChk.has(k)) ? lcChk.add(n.parent) : lcChk.delete(n.parent);
  }
  function drawLcTree() {
    const s = lcSrc(), all = ids(s), box = $("[data-lc-tree]");
    if (!all.length) { box.innerHTML = '<li class="py-[8px] text-[14px] text-erp-muted">복사할 분류가 없습니다. 빈 카테고리 리스트는 [카테고리 리스트 등록]으로 만들어 주세요.</li>'; $("[data-lc-count]").textContent = ""; $("[data-lc-terr]").innerHTML = ""; $("[data-lc-yes]").disabled = true; return; }
    box.innerHTML = all.map((id) => {
      const n = s.nodes[id], label = '<span class="flex min-w-0 items-center gap-[6px]' + (n.lvl === 1 ? " font-medium" : "") + '"><span class="truncate">' + esc(n.name) + "</span>" + (n.use ? "" : T.badgeOff) + "</span>";
      return '<li class="flex min-h-[34px] items-center' + (n.lvl === 2 ? " pl-[28px]" : "") + '">' + fill(T.lcChk, { L: label, I: id }) + "</li>";
    }).join("");
    $$("[data-lc-id]", box).forEach((el) => {
      const n = s.nodes[el.dataset.lcId], on = n.kids.filter((k) => lcChk.has(k)).length;
      if (n.kids.length) { el.checked = on === n.kids.length; el.indeterminate = on > 0 && on < n.kids.length; } else el.checked = lcChk.has(el.dataset.lcId);
    });
    $("[data-lc-count]").textContent = all.filter((id) => lcChk.has(id)).length + " / " + all.length + "개 선택";
    const none = !lcChk.size;
    $("[data-lc-terr]").innerHTML = none ? fill(T.err, { T: "복사할 분류를 선택해 주세요." }) : "";
    $("[data-lc-yes]").disabled = none;
  }
  // 고를 수 있는 상품 리스트 — 카테고리 리스트가 아직 없는 것만(등록과 같은 후보)
  const lcOpts = () => S.freePl.map((p) => ({ key: p.key, name: p.name, pool: p.pool }));
  // 바뀐 상품 리스트에 없어 배정에서 빠지는 상품 수
  const lcDrop = (pool) => { const s = lcSrc(), m = {}; ids(s).filter((id) => !ids(s).length || lcChk.has(id)).forEach((id) => s.nodes[id].items.forEach((c) => (m[c] = 1))); return Object.keys(m).filter((c) => !pool.includes(c)).length; };
  function drawLc() {
    const v = $("#cat-lc-q").value.trim().toLowerCase(), src = lcSrc();
    const rows = lcOpts().filter((p) => !v || p.name.toLowerCase().includes(v));
    $("#cat-lc-list").innerHTML = rows.length
      ? rows.map((p) => '<div role="option" data-lc-key="' + esc(p.key) + '" aria-selected="' + (p.key === lcSel) + '" class="' + C.opt + '"><span class="min-w-0 flex-1">' + mark(p.name, v) + '<span class="' + C.optSub + '">상품 ' + p.pool.length + "개</span></span>" + (p.key === lcSel ? '<span class="' + C.optEnd + ' text-erp-brand">선택됨</span>' : "") + "</div>").join("")
      : '<p class="' + C.optNone + '">' + (S.freePl.length ? "조건에 맞는 상품 리스트가 없습니다." : "카테고리 리스트가 없는 상품 리스트가 없습니다.") + "</p>";
    const pl = lcOpts().find((p) => p.key === lcSel), drop = pl ? lcDrop(pl.pool) : 0;
    $("[data-lc-drop]").innerHTML = drop ? fill(T.guide, { T: "선택한 상품 리스트에 없는 상품 " + drop + "개는 배정에서 제외됩니다." }) : "";
  }
  function fillListCopy() {
    const src = lcSrc(); if (!src || !$("#cat-lc-name")) return;
    const taken = (n) => Object.values(S.lists).some((l) => l.name === n);
    let nm = (lcName() + " 복사본").slice(0, 30), i = 2;
    while (taken(nm)) nm = (lcName() + " 복사본 " + i++).slice(0, 30);
    $("[data-lc-src]").textContent = "「" + lcName() + "」에서 체크한 분류(사용 여부 · 순서 포함)를 복사해 새 카테고리 리스트를 만듭니다. 붙일 상품 리스트는 카테고리 리스트가 아직 없는 것만 선택할 수 있고, 그 상품 리스트에 있는 상품의 배정만 따라갑니다.";
    $("#cat-lc-name").value = nm; $("[data-lc-err]").innerHTML = ""; $("[data-lc-plerr]").innerHTML = "";
    $("#cat-lc-q").value = ""; lcSel = null; lcChk = new Set(ids(src)); drawLcTree(); drawLc();
  }
  function copyList() {
    const src = lcSrc(), inp = $("#cat-lc-name"), nm = inp.value.trim();
    $("[data-lc-err]").innerHTML = ""; $("[data-lc-plerr]").innerHTML = "";
    if (!nm) { $("[data-lc-err]").innerHTML = fill(T.err, { T: "리스트명을 입력해 주세요." }); return inp.focus(); }
    if (Object.values(S.lists).some((l) => l.name === nm)) { $("[data-lc-err]").innerHTML = fill(T.err, { T: "이미 있는 리스트명입니다." }); return inp.focus(); }
    const pl = lcOpts().find((p) => p.key === lcSel);
    if (ids(src).length && !lcChk.size) return;
    if (!pl) { $("[data-lc-plerr]").innerHTML = fill(T.err, { T: "상품 리스트를 선택해 주세요." }); return; }
    // 새 코드 — 리스트 코드는 지금 있는 것 다음 번호, 분류 코드는 모든 리스트의 분류 코드 · 채번 다음 번호부터
    const num = (c) => parseInt(String(c).slice(2), 10) || 0, all = Object.values(S.lists);
    const ct = Math.max(0, ...all.map((l) => num(l.code))) + 1;
    let seq = Math.max(0, ...all.map((l) => l.seq), ...all.flatMap((l) => Object.values(l.nodes).map((n) => num(n.code))));
    // 체크한 분류만 옮긴다
    const map = {}, no = {}, nodes = {}, keep = ids(src).filter((id) => lcChk.has(id));
    keep.forEach((id) => { no[id] = ++seq; map[id] = "n" + seq; });
    keep.forEach((id) => {
      const n = src.nodes[id];
      nodes[map[id]] = { name: n.name, code: src.prefix + String(no[id]).padStart(4, "0"), lvl: n.lvl, parent: n.parent ? map[n.parent] : null, items: n.items.filter((c) => pl.pool.includes(c)), kids: n.kids.filter((k) => lcChk.has(k)).map((k) => map[k]), use: n.use };
    });
    const key = "L" + Date.now();
    const order = src.order.filter((id) => lcChk.has(id)).map((id) => map[id]);
    S.lists[key] = { name: nm, code: "CT" + String(ct).padStart(6, "0"), plist: pl.name, plistKey: pl.key, inUse: [], use: K === "std" ? true : src.use, prefix: "CL", seq, pool: pl.pool, order, sel: map[src.sel] || order[0] || null, nodes };
    // 고른 상품 리스트는 이제 카테고리 리스트가 있어 후보에서 뺀다
    const fi = S.freePl.findIndex((p) => p.key === pl.key); if (fi > -1) S.freePl.splice(fi, 1);
    $("#cat-list-copy").close();
    // 표준 카테고리 탭은 그대로 두고(데모는 탭을 옮기지 않는다) 건수만 늘린다
    if (K === "std") { const cnt = $("[data-lists-count]"); if (cnt) cnt.textContent = Object.keys(S.lists).length; }
    else { S.cur = key; adding = null; draw(); }
    toast("「" + nm + "」 카테고리 리스트를 만들었습니다.");
  }
  if ($("#cat-lc-q")) {
    $("#cat-lc-q").addEventListener("input", drawLc);
    $("#cat-lc-name").addEventListener("input", () => ($("[data-lc-err]").innerHTML = ""));
    $("[data-lc-tree]").addEventListener("change", (e) => { const el = e.target.closest("[data-lc-id]"); if (el) { lcToggle(el.dataset.lcId, el.checked); drawLcTree(); drawLc(); } });
    document.addEventListener("click", (e) => { const o = e.target.closest("[data-lc-key]"); if (o) { lcSel = o.dataset.lcKey; $("[data-lc-plerr]").innerHTML = ""; drawLc(); } });
  }

  // 상품 리스트 키(상품 리스트 상세로 가는 링크) — 처음 값의 키가 곧 상품 리스트 키다
  Object.entries(S.lists).forEach(([key, l]) => (l.plistKey = l.plistKey || key));
  draw();
  // 처음 열린 확인창(상태 화면)
  const open = () => {
    if (D.open === "del-node") askDel("node");
    if (D.open === "del-list") askDel("list");
    if (D.open === "inuse-del") inUseOf(S.cur, "delete").showModal();
    if (D.open === "subblock") addSub(sc().sel);
    if (D.open === "new-list") { fillListNew(); $("#cat-list-new").showModal(); $("#cat-ln-name").focus(); }
    if (D.open === "copy-list") { fillListCopy(); $("#cat-list-copy").showModal(); $("#cat-lc-name").focus(); }
  };
  if (D.open) document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", open) : open();
})();
</script>`;
