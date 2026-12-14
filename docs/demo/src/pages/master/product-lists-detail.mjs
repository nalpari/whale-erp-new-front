// 상품 정보 관리 · 상품 리스트 상세. 목업 docs/mockup/master/product-lists-detail.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 틀은 DESIGN.md 「상세 화면 틀」 — 이름 줄(이름 · 상태 스위치 · 최종수정 + [삭제] [목록]) → 요약 띠 → 두 단.
// 왼쪽은 담은 상품(표 위 찾기 칸에서 바로 넣기 · 줄마다 [빼기] · 미배정만 보기)과 적용 점포, 오른쪽은 카테고리 리스트 · 가격 리스트 확인 상자.
// render 의 sample: base(여름 메뉴 — 카테고리 리스트 있음) · nocat(가을 메뉴(준비) — 카테고리 리스트 · 가격 리스트 · 점포 없음, product-lists-detail-nocat.mjs)
//   · none(여름 메뉴를 미배정만 보기로 연 것 — 카테고리 화면 「모두 보기」가 여기로 온다, product-lists-detail-none.mjs).
// 근거: PL-16 ~ 18(담은 상품 넣기 · 빼기) · PL-19(점포에 매핑된 리스트는 삭제 불가, 쟁점 8) · PL-25(카테고리 리스트는 상품 리스트와 1:1) · PL-3 · PL-17(폐점 점포는 조회만).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import * as c from "../../config-parts.mjs";
import { erpHeader } from "../../site.mjs";
import { blocked, noticeBand } from "../../store-parts.mjs";
import { PRICE_LISTS, PRODUCTS, activeBadge, hint, href, nameWithCode, nil, priceHref, productHref, promoBadge, roundBox, summaryStrip, tag, unassignedBadge, won } from "../../master-parts.mjs";
import * as m from "../../master-product-parts.mjs";

// 담은 상품: [상품 코드, 이 리스트의 카테고리 리스트에서 배정된 카테고리(비면 미배정)]
// 가격 리스트: [가격 리스트 id, 고른 점포]
const SAMPLES = {
  base: {
    key: "summer", name: "여름 메뉴", on: true, updated: "2026-11-12 16:08 · 정하윤", catList: "여름 카테고리",
    items: [["PD000001", "아이스 커피 › 아메리카노"], ["PD000002", "라떼 › 카페라떼"], ["PD000004", "아이스 커피 › 콜드브루"], ["PD000005", ""], ["PD000003", ""]],
    prices: [["yeok", "을지로점 · 연남점 · 해운대점"], ["sangkwon", ""], ["yearend", ""], ["aug", ""]],
    picked: [["모리커피 을지로점", "ST000005", "가맹점포"], ["모리커피 연남점", "ST000006", "가맹점포"], ["모리커피 청담점", "ST000007", "가맹점포"]],
    closed: "모리커피 해운대점", stores: 4,
  },
  nocat: {
    key: "fall", name: "가을 메뉴(준비)", on: false, updated: "2026-11-17 16:20 · 정하윤", catList: "",
    items: [["PD000001", ""], ["PD000002", ""], ["PD000010", ""]],
    prices: [], picked: [], closed: "", stores: 0,
  },
};
// 적용 점포 후보 — 모든 점포가 상품 리스트를 고를 수 있다(2026-12-11 사용자 결정 - 상품 방식을 없애 「단위 상품 방식」 흐림을 풀었다). 폐점 점포는 후보에 없다(이미 적용된 것만 조회)
const STORE_POOL = [
  ["모리커피 서초점", "ST000001", "직영점포"],
  ["모리커피 성수점", "ST000002", "직영점포"],
  ["모리커피 을지로점", "ST000005", "가맹점포"],
  ["모리커피 연남점", "ST000006", "가맹점포"],
  ["모리커피 청담점", "ST000007", "가맹점포"],
];

export const render = ({ A, R }, { sample = "base" } = {}) => {
  const onlyNone = sample === "none";
  const d = SAMPLES[onlyNone ? "base" : sample];
  const deleteId = x.dialogId();
  const has = new Map(d.items);
  const miss = d.catList ? d.items.filter(([, cat]) => !cat).length : 0;

  // ── 이름 줄 — 점포에 매핑된 리스트는 삭제를 막는다(PL-19) ──
  const del = d.stores
    ? blocked("삭제", `${d.stores}개 점포가 쓰는 리스트입니다. 적용 점포를 먼저 빼 주세요.`)
    : x.dialogTrigger("삭제", deleteId, "soft");
  const head = m.detailHead(d.name, [m.statusControl("상품 리스트 상태", d.on), `<span>최종수정 <span class="text-erp-ink">${d.updated}</span></span>`], del + ui.button("목록", { href: href(R, "product-lists.html") }));
  const offBand = `<div data-off-band${d.on ? " hidden" : ""}>${noticeBand("info", "비활성 상품 리스트의 상품은 부가서비스에 보이지 않습니다.")}</div>`;

  // ── 요약 띠 — 담은 상품 · 미배정 수는 넣기 · 빼기에 따라 바뀐다(ITEMS_SCRIPT) ──
  const strip = summaryStrip([
    ["담은 상품", `<span data-n-items>${d.items.length}</span>개`],
    ["카테고리 미배정", d.catList ? `<span data-n-miss class="${miss ? "text-erp-off" : ""}">${miss ? `${miss}개` : "없음"}</span>` : nil],
    ["카테고리 리스트", d.catList || `<span class="text-erp-off">연결 없음</span>`],
    ["가격 리스트", `${d.prices.length}개`],
    ["적용 점포", `${d.stores}개점`],
  ]);

  // ── 왼쪽: 담은 상품 ──
  // 모든 단위 상품 줄을 그려 두고 담지 않은 줄은 숨긴다 — 넣으면 맨 위로 옮겨 보이고, 빼면 다시 숨긴다(줄 모양이 서버 줄과 같게)
  const cols = [
    { header: "상품", align: "left" },
    { header: "카테고리 배정", width: "w-[200px]" },
    { header: "표준가격", width: "w-[110px]", align: "right" },
    { header: "상태", width: "w-[80px]" },
    { header: "", width: "w-[70px]" },
  ];
  const order = [...d.items.map(([code]) => PRODUCTS.find((p) => p[0] === code)), ...PRODUCTS.filter((p) => !has.has(p[0]))];
  const rows = order
    .map(([code, name, , price, on, , , , s]) => {
      const inList = has.has(code);
      const cat = has.get(code) || "";
      const unassigned = d.catList && !cat;
      const cells = [nameWithCode(name, code, productHref(R, s)), d.catList ? (cat || unassignedBadge()) : nil, won(price), activeBadge(on), ui.rowButton("빼기", { "data-rm": code, "data-name": name })];
      return ui
        .tableRow(cols, cells)
        .replace("<tr ", `<tr data-item="${code}" data-name="${name}"${inList ? " data-in" : ""}${unassigned ? " data-unassigned" : ""}${!inList || (onlyNone && !unassigned) ? " hidden" : ""} `);
    })
    .join("");
  const visible = d.items.filter(([, cat]) => !onlyNone || (d.catList && !cat)).length;
  const table = m
    .plainTable(cols, [], "")
    .replace(/<tbody class="text-erp-ink">[\s\S]*<\/tbody>/, `<tbody class="text-erp-ink" data-items>${rows}<tr data-items-empty${visible ? " hidden" : ""} class="h-[92px] border-b border-erp-thead-line"><td colspan="5" class="text-center text-erp-muted">${d.items.length ? "조건에 맞는 상품이 없습니다." : "담은 상품이 없습니다."}</td></tr></tbody>`);
  // 미배정만 보기 — 카테고리 리스트가 있을 때만(없으면 모두 미배정이라 가를 것이 없다)
  const segBtn = (label, v, on) =>
    `<button type="button" data-only="${v}" aria-pressed="${on}" class="h-[26px] px-[10px] text-[13px] font-medium text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink">${label}</button>`;
  const seg = d.catList
    ? `<div role="group" aria-label="보기" class="flex divide-x divide-erp-button-line overflow-hidden rounded-[2px] border border-erp-button-line bg-white">${segBtn("전체", "", !onlyNone)}${segBtn("미배정만", "none", onlyNone)}</div>`
    : "";
  // 상품 넣기 — 찾기 칸에서 바로 고른다. 이미 담은 상품은 흐리게 보이고 고를 수 없다.
  // 칸을 label 로 감싼다 — erp.js 목록 거르기가 이 영역을 폼으로 보고 적용 점포 찾기 칸으로 담은 상품 표를 거르지 않게
  const finder = `<div class="relative w-[480px] max-w-full" data-add-ac><label class="block">${ui.textField({ role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": "add-ac-list", "aria-label": "상품 넣기", placeholder: "상품명 또는 상품 코드로 넣기", autocomplete: "off" })}</label><div id="add-ac-list" role="listbox" aria-label="넣을 수 있는 단위 상품" hidden class="absolute top-[calc(100%+4px)] right-0 left-0 z-20 max-h-[288px] overflow-y-auto overscroll-contain rounded-[2px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]"></div></div>`;
  const items = m.box(
    `담은 상품${m.count(`<span data-n-items>${d.items.length}</span>`)}`,
    seg,
    `${finder}<div>${table}</div>`,
    { id: "l-items" },
  );

  // ── 왼쪽: 적용 점포 — 폐점 점포는 이미 적용된 것만 조회로 남는다 ──
  const stores = m.box(
    `적용 점포${m.count(`${d.stores}개점`)}`,
    ui.rowButton("저장", { variant: "primary" }),
    c.storePicker(A, { label: "적용할 점포 찾기", clearLabel: "전체 제거", bulk: STORE_POOL, picked: d.picked }) +
      // 기본은 점포마다 꼭 하나 - 빼면 표준 상품 리스트로 돌아간다(2026-12-14 사용자 결정, 목업과 같은 문구)
      hint("점포를 빼면 그 점포의 이 리스트 기간 줄은 빠지고, 이 리스트가 기본이던 점포는 기본 상품 리스트가 표준 상품 리스트로 돌아갑니다.") +
      (d.closed ? m.roundRows([["폐점 · 조회만", `<span class="text-erp-label">${d.closed}</span>${ui.badge("closed", "폐점")}`]]) : ""),
    { id: "l-stores" },
  );

  // ── 오른쪽: 카테고리 리스트(1:1, PL-25) · 가격 리스트 — 만들기 버튼은 두 상자 모두 머리 오른쪽 같은 자리 ──
  const category = roundBox(
    "카테고리 리스트",
    d.catList ? m.roundRows([["카테고리 리스트", ui.link(d.catList, href(R, "categories-list.html"))]]) : m.empty("연결된 카테고리 리스트가 없습니다."),
    d.catList ? "" : m.rowLink("카테고리 리스트 등록", href(R, "categories-list.html")),
  );
  const priceLine = ([id, picked]) => {
    const [, kind, name, , period, state] = PRICE_LISTS.find((p) => p[0] === id);
    const ended = state === "종료";
    const meta = [period, picked && `고른 점포 ${picked}`].filter(Boolean).join(" · ");
    return `<li class="flex flex-col gap-[4px] border-t border-erp-divider py-[12px] first:border-t-0 first:pt-0 last:pb-0${ended ? " opacity-60" : ""}"><div class="flex items-center gap-[8px] text-[14px]">${tag(kind === "general" ? "일반" : "프로모션")}<span class="min-w-0 flex-1 truncate">${ui.link(name, priceHref(R, id))}</span>${kind === "general" ? ui.badge("on", "사용") : promoBadge(state)}</div>${meta ? `<p class="text-[13px] text-erp-label">${meta}</p>` : ""}</li>`;
  };
  const prices = roundBox(
    `가격 리스트${m.count(d.prices.length)}`,
    d.prices.length ? `<ul class="flex flex-col">${d.prices.map(priceLine).join("")}</ul>` : m.empty("묶인 가격 리스트가 없습니다."),
    m.rowLink("가격 리스트 등록", href(R, "prices-new.html")),
  );

  // ── 확인창 ──
  const removeDialog = x.dialog(
    "rm-item",
    `<span data-rm-name></span>을(를) 리스트에서 빼시겠습니까?`,
    "이 리스트의 가격 리스트와 카테고리 배정에서도 빠집니다.",
    ui.button("취소", { variant: "off", "data-close": true }) + ui.button("빼기", { "data-close": true, "data-rm-yes": true }),
  );
  const deleteDialog = d.stores
    ? ""
    : x.dialog(
        deleteId,
        `「${d.name}」를 삭제하시겠습니까?`,
        c.warnBand("삭제하면 복구할 수 없습니다. 담은 상품은 지워지지 않습니다."),
        ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { href: href(R, "product-lists.html") }),
      );
  const status = m.statusDialogs("상품 리스트를 활성으로 바꾸시겠습니까?", "상품 리스트를 비활성으로 바꾸시겠습니까?", "비활성 상품 리스트의 상품은 부가서비스에 보이지 않습니다.");

  const body = ui.detailBody(
    `<div class="flex flex-col gap-[12px]">${head}${offBand}${strip}</div><div class="grid grid-cols-[7fr_5fr] items-start gap-[24px]"><div class="flex min-w-0 flex-col gap-[24px]">${items}${stores}</div><div class="flex min-w-0 flex-col gap-[24px]">${category}${prices}</div></div>` +
      removeDialog +
      deleteDialog +
      status,
  );
  const ALL = PRODUCTS.map(([code, name, , price]) => [code, name, price]);
  const TITLES = { base: "상품 리스트 상세", nocat: "상품 리스트 상세 · 카테고리 리스트 없음", none: "상품 리스트 상세 · 미배정만" };
  return {
    title: TITLES[sample],
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "상품 정보 관리",
      body: body + m.STATUS_SCRIPT + `<script>window.PL_ALL = ${JSON.stringify(ALL)};</script>` + ITEMS_SCRIPT,
    }),
  };
};

// 담은 상품 — 넣기(찾기 칸 · ↑↓ · Enter) · 빼기(확인창) · 전체/미배정만. 줄 수 · 요약 띠 숫자를 함께 고친다
const ITEMS_SCRIPT = `<script>
(() => {
  const tbody = document.querySelector("[data-items]");
  const box = document.querySelector("[data-add-ac]");
  const input = box.querySelector("input");
  const list = box.querySelector("[role=listbox]");
  const emptyRow = tbody.querySelector("[data-items-empty]");
  let only = document.querySelector('[data-only][aria-pressed="true"]')?.dataset.only || "";
  let found = [];
  let at = -1;
  const rowOf = (code) => tbody.querySelector('[data-item="' + code + '"]');
  const inRows = () => [...tbody.querySelectorAll("[data-item][data-in]")];
  const draw = () => {
    let shown = 0;
    tbody.querySelectorAll("[data-item]").forEach((tr) => {
      const show = tr.hasAttribute("data-in") && (only !== "none" || tr.hasAttribute("data-unassigned"));
      tr.hidden = !show;
      if (show) shown++;
    });
    const n = inRows().length;
    emptyRow.hidden = shown > 0;
    emptyRow.firstElementChild.textContent = n ? "조건에 맞는 상품이 없습니다." : "담은 상품이 없습니다.";
    document.querySelectorAll("[data-n-items]").forEach((el) => (el.textContent = n));
    const miss = document.querySelector("[data-n-miss]");
    if (miss) {
      const k = inRows().filter((tr) => tr.hasAttribute("data-unassigned")).length;
      miss.textContent = k ? k + "개" : "없음";
      miss.classList.toggle("text-erp-off", k > 0);
    }
  };
  const mark = (i) => {
    at = i;
    list.querySelectorAll("[role=option]").forEach((o, k) => o.setAttribute("aria-selected", String(k === i)));
    if (i >= 0) input.setAttribute("aria-activedescendant", "add-ac-" + i);
  };
  const open = () => {
    const q = input.value.trim().toLowerCase();
    found = window.PL_ALL.filter(([code, name]) => !q || (name + " " + code).toLowerCase().includes(q));
    list.innerHTML = found.length
      ? found
          .map(([code, name, price], i) => {
            const have = rowOf(code).hasAttribute("data-in");
            return '<div role="option" id="add-ac-' + i + '" data-i="' + i + '" aria-selected="false"' + (have ? ' aria-disabled="true"' : "") + ' class="flex items-center gap-[10px] rounded-[2px] px-[10px] py-[8px] text-[14px] text-erp-ink aria-selected:bg-erp-thead-bg ' + (have ? "cursor-default opacity-45" : "cursor-pointer hover:bg-erp-thead-bg") + '"><span class="min-w-0 flex-1 truncate">' + name + '</span><span class="shrink-0 text-[12px] text-erp-muted">' + code + '</span><span class="w-[64px] shrink-0 text-right text-[12px] text-erp-label">' + (have ? "담음" : price.toLocaleString("ko-KR") + "원") + "</span></div>";
          })
          .join("")
      : '<p class="px-[10px] py-[14px] text-center text-[13px] text-erp-label">맞는 단위 상품이 없습니다.</p>';
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    mark(found.findIndex(([code]) => !rowOf(code).hasAttribute("data-in")));
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const add = (p) => {
    if (!p) return;
    const tr = rowOf(p[0]);
    if (tr.hasAttribute("data-in")) return;
    tr.setAttribute("data-in", "");
    tbody.prepend(tr);
    input.value = "";
    close();
    draw();
    window.erpToast?.("「" + p[1] + "」을(를) 넣었습니다.");
  };
  input.addEventListener("input", open);
  input.addEventListener("focus", open);
  input.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "Escape") return close();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!found.length) return;
      mark((at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (at >= 0 && !rowOf(found[at][0]).hasAttribute("data-in")) add(found[at]);
    }
  });
  document.addEventListener("mousedown", (e) => {
    const o = e.target.closest("[data-add-ac] [role=option]");
    if (o) {
      e.preventDefault();
      if (o.getAttribute("aria-disabled") !== "true") add(found[+o.dataset.i]);
      return;
    }
    if (!box.contains(e.target)) close();
  });

  // 빼기 — 확인창에 이름을 넣고, [빼기]를 누르면 줄을 숨긴다
  let rm = null;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]");
    if (b) {
      rm = b.dataset.rm;
      document.querySelector("[data-rm-name]").textContent = "「" + b.dataset.name + "」";
      document.getElementById("rm-item").showModal();
      return;
    }
    if (e.target.closest("[data-rm-yes]") && rm) {
      const tr = rowOf(rm);
      tr.removeAttribute("data-in");
      tbody.append(tr);
      draw();
      window.erpToast?.("「" + tr.dataset.name + "」을(를) 뺐습니다.");
      rm = null;
      return;
    }
    const o = e.target.closest("[data-only]");
    if (o) {
      only = o.dataset.only;
      document.querySelectorAll("[data-only]").forEach((x) => x.setAttribute("aria-pressed", String(x === o)));
      draw();
    }
  });
  draw();
})();
</script>`;

export default (ctx) => render(ctx);
