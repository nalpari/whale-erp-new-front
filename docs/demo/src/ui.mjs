// 데모 HTML 을 그리는 함수들. src/components/common 의 컴포넌트를 HTML 문자열로 옮겼다.
// 클래스 문자열은 컴포넌트 코드와 한 글자도 다르면 안 된다 — 다르면 1팀 화면과 생김새가 어긋난다.
// 컴포넌트가 바뀌면 여기도 고치고 node docs/demo/build.mjs 를 다시 돌린다.
// 값은 데모를 만드는 사람이 쓴 글자뿐이라 따로 이스케이프하지 않는다(사용자 입력이 들어오지 않는다).

let seq = 0;
export const uid = (p = "erp") => `${p}-${++seq}`;
export const resetIds = () => (seq = 0);
const attrs = (a = {}) =>
  Object.entries(a)
    .filter(([, v]) => v !== false && v != null)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${v}"`))
    .join("");

// theme.ts
export const EASE_OUT = "ease-[cubic-bezier(0.23,1,0.32,1)]";
export const FIELD_BOX =
  "w-full rounded-[2px] border border-erp-field-line bg-white text-[14px] text-erp-ink outline-none! caret-erp-ink! transition-[border-color] duration-150 ease-out placeholder:text-erp-label [&[readonly]]:bg-erp-thead-bg focus:border-erp-brand";
export const FIELD = `${FIELD_BOX} h-[34px] pl-[10px]`;
export const ERP_THEME =
  "bg-white font-erp leading-[normal] tracking-[-0.025em] text-erp-ink scheme-light selection:bg-erp-brand selection:text-white [&_*:focus-visible]:outline-erp-brand! [&_:is(a[href],button:enabled,select:enabled,label:has(input:enabled),input[type=checkbox]:enabled)]:cursor-pointer [&_*]:[scrollbar-color:#cfd4da_transparent]! [&_*]:[scrollbar-width:thin]!";

// 아이콘. A 는 assets 폴더까지의 상대 경로(페이지마다 다르다).
export const img = (A, name, w, h, cls = "") => `<img alt="" width="${w}" height="${h}"${cls !== null ? (cls ? ` class="${cls}"` : "") : ""} src="${A}icons/${name}">`;

// button.tsx
const BTN_TONE = {
  primary: "border-erp-brand bg-erp-brand text-white",
  soft: "border-erp-brand-soft bg-erp-brand-soft text-white",
  off: "border-erp-subtle bg-erp-subtle text-erp-ink",
  // 퇴직 처리처럼 되돌리기 어려운 동작(2026-10-08 재영). 미운영 배지와 같은 상태 빨강 토큰을 쓴다 — 앱 button.tsx 의 danger 와 같다.
  danger: "border-erp-off bg-erp-off text-white",
  // 다른 버튼이 호버했을 때의 모양을 처음부터 쓴다 — 앱 button.tsx 의 outline 과 같다(2026-10-30, 회원 탈퇴 [직원 자료 일괄 저장] · [근로계약 확인]).
  outline: "border-erp-brand bg-white text-erp-ink hover:bg-erp-subtle!",
};
// 막힌 버튼(disabled)은 흐리게 두고 호버하지 않는다 — 앱 button.tsx 에 있던 것을 옮겼다(2026-10-26, 수정 양식 [저장] · 권한 삭제 [삭제]가 막혀 보이게)
const BTN_SHELL =
  "inline-flex h-[34px] shrink-0 items-center justify-center rounded-[2px] border px-[24px] text-[14px] font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-150 ease-out hover:border-erp-brand hover:bg-white hover:text-erp-ink disabled:pointer-events-none disabled:opacity-40";
export function button(label, { variant = "primary", href, ...a } = {}) {
  const cls = `${BTN_SHELL} ${BTN_TONE[variant]} `;
  return href !== undefined
    ? `<a class="${cls}" href="${href}"${attrs(a)}>${label}</a>`
    : `<button type="button"${attrs(a)} class="${cls}">${label}</button>`;
}

// blocked.tsx — 막힌 버튼의 이유 말풍선(헤더 툴팁 모양, 문장마다 줄바꿈). 이유가 있으면 손가락 커서와 다른 버튼 호버를 60% 흐림으로(2026-11-02).
// place 는 top(기본) · bottom. 말풍선 오른쪽 끝을 버튼에 맞춘다. 이유를 바꿔 끼우는 화면(엑셀 받기)은 [data-blocked-tip] 의 글을 고친다.
const BLOCKED_HOVER =
  "cursor-pointer hover:[&>button:disabled]:border-erp-brand hover:[&>button:disabled]:bg-white hover:[&>button:disabled]:text-erp-ink hover:[&>button:disabled]:opacity-60";
// narrow — 슬라이드 패널(464px, overflow-y-auto) 버튼 줄처럼 왼쪽 자리가 좁은 곳. 앱은 floating(popover)으로 띄우지만 데모는 자리 계산이 없어 폭을 패널 안으로 줄인다
const blockedTip = (place, narrow) =>
  `pointer-events-none absolute right-0 z-30 w-max ${narrow ? "max-w-[220px]" : "max-w-[360px]"} translate-y-[4px] rounded-[6px] border border-erp-brand bg-white px-[12px] py-[8px] text-left text-[14px] leading-[1.6] font-medium break-keep whitespace-pre-line text-erp-ink opacity-0 transition-[opacity,translate] duration-150 ease-out group-hover/blocked:translate-y-0 group-hover/blocked:opacity-100 motion-reduce:translate-y-0 ${
    place === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]"
  }`;
export const blockedLines = (reason) => reason.replace(/([.?!])\s+/g, "$1\n");
export function blocked(buttonHtml, reason, { place = "top", narrow = false } = {}) {
  return `<span class="group/blocked relative inline-flex ${reason ? BLOCKED_HOVER : ""}" data-blocked>${buttonHtml}<span data-blocked-tip class="${blockedTip(place, narrow)}"${reason ? "" : " hidden"}>${reason ? blockedLines(reason) : ""}</span></span>`;
}
/** 이유를 바꿔 끼운다(브라우저 쪽) — 빈 문자열이면 말풍선 · 호버를 끈다 */
export const BLOCKED_HOVER_CLASSES = BLOCKED_HOVER;

// badge.tsx
// closed: 폐점처럼 더는 다루지 않는 상태 — 회색(앱 badge.tsx 와 같다)
const BADGE_TONE = { on: "min-w-[44px] bg-erp-on-bg text-erp-on", off: "bg-erp-off-bg text-erp-off", closed: "bg-erp-thead-bg text-erp-sub" };
export const badge = (tone, text) =>
  `<span class="inline-block rounded-[2px] px-[4px] py-[2px] text-center text-[14px] font-medium ${BADGE_TONE[tone]}">${text}</span>`;

export const link = (text, href, label) =>
  `<a${label ? ` aria-label="${label}"` : ""} class="text-erp-link hover:underline" href="${href}">${text}</a>`;

// page-bar.tsx. 문장으로 된 제목(홈 인사말)은 sentence 로 18px(앱 PageBar titleSize="sentence", 2026-11-04 사용자 지정)
export const pageBar = (title, right = "", size = "display") =>
  `<div class="flex h-[59px] items-center border-b border-erp-bar-line bg-white px-[24px]"><h1 class="flex-1 ${size === "sentence" ? "text-[18px]" : "text-[22px]"} font-semibold text-erp-ink">${title}</h1>${right}</div>`;

// list-toolbar.tsx
export const listToolbar = (total, right = "") =>
  `<div class="flex items-end gap-[6px]"><p class="flex-1 text-[14px] text-erp-ink">총 <b class="font-semibold">${total.toLocaleString("ko-KR")}</b> 건</p>${right}</div>`;

// data-table.tsx. columns: { header, width?, align? }, rows: 칸 HTML 배열의 배열
// 표의 줄 하나·빈 상태 줄. dataTable 이 쓰고, 줄을 더 만드는 쪽(층별 정보의 [층 추가])도 같은 마크업을 쓰려고 따로 뺐다.
// 셀이 순수 글자(배지·링크 같은 태그가 섞이지 않은 값)면 title 을 달아, 칸이 좁아 말줄임된 값도 마우스 오버로 전체를 볼 수 있게 한다.
export const tableRow = (columns, cells) =>
  `<tr class="h-[46px] border-b border-erp-thead-line">${cells
    .map(
      (cell, i) =>
        `<td class="truncate px-[10px] ${columns[i].align === "left" ? "text-left" : columns[i].align === "right" ? "pr-[18px] text-right" : "text-center"}"${typeof cell === "string" && !cell.includes("<") ? ` title="${cell}"` : ""}>${cell}</td>`,
    )
    .join("")}</tr>`;
export const tableEmptyRow = (columns, empty = "데이터가 없습니다.") =>
  `<tr class="h-[92px] border-b border-erp-thead-line"><td colspan="${columns.length}" class="text-center text-erp-muted">${empty}</td></tr>`;

export function dataTable(columns, rows, empty = "데이터가 없습니다.") {
  const cols = columns.map((c) => (c.width ? `<col class="${c.width}">` : "<col>")).join("");
  const head = columns.map((c) => `<th scope="col" class="px-[10px] font-medium text-erp-thead-text">${c.header}</th>`).join("");
  const body = rows.length ? rows.map((r) => tableRow(columns, r)).join("") : tableEmptyRow(columns, empty);
  return `<table class="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]"><colgroup>${cols}</colgroup><thead><tr class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg">${head}</tr></thead><tbody class="text-erp-ink">${body}</tbody></table>`;
}

// data-table.tsx 의 fillEmpty — 목록 화면 표. 비었을 때 열 이름 줄은 두고 그 아래 빈 칸이 부모(flex 세로 묶음)의 남는 높이를 채워 문구를 가운데 둔다
// (최소 머리 42 + 빈 칸 92 = 134px, 2026-11-05 사용자 지정). 줄이 있으면 숨긴 빈 줄(data-empty)을 넣어 둔다 — erp.js 목록 거르기가 줄을 모두 숨기면
// 그 줄을 보이고 표(data-fill-empty)를 남는 높이까지 늘린다. empty 는 그 상태의 문구(줄이 있으면 거른 결과 「조건에 맞는 …」, 없으면 「등록된 …」)
export function fillTable(columns, rows, empty) {
  const table = dataTable(columns, rows, empty);
  if (rows.length)
    return table.replace("<table ", "<table data-fill-empty ").replace("</tbody>", tableEmptyRow(columns, empty).replace("<tr ", "<tr data-empty hidden ") + "</tbody>");
  return `<div class="flex min-h-[134px] flex-1 flex-col">${table.slice(0, table.indexOf("<tbody"))}</table><p class="flex min-h-[92px] flex-1 items-center justify-center border-x border-b border-erp-thead-line text-[14px] text-erp-muted">${empty}</p></div>`;
}

// data-table.tsx 의 scroll — 열 이름 줄을 고정하고 그 아래 줄만 스크롤한다. 부모(flex 세로 묶음)가 정한 높이를 채운다(2026-10-26).
// 머리 · 본문을 두 표로 나누고 둘 다 스크롤바 자리를 비워 열이 어긋나지 않는다. table: dataTable 결과(줄 표시를 얹은 뒤에 감싼다)
export function scrollTable(table) {
  const open = table.slice(0, table.indexOf(">") + 1);
  const pick = (tag) => table.slice(table.indexOf(`<${tag}`), table.indexOf(`</${tag}>`) + tag.length + 3);
  const cols = pick("colgroup");
  return (
    `<div data-table-scroll class="flex min-h-[134px] flex-1 flex-col">` +
    `<div aria-hidden="true" class="shrink-0 overflow-hidden [scrollbar-gutter:stable]">${open}${cols}${pick("thead")}</table></div>` +
    `<div class="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]" onscroll="this.previousElementSibling.scrollLeft=this.scrollLeft">${open}${cols}${pick("thead").replace("<thead>", '<thead class="sr-only">')}${pick("tbody")}</table></div>` +
    `</div>`
  );
}

// detail-table.tsx. rows: [label, valueHtml, multiline?] — multiline 은 값이 여러 줄인 줄(주소 · 대표 이미지처럼)만
// 46 을 최소로 내용만큼 늘린다(real DetailRow.multiline 과 같다). 라벨 칸 110px(180px에서 줄임, 2026-10-20 — 앱·DESIGN.md 와 같다).
// action 을 주면 제목 줄 오른쪽 끝에 버튼을 둔다(앱 detail-table.tsx action — BP 마스터 상세 [BP 상태 변경], 2026-10-28)
export function detailTable(title, rows, action = "") {
  const items = rows
    .map(([label, value, multiline], i) => {
      const last = i === rows.length - 1;
      const height = multiline ? "min-h-[46px]" : "h-[46px]";
      return `<div class="flex w-full"><dt class="flex ${height} w-[110px] shrink-0 items-center truncate border-b border-l border-erp-thead-line bg-white p-[12px] text-[14px] font-medium text-erp-label ${last ? "rounded-bl-[2px]" : ""}">${label}</dt><dd class="flex ${height} min-w-px flex-1 items-center gap-[10px] overflow-hidden border-r border-b border-erp-thead-line bg-white p-[12px] text-[14px] text-erp-ink ${last ? "rounded-br-[2px]" : ""} ${multiline ? "leading-[1.6] break-keep" : ""}">${value}</dd></div>`;
    })
    .join("");
  // 제목이 null 이면 줄만 그린다 — 점포 상세의 사진 옆 · 아래 줄(앱 DetailTable title 없음과 같다, 2026-11-03)
  const head = title === null
    ? ""
    : action
    ? `<div class="flex h-[42px] items-center gap-[6px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]"><h3 class="flex min-w-0 flex-1 items-center text-[15px] font-semibold text-erp-ink">${title}</h3>${action}</div>`
    : `<h3 class="flex h-[42px] items-center rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px] text-[15px] font-semibold text-erp-ink">${title}</h3>`;
  return `<div class="w-full">${head}<dl class="flex w-full flex-col">${items}</dl></div>`; // 제목은 마이페이지 「계정 정보」와 같은 15px 600(앱 detail-table.tsx, 2026-10-27 사용자 지정)
}
export const detailValues = (items) =>
  items
    .map((it, i) => `<span class="flex items-center gap-[10px] whitespace-nowrap">${i > 0 ? '<span class="h-[11px] w-px bg-[#d9d9d9]"></span>' : ""}${it}</span>`)
    .join("");

// form.tsx
export const textField = (a = {}) => `<input${attrs(a)} class="${FIELD}">`;
export const textarea = ({ rows = 8, value = "", ...a } = {}) =>
  `<textarea${attrs(a)} rows="${rows}" class="${FIELD_BOX} resize-none px-[16px] py-[12px] leading-[1.6]">${value}</textarea>`;
// 선택지 자리에 { group, options } 를 주면 그 묶음(optgroup)으로 그린다(플랫폼 관리자 권한명, 2026-10-27)
export const select = (options, { value, ...a } = {}) => {
  const flat = options.flatMap((o) => (typeof o === "object" ? o.options : [o]));
  const opt = (o) => `<option${o === (value ?? flat[0]) ? " selected" : ""}>${o}</option>`;
  return `<select${attrs(a)} class="${FIELD} appearance-none bg-[url(/icons/select-arrow.svg)] bg-[length:30px_30px] bg-[position:right_center] bg-no-repeat pr-[30px]">${options
    .map((o) => (typeof o === "object" ? `<optgroup label="${o.group}">${o.options.map(opt).join("")}</optgroup>` : opt(o)))
    .join("")}</select>`;
};
const MARK_MOTION =
  "pointer-events-none relative scale-75 opacity-0 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:scale-100";
export const checkbox = (A, label, checked = false, a = {}) =>
  `<label class="flex items-center gap-[8px] text-[14px] text-erp-ink"><span class="relative grid size-[20px] shrink-0 place-items-center"><input${attrs(a)} type="checkbox" class="peer absolute inset-0 appearance-none rounded-[2px] border border-erp-field-line bg-white transition-[background-color,border-color] duration-150 ease-out checked:border-erp-brand checked:bg-erp-brand"${checked ? " checked" : ""}>${img(A, "check.svg", 12, 9, MARK_MOTION)}</span>${label}</label>`;
export const radio = (label, name, checked = false, a = {}) =>
  `<label class="flex items-center gap-[8px] text-[14px] text-erp-ink"><span class="relative grid size-[20px] shrink-0 place-items-center"><input${attrs(a)} type="radio" name="${name}" class="peer absolute inset-0 appearance-none rounded-full border border-erp-field-line bg-white transition-[border-color] duration-150 ease-out checked:border-erp-brand"${checked ? " checked" : ""}><span class="size-[8px] rounded-full bg-erp-brand ${MARK_MOTION}"></span></span>${label}</label>`;
export const field = (label, control, width) =>
  `<label class="flex flex-col justify-center gap-[8px] ${width ?? "min-w-px flex-1"}"><span class="truncate text-[14px] font-medium text-erp-label">${label}</span>${control}</label>`;
// 바꿀 수 없는 값 — 입력칸 테두리 없이 라벨 위 · 값 아래로만 보인다(사용자 디자인 참고, 2026-10-21. 내 정보 계정 정보 칸).
// 글자 크기 · 색은 새로 짓지 않고 DetailTable 의 라벨 · 값 토큰을 그대로 쓴다(기존 정책, 2026-10-21 피드백).
// bold 는 아이디처럼 눈에 먼저 띄어야 하는 값에만 켠다.
export const readonlyField = (label, value, bold) =>
  `<div class="flex min-w-px flex-1 flex-col gap-[4px]"><span class="truncate text-[14px] font-medium text-erp-label">${label}</span><span class="truncate text-[14px] text-erp-ink ${bold ? "font-semibold" : ""}">${value}</span></div>`;
export const formRow = (...children) => `<div class="flex w-full gap-[6px]">${children.join("")}</div>`;
// 제목과 상자 사이에 안내 배너가 있는 묶음 — 앱 FormGroup 의 banner
export const formGroupBanner = (title, banner, ...children) => formGroup(title, ...children).replace("</h3>", () => `</h3>${banner}`);
export const formGroup = (title, ...children) =>
  `<section class="flex w-full flex-col gap-[10px]"><h3 class="text-[15px] font-semibold text-erp-ink">${title}</h3><div class="flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">${children.join("")}</div></section>`;

// search-field.tsx
export const searchField = (A, { placeholder = "", label = placeholder, value = "" } = {}) =>
  `<div class="relative"><input aria-label="${label}" placeholder="${placeholder}" type="search" value="${value}" class="${FIELD} pr-[52px] [&::-webkit-search-cancel-button]:appearance-none"><button type="button" aria-label="입력 지우기" inert class="group absolute top-1/2 right-[32px] grid size-[18px] -translate-y-1/2 place-items-center rounded-full bg-erp-subtle transition-[opacity,background-color] duration-150 ease-out hover:bg-erp-field-line pointer-events-none opacity-0"><svg viewBox="0 0 8 8" class="size-[8px] stroke-erp-label transition-colors duration-150 ease-out group-hover:stroke-erp-ink" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke-width="1.5" stroke-linecap="round" fill="none"></path></svg></button><button type="button" aria-label="검색" class="absolute top-0 right-0 grid size-[34px] place-items-center disabled:opacity-40">${img(A, "search.svg", 12, 12)}</button></div>`;

// date-field.tsx. 날짜판은 erp.js 가 popover 안에 그린다.
export const POPOVER =
  "fixed m-0 w-[268px] rounded-[2px] border border-[#ebebeb] bg-white p-[16px] shadow-[0_2px_6px_rgba(40,47,55,0.08)] font-erp tracking-[-0.025em] text-erp-ink scheme-light -translate-y-[4px] opacity-0 transition-[opacity,translate,display,overlay] transition-discrete duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] open:translate-y-0 open:opacity-100 starting:open:-translate-y-[4px] starting:open:opacity-0 motion-reduce:translate-y-0 motion-reduce:transition-none [&_*:focus-visible]:outline-erp-brand! [&_button]:cursor-pointer";
export function dateField(A, { label = "날짜", value = "" } = {}) {
  const id = uid("date");
  return `<div class="relative"><input aria-label="${label}" placeholder="YYYY-MM-DD" value="${value}" class="${FIELD_BOX} h-[34px] pr-[34px] pl-[10px]"><button type="button" popovertarget="${id}" aria-label="${label} 달력 열기" aria-haspopup="dialog" aria-expanded="false" class="absolute top-0 right-0 grid h-[34px] w-[30px] place-items-center">${img(A, "calendar.svg", 30, 30)}</button><div id="${id}" popover="auto" role="dialog" aria-label="${label} 선택" class="${POPOVER}"></div></div>`;
}

// filter-panel.tsx
const PANEL_BUTTON = "grid h-[32px] place-items-center rounded-[2px] border border-erp-button-line bg-white";
export function filterPanel(A, sections, { title = "필터", reset = true } = {}) {
  return `<aside class="relative shrink-0 overflow-hidden rounded-[4px] border border-erp-panel-line bg-white transition-[width] duration-250 ${EASE_OUT} motion-reduce:transition-none w-[226px] "><div class="flex h-full w-[224px] flex-col transition-opacity opacity-100 duration-200"><div class="mx-[18px] mt-[18px] flex shrink-0 items-center gap-[6px] border-b border-erp-divider pb-[18px]"><h2 class="flex-1 text-[15px] font-semibold text-erp-ink">${title}</h2><button type="button" aria-label="${title} 초기화"${reset ? "" : " disabled"} class="${PANEL_BUTTON} px-[13px]">${img(A, "reset.svg", 14, 14)}</button><span class="w-[38px]"></span></div><div class="min-h-0 flex-1 overflow-y-auto pl-[18px] [scrollbar-gutter:stable]"><div class="flex w-[188px] flex-col gap-[18px] pt-[18px] pb-[24px]">${sections.join("")}</div></div></div><button type="button" aria-label="${title} 접기" aria-expanded="true" class="absolute top-[18px] right-[18px] w-[38px] ${PANEL_BUTTON}">${img(A, "collapse.svg", 12, 18, "col-start-1 row-start-1 ")}${img(A, "expand.svg", 12, 18, "col-start-1 row-start-1 invisible")}</button></aside>`;
}
export const filterSection = (label, content, { tight, last } = {}) =>
  `<div role="group" aria-label="${label}" class="flex flex-col ${tight ? "gap-[8px]" : "gap-[12px]"} ${last ? "" : "border-b border-erp-divider pb-[18px]"}"><p class="text-[14px] font-medium text-erp-label">${label}</p>${content}</div>`;

// pagination.tsx
const ARROW = "flex items-center gap-[4px] transition-colors duration-150 ease-out enabled:hover:text-erp-brand disabled:text-erp-thead-text";
export function pagination(A, page, totalPages, maxPages = 10) {
  if (totalPages < 1) return "";
  const start = Math.max(1, Math.min(page - Math.floor(maxPages / 2), totalPages - maxPages + 1));
  const nums = Array.from({ length: Math.min(maxPages, totalPages) }, (_, i) => start + i);
  const num = (n) =>
    `<li><button type="button"${n === page ? ' aria-current="page"' : ""} class="size-[38px] rounded-[2px] border border-erp-subtle transition-[background-color,border-color,color] duration-150 ease-out ${
      n === page ? "bg-erp-subtle font-semibold text-erp-ink" : "bg-white text-erp-muted hover:border-erp-brand hover:text-erp-ink"
    }">${n}</button></li>`;
  return `<nav aria-label="페이지" class="flex items-center justify-center gap-[17px] text-[14px] font-medium"><button type="button"${page <= 1 ? " disabled" : ""} class="${ARROW} text-erp-ink">${img(A, "prev.svg", 16, 16)}Prev</button><ol class="flex gap-[9px]">${nums.map(num).join("")}</ol><button type="button"${page >= totalPages ? " disabled" : ""} class="${ARROW} text-erp-ink">Next${img(A, "next.svg", 16, 16)}</button></nav>`;
}

// slide-panel.tsx. trigger 는 aria-controls 로 이 id 를 가리키는 버튼이다(slideTrigger).
export const slidePanel = (id, label, children) =>
  `<aside id="${id}" aria-label="${label}" inert class="absolute inset-y-0 right-0 z-10 flex w-[464px] flex-col gap-[16px] overflow-y-auto border-x border-erp-panel-line bg-white p-[24px] transition-transform duration-250 ${EASE_OUT} motion-reduce:transition-none translate-x-full">${children}</aside>`;
// row-button.tsx — 표 줄 끝 26px 버튼. 주 동작 하나만 primary(회청 바탕), 나머지 outline(2026-11-20 사용자 지정)
const ROW_TONE = { primary: "bg-erp-brand text-white hover:bg-white hover:text-erp-ink", outline: "bg-white text-erp-ink hover:bg-erp-subtle" };
export const rowButton = (label, { variant = "outline", ...a } = {}) =>
  `<button type="button"${attrs(a)} class="inline-flex h-[26px] shrink-0 items-center justify-center rounded-[2px] border border-erp-brand px-[10px] text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ease-out ${ROW_TONE[variant]}">${label}</button>`;
export const slideTrigger = (label, id, variant = "primary") => button(label, { variant, "aria-expanded": "false", "aria-controls": id });
// 패널 아래 버튼 줄. data-close 는 erp.js 가 패널을 닫는 단서다.
export const panelButtons = (cancel = "취소", save = "저장") =>
  `<div class="flex justify-center gap-[6px]">${button(cancel, { variant: "off", "data-close": true })}${button(save, { "data-close": true })}</div>`;

// popup.tsx (헤더의 점포 선택칸·사용자 메뉴가 쓴다)
const MOTION = {
  fold: {
    base: "transition-[clip-path,visibility] motion-reduce:transition-[opacity,visibility] motion-reduce:[clip-path:none]",
    closed: "invisible duration-[180ms] motion-reduce:opacity-0 [clip-path:inset(-8px_-8px_100%_-8px)]",
    innerClosed: "-translate-y-[6px] duration-[180ms]",
  },
  fade: { base: "transition-[opacity,visibility]", closed: "invisible opacity-0 duration-150", innerClosed: "" },
};
const TAIL = '<span class="absolute -top-[5px] left-1/2 size-[8px] -translate-x-1/2 -rotate-45 rounded-tr-[1px] border-t border-r border-[#ebebeb] bg-white"></span>';
export const popup = (id, motion, cls, children, tail = false) => {
  const m = MOTION[motion];
  return `<div id="${id}" inert class="absolute top-[calc(100%+8px)] z-20 rounded-[2px] border border-[#ebebeb] bg-white p-[23px] ${EASE_OUT} ${m.base} ${m.closed} ${cls}">${tail ? TAIL : ""}<div class="transition-transform ${EASE_OUT} motion-reduce:transform-none ${m.innerClosed}">${children}</div></div>`;
};

// store-select.tsx
export function storeSelect(A, options, value = options[0], label = "점포") {
  const id = uid("store");
  const rest = options.filter((o) => o !== value);
  const items = rest
    .map(
      (o) =>
        `<li><button type="button" class="block w-full truncate rounded-[8px] px-[12px] py-[10px] text-left transition-colors duration-150 ease-out hover:bg-erp-thead-bg hover:text-erp-brand focus-visible:bg-erp-thead-bg">${o}</button></li>`,
    )
    .join("");
  return `<div class="relative flex-1"><button type="button" aria-expanded="false" aria-controls="${id}" aria-label="${label}: ${value}" class="flex h-[42px] w-[420px] items-center gap-[10px] rounded-full border border-erp-field-line bg-erp-thead-bg px-[18px] text-left text-[14px] text-erp-ink"><span class="flex-1 truncate">${value}</span>${img(A, "chevron-small-brand.svg", 5, 8, `transition-transform duration-200 ${EASE_OUT} -rotate-90`)}</button>${popup(
    id,
    "fold",
    "left-0 w-[420px] rounded-[12px]! border-erp-field-line! p-[6px]! shadow-[0_2px_6px_rgba(40,47,55,0.08)]",
    `<ul aria-label="${label}" class="text-[14px] text-erp-ink">${items}</ul>`,
  )}</div>`;
}

// user-pop.tsx. items: { label, href, danger? } | { label, panel }. panel 은 href 대신 그 id 의 슬라이드 패널을 연다(전체 페이지 전환 없이).
export function userPop(A, name, items) {
  const id = uid("user");
  const list = items
    .map((it) => {
      const cls = it.danger ? "text-[#e93737]" : "text-erp-ink hover:text-erp-brand";
      return it.panel
        ? `<li><button type="button" aria-controls="${it.panel}" aria-expanded="false" class="text-left ${cls}">${it.label}</button></li>`
        : `<li><a class="${cls}" href="${it.href}">${it.label}</a></li>`;
    })
    .join("");
  return `<div class="relative"><button type="button" aria-label="${name} 마이페이지" aria-expanded="false" aria-controls="${id}" class="group relative flex h-[42px] items-center rounded-full border border-erp-field-line bg-white pr-[6px] pl-[16px] transition-colors duration-150 ${EASE_OUT} hover:border-erp-brand aria-expanded:border-erp-brand"><span class="flex items-center gap-[8px] text-[15px] font-medium whitespace-nowrap text-erp-ink"><svg aria-hidden="true" viewBox="0 0 24 24" class="-mx-[3px] size-[28px] shrink-0 stroke-erp-brand" fill="none" stroke-width="1.3" stroke-linecap="round"><path d="M5 20c3.6-4 10.4-4 14 0M15.9 9.6c0 2.2-1.76 3.97-3.93 3.97S8.04 11.8 8.04 9.6s1.76-3.97 3.93-3.97 3.93 1.78 3.93 3.97z"/></svg>${name}</span>${img(A, "user-more.svg", 30, 30, `transition-transform duration-200 ${EASE_OUT} `)}${accountTip("마이페이지")}</button>${popup(
    id,
    "fade",
    "right-0 w-[154px]",
    `<p class="text-[15px] leading-[2] font-medium text-[#111] [text-box:trim-both_cap_alphabetic]">마이페이지</p><hr class="mt-[12px] mb-[18px] border-erp-button-line"><ul class="text-[14px] leading-[2] [text-box:trim-both_cap_alphabetic]">${list}</ul>`,
    true,
  )}</div>`;
}

// global-header.tsx
const ICON_HOVER =
  "group relative grid h-[32px] place-items-center rounded-full [&>img]:transition-opacity [&>img]:duration-150 hover:[&>img]:opacity-70 [&>span:first-child]:transition-opacity hover:[&>span:first-child]:opacity-70";
const tip = (label) =>
  `<span aria-hidden="true" class="pointer-events-none absolute top-[calc(50%+26px)] left-1/2 z-60 -translate-x-1/2 translate-y-[4px] rounded-[6px] border border-erp-brand bg-white px-[12px] py-[10px] text-[14px] leading-[2] font-medium whitespace-nowrap text-erp-ink opacity-0 transition-[opacity,translate] duration-150 ease-out [text-box:trim-both_cap_alphabetic] group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:translate-y-0">${label}</span>`;
// 마이페이지 메뉴가 열려 있으면 마이페이지 툴팁만 띄우지 않는다 — 다른 아이콘의 툴팁은 메뉴 위에 뜬다(앱 HeaderTip 과 같다, 2026-12-30 사용자 지정)
const accountTip = (label) => tip(label).replace("<span ", '<span data-account-tip ');
// scopeDialog 를 주면(플랫폼 콘솔) 웨일ERP 아이콘이 바로 이동하지 않고 그 id 의 BP 선택 확인창을 먼저 연다(F-TLJOCK).
// hideAddon 이면 부가서비스구독관리 아이콘을 뺀다 — 플랫폼관리 사이트(global-header.tsx 와 같다, 2026-10-28 사용자 지정).
export const serviceLinks = (A, hrefs = {}) => {
  const erpLink = hrefs.scopeDialog
    ? `<button type="button" aria-label="웨일ERP" data-dialog="${hrefs.scopeDialog}" class="${ICON_HOVER} w-[32px]">${img(A, "service-erp.svg", 32, 32)}${tip("웨일ERP")}</button>`
    : `<a aria-label="웨일ERP" class="${ICON_HOVER} w-[32px]" href="${hrefs.erp ?? "#"}">${img(A, "service-erp.svg", 32, 32)}${tip("웨일ERP")}</a>`;
  // 플랫폼관리는 플랫폼 계정에게만 보인다 — hrefs.platform 을 안 주면 자리째 뺀다(BP·가맹 role, 사용자 지적 · global-header.tsx 와 같다, 2026-10-21).
  const platformLink = hrefs.platform
    ? `<a aria-label="플랫폼관리" class="${ICON_HOVER} w-[32px] bg-white" href="${hrefs.platform}">${img(A, "service-platform.svg", 22, 22)}${tip("플랫폼관리")}</a>`
    : "";
  return `<div class="flex h-[42px] shrink-0 items-center gap-[18px] rounded-full border border-erp-field-line bg-white px-[24px] transition-colors duration-150 has-[a:hover,button:hover]:border-erp-brand"><span class="text-[15px] font-medium whitespace-nowrap text-erp-ink">서비스 바로가기</span><div class="flex items-center gap-[12px]">${erpLink}${hrefs.hideAddon ? "" : `<a aria-label="부가서비스구독관리" class="${ICON_HOVER} w-[32px] bg-white" href="${hrefs.addon ?? "#"}">${img(A, "service-subscription.svg", 24, 24)}${tip("부가서비스구독관리")}</a>`}${platformLink}</div></div>`;
};
export const alarmLink = (A, href) =>
  `<a aria-label="알림" class="group relative shrink-0 rounded-full" href="${href}">${img(A, "alarm.svg", 42, 42)}<span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full border border-erp-brand opacity-0 transition-opacity duration-150 group-hover:opacity-100"></span>${accountTip("알림")}</a>`;

// menus: { label, items: [{ label, href }] }. 2depth 줄은 처음엔 첫 메뉴 항목을 그려 두고 erp.js 가 바꾼다.
export function globalHeader(A, menus, right, home = "#", suffix = "") {
  const navBtn = (m, i) =>
    `<button type="button" aria-expanded="false" class="flex h-[52px] shrink-0 items-center text-[16px] font-semibold whitespace-nowrap transition-colors duration-150 ease-out hover:text-erp-brand-soft ${
      i === 0 ? "pr-[20px]" : "px-[20px]"
    } text-white">${m.label}</button>`;
  // 메뉴가 없는 계정(플랫폼 권한 요청 안내)은 짙은 줄만 남는다.
  const sub = (menus[0]?.items ?? [])
    .map((it) => `<li><a class="whitespace-nowrap transition-colors duration-150 ease-out hover:text-erp-brand" href="${it.href}">${it.label}</a></li>`)
    .join("");
  return `<header class="bg-white" data-menus='${JSON.stringify(menus)}'><div class="flex h-[70px] items-center gap-[34px] px-[24px]"><a class="flex min-w-[177px] shrink-0 items-center gap-[10px]" href="${home}"><span class="relative size-[42px] shrink-0 -translate-y-[4px] opacity-95"><img alt="" width="41.73" height="31.5" class="absolute top-[10.5px] left-0" src="${A}guest/logo-whale.svg"><img alt="" width="20.3" height="14.7" class="absolute top-0 left-[6.36px]" src="${A}guest/logo-star.svg"></span><span class="font-[REM,sans-serif] text-[20px] leading-none font-extrabold whitespace-nowrap text-guest-ink uppercase">whale ERP</span>${suffix ? `<span class="flex items-center gap-[10px] text-[18px] leading-none font-semibold whitespace-nowrap text-erp-ink"><span aria-hidden="true" class="font-normal text-erp-label">·</span>${suffix}</span>` : ""}</a><div class="flex flex-1 items-center gap-[12px]">${right}</div></div><nav class="flex h-[52px] items-center gap-[54px] bg-erp-nav px-[24px]">${menus
    .map(navBtn)
    .join("")}</nav><div inert class="grid transition-[grid-template-rows] duration-200 ${EASE_OUT} motion-reduce:transition-none grid-rows-[0fr]"><div class="overflow-hidden"><ul class="flex gap-[24px] border-b border-erp-bar-line py-[12px] pl-[24px] text-[13.5px] leading-[16px] text-erp-sub transition-opacity ease-out opacity-100 duration-[180ms]">${sub}</ul></div></div></header>`;
}

// 슬라이드 패널 바탕창 — 패널이 열리면 화면 전체(헤더 포함)를 덮어 뒤 버튼을 못 누르게 막고, 누르면 패널을 닫는다(2026-10-06 피드백).
// fixed 라 어느 패널이 열려도 같은 바탕창 하나를 쓴다. erp.js 의 setPanel 이 패널과 같이 열고 닫는다.
const PANEL_BACKDROP =
  '<div data-panel-backdrop inert class="fixed inset-0 z-[5] bg-erp-nav/40 opacity-0 transition-opacity duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"></div>';

// 화면 틀. /design/full 과 같은 조합이다: 헤더 · 제목 줄 · 본문(남는 높이). 등록 패널은 바깥 relative 영역 오른쪽에 겹친다.
// 최소폭은 앱과 같은 1260(DESIGN.md Layout, 웨일ERP 2026-11-18 — 데모만 옛 1720 이 남아 좁은 창에서 오른쪽이 잘렸다, 2026-11-30)
export function erpFrame({ header, title, titleRight = "", titleSize, body, panels = "" }) {
  return `<div class="${ERP_THEME} min-h-[100dvh]"><div class="h-[100dvh] overflow-x-auto overflow-y-hidden bg-erp-thead-bg"><div class="relative flex h-full min-w-[1260px] flex-col overflow-x-clip">${header}${pageBar(title, titleRight, titleSize)}${body}${panels}${PANEL_BACKDROP}</div></div></div>`;
}

// 목록 화면 본문: 왼쪽 필터 + 오른쪽 목록 카드
export const listBody = (filter, content) =>
  `<div class="flex min-h-0 flex-1 gap-[12px] p-[24px]">${filter}<main class="flex min-h-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">${content}</main></div>`;

// 상세 화면 본문: 카드 하나, 넘치면 이 영역이 세로로 스크롤한다
export const detailBody = (content) =>
  `<div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-[24px]"><div class="flex flex-1 flex-col gap-[24px] rounded-[4px] border border-erp-panel-line bg-white p-[24px]">${content}</div></div>`;

// 카드 안 묶음 제목 줄(상세 화면의 "전자 계약서" 줄)
export const sectionHead = (title, right = "") =>
  `<div class="flex items-end gap-[6px]"><h2 class="flex-1 text-[18px] font-semibold text-erp-ink">${title}</h2>${right}</div>`;
