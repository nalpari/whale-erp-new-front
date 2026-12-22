// 상품 상세 · 상품 리스트 상세 데모가 같이 쓰는 부품. 목업 docs/mockup/master/products-detail.html · product-lists-detail.html(UI 보완안) 기준.
// 틀은 DESIGN.md 「상세 화면 틀」 — 이름 줄(이름 + 버튼) → 요약 띠 → 두 단(왼쪽 회색 제목 줄 상자, 오른쪽 둥근 확인 상자).
// 공용 값 · 부품은 master-parts.mjs 것을 쓰고, 여기에는 상세 두 화면에만 쓰는 것만 둔다.
import * as ui from "./ui.mjs";
import * as x from "./extra.mjs";
import { activeBadge } from "./master-parts.mjs";

// 값 사이 세로선(11px #d9d9d9 — DetailTable 값 구분선과 같은 값)
export const SEP = `<span aria-hidden="true" class="h-[11px] w-px shrink-0 bg-[#d9d9d9]"></span>`;
export const sub = (t) => `<span class="text-erp-label">${t}</span>`;

// 이름 줄 — 이름(20px 600) 아래 상태 스위치 · 코드 같은 줄, 오른쪽 실행 버튼(시설물 상세 머리와 같은 모양)
export const detailHead = (name, meta, actions) =>
  `<div class="flex items-center gap-[18px] py-[6px]"><div class="flex min-w-0 flex-1 flex-col gap-[8px]"><h2 class="truncate text-[20px] font-semibold text-erp-ink">${name}</h2><div class="flex min-h-[24px] items-center gap-[10px] text-[14px] font-medium text-erp-label">${meta.join(SEP)}</div></div><div class="flex shrink-0 items-center gap-[6px]">${actions}</div></div>`;

// 상태 스위치 + 배지. 스위치를 누르면 바로 바뀌지 않고 확인창(statusDialogs)을 연다 — STATUS_SCRIPT
export const statusControl = (label, on) =>
  `<span class="flex items-center gap-[8px]">${x
    .toggle("", on)
    .replace('role="switch"', `role="switch" aria-label="${label}" data-status-sw`)
    .replace('<label class="flex items-center gap-[8px]', '<label class="flex items-center gap-0')}<span data-status-on${on ? "" : " hidden"}>${activeBadge(true)}</span><span data-status-off${on ? " hidden" : ""}>${activeBadge(false)}</span></span>`;
export const statusDialogs = (onTitle, offTitle, offBody = "") =>
  x.dialog("status-on", onTitle, "", ui.button("취소", { variant: "off", "data-close": true }) + ui.button("활성으로 변경", { "data-close": true, "data-status-yes": "on" })) +
  x.dialog("status-off", offTitle, offBody,ui.button("취소", { variant: "off", "data-close": true }) + ui.button("비활성으로 변경", { "data-close": true, "data-status-yes": "off" }));
// 확인하면 스위치 · 배지 · 비활성 띠를 바꾼다. 스위치에 data-off-block="창 id" 가 있으면 끌 때 확인창 대신 그 창을 연다(상품 리스트 쓰는 점포). 한 번도 활성화하지 않은 상품을 활성으로 바꾸면 그때부터 삭제가 막힌다(PL-14 — [data-del-ok] 를 숨기고 [data-del-lock] 을 보인다)
export const STATUS_SCRIPT = `<script>
(() => {
  const sw = document.querySelector("[data-status-sw]");
  if (!sw) return;
  sw.addEventListener("click", (e) => {
    const want = sw.checked;
    e.preventDefault();
    // 끄기를 막는 창(data-off-block - 상품 리스트의 「쓰는 점포」 팝업, 2026-12-22 사용자 지정)이 있으면 확인창 대신 그 창을 연다
    const block = !want && sw.dataset.offBlock;
    document.getElementById(block || (want ? "status-on" : "status-off")).showModal();
  });
  document.addEventListener("click", (e) => {
    const y = e.target.closest("[data-status-yes]");
    if (!y) return;
    const on = y.dataset.statusYes === "on";
    sw.checked = on;
    document.querySelectorAll("[data-status-on]").forEach((el) => (el.hidden = !on));
    document.querySelectorAll("[data-status-off], [data-off-band]").forEach((el) => (el.hidden = on));
    if (on) {
      document.querySelectorAll("[data-del-ok]").forEach((el) => (el.hidden = true));
      document.querySelectorAll("[data-del-lock]").forEach((el) => (el.hidden = false));
    }
    window.erpToast?.(on ? "활성으로 변경되었습니다." : "비활성으로 변경되었습니다.");
  });
})();
</script>`;

// 회색 제목 줄(42px · 15px 600) 상자 — DetailTable 제목 줄과 같은 모양. right 는 제목 줄 오른쪽 끝(건수 · 링크 · 버튼), flush 면 몸통 여백 없이 표를 바로 붙인다
export const box = (title, right, body, { id = "", flush = false } = {}) =>
  `<section${id ? ` id="${id}"` : ""} class="min-w-0 scroll-mt-[24px]"><div class="flex h-[42px] items-center gap-[8px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]"><h3 class="flex min-w-0 flex-1 items-center text-[15px] font-semibold text-erp-ink">${title}</h3>${right}</div><div class="${flush ? "" : "flex flex-col gap-[18px] rounded-b-[2px] border-x border-b border-erp-thead-line bg-white p-[16px]"}">${body}</div></section>`;
// 제목 옆 건수(회색 14px 500)
export const count = (n) => `<span class="ml-[6px] text-[14px] font-medium text-erp-label">${n}</span>`;

// 제목 줄 아래 붙이는 표 — 회색 머리가 두 겹이면 무거워 열 이름 줄은 흰 바탕 · 600 먹색(DataTable headVariant="plain"), 위 선은 제목 줄 선이 대신한다
export const plainTable = (cols, rows, empty) =>
  ui
    .dataTable(cols, rows, empty)
    .replace('class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg"', 'class="h-[42px] border-b border-erp-thead-line bg-white"')
    .replaceAll('class="px-[10px] font-medium text-erp-thead-text"', 'class="px-[10px] font-semibold text-erp-ink"');

// 이름 · 값 두 칸 표(기본 정보). pairs: [label, value, full?] — full 은 한 줄을 다 쓴다(상품소개 · 다국어 이름)
export const kvGrid = (title, pairs, id = "") =>
  `<section${id ? ` id="${id}"` : ""} class="min-w-0 scroll-mt-[24px]"><h3 class="flex h-[42px] items-center rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px] text-[15px] font-semibold text-erp-ink">${title}</h3><dl class="grid grid-cols-2 border-l border-erp-thead-line">${pairs
    .map(
      ([label, value, full]) =>
        `<div class="flex min-h-[46px] border-r border-b border-erp-thead-line bg-white${full ? " col-span-2" : ""}"><dt class="flex w-[110px] shrink-0 items-center truncate p-[12px] text-[14px] font-medium text-erp-label">${label}</dt><dd class="flex min-w-0 flex-1 items-center gap-[10px] p-[12px] text-[14px] leading-[1.6] break-keep text-erp-ink">${value}</dd></div>`,
    )
    .join("")}</dl></section>`;

// 제목 줄 · 확인 상자 머리의 작은 이동 버튼 — 26px outline(표 줄 버튼 RowButton 과 같은 모양)을 링크로
export const rowLink = (label, href) =>
  `<a href="${href}" class="inline-flex h-[26px] shrink-0 items-center justify-center rounded-[2px] border border-erp-brand bg-white px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle">${label}</a>`;

// 확인 상자 안 줄들(RoundRows 와 같은 모양 — 이름 90px 회색 500). rows: [label, value][]
export const roundRows = (rows) =>
  `<dl class="flex flex-col">${rows
    .map(
      ([label, value], i) =>
        `<div class="flex items-center gap-[12px] py-[12px] text-[14px] ${i ? "border-t border-erp-divider" : "pt-0"} last:pb-0"><dt class="w-[90px] shrink-0 font-medium text-erp-label">${label}</dt><dd class="flex min-w-0 flex-1 flex-wrap items-center gap-[6px] text-erp-ink">${value}</dd></div>`,
    )
    .join("")}</dl>`;
// 확인 상자 안 칩 묶음(상품 리스트 · 적용 점포)
export const chips = (items) => `<div class="flex flex-wrap gap-[6px]">${items.join("")}</div>`;
export const chip = (html) =>
  `<span class="inline-flex h-[30px] items-center gap-[6px] rounded-[2px] border border-erp-field-line bg-white px-[10px] text-[14px] text-erp-ink">${html}</span>`;
export const empty = (t) => `<p class="text-[14px] text-erp-muted">${t}</p>`;
