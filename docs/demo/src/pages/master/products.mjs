// 상품 정보 관리 · 단위 상품 목록. 목업 docs/mockup/master/products.html(UI 보완안)의 「단위 상품」 탭 기본 상태를 BP 마스터로 본 것(2차, 앱 화면 없음).
// 목록은 다른 목록과 같은 공통 틀(왼쪽 필터 · 총 N 건 · 표 · 쪽 이동)이다. 목업 위쪽 검색 조건 묶음은 왼쪽 필터로 옮겼다(시설물 목록과 같다).
// 상품 분류 대신 표준 카테고리로 찾는다 — UI 보완 등록 화면이 카테고리를 고르기 때문이다(상품 분류 칸은 2026-12-16 사용자 결정으로 없앴다).
// render 의 sample: "base"(10건) · "unassigned"(카테고리 미배정만 — 카테고리 화면의 「외 N개 모두 보기」가 여기로 온다, products-unassigned.mjs).
// 미배정은 표준 카테고리를 등록했지만 그 분류가 삭제되었거나 미사용인 상품이다(2026-12-09 기초정보 회의, master-parts isUnassigned).
// 근거: PL-10 ~ PL-19, PL-13(새 상품은 비활성), PL-22(미배정 상품은 부가서비스에 안 보임). 정렬은 등록일 내림차순.
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { erpHeader } from "../../site.mjs";
import { CATEGORIES, PRODUCTS, activeBadge, categoriesText, href, isUnassigned, nameWithCode, productHref, productTabs, thumb, typeText, won } from "../../master-parts.mjs";

export const render = ({ A, R }, { sample = "base" } = {}) => {
  const unassignedOnly = sample === "unassigned";
  const list = unassignedOnly ? PRODUCTS.filter(isUnassigned) : PRODUCTS;

  // 필터 이름이 표 머리와 같으면 공통 거르기(erp.js)가 그 열로 거른다 — 상품명 · 상태 · 상품 유형 · 카테고리
  const filter = ui.filterPanel(A, [
    ui.filterSection("상품명", ui.searchField(A, { placeholder: "상품명 · 상품 코드로 찾기", label: "상품명" }), { tight: true }),
    ui.filterSection("카테고리", ui.select(["전체", ...CATEGORIES.map((c) => c[0])], { "aria-label": "카테고리" }), { tight: true }),
    ui.filterSection("상태", ["활성", "비활성"].map((s) => ui.checkbox(A, s, true)).join("")),
    ui.filterSection("상품 유형", ["단일 상품", "세트 상품"].map((s) => ui.checkbox(A, s, true)).join("")),
    // 카테고리 배정 — 미배정만 보기(카테고리 화면의 미배정 띠에서 넘어오면 켜진 채로 연다)
    ui.filterSection("카테고리 배정", ui.checkbox(A, "미배정만 보기(분류 삭제 · 미사용)", unassignedOnly, { "data-unassigned-only": true }), { last: true }),
  ]);

  const cols = [
    { header: "순번", width: "w-[60px]" },
    { header: "이미지", width: "w-[70px]" },
    { header: "상품명", align: "left" },
    { header: "상품 유형", width: "w-[110px]" },
    { header: "표준가격", width: "w-[120px]", align: "right" },
    { header: "상태", width: "w-[90px]" },
    { header: "카테고리", width: "w-[220px]" },
    { header: "상품 리스트 수", width: "w-[120px]" },
    { header: "등록일", width: "w-[120px]" },
  ];
  const rows = list.map(([code, name, type, price, on, , lists, date, sampleKey], i) => [
    list.length - i,
    thumb(),
    nameWithCode(name, code, productHref(R, sampleKey)),
    typeText(type),
    won(price),
    activeBadge(on),
    categoriesText(list[i]),
    lists,
    date,
  ]);
  const table = ui.fillTable(cols, rows, unassignedOnly ? "분류가 삭제되었거나 미사용인 단위 상품이 없습니다." : "조건에 맞는 단위 상품이 없습니다.");

  // 미배정만 보기 체크 — 카테고리 열이 「미배정」인 줄만 남긴다(공통 거르기는 체크 이름으로 열을 찾지 못해 따로 둔다)
  const UNASSIGNED_SCRIPT = `<script>
(() => {
  const box = document.querySelector("[data-unassigned-only]");
  const apply = () => {
    const rows = [...document.querySelectorAll("table[data-fill-empty] tbody tr:not([data-empty])")];
    rows.forEach((tr) => { if (box.checked && !tr.children[6].textContent.includes("미배정")) tr.dataset.unassignedOut = ""; else delete tr.dataset.unassignedOut; });
  };
  box.addEventListener("change", apply);
  apply();
})();
</script><style>[data-unassigned-out]{display:none!important}</style>`;

  const body = ui.listBody(
    filter,
    productTabs(R, "units") +
      ui.listToolbar(rows.length, `<div class="w-[80px] shrink-0">${ui.select(["50", "100"], { "aria-label": "페이지당 건수" })}</div>`) +
      `<div class="flex flex-1 flex-col">${table}</div>` +
      `<div class="pt-[14px]">${ui.pagination(A, 1, 1)}</div>`,
  );

  return {
    title: unassignedOnly ? "상품 정보 관리 · 카테고리 미배정" : "상품 정보 관리",
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "상품 정보 관리",
      // 등록은 제목 줄 오른쪽(다른 목록과 같다). 새 상품은 비활성으로 만들어진다(PL-13)
      titleRight: ui.button("등록", { href: href(R, "products-new.html") }),
      body: body + UNASSIGNED_SCRIPT,
    }),
  };
};

export default (ctx) => render(ctx);
