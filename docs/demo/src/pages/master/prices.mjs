// 가격 정보 관리 목록. 목업 docs/mockup/master/prices.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 탭 셋 — 일반 가격 리스트(이 화면) · 프로모션 가격 리스트(prices-promotion.mjs) · 가격 변경 이력(prices-history.mjs). 탭마다 필터가 달라 화면을 나눴다.
// 목록은 다른 목록과 같은 공통 틀(왼쪽 필터 · 총 N 건 · 표 · 쪽 이동)이다. 목업 위쪽 검색 조건 묶음 · 프로모션 상태 버튼 줄은 왼쪽 필터로 옮겼다.
// [등록]은 제목 줄 오른쪽 하나 — 프로모션 탭이면 프로모션 등록, 그 밖은 일반 등록으로 간다(2026-11-30 사용자 지정).
// 근거: PL-30 ~ 37. 적용 순서는 프로모션 → 일반 → 표준가격(PL-34), 프로모션은 기간 밖에 쓰이지 않는다(PL-35), 이력은 지우지 않는다(PL-37).
import * as ui from "../../ui.mjs";
import { erpHeader } from "../../site.mjs";
import { PRICE_LISTS, PRODUCT_LISTS, href, nil, priceHref, productHref, productListHref, promoBadge } from "../../master-parts.mjs";
import { DETAIL, listName, priceTabs } from "../../master-price-parts.mjs";

// 가격 변경 이력(PL-37) — 바꾼 칸 하나가 한 줄. [변경일시, 상품 코드, 가격 종류, 리스트, 칸, 이전, 바꾼 값, 바꾼 사람]
const HISTORY = [
  ["2026-11-17 14:20", "PD000001", "일반 가격 리스트", "역세권가", "적용 가격", 3200, 3300, "정하윤"],
  ["2026-11-17 14:20", "PD000001", "일반 가격 리스트", "역세권가", null, 3000, 3300, "정하윤"],
  ["2026-11-10 09:00", "PD000001", "일반 가격 리스트", "기본가", "적용 가격", null, 3200, "정하윤"],
  ["2026-11-03 11:05", "PD000006", "표준가격", "", "", 3000, 3200, "이도윤"],
  ["2026-10-28 15:12", "PD000001", "프로모션 가격 리스트", "11월 감사제", "적용 가격", null, 2500, "정하윤"],
  ["2026-10-28 15:12", "PD000002", "프로모션 가격 리스트", "11월 감사제", "KIOSK", null, 3000, "정하윤"],
  ["2026-10-20 16:05", "PD000002", "일반 가격 리스트", "역세권가", "적용 가격", 3500, 3800, "이도윤"],
  ["2026-10-20 16:05", "PD000004", "일반 가격 리스트", "역세권가", "적용 가격", null, 4500, "이도윤"],
  ["2026-07-25 09:40", "PD000001", "프로모션 가격 리스트", "8월 할인", "적용 가격", null, 2800, "정하윤"],
];
const PRODUCT_NAMES = { PD000001: "아메리카노", PD000002: "카페라떼", PD000004: "콜드브루", PD000006: "크루아상" };

const won = (n) => `${n.toLocaleString("ko-KR")}원`;
const listSelect = () => ui.select(["전체", ...PRODUCT_LISTS.map((l) => l[1])], { "aria-label": "상품 리스트" });

export const render = ({ A, R }, { tab = "general" } = {}) => {
  const general = PRICE_LISTS.filter((l) => l[1] === "general");
  const promos = PRICE_LISTS.filter((l) => l[1] === "promotion");
  const stores = (id) => DETAIL[id].stores.length;

  let filter, table, total;
  if (tab === "history") {
    // 필터 이름이 표 머리와 같으면 공통 거르기(erp.js)가 그 열로 거른다 — 상품명 · 가격 종류 · 리스트
    filter = ui.filterPanel(A, [
      ui.filterSection(
        "기간",
        `<div class="flex flex-col gap-[6px]">${ui.dateField(A, { label: "기간 시작", value: "2026-07-01" })}${ui.dateField(A, { label: "기간 끝", value: "2026-11-30" })}</div>`,
        { tight: true },
      ),
      ui.filterSection("상품명", ui.searchField(A, { placeholder: "상품명으로 찾기", label: "상품명" }), { tight: true }),
      ui.filterSection("가격 종류", ["표준가격", "일반 가격 리스트", "프로모션 가격 리스트"].map((s) => ui.checkbox(A, s, true)).join("")),
      ui.filterSection("리스트", ui.select(["전체", ...PRICE_LISTS.map((l) => l[2])], { "aria-label": "리스트" }), { tight: true, last: true }),
    ]);
    const cols = [
      { header: "변경일시", width: "w-[150px]" },
      { header: "상품", align: "left" },
      { header: "가격 종류", width: "w-[170px]" },
      { header: "리스트", width: "w-[150px]" },
      { header: "부가서비스", width: "w-[110px]" },
      { header: "이전 가격 → 바꾼 가격", width: "w-[220px]", align: "right" },
      { header: "바꾼 사람", width: "w-[100px]" },
    ];
    const rows = HISTORY.map(([at, code, kind, list, col, before, after, who]) => [
      at,
      ui.link(PRODUCT_NAMES[code], productHref(R, "act")),
      kind,
      list || nil,
      col || nil,
      `${before == null ? `<span class="text-erp-muted">(빈 칸)</span>` : `<span class="text-erp-label">${won(before)}</span>`} → <b class="font-semibold">${won(after)}</b>`,
      who,
    ]);
    table = ui.fillTable(cols, rows, "조건에 맞는 가격 변경 이력이 없습니다.");
    total = rows.length;
  } else if (tab === "promotion") {
    filter = ui.filterPanel(A, [
      ui.filterSection("리스트명", ui.searchField(A, { placeholder: "리스트명으로 찾기", label: "리스트명" }), { tight: true }),
      // 상태는 기간으로 센다 — 대기 · 진행 중 · 종료(PL-35)
      ui.filterSection("상태", ["대기", "진행 중", "종료"].map((s) => ui.checkbox(A, s, true)).join("")),
      ui.filterSection("상품 리스트", listSelect(), { tight: true, last: true }),
    ]);
    const cols = [
      { header: "순번", width: "w-[60px]" },
      { header: "상태", width: "w-[90px]" },
      { header: "리스트명", align: "left" },
      { header: "상품 리스트", width: "w-[160px]" },
      { header: "기간", width: "w-[220px]" },
      { header: "선택한 점포 수", width: "w-[110px]" },
      { header: "최종수정", width: "w-[200px]" },
    ];
    const rows = promos.map(([id, , name, list, period, status, mod], i) => [
      promos.length - i,
      promoBadge(status),
      ui.link(name, priceHref(R, id)),
      list === "std" ? listName(list) : ui.link(listName(list), productListHref(R, list)), // 표준 상품 리스트는 상품 리스트 목록에 없어 링크를 달지 않는다
      period,
      stores(id),
      mod,
    ]);
    table = ui.fillTable(cols, rows, "조건에 맞는 프로모션 가격 리스트가 없습니다.");
    total = rows.length;
  } else {
    filter = ui.filterPanel(A, [
      ui.filterSection("리스트명", ui.searchField(A, { placeholder: "리스트명으로 찾기", label: "리스트명" }), { tight: true }),
      ui.filterSection("상품 리스트", listSelect(), { tight: true, last: true }),
    ]);
    const cols = [
      { header: "순번", width: "w-[60px]" },
      { header: "리스트명", align: "left" },
      { header: "상품 리스트", width: "w-[180px]" },
      { header: "상품 수", width: "w-[100px]" },
      { header: "선택한 점포 수", width: "w-[110px]" },
      { header: "최종수정", width: "w-[200px]" },
    ];
    const rows = general.map(([id, , name, list, , , mod], i) => [
      general.length - i,
      ui.link(name, priceHref(R, id)),
      ui.link(listName(list), productListHref(R, list)),
      PRODUCT_LISTS.find((l) => l[0] === list)[3],
      stores(id),
      mod,
    ]);
    table = ui.fillTable(cols, rows, "조건에 맞는 일반 가격 리스트가 없습니다.");
    total = rows.length;
  }

  const body = ui.listBody(
    filter,
    priceTabs(R, tab) +
      ui.listToolbar(total, `<div class="w-[80px] shrink-0">${ui.select(["50", "100"], { "aria-label": "페이지당 건수" })}</div>`) +
      `<div class="flex flex-1 flex-col">${table}</div>` +
      `<div class="pt-[14px]">${ui.pagination(A, 1, 1)}</div>`,
  );

  return {
    title: { general: "가격 정보 관리", promotion: "가격 정보 관리 · 프로모션 가격 리스트", history: "가격 정보 관리 · 가격 변경 이력" }[tab],
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "가격 정보 관리",
      titleRight: ui.button("등록", { href: href(R, tab === "promotion" ? "prices-new-promotion.html" : "prices-new.html") }),
      body,
    }),
  };
};

export default (ctx) => render(ctx);
