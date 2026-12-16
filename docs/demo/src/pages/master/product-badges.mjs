// 상품 뱃지 관리(2026-12-15 사용자 지정). 목업 docs/mockup/master/product-badges.html 을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 상품 등록의 「마케팅 표시」 · 「온도」를 「뱃지 표시」 한 칸으로 합치고, 값은 공통코드가 아니라 이 화면에서 BP 가 등록한 뱃지에서 받는다.
// 뱃지 한 건은 분류(마케팅 · 속성) · 명칭 · 색상(256색 중 하나) · 활성 여부다. 마케팅은 NEW · BEST 처럼 파는 쪽이 붙이는 표시,
// 속성은 HOT · ICED · 디카페인처럼 상품 자체의 성질이다(온도 대신 업종과 상관없이 쓰는 이름 — 2026-12-16 사용자 확정).
// 뱃지는 고른 색으로 글자 · 테두리를 칠하고 바탕은 같은 색을 옅게(12%) 깐다 — 상품 등록 · 상세에서도 같은 모양이다(master-parts badgeTag).
// 목록은 다른 목록과 같은 공통 틀(왼쪽 필터 · 총 N 건 · 표 · 쪽 이동). 상태는 줄 안 스위치로도 바꾼다. 비활성 뱃지는 상품 등록에서 새로 고를 수 없고 이미 단 상품에는 남는다.
// 등록 · 수정은 레이어 팝업 하나(옵션 상품 관리와 같은 모양). 명칭은 BP 안에서 겹치지 않는다(공백 · 대소문자 무시). 단 상품이 있으면 [삭제]를 막는다.
// render 의 sample: "base" · "empty"(등록 없음). open: 열어 둘 팝업 — "add"(등록) · 뱃지 코드(수정).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { erpHeader } from "../../site.mjs";
import { BADGES, BADGE_CLASSES, badgeUses, badgeStyle } from "../../master-parts.mjs";

const TODAY = "2026-12-15";
const NAME_MAX = 10;

// 256색 — 기본 16색 · 6단계 색 큐브 216색 · 회색 24단계(xterm 256색과 같은 값). 16칸 × 16줄로 놓는다
const STEPS = [0, 95, 135, 175, 215, 255];
const hex2 = (n) => n.toString(16).padStart(2, "0");
const BASE16 = ["#000000", "#800000", "#008000", "#808000", "#000080", "#800080", "#008080", "#c0c0c0", "#808080", "#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff"];
export const PALETTE = [
  ...BASE16,
  ...Array.from({ length: 216 }, (_, i) => `#${hex2(STEPS[Math.floor(i / 36)])}${hex2(STEPS[Math.floor(i / 6) % 6])}${hex2(STEPS[i % 6])}`),
  ...Array.from({ length: 24 }, (_, i) => `#${hex2(8 + i * 10).repeat(3)}`),
];

// 목록 줄 — 서버(처음 그림)와 화면 스크립트(등록 · 수정 · 삭제 뒤 다시 그림)가 같은 함수를 쓴다
const ROW_JS = `function row(b, uses) {
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var st = "color:#fff;border-color:" + b.color + ";background-color:" + b.color;
  var sw = '<label class="flex items-center gap-[8px] text-[14px] text-erp-ink"><span class="relative inline-flex h-[20px] w-[36px] shrink-0"><input type="checkbox" role="switch" aria-label="' + esc(b.name) + ' 상태" data-row-toggle class="peer absolute inset-0 appearance-none rounded-full bg-erp-field-line transition-colors duration-150 ease-out checked:bg-erp-brand"' + (b.on ? " checked" : "") + '><span class="pointer-events-none absolute top-[2px] left-[2px] size-[16px] rounded-full bg-white transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:translate-x-[16px] motion-reduce:transition-none"></span></span><span data-state-text class="w-[42px] text-left">' + (b.on ? "활성" : "비활성") + "</span></label>";
  return '<tr data-code="' + b.code + '" class="h-[46px] border-b border-erp-thead-line">' +
    '<td class="px-[10px] text-center">' + esc(b.clsName) + "</td>" +
    '<td class="px-[10px] text-left"><button type="button" data-open-edit="' + b.code + '" aria-label="' + esc(b.name) + ' 수정" class="inline-flex h-[22px] max-w-full items-center truncate rounded-full border px-[8px] text-[12px] font-semibold transition-opacity duration-150 hover:opacity-80" style="' + st + '">' + esc(b.name) + "</button></td>" +
    '<td class="px-[10px] text-center"><span class="inline-flex items-center gap-[6px]"><span aria-hidden="true" class="size-[14px] rounded-[2px] border border-erp-button-line" style="background:' + b.color + '"></span><span class="font-mono text-[13px] text-erp-label">' + b.color + "</span></span></td>" +
    '<td class="px-[10px]"><div class="flex justify-center">' + sw + "</div></td>" +
    '<td class="px-[10px] text-center">' + (uses ? '<button type="button" data-open-edit="' + b.code + '" class="text-erp-link hover:underline">' + uses + "개 상품</button>" : '<span class="text-erp-muted">안 씀</span>') + "</td>" +
    '<td class="px-[10px] text-center">' + b.mod + "</td></tr>";
}`;
const row = new Function(`${ROW_JS}; return row;`)();

const REQ = ' <span aria-hidden="true" class="text-[#e93737]">*</span><span class="sr-only">(필수)</span>';
const fieldBox = (label, control, after = "") =>
  `<div class="flex min-w-0 flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">${label}</p>${control}${after}</div>`;
const hiddenErr = (attr) => `<p ${attr} hidden role="alert" class="text-[13px] leading-[1.5] text-erp-off"></p>`;
const GUIDE = `<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" class="shrink-0"><circle cx="10" cy="10" r="10" fill="var(--color-erp-brand)"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.1" fill="#fff"/></svg>`;

// 등록 · 수정 팝업 하나 — 스크립트가 열 때 값을 채운다
function formDialog() {
  const palette =
    `<div role="radiogroup" aria-label="색상" data-palette class="grid w-fit grid-cols-[repeat(16,20px)] gap-[2px] rounded-[2px] border border-erp-field-line bg-white p-[6px]">` +
    PALETTE.map((c, i) => `<button type="button" role="radio" aria-checked="false" aria-label="${c}" title="${c}" data-color="${c}" tabindex="${i ? -1 : 0}" class="size-[20px] rounded-[2px] border border-black/10 outline-offset-1 aria-checked:outline-2 aria-checked:outline-erp-ink" style="background:${c}"></button>`).join("") +
    `</div>`;
  const body =
    `<div class="flex flex-col gap-[18px]">` +
    `<dl data-f-info hidden class="flex gap-[24px] rounded-[8px] border border-[#c9d1de] bg-white px-[16px] py-[12px]"><div class="flex items-center gap-[10px]"><dt class="text-[13px] font-medium text-erp-label">등록</dt><dd data-f-reg class="text-[14px] font-medium text-erp-ink"></dd></div><div class="flex items-center gap-[10px]"><dt class="text-[13px] font-medium text-erp-label">최종수정</dt><dd data-f-mod class="text-[14px] font-medium text-erp-ink"></dd></div></dl>` +
    `<div class="grid grid-cols-[1fr_1fr] gap-[18px]">` +
    fieldBox(`분류${REQ}`, `<div role="radiogroup" aria-label="분류" class="flex h-[34px] items-center gap-[24px]">${BADGE_CLASSES.map(([v, t]) => ui.radio(t, "bd-cls", false, { value: v, "data-f-cls": true })).join("")}</div>`, `<p class="text-[13px] leading-[1.5] text-erp-label">마케팅은 NEW · BEST 처럼 파는 쪽이 붙이는 표시, 속성은 HOT · ICED 처럼 상품의 성질입니다.</p>`) +
    fieldBox(`<label for="bd-name">명칭${REQ}</label><span data-f-count class="ml-[6px] text-[13px] font-normal text-erp-muted">0 / ${NAME_MAX}</span>`, ui.textField({ id: "bd-name", maxlength: String(NAME_MAX), placeholder: "예: NEW, HOT", autocomplete: "off", "data-f-name": true }), hiddenErr("data-f-name-err")) +
    `</div>` +
    fieldBox(
      `색상${REQ}`,
      `<div class="flex items-start gap-[18px]">${palette}<div class="flex min-w-0 flex-1 flex-col gap-[12px]"><p class="text-[13px] text-erp-label">고른 색</p><p class="flex items-center gap-[8px]"><span data-f-swatch aria-hidden="true" class="size-[20px] rounded-[2px] border border-erp-button-line"></span><span data-f-hex class="font-mono text-[14px] text-erp-ink">-</span></p><p class="text-[13px] text-erp-label">미리보기</p><p class="flex flex-wrap items-center gap-[6px]"><span data-f-preview class="inline-flex h-[22px] items-center rounded-full border border-erp-button-line px-[8px] text-[12px] font-semibold text-erp-muted">명칭</span></p><p data-f-light hidden class="text-[13px] leading-[1.5] text-erp-label">밝은 색은 흰 글자가 잘 보이지 않을 수 있습니다.</p></div></div>`,
      hiddenErr("data-f-color-err"),
    ) +
    fieldBox("상태", x.toggle(`<span data-state-text class="w-[42px] text-left">활성</span>`, true).replace('role="switch"', 'role="switch" aria-label="상태" data-f-on'), `<p class="text-[13px] leading-[1.5] text-erp-label">비활성 뱃지는 상품 등록에서 새로 고를 수 없습니다. 이미 단 상품에는 그대로 보입니다.</p>`) +
    `<div data-f-uses-box hidden class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">이 뱃지를 단 상품 <span data-f-uses-n class="text-erp-ink"></span></p><p data-f-uses class="rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[12px] py-[10px] text-[14px] leading-[1.6] text-erp-ink"></p></div>` +
    `</div>`;
  const foot =
    `<div data-f-del-box class="mr-auto flex items-center gap-[10px]">${ui.button("삭제", { variant: "soft", "data-f-del": true })}<span data-f-del-why hidden class="flex items-center gap-[6px] text-[13px] font-medium text-erp-ink">${GUIDE}뱃지를 단 상품이 있어 삭제할 수 없습니다. 비활성으로 바꿔 주세요.</span></div>` +
    ui.button("취소", { variant: "off", "data-close": true }) +
    ui.button("저장", { "data-f-save": true, "data-toast": "" });
  const del = x.dialog("bd-del", "상품 뱃지 삭제", `<p data-del-text></p>`, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { "data-del-confirm": true, "data-toast": "" }));
  return x.dialog("bd-form", `<span data-f-title>상품 뱃지 등록</span>`, body, foot, "w-[760px]") + del;
}

export const render = ({ A, R }, { sample = "base", open } = {}) => {
  const list = sample === "empty" ? [] : BADGES.map(([code, cls, name, color, on, mod]) => ({ code, cls, clsName: BADGE_CLASSES.find((c) => c[0] === cls)[1], name, color, on, mod, reg: mod, uses: badgeUses(code) }));

  // 필터 이름이 표 머리와 같으면 공통 거르기(erp.js)가 그 열로 거른다 — 명칭 · 분류 · 상태
  const filter = ui.filterPanel(A, [
    ui.filterSection("명칭", ui.searchField(A, { placeholder: "명칭으로 찾기", label: "명칭" }), { tight: true }),
    ui.filterSection("분류", BADGE_CLASSES.map(([, t]) => ui.checkbox(A, t, true)).join("")),
    ui.filterSection("상태", ["활성", "비활성"].map((s) => ui.checkbox(A, s, true, { "data-status-box": s })).join(""), { last: true }),
  ]);
  const cols = [
    { header: "분류", width: "w-[110px]" },
    { header: "명칭", align: "left" },
    { header: "색상", width: "w-[150px]" },
    { header: "상태", width: "w-[140px]" },
    { header: "쓰는 상품", width: "w-[130px]" },
    { header: "최종수정", width: "w-[130px]" },
  ];
  // 표 줄은 row() 로 그린 것으로 바꾼다 — 칸 모양은 dataTable 과 같게 맞췄다
  const table = ui.fillTable(cols, list.map(() => cols.map(() => "")), list.length ? "조건에 맞는 상품 뱃지가 없습니다." : "등록된 상품 뱃지가 없습니다.");
  let i = 0;
  const tableHtml = list.length ? table.replace(/<tr class="h-\[46px\][^"]*">(?:(?!<\/tr>)[\s\S])*<\/tr>/g, () => row(list[i], list[i++].uses.length)) : table;

  const main =
    `<main class="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">` +
    `<p class="flex items-center gap-[6px] text-[13px] font-medium text-erp-ink">${GUIDE}등록한 활성 뱃지는 상품 등록 · 수정의 「뱃지 표시」에서 고르고, 고른 색으로 보입니다.</p>` +
    ui.listToolbar(list.length, `<div class="w-[80px] shrink-0">${ui.select(["50", "100"], { "aria-label": "페이지당 건수" })}</div>`) +
    `<div class="flex flex-1 flex-col">${tableHtml}</div>` +
    `<div class="pt-[14px]">${ui.pagination(A, 1, 1)}</div>` +
    `</main>`;
  const body = `<div class="flex min-h-0 flex-1 gap-[12px] p-[24px]">${filter}${main}</div>`;
  const data = list.map(({ uses, ...b }) => ({ ...b, uses }));

  return {
    title: sample === "empty" ? "상품 뱃지 관리 · 등록 없음" : "상품 뱃지 관리",
    html:
      ui.erpFrame({ header: erpHeader(A, R), title: "상품 뱃지 관리", titleRight: ui.button("등록", { "data-open-add": true }), body }) +
      formDialog() +
      script(data, open, list.length),
  };
};

const script = (data, open, seq) => `<script>
(() => {
  ${ROW_JS}
  let B = ${JSON.stringify(data)};
  let seq = ${seq}, cur = null;
  const CLS = ${JSON.stringify(Object.fromEntries(BADGE_CLASSES))};
  const TODAY = "${TODAY}", MAX = ${NAME_MAX};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (t) => window.erpToast && window.erpToast(t);
  const norm = (s) => String(s).replace(/\\s+/g, "").toLowerCase();
  const byCode = (c) => B.find((b) => b.code === c);
  const dlg = $("#bd-form");
  // 밝은 색인지(상대 밝기) — 흰 바탕에서 글자가 흐린 색을 알린다
  const light = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.75; };
  const style = (h) => "color:#fff;border-color:" + h + ";background-color:" + h;

  // 목록 다시 그리기 — 줄을 바꾸고 공통 거르기를 다시 돌린다
  function draw() {
    const tbody = $("table[data-fill-empty] tbody");
    if (!tbody) return location.reload();
    $$("tr[data-code]", tbody).forEach((tr) => tr.remove());
    const empty = $("tr[data-empty]", tbody);
    [...B].sort((a, b) => (a.code < b.code ? 1 : -1)).forEach((b) => empty.insertAdjacentHTML("beforebegin", row(b, b.uses.length)));
    const total = $$("main p").find((p) => /^총\\s/.test(p.textContent.trim()));
    if (total) total.querySelector("b").textContent = B.length.toLocaleString("ko-KR");
    $('[data-status-box="활성"]').dispatchEvent(new Event("change", { bubbles: true }));
  }

  // ── 팝업 ──
  function pickColor(h) {
    $$("[data-color]", dlg).forEach((b) => { const on = b.dataset.color === h; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; });
    sync();
  }
  function sync() {
    const name = $("[data-f-name]", dlg).value.trim(), h = $('[data-color][aria-checked="true"]', dlg)?.dataset.color;
    $("[data-f-count]", dlg).textContent = $("[data-f-name]", dlg).value.length + " / " + MAX;
    $("[data-f-hex]", dlg).textContent = h || "-";
    $("[data-f-swatch]", dlg).style.background = h || "";
    const pv = $("[data-f-preview]", dlg);
    pv.textContent = name || "명칭";
    pv.setAttribute("style", h ? style(h) : "");
    $("[data-f-light]", dlg).hidden = !(h && light(h));
    $("[data-state-text]", dlg).textContent = $("[data-f-on]", dlg).checked ? "활성" : "비활성";
  }
  function openForm(b) {
    cur = b || null;
    $("[data-f-title]", dlg).textContent = b ? "상품 뱃지 수정" : "상품 뱃지 등록";
    $$("[data-f-cls]", dlg).forEach((r) => (r.checked = r.value === (b ? b.cls : "MARKETING")));
    $("[data-f-name]", dlg).value = b ? b.name : "";
    $("[data-f-on]", dlg).checked = b ? b.on : true;
    $$("[data-f-name-err], [data-f-color-err]", dlg).forEach((e) => (e.hidden = true));
    $("[data-f-info]", dlg).hidden = !b;
    $("[data-f-uses-box]", dlg).hidden = !b;
    $("[data-f-del-box]", dlg).hidden = !b;
    if (b) {
      $("[data-f-reg]", dlg).textContent = b.reg;
      $("[data-f-mod]", dlg).textContent = b.mod;
      $("[data-f-uses-n]", dlg).textContent = b.uses.length + "개";
      $("[data-f-uses]", dlg).textContent = b.uses.length ? b.uses.join(", ") : "이 뱃지를 단 상품이 없습니다.";
      $("[data-f-del]", dlg).disabled = !!b.uses.length;
      $("[data-f-del-why]", dlg).hidden = !b.uses.length;
    }
    pickColor(b ? b.color : "");
    dlg.showModal();
    $("[data-f-name]", dlg).focus();
  }
  function save() {
    const nameEl = $("[data-f-name]", dlg), v = nameEl.value.trim(), h = $('[data-color][aria-checked="true"]', dlg)?.dataset.color;
    const nErr = $("[data-f-name-err]", dlg), cErr = $("[data-f-color-err]", dlg);
    const dup = v && B.find((b) => b !== cur && norm(b.name) === norm(v));
    nErr.textContent = !v ? "명칭을 입력해 주세요." : dup ? "이미 있는 명칭입니다(" + CLS[dup.cls] + " · " + dup.name + ")." : "";
    nErr.hidden = !nErr.textContent;
    cErr.textContent = h ? "" : "색상을 선택해 주세요.";
    cErr.hidden = !!h;
    if (!nErr.hidden) return nameEl.focus();
    if (!h) return $("[data-color]", dlg).focus();
    const cls = $("[data-f-cls]:checked", dlg).value, on = $("[data-f-on]", dlg).checked;
    if (cur) Object.assign(cur, { cls, clsName: CLS[cls], name: v, color: h, on, mod: TODAY });
    else B.push({ code: "BG" + String(++seq).padStart(6, "0"), cls, clsName: CLS[cls], name: v, color: h, on, mod: TODAY, reg: TODAY, uses: [] });
    dlg.close();
    toast("「" + v + "」 뱃지를 " + (cur ? "저장" : "등록") + "했습니다.");
    draw();
  }

  document.addEventListener("click", (e) => {
    const t = e.target;
    let b;
    if (t.closest("[data-open-add]")) return openForm(null);
    if ((b = t.closest("[data-open-edit]"))) return openForm(byCode(b.dataset.openEdit));
    if ((b = t.closest("[data-color]"))) { pickColor(b.dataset.color); $("[data-f-color-err]", dlg).hidden = true; return; }
    if (t.closest("[data-f-save]")) return save();
    if (t.closest("[data-f-del]") && cur && !cur.uses.length) { $("[data-del-text]").textContent = "「" + cur.name + "」 뱃지를 삭제할까요?"; return $("#bd-del").showModal(); }
    if (t.closest("[data-del-confirm]")) {
      const name = cur.name;
      B = B.filter((x) => x !== cur);
      $$("dialog[open]").forEach((d) => d.close());
      toast("「" + name + "」 뱃지를 삭제했습니다.");
      return draw();
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-f-name]")) { $("[data-f-name-err]", dlg).hidden = true; sync(); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-f-on]")) sync();
    if (t.matches("[data-row-toggle]")) {
      const b = byCode(t.closest("tr").dataset.code);
      b.on = t.checked; b.mod = TODAY;
      const tr = t.closest("tr");
      $("[data-state-text]", tr).textContent = b.on ? "활성" : "비활성";
      tr.lastElementChild.textContent = TODAY;
      toast("「" + b.name + "」 뱃지를 " + (b.on ? "활성" : "비활성") + "으로 바꿨습니다." + (!b.on && b.uses.length ? " 상품 등록에서 새로 고를 수 없습니다." : ""));
    }
  });
  // 색판은 화살표로도 옮긴다(가로 1칸 · 세로 16칸)
  dlg.addEventListener("keydown", (e) => {
    const cell = e.target.closest("[data-color]");
    if (cell) {
      const all = $$("[data-color]", dlg), i = all.indexOf(cell), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 16, ArrowUp: -16 }[e.key];
      if (d && all[i + d]) { e.preventDefault(); all[i + d].focus(); pickColor(all[i + d].dataset.color); }
      return;
    }
    if (e.key === "Enter" && e.target.matches("[data-f-name]")) { e.preventDefault(); save(); }
  });
  ${open ? `openForm(${open === "add" ? "null" : `byCode("${open}")`});` : ""}
})();
</script>`;

export default (ctx) => render(ctx);
