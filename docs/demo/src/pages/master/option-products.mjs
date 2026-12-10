// 옵션 상품 관리. 목업 docs/mockup/master/option-products.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 목록은 다른 목록과 같은 공통 틀(왼쪽 필터 · 총 N 건 · 표 · 쪽 이동)이고, 목업의 보완점을 살렸다:
//   ① 숫자 카드(전체 · 활성 · 비활성 · 안 쓰는 옵션) — 누르면 그 조건으로 거른다. 활성 · 비활성 카드는 왼쪽 필터 「상태」 체크와 같이 움직인다.
//   ② 검색칸은 치는 대로 걸러진다(공통 목록 거르기).
//   ③ 상태는 목록 줄 안 스위치로도 바꾼다. 비활성으로 바꾸면 즐겨찾기에서 빠진다.
//   ④ 즐겨찾기 — 줄 앞 ☆ 로 넣고 빼며, 오른쪽 「즐겨찾기 옵션」 칸에서 끌어서 순서를 바꾸고 × 로 뺀다. 10개까지, 비활성은 넣을 수 없다.
//      상품 등록 옵션 칸의 칩이 이 목록을 이 순서대로 보인다. BP 공통으로 둘지 계정마다 둘지는 1팀 확인 필요(목업 Q1).
// 등록 · 수정은 레이어 팝업(확인창)이다. 등록은 이미 있는 이름을 치는 자리에서 알려 주고 [열기 ›]로 그 옵션의 수정 팝업을 연다.
// 수정은 쓰는 단위 상품이 있으면 [삭제]를 막고 이유를 버튼 옆 글로 보인다(목업 — 툴팁이 아니라 글).
// 근거: PL-44 ~ 47. 별 색은 목업처럼 노랑(#f5b301)이다 — 색은 상태다 규칙의 예외(2026-11-30 사용자 지정).
// render 의 sample: "base" · "empty"(등록 없음). open: 열어 둘 팝업 — "add"(등록) · "dup"(등록, 이미 있는 이름) · 옵션 코드(수정).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { erpHeader } from "../../site.mjs";
import { PRODUCTS, err, productHref, won, OPTION_PRODUCTS, optionUses } from "../../master-parts.mjs";

// 옵션 상품. 줄: 이름 · 코드 · 추가 가격 · 활성 · 최종수정(등록일과 같다) · 쓰는 단위 상품 [[상품, SET]]
// 쓰는 단위 상품은 상품 옵션에서 거꾸로 센다(master-parts optionUses) — 상품 등록 · 상세와 늘 같다
export const OPTIONS = OPTION_PRODUCTS.map((o) => [...o, optionUses(o[1])]);
// 즐겨찾기 처음 순서(목업 DEFAULT_FAV)
export const DEFAULT_FAV = ["OP000001", "OP000002", "OP000005", "OP000006", "OP000004"];
const FAV_MAX = 10;
// 「쓰는 상품 많음」 견본(option-products-edit-many.mjs) — 샷 추가를 24개 상품이 쓰는 경우. 더한 이름은 이 견본에만 있는 예시다(목업 MANY 와 같다)
const MANY = ["아이스 아메리카노", "아이스 카페라떼", "카푸치노", "카라멜 마키아또", "돌체라떼", "플랫화이트", "코르타도", "에스프레소", "아이스 바닐라라떼", "헤이즐넛 라떼", "연유라떼", "아인슈페너", "모카", "화이트 모카", "아이스 모카", "티라미수 라떼", "시나몬 라떼", "오트 라떼", "아이스 흑당라떼", "더블샷 라떼"];
// 「5줄 넘으면 표 안 스크롤」 예시 — 포장 봉투를 8개 상품이 쓰는 경우(찾기 칸은 10개 초과부터라 없다). 더한 이름은 이 화면에만 있는 예시다(목업 PACK 와 같다, 2026-12-09 사용자 지정)
const PACK = ["소금빵", "에그타르트", "마들렌", "스콘", "베이글", "휘낭시에"];
// 쓰는 단위 상품이 이보다 많으면 표 위에 찾기 칸을 둔다
const USES_SEARCH_FROM = 10;
const TODAY = "2026-11-30";

// 단위 상품 이름 → 상세 견본 링크
const usedProductHref = (R, name) => productHref(R, PRODUCTS.find((p) => p[1] === name)?.[8]);

// 별(즐겨찾기) 버튼 — 넣으면 노랑(#f5b301)으로 채운다(2026-11-30 사용자 지정 — 색은 상태다 규칙의 예외, 1팀 확인 필요). 비활성이고 즐겨찾기가 아니면 흐리게(누르면 이유를 토스트로)
const STAR_PATH = "M12 2.8l2.84 5.76 6.36.92-4.6 4.49 1.09 6.33L12 17.31l-5.69 2.99 1.09-6.33-4.6-4.49 6.36-.92z";
const starButton = (code, name, on, faved) =>
  `<button type="button" data-star="${code}" aria-pressed="${faved}" aria-disabled="${!on && !faved}" aria-label="${name} 즐겨찾기" class="group inline-grid size-[30px] shrink-0 place-items-center rounded-[2px] text-erp-muted transition-colors duration-150 ease-out hover:bg-erp-subtle hover:text-[#f5b301] aria-pressed:text-[#f5b301] aria-disabled:opacity-40"><svg viewBox="0 0 24 24" class="size-[18px] fill-none stroke-current group-aria-pressed:fill-current" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="${STAR_PATH}"/></svg></button>`;

// 스위치에 속성을 더한다(extra.toggle 은 속성을 받지 않는다)
const sw = (label, checked, attr) => x.toggle(label, checked).replace('role="switch"', `role="switch" ${attr}`);
const stateText = (on) => `<span data-state-text class="w-[42px] text-left">${on ? "활성" : "비활성"}</span>`;

// 숫자 카드 — 누르면 그 조건으로 거른다. 고른 카드는 회청 테두리 · 옅은 바탕
const statCard = (key, label, n, pressed) =>
  `<button type="button" data-stat="${key}" aria-pressed="${pressed}" class="flex h-[72px] flex-col items-start justify-center gap-[6px] rounded-[4px] border border-erp-panel-line bg-white px-[18px] text-left transition-colors duration-150 ease-out hover:border-erp-brand aria-pressed:border-erp-brand aria-pressed:bg-erp-thead-bg"><span class="text-[14px] font-medium text-erp-label">${label}</span><span class="text-[14px] text-erp-label"><b data-n="${key}" class="text-[20px] font-medium text-erp-ink">${n}</b> 개</span></button>`;

// 팝업 안 칸 — 라벨 위 · 칸 아래 · 그 아래 오류(칸 바로 아래 8px)
const fieldBox = (id, label, control, after = "") =>
  `<div class="flex min-w-0 flex-1 flex-col gap-[8px]">${id ? `<label for="${id}" class="text-[14px] font-medium text-erp-label">${label}</label>` : `<p class="text-[14px] font-medium text-erp-label">${label}</p>`}${control}${after}</div>`;
const REQ = ' <span aria-hidden="true" class="text-[#e93737]">*</span><span class="sr-only">(필수)</span>';
const priceInput = (id, value, attr) =>
  `<span class="flex items-center gap-[6px] text-[14px] text-erp-ink">+<span class="w-[140px] [&_input]:pr-[10px] [&_input]:text-right">${ui.textField({ id, inputmode: "numeric", maxlength: "11", placeholder: "0", value, autocomplete: "off", [attr]: true })}</span>원</span>`;
const hiddenErr = (attr, t = "") => err(t).replace("<p ", `<p ${attr} hidden `);

// 등록 팝업. 옵션 코드는 등록하면 자동으로 붙는다. 「즐겨찾기에도 넣기」는 활성이고 10개가 다 차지 않았을 때만
function addDialog(A, name) {
  const body =
    `<div class="flex flex-col gap-[18px]">` +
    fieldBox("op-add-name", `옵션 상품명${REQ}`, ui.textField({ id: "op-add-name", maxlength: "30", placeholder: "예: 오트 우유 변경", autocomplete: "off", value: name, autofocus: true, "data-add-name": true }),
      hiddenErr("data-add-err", "옵션 상품명을 입력해 주세요.") + `<p data-add-dup hidden role="alert" class="text-[13px] leading-[1.5] text-erp-off"></p>`) +
    fieldBox("op-add-price", `추가 가격${REQ}`, priceInput("op-add-price", "", "data-add-price")) +
    fieldBox("", "상태", sw(stateText(true), true, 'aria-label="상태" data-add-toggle')) +
    fieldBox("", "즐겨찾기", `<div class="flex items-center gap-[8px]">${ui.checkbox(A, "즐겨찾기에도 넣기", false, { "data-add-fav": true })}<span data-add-fav-why class="text-[13px] text-erp-label"></span></div>`) +
    `</div>`;
  const foot = ui.button("취소", { variant: "off", "data-close": true }) + ui.button("등록", { "data-add-save": true });
  return x.dialog("op-add", "옵션 상품 등록", body, foot, "w-[480px]");
}

// 수정 팝업(옵션마다 하나). 머리 ☆ 로 즐겨찾기를 넣고 뺀다(바로 반영). 옵션 코드는 바꿀 수 없다.
function editDialog(R, [name, code, price, on, mod, uses], faved, favNo) {
  const used = uses.length > 0;
  const head = `<span class="flex items-center gap-[12px]">옵션 상품 수정<span class="ml-auto flex items-center gap-[4px] text-[14px] font-normal text-erp-label">${starButton(code, name, on, faved)}<span data-star-text="${code}">${faved ? `즐겨찾기 ${favNo}번째` : "즐겨찾기"}</span></span></span>`;
  // 무엇을 고치는지 — 둥근 정보 상자(DESIGN.md 패널 정보 상자)
  const info = `<dl class="flex gap-[24px] rounded-[8px] border border-[#c9d1de] bg-white px-[16px] py-[12px]">${[
    ["옵션 코드", code],
    ["등록", mod],
    ["최종수정", mod],
  ]
    .map(([k, v]) => `<div class="flex items-center gap-[10px]"><dt class="text-[13px] font-medium text-erp-label">${k}</dt><dd class="text-[14px] font-medium text-erp-ink"${k === "최종수정" ? " data-edit-mod" : ""}>${v}</dd></div>`)
    .join("")}</dl>`;
  const many = uses.length > USES_SEARCH_FROM;
  // 표는 5줄 높이(머리 42 + 46 × 5 ≈ 272px)까지만 보이고 넘치면 표 안에서만 스크롤한다 — 열 이름 줄은 고정, 팝업 크기 · 버튼 자리는 상품 수와 상관없이 같다(2026-11-30 사용자 지정).
  // 찾기로 줄이 줄어도 팝업이 흔들리지 않게 찾기 칸이 있을 때는 높이를 고정한다. 막는 줄(data-uses-none)은 거른 결과가 없을 때만 보인다
  const usesTable =
    `<div data-uses-box class="${many ? "h-[272px]" : "max-h-[272px]"} overflow-y-auto overscroll-contain border-b border-erp-thead-line [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1]">` +
    ui
      .dataTable(
        [{ header: "단위 상품", align: "left" }, { header: "SET", align: "left", width: "w-[220px]" }],
        uses.map(([p, set]) => [ui.link(p, usedProductHref(R, p)), set]),
        "이 옵션을 넣은 단위 상품이 없습니다.",
      )
      .replace("</tbody>", uses.length ? `<tr data-uses-none hidden class="h-[92px]"><td colspan="2" class="text-center text-erp-muted">맞는 단위 상품이 없습니다.</td></tr></tbody>` : "</tbody>") +
    `</div>`;
  // 10개를 넘으면 찾기 칸 — 상품명 · SET 으로 바로 거른다(2026-11-30 사용자 지정)
  const usesSearch = many
    ? `<input type="search" data-uses-q="${code}" aria-label="쓰는 단위 상품 찾기" placeholder="상품명 · SET 으로 찾기" autocomplete="off" class="${ui.FIELD} [&::-webkit-search-cancel-button]:appearance-none">`
    : "";
  const body =
    `<div class="flex flex-col gap-[18px]">${info}` +
    `<div class="flex gap-[18px]">` +
    fieldBox(`op-name-${code}`, `옵션 상품명${REQ}`, ui.textField({ id: `op-name-${code}`, maxlength: "30", value: name, autocomplete: "off", autofocus: true, "data-edit-name": true }), hiddenErr("data-edit-err")) +
    fieldBox(`op-price-${code}`, `추가 가격${REQ}`, priceInput(`op-price-${code}`, price.toLocaleString("ko-KR"), "data-edit-price")) +
    `</div>` +
    fieldBox("", "상태", sw(stateText(on), on, `aria-label="상태" data-edit-toggle`)) +
    // 활성 → 비활성으로 바꾸면 그 영향을 저장 전에 알린다(쓰는 단위 상품이 있을 때만)
    (used
      ? `<div data-edit-warn hidden class="rounded-[2px] border border-erp-off bg-erp-off-bg px-[16px] py-[12px] text-[14px] leading-[1.6] text-erp-off">저장하면 단위 상품 ${uses.length}개의 부가서비스에서 이 옵션이 보이지 않습니다.${faved ? " 즐겨찾기에서도 빠집니다." : ""}</div>`
      : "") +
    `<div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">이 옵션 상품을 쓰는 단위 상품 <span class="text-erp-ink">${uses.length}개</span></p>${usesSearch}${usesTable}</div>` +
    `</div>`;
  // [삭제]는 쓰는 단위 상품이 없을 때만. 막히면 버튼 옆에 이유를 글로(느낌표 안내)
  const GUIDE = `<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" class="shrink-0"><circle cx="10" cy="10" r="10" fill="var(--color-erp-brand)"/><path d="M10 5.5v5.5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.4" r="1.1" fill="#fff"/></svg>`;
  const del = used
    ? `<div class="mr-auto flex items-center gap-[10px]">${ui.button("삭제", { variant: "soft", disabled: true })}<span class="flex items-center gap-[6px] text-[13px] font-medium text-erp-ink">${GUIDE}쓰는 단위 상품이 있어 삭제할 수 없습니다. 비활성으로 바꿔 주세요.</span></div>`
    : `<div class="mr-auto">${ui.button("삭제", { variant: "soft", "data-dialog": `op-del-${code}` })}</div>`;
  const foot = del + ui.button("취소", { variant: "off", "data-close": true }) + ui.button("저장", { "data-edit-save": code, "data-toast": "" });
  const dialog = x.dialog(`op-edit-${code}`, head, body, foot, "w-[720px]").replace("<dialog ", `<dialog data-edit="${code}" `);
  const confirm = used
    ? ""
    : x.dialog(`op-del-${code}`, "옵션 상품 삭제", `「${name}」 옵션 상품을 삭제할까요?`, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { "data-del-confirm": code }));
  return dialog + confirm;
}

// 쓰는 단위 상품 찾기 — 상품명 · SET 글자로 줄을 거른다. 맞는 줄이 없으면 「맞는 단위 상품이 없습니다.」
const USES_SCRIPT = `<script>
(() => {
  const norm = (t) => t.replace(/\s+/g, "").toLowerCase();
  document.addEventListener("input", (e) => {
    const q = e.target.closest("[data-uses-q]");
    if (!q) return;
    const box = q.parentElement.querySelector("[data-uses-box]");
    const v = norm(q.value);
    let shown = 0;
    box.querySelectorAll("tbody tr:not([data-uses-none])").forEach((tr) => { const ok = !v || norm(tr.textContent).includes(v); tr.hidden = !ok; if (ok) shown++; });
    box.querySelector("[data-uses-none]").hidden = shown > 0;
    box.scrollTop = 0;
  });
})();
</script>`;

export const render = ({ A, R }, { sample = "base", open, addName = "" } = {}) => {
  const packed = OPTIONS.map((o) => (o[1] === "OP000008" ? [...o.slice(0, 5), [...o[5], ...PACK.map((n) => [n, "포장"])]] : o));
  const options = sample === "many" ? packed.map((o) => (o[1] === "OP000001" ? [...o.slice(0, 5), [...o[5], ...MANY.map((n) => [n, "추가"])]] : o)) : packed;
  const list = sample === "empty" ? [] : [...options].sort((a, b) => (a[1] < b[1] ? 1 : -1)); // 코드 내림차순(최근 등록이 위)
  const fav = sample === "empty" ? [] : DEFAULT_FAV;

  // 필터 이름이 표 머리와 같으면 공통 거르기(erp.js)가 그 열로 거른다 — 옵션 상품명 · 상태
  const filter = ui.filterPanel(A, [
    ui.filterSection("옵션 상품명", ui.searchField(A, { placeholder: "이름 · 코드로 찾기", label: "옵션 상품명" }), { tight: true }),
    ui.filterSection("상태", ["활성", "비활성"].map((s) => ui.checkbox(A, s, true, { "data-status-box": s })).join("")),
    // 즐겨찾기만 보기 — 공통 거르기는 체크 이름으로 열을 찾지 못해 이 화면 스크립트가 거른다
    ui.filterSection("즐겨찾기", ui.checkbox(A, "즐겨찾기만 보기", false, { "data-fav-only": true }), { last: true }),
  ]);

  const count = (f) => list.filter(f).length;
  const stats =
    `<div role="group" aria-label="빠른 거르기" class="grid shrink-0 grid-cols-4 gap-[12px]">` +
    statCard("all", "전체", list.length, true) +
    statCard("on", "활성", count((o) => o[3]), false) +
    statCard("off", "비활성", count((o) => !o[3]), false) +
    statCard("unused", "어느 상품에도 안 쓰는 옵션", count((o) => !o[5].length), false) +
    `</div>`;

  const cols = [
    { header: '<span aria-label="즐겨찾기">★</span>', width: "w-[64px]" },
    { header: "옵션 상품명", align: "left" },
    { header: "추가 가격", width: "w-[130px]", align: "right" },
    { header: "상태", width: "w-[140px]" },
    { header: "쓰는 단위 상품", width: "w-[140px]" },
    { header: "최종수정", width: "w-[130px]" },
  ];
  const rows = list.map(([name, code, price, on, mod, uses]) => [
    starButton(code, name, on, fav.includes(code)),
    `<span class="flex min-w-0 flex-col gap-[2px] text-left leading-[1.3]"><button type="button" data-dialog="op-edit-${code}" data-name-text class="w-fit max-w-full truncate text-left text-erp-link hover:underline">${name}</button><span class="truncate text-[12px] text-erp-label">${code}</span></span>`,
    won(price),
    `<div class="flex justify-center">${sw(stateText(on), on, `aria-label="${name} 상태" data-row-toggle`)}</div>`,
    uses.length ? ui.rowButton(`${uses.length}개 상품`, { "data-dialog": `op-edit-${code}` }) : `<span class="text-erp-muted">안 씀</span>`,
    mod,
  ]);
  let i = 0;
  const table = ui
    .fillTable(cols, rows, list.length ? "조건에 맞는 옵션 상품이 없습니다." : "등록된 옵션 상품이 없습니다.")
    .replace(/<tr class="h-\[46px\]/g, (m) => `<tr data-code="${list[i++][1]}" class="h-[46px]`);

  // 오른쪽 즐겨찾기 옵션 칸 — 목록은 스크립트가 그린다(넣기 · 빼기 · 끌어서 순서)
  const favSection =
    `<section aria-label="즐겨찾기 옵션" class="flex w-[320px] shrink-0 flex-col gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[25px]">` +
    `<div class="flex items-center gap-[6px] border-b border-erp-divider pb-[12px]"><h2 class="flex flex-1 items-center gap-[6px] text-[15px] font-semibold text-erp-ink"><svg viewBox="0 0 24 24" class="size-[16px] fill-[#f5b301]" aria-hidden="true"><path d="${STAR_PATH}"/></svg>즐겨찾기 옵션</h2><span data-fav-meter class="text-[13px] text-erp-label">${fav.length} / ${FAV_MAX}</span></div>` +
    `<ol data-favs class="flex min-h-0 flex-col gap-[6px] overflow-y-auto"></ol>` +
    `<p data-fav-empty hidden class="flex min-h-[92px] items-center justify-center text-center text-[14px] text-erp-muted">즐겨찾기 옵션이 없습니다.</p>` +
    `</section>`;

  const main =
    `<main class="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">` +
    stats +
    ui.listToolbar(rows.length, `<div class="w-[80px] shrink-0">${ui.select(["50", "100"], { "aria-label": "페이지당 건수" })}</div>`) +
    `<div class="flex flex-1 flex-col">${table}</div>` +
    `<div class="pt-[14px]">${ui.pagination(A, 1, 1)}</div>` +
    `</main>`;
  const body = `<div class="flex min-h-0 flex-1 gap-[12px] p-[24px]">${filter}${main}${favSection}</div>`;

  const dialogs = addDialog(A, addName) + list.map((o) => editDialog(R, o, fav.includes(o[1]), fav.indexOf(o[1]) + 1)).join("");
  const data = Object.fromEntries(list.map(([name, code, price, on, , uses]) => [code, { name, price, on, uses: uses.length }]));
  const openId = open === "add" || open === "dup" ? "op-add" : open ? `op-edit-${open}` : "";

  return {
    title: sample === "empty" ? "옵션 상품 관리 · 등록 없음" : "옵션 상품 관리",
    html:
      ui.erpFrame({
        header: erpHeader(A, R),
        title: "옵션 상품 관리",
        titleRight: ui.button("등록", { "data-dialog": "op-add" }),
        body,
      }) +
      dialogs +
      script(data, fav, OPTIONS.length, openId) +
      USES_SCRIPT,
  };
};

// 화면 동작 — 숫자 카드 거르기 · 즐겨찾기 · 줄 안 스위치 · 등록 / 수정 팝업. 공통 목록 거르기(erp.js, defer)보다 먼저 듣고,
// 그 거르기가 끝난 뒤(setTimeout) 이 화면 조건(안 쓰는 옵션 · 즐겨찾기만)을 얹어 빈 줄 · 총 건수 · 숫자를 맞춘다.
const script = (data, fav, seq, openId) => `<style>[data-out]{display:none!important}</style><script>
(() => {
  const OPT = ${JSON.stringify(data)};
  let fav = ${JSON.stringify(fav)};
  let seq = ${seq};
  let unused = false;
  const MAX = ${FAV_MAX}, TODAY = "${TODAY}";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = (t) => window.erpToast && window.erpToast(t);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const norm = (s) => String(s).replace(/\\s+/g, "").toLowerCase();
  const num = (s) => +(String(s || "").replace(/\\D/g, "") || 0);
  const rows = () => $$("tbody tr[data-code]");
  const rowOf = (c) => $('tbody tr[data-code="' + c + '"]');
  const byName = (n, except) => Object.keys(OPT).find((c) => c !== except && norm(OPT[c].name) === norm(n));

  // ── 즐겨찾기 ──
  const GRIP = '<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3" r="1.3"/><circle cx="9" cy="3" r="1.3"/><circle cx="3" cy="7" r="1.3"/><circle cx="9" cy="7" r="1.3"/><circle cx="3" cy="11" r="1.3"/><circle cx="9" cy="11" r="1.3"/></g></svg>';
  const X = '<svg viewBox="0 0 8 8" class="size-[9px]" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>';
  function drawFav() {
    const ol = $("[data-favs]");
    ol.innerHTML = fav.map((c, i) => {
      const o = OPT[c];
      return '<li draggable="true" data-fav="' + c + '" class="flex h-[42px] shrink-0 cursor-grab items-center gap-[8px] rounded-[2px] border border-erp-panel-line bg-white px-[10px] transition-colors duration-150 ease-out data-over:border-erp-brand data-drag:opacity-40">' +
        '<span class="text-erp-muted">' + GRIP + '</span>' +
        '<span class="grid size-[22px] shrink-0 place-items-center rounded-[2px] bg-erp-thead-bg text-[12px] font-semibold text-erp-sub">' + (i + 1) + '</span>' +
        '<span class="min-w-0 flex-1 truncate text-[14px] text-erp-ink">' + esc(o.name) + ' <span class="text-[13px] text-erp-label">+' + o.price.toLocaleString("ko-KR") + '원</span></span>' +
        '<button type="button" data-unfav="' + c + '" aria-label="' + esc(o.name) + ' 즐겨찾기에서 빼기" class="grid size-[24px] shrink-0 place-items-center rounded-[2px] text-erp-label transition-colors duration-150 ease-out hover:bg-erp-subtle hover:text-erp-ink">' + X + '</button></li>';
    }).join("");
    ol.hidden = !fav.length;
    $("[data-fav-empty]").hidden = !!fav.length;
    $("[data-fav-meter]").textContent = fav.length + " / " + MAX;
    Object.keys(OPT).forEach(drawStar);
  }
  function drawStar(c) {
    const on = fav.includes(c);
    $$('[data-star="' + c + '"]').forEach((b) => { b.setAttribute("aria-pressed", on); b.setAttribute("aria-disabled", !OPT[c].on && !on); });
    const t = $('[data-star-text="' + c + '"]');
    if (t) t.textContent = on ? "즐겨찾기 " + (fav.indexOf(c) + 1) + "번째" : "즐겨찾기";
  }
  function setFav(c, want) {
    const o = OPT[c];
    if (want === fav.includes(c)) return;
    if (want) {
      if (!o.on) return toast("비활성 옵션 상품은 즐겨찾기에 넣을 수 없습니다.");
      if (fav.length >= MAX) return toast("즐겨찾기는 " + MAX + "개까지 둘 수 있습니다. 오른쪽에서 하나를 빼 주세요.");
      fav.push(c);
      toast("「" + o.name + "」을 즐겨찾기 " + fav.length + "번째에 넣었습니다.");
    } else {
      fav = fav.filter((x) => x !== c);
      toast("「" + o.name + "」을 즐겨찾기에서 뺐습니다.");
    }
    drawFav();
    sync();
  }

  // 끌어서 순서 바꾸기
  const ol = $("[data-favs]");
  let drag = null;
  ol.addEventListener("dragstart", (e) => { const li = e.target.closest("[data-fav]"); if (!li) return; drag = li.dataset.fav; li.setAttribute("data-drag", ""); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", drag); } catch (x) {} });
  ol.addEventListener("dragover", (e) => { const li = e.target.closest("[data-fav]"); if (!li || !drag) return; e.preventDefault(); $$("[data-over]", ol).forEach((x) => x.removeAttribute("data-over")); if (li.dataset.fav !== drag) li.setAttribute("data-over", ""); });
  ol.addEventListener("drop", (e) => {
    const li = e.target.closest("[data-fav]"); if (!li || !drag) return; e.preventDefault();
    const from = fav.indexOf(drag), to = fav.indexOf(li.dataset.fav);
    if (from > -1 && to > -1 && from !== to) { fav.splice(from, 1); fav.splice(to, 0, drag); }
    drag = null; drawFav();
  });
  ol.addEventListener("dragend", () => { drag = null; drawFav(); });

  // ── 목록 맞추기: 이 화면 조건 · 빈 줄 · 총 건수 · 숫자 카드 ──
  function sync() {
    const favOnly = $("[data-fav-only]").checked;
    const rs = rows();
    rs.forEach((tr) => { const c = tr.dataset.code; tr.toggleAttribute("data-out", (unused && OPT[c].uses > 0) || (favOnly && !fav.includes(c))); });
    const shown = rs.filter((tr) => !tr.hidden && !tr.hasAttribute("data-out")).length;
    const table = $("table[data-fill-empty]");
    if (table) { $("tr[data-empty]", table).hidden = shown > 0; table.style.flex = shown ? "" : "1 0 134px"; }
    const total = $$("main p").find((p) => /^총\\s/.test(p.textContent.trim()));
    if (total && rs.length) total.querySelector("b").textContent = shown.toLocaleString("ko-KR");
    const n = { all: rs.length, on: 0, off: 0, unused: 0 };
    rs.forEach((tr) => { const o = OPT[tr.dataset.code]; n[o.on ? "on" : "off"]++; if (!o.uses) n.unused++; });
    Object.keys(n).forEach((k) => ($('[data-n="' + k + '"]').textContent = n[k]));
    const onBox = $('[data-status-box="활성"]').checked, offBox = $('[data-status-box="비활성"]').checked;
    const key = unused ? "unused" : onBox && !offBox ? "on" : offBox && !onBox ? "off" : "all";
    $$("[data-stat]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.stat === key));
  }
  const later = () => setTimeout(sync);

  // ── 등록 팝업 ──
  const add = $("#op-add");
  function addState() {
    const on = $("[data-add-toggle]", add).checked, full = fav.length >= MAX, box = $("[data-add-fav]", add);
    $("[data-state-text]", add).textContent = on ? "활성" : "비활성";
    if (!on || full) box.checked = false;
    box.disabled = !on || full;
    $("[data-add-fav-why]", add).textContent = !on ? "(비활성은 넣을 수 없습니다)" : full ? "(즐겨찾기 " + MAX + "개가 다 찼습니다)" : "";
  }
  function dupCheck() {
    const v = $("[data-add-name]", add).value.trim(), d = v && byName(v), box = $("[data-add-dup]", add);
    box.hidden = !d;
    if (d) box.innerHTML = "이미 있는 옵션 상품입니다 — <b class='font-semibold'>" + esc(OPT[d].name) + "</b> " + d + (OPT[d].on ? "" : " (비활성)") + ' <button type="button" data-open-edit="' + d + '" class="text-erp-link hover:underline">열기 ›</button>';
    if (v) $("[data-add-err]", add).hidden = true;
    return !!d;
  }
  function resetAdd() {
    $("[data-add-name]", add).value = "";
    $("[data-add-price]", add).value = "";
    $("[data-add-toggle]", add).checked = true;
    $("[data-add-fav]", add).checked = false;
    $("[data-add-err]", add).hidden = true;
    $("[data-add-dup]", add).hidden = true;
    addState();
  }
  function saveAdd() {
    const nameEl = $("[data-add-name]", add), v = nameEl.value.trim();
    if (!v) { $("[data-add-err]", add).hidden = false; return nameEl.focus(); }
    if (dupCheck()) return nameEl.focus();
    const code = "OP" + String(++seq).padStart(6, "0");
    OPT[code] = { name: v, price: num($("[data-add-price]", add).value), on: $("[data-add-toggle]", add).checked, uses: 0 };
    const wantFav = $("[data-add-fav]", add).checked;
    add.close();
    if (wantFav) { fav.push(code); drawFav(); toast("「" + v + "」 " + code + " 을 등록하고 즐겨찾기 " + fav.length + "번째에 넣었습니다."); }
    else toast("「" + v + "」 " + code + " 을 등록했습니다.");
  }

  // ── 수정 팝업 ──
  const editOf = (c) => $("#op-edit-" + c);
  function editState(c) {
    const d = editOf(c), on = $("[data-edit-toggle]", d).checked, warn = $("[data-edit-warn]", d);
    $("[data-state-text]", d).textContent = on ? "활성" : "비활성";
    if (warn) warn.hidden = !(OPT[c].on && !on);
  }
  function setRowState(c, on) {
    const tr = rowOf(c);
    if (!tr) return;
    const t = $("[data-row-toggle]", tr);
    t.checked = on;
    $("[data-state-text]", tr).textContent = on ? "활성" : "비활성";
    tr.children[5].textContent = TODAY;
  }
  function saveEdit(c) {
    const d = editOf(c), nameEl = $("[data-edit-name]", d), v = nameEl.value.trim(), er = $("[data-edit-err]", d);
    if (!v) { er.textContent = "옵션 상품명을 입력해 주세요."; er.hidden = false; return nameEl.focus(); }
    const dup = byName(v, c);
    if (dup) { er.textContent = "이미 있는 옵션 상품명입니다(" + dup + ")."; er.hidden = false; return nameEl.focus(); }
    er.hidden = true;
    const o = OPT[c], on = $("[data-edit-toggle]", d).checked;
    o.name = v; o.price = num($("[data-edit-price]", d).value); o.on = on;
    if (!on) fav = fav.filter((x) => x !== c);
    const tr = rowOf(c);
    if (tr) { $("[data-name-text]", tr).textContent = v; tr.children[2].textContent = o.price.toLocaleString("ko-KR") + "원"; }
    setRowState(c, on);
    $("[data-edit-mod]", d).textContent = TODAY;
    d.close();
    drawFav();
    toast("「" + v + "」을 저장했습니다.");
    // 상태 열이 바뀌었으니 공통 거르기를 다시 돌린다
    $('[data-status-box="활성"]').dispatchEvent(new Event("change", { bubbles: true }));
  }
  function remove(c) {
    const name = OPT[c].name;
    rowOf(c)?.remove();
    fav = fav.filter((x) => x !== c);
    delete OPT[c];
    $$("dialog[open]").forEach((d) => d.close());
    drawFav();
    sync();
    toast("「" + name + "」을 삭제했습니다.");
  }

  // ── 클릭 ──
  document.addEventListener("click", (e) => {
    const t = e.target;
    let b;
    if ((b = t.closest("[data-star]"))) return setFav(b.dataset.star, b.getAttribute("aria-pressed") !== "true");
    if ((b = t.closest("[data-unfav]"))) return setFav(b.dataset.unfav, false);
    if ((b = t.closest("[data-stat]"))) {
      const k = b.dataset.stat;
      unused = k === "unused";
      $('[data-status-box="활성"]').checked = k !== "off";
      $('[data-status-box="비활성"]').checked = k !== "on";
      $('[data-status-box="활성"]').dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    if (t.closest('button[aria-label="필터 초기화"]')) { unused = false; return later(); }
    if (t.closest('[data-dialog="op-add"]')) return resetAdd();
    if (t.closest("[data-add-save]")) return saveAdd();
    if ((b = t.closest("[data-open-edit]"))) { add.close(); return editOf(b.dataset.openEdit)?.showModal(); }
    if ((b = t.closest("[data-edit-save]"))) return saveEdit(b.dataset.editSave);
    if ((b = t.closest("[data-del-confirm]"))) return remove(b.dataset.delConfirm);
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("[data-add-name]")) dupCheck();
    if (t.matches("[data-edit-name]") && t.value.trim()) $("[data-edit-err]", t.closest("dialog")).hidden = true;
    if (t.matches("[data-add-price], [data-edit-price]")) t.value = t.value ? num(t.value).toLocaleString("ko-KR") : "";
    if (!t.closest("dialog")) later();
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-row-toggle]")) {
      const c = t.closest("tr").dataset.code, o = OPT[c];
      o.on = t.checked;
      setRowState(c, o.on);
      const d = editOf(c);
      if (d) { $("[data-edit-toggle]", d).checked = o.on; editState(c); }
      if (!o.on) fav = fav.filter((x) => x !== c);
      drawFav();
      toast(o.on ? "「" + o.name + "」을 활성으로 바꿨습니다." : "「" + o.name + "」을 비활성으로 바꿨습니다." + (o.uses ? " 단위 상품 " + o.uses + "개의 부가서비스에서 보이지 않습니다." : ""));
    }
    if (t.matches("[data-edit-toggle]")) editState(t.closest("dialog").dataset.edit);
    if (t.matches("[data-add-toggle]")) addState();
    if (!t.closest("dialog")) later();
  });
  // 팝업 안 입력칸에서 Enter 는 저장
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches("dialog input:not([type=checkbox])")) return;
    const d = e.target.closest("dialog");
    e.preventDefault();
    if (d === add) saveAdd();
    else if (d.dataset.edit) saveEdit(d.dataset.edit);
  });

  addState();
  drawFav();
  sync();
  ${openId ? `const first = document.getElementById("${openId}"); first.showModal();${openId === "op-add" ? " dupCheck();" : ""}` : ""}
})();
</script>`;

export default (ctx) => render(ctx);
