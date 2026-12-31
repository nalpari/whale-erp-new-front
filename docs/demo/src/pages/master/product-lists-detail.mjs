// 상품 정보 관리 · 상품 리스트 상세. 목업 docs/mockup/master/product-lists-detail.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 틀은 DESIGN.md 「상세 화면 틀」 — 이름 줄(이름 · 상태 스위치 · 최종수정 + [복사] [삭제] [목록]) → 요약 띠 → 두 단.
// 적용 점포는 오른쪽 가격 리스트 아래다(2026-12-22 사용자 지정 - 전엔 담은 상품 아래).
// 왼쪽은 담은 상품(찾기 칸에서 바로 추가 · [전체검색] 팝업에서 체크해 일괄 추가 · 줄마다 [빼기] · 미배정만 보기)과 적용 점포, 오른쪽은 카테고리 리스트 · 가격 리스트 확인 상자.
// 담은 상품은 보는 영역을 10줄 높이로 고정하고 쪽 이동(10개씩)과 담은 상품 안 찾기를 둔다 - 상품이 수천 개여도 화면이 늘어나지 않게(2026-12-22 사용자 지정).
// render 의 sample: base(여름 메뉴 — 카테고리 리스트 있음) · nocat(가을 메뉴(준비) — 카테고리 리스트 · 가격 리스트 · 점포 없음, product-lists-detail-nocat.mjs)
//   · none(여름 메뉴를 미배정만 보기로 연 것 — 카테고리 화면 「모두 보기」가 여기로 온다, product-lists-detail-none.mjs)
//   · many(통합 메뉴 — 담은 상품 64개로 쪽 이동을 보는 견본, product-lists-detail-many.mjs).
// open: copy(여름 메뉴의 [복사]를 눌러 복사 창이 열린 상태, product-lists-detail-copy.mjs)
//   · inuse-del(여름 메뉴의 [삭제]를 눌러 「쓰는 점포」 팝업이 열린 상태, product-lists-detail-inuse.mjs)
//   · inuse-remove(여름 메뉴에서 을지로점을 빼고 적용 점포 [저장]을 눌러 「적용 점포 빼기 불가」 팝업이 열린 상태, product-lists-detail-remove.mjs).
// 2026-12-24: 적용 점포에서 이 리스트로 판매 중인 점포(selling - 기본 상품 리스트이거나 적용 기간이 끝나지 않은 점포)를 빼고 [저장]하면 api 409 처럼 저장하지 않고
//   「적용 점포 빼기 불가」 팝업을 띄우며 막힌 점포를 다시 체크한다(앱 product-list-detail-view.tsx StoreBox 와 같다).
// 근거: PL-16 ~ 18(담은 상품 넣기 · 빼기) · PL-19(점포에 매핑된 리스트는 삭제 불가, 쟁점 8) · PL-25(카테고리 리스트는 상품 리스트와 1:1) · PL-3 · PL-17(폐점 점포는 조회만).
// 2026-12-22 사용자 지정: 쓰는 점포(적용 점포 중 폐점이 아닌 점포)가 있으면 활성 → 비활성 · [삭제]를 확인창 대신 「쓰는 점포」 팝업으로 막는다(master-parts inUseDialog).
//   [삭제]는 늘 누를 수 있고(막힌 버튼 없음), 폐점 점포만 적용된 리스트는 삭제할 수 있다. 켜기는 막지 않는다.
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import * as c from "../../config-parts.mjs";
import { erpHeader } from "../../site.mjs";
import { req } from "../../biz-form.mjs";
import { noticeBand } from "../../store-parts.mjs";
import { PRICE_LISTS, PRODUCTS, activeBadge, err, hint, href, inUseDialog, nameWithCode, nil, priceHref, productHref, promoBadge, roundBox, summaryStrip, tag, unassignedBadge, won } from "../../master-parts.mjs";
import * as m from "../../master-product-parts.mjs";

// 일괄 추가 · 쪽 이동을 보려고 이 화면에서만 단위 상품을 더 둔다(공용 PRODUCTS 10개 + 아래 84개). 줄 모양은 PRODUCTS 와 같다
const DRINKS = ["에스프레소", "카페모카", "카라멜 마키아토", "플랫화이트", "아인슈페너", "돌체라떼", "토피넛 라떼", "말차라떼", "고구마라떼", "초코라떼", "얼그레이 밀크티", "자몽 에이드", "레몬 에이드", "청포도 에이드", "복숭아 아이스티", "유자차", "캐모마일 티", "페퍼민트 티", "딸기 스무디", "망고 스무디", "요거트 스무디", "바닐라 쉐이크", "콜드브루 라떼", "디카페인 아메리카노", "오트 라떼", "헤이즐넛 라떼"];
const BAKERY = ["소금빵", "버터 크루아상", "통단팥빵", "글레이즈드 도넛", "뉴욕 치즈케이크", "초코 브라우니", "블루베리 머핀", "스콘", "에그 타르트", "마들렌", "휘낭시에", "바게트 샌드위치", "햄치즈 샌드위치", "클럽 샌드위치", "베이글", "크림치즈 베이글", "티라미수", "당근 케이크", "레드벨벳 케이크", "마카롱 3구", "초코칩 쿠키", "시나몬 롤", "프레첼", "치아바타"];
const SETS = ["모닝 세트(아메리카노 + 베이글)", "브런치 세트(라떼 + 샌드위치)", "디저트 세트(아메리카노 + 케이크)", "커플 세트(음료 2 + 케이크)", "픽업 세트(아메리카노 4잔)", "베이커리 박스 6구", "오후의 티 세트", "패밀리 세트"];
const EXTRA = [
  ...DRINKS.flatMap((n, i) => [[n + "(R)", "SINGLE", 3800 + (i % 6) * 300, i % 4 ? "커피 › 에스프레소" : "논커피 › 라떼"], [n + "(L)", "SINGLE", 4300 + (i % 6) * 300, i % 4 ? "커피 › 에스프레소" : "논커피 › 라떼"]]),
  ...BAKERY.map((n, i) => [n, "SINGLE", 2800 + (i % 8) * 400, "베이커리"]),
  ...SETS.map((n, i) => [n, "SET", 8900 + i * 1000, ""]),
].map(([name, type, price, cat], i) => [`PD${String(101 + i).padStart(6, "0")}`, name, type, price, i % 9 !== 8, cat, 0, "2026-12-01", type === "SET" ? "set" : "act"]);
const CATALOG = [...PRODUCTS, ...EXTRA];
const PAGE = 10;
// 느낌표 안내(GuideNote) - 회청 동그라미 + 먹색 13px 500(앱 GuideNote)
const guide = (t) => `<p class="flex items-center gap-[6px] text-[13px] font-medium text-erp-ink"><svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" class="shrink-0"><circle cx="10" cy="10" r="10" fill="var(--color-erp-brand)"/><rect x="9.1" y="4.8" width="1.8" height="6.6" rx="0.9" fill="#fff"/><circle cx="10" cy="14.4" r="1.1" fill="#fff"/></svg><span>${t}</span></p>`;

// 담은 상품: [상품 코드, 이 리스트의 카테고리 리스트에서 배정된 카테고리(비면 미배정)]
// 가격 리스트: [가격 리스트 id, 선택한 점포]
// inUse: 쓰는 점포(적용 점포 중 폐점이 아닌 점포) - 있으면 비활성 전환 · 삭제를 막는다(2026-12-22 사용자 지정)
const SAMPLES = {
  base: {
    key: "summer", name: "여름 메뉴", on: true, updated: "2026-11-12 16:08 · 정하윤", catList: "여름 카테고리",
    items: [["PD000001", "아이스 커피 › 아메리카노"], ["PD000002", "라떼 › 카페라떼"], ["PD000004", "아이스 커피 › 콜드브루"], ["PD000005", ""], ["PD000003", ""]],
    prices: [["yeok", "을지로점 · 연남점 · 해운대점"], ["sangkwon", ""], ["yearend", ""], ["aug", ""]],
    picked: [["모리커피 을지로점", "ST000005", "가맹점포"], ["모리커피 연남점", "ST000006", "가맹점포"], ["모리커피 청담점", "ST000007", "가맹점포"]],
    closed: "모리커피 해운대점", stores: 4, inUse: ["모리커피 을지로점", "모리커피 연남점", "모리커피 청담점"],
    selling: [["모리커피 을지로점", "ST000005"]],
  },
  nocat: {
    key: "fall", name: "가을 메뉴(준비)", on: false, updated: "2026-11-17 16:20 · 정하윤", catList: "",
    items: [["PD000001", ""], ["PD000002", ""], ["PD000010", ""]],
    prices: [], picked: [], closed: "", stores: 0, inUse: [], selling: [],
  },
  // 통합 메뉴 — 담은 상품 64개(7개마다 하나는 카테고리 미배정)
  many: {
    key: "all", name: "통합 메뉴", on: true, updated: "2026-12-22 10:12 · 정하윤", catList: "통합 카테고리",
    items: EXTRA.slice(0, 64).map((p, i) => [p[0], i % 7 === 6 ? "" : p[5] || "세트 메뉴"]),
    prices: [["gibon", ""], ["win", ""]],
    picked: [["모리커피 서초점", "ST000001", "직영점포"], ["모리커피 성수점", "ST000002", "직영점포"]],
    closed: "", stores: 2, inUse: ["모리커피 서초점", "모리커피 성수점"], selling: [],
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

export const render = ({ A, R }, { sample = "base", open = "" } = {}) => {
  const onlyNone = sample === "none";
  const d = SAMPLES[onlyNone ? "base" : sample];
  const deleteId = x.dialogId();
  const has = new Map(d.items);
  const miss = d.catList ? d.items.filter(([, cat]) => !cat).length : 0;

  // ── 이름 줄 — 쓰는 점포가 있으면 [삭제]는 확인창 대신 「쓰는 점포」 팝업을 연다(PL-19, 2026-12-22 사용자 지정) ──
  const inUse = d.inUse.length > 0;
  const del = x.dialogTrigger("삭제", inUse ? "pl-inuse-del" : deleteId, "soft");
  // 끄기도 쓰는 점포가 있으면 팝업 - STATUS_SCRIPT 가 data-off-block 의 창을 연다
  const sw = m.statusControl("상품 리스트 상태", d.on).replace("data-status-sw", inUse ? 'data-status-sw data-off-block="pl-inuse-off"' : "data-status-sw");
  // [복사] - 등록 권한이 있을 때만(새 리스트를 만드는 일이라 수정 권한과 다르다, 2026-12-31 api 요청). 앱 list-copy-dialog.tsx
  const copyBtn = x.dialogTrigger("복사", "pl-copy", "soft");
  const head = m.detailHead(d.name, [sw, `<span>최종수정 <span class="text-erp-ink">${d.updated}</span></span>`], copyBtn + del + ui.button("목록", { href: href(R, "product-lists.html") }));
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
  const order = [...d.items.map(([code]) => CATALOG.find((p) => p[0] === code)), ...CATALOG.filter((p) => !has.has(p[0]))];
  const rows = order
    .map(([code, name, , price, on, , , , s]) => {
      const inList = has.has(code);
      const cat = has.get(code) || "";
      const unassigned = d.catList && !cat;
      const cells = [nameWithCode(name, code, productHref(R, s)), d.catList ? (cat || unassignedBadge()) : nil, won(price), activeBadge(on), ui.rowButton("빼기", { "data-rm": code, "data-name": name })];
      return ui
        .tableRow(cols, cells)
        .replace("<tr ", `<tr data-item="${code}" data-name="${name}"${inList ? " data-in" : ""}${unassigned ? " data-unassigned" : ""} hidden `);
    })
    .join("");
  const visible = d.items.filter(([, cat]) => !onlyNone || (d.catList && !cat)).length;
  // 보는 영역은 열 이름 줄 42 + 10줄(46 × 10)로 고정한다 - 줄이 적은 쪽도 틀 높이가 같다(DESIGN.md 「줄이 있어도 표 틀이 … 채운다」)
  const table = `<div class="h-[503px] overflow-hidden border border-erp-thead-line">${m
    .plainTable(cols, [], "")
    .replace("border-x border-erp-thead-line ", "")
    .replace(/<tbody class="text-erp-ink">[\s\S]*<\/tbody>/, `<tbody class="text-erp-ink" data-items>${rows}<tr data-items-empty${visible ? " hidden" : ""} class="h-[92px] border-b border-erp-thead-line"><td colspan="5" class="text-center text-erp-muted">${d.items.length ? "조건에 맞는 상품이 없습니다." : "담은 상품이 없습니다."}</td></tr></tbody>`)}</div>`;
  // 쪽 이동 - 공통 모양을 쓰되 이름을 바꿔 erp.js 의 번호 강조(nav[aria-label="페이지"])가 붙지 않게 한다. 번호는 스크립트가 다시 그린다
  const pager = (label) => ui.pagination(A, 1, 1).replace('aria-label="페이지"', `aria-label="${label}" data-pager`);
  // 미배정만 보기 — 카테고리 리스트가 있을 때만(없으면 모두 미배정이라 가를 것이 없다)
  const segBtn = (label, v, on) =>
    `<button type="button" data-only="${v}" aria-pressed="${on}" class="h-[26px] px-[10px] text-[13px] font-medium text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink">${label}</button>`;
  const seg = d.catList
    ? `<div role="group" aria-label="보기" class="flex divide-x divide-erp-button-line overflow-hidden rounded-[2px] border border-erp-button-line bg-white">${segBtn("전체", "", !onlyNone)}${segBtn("미배정만", "none", onlyNone)}</div>`
    : "";
  // 상품 넣기 — 찾기 칸에서 바로 고른다. 이미 담은 상품은 흐리게 보이고 고를 수 없다.
  // 칸을 label 로 감싼다 — erp.js 목록 거르기가 이 영역을 폼으로 보고 적용 점포 찾기 칸으로 담은 상품 표를 거르지 않게
  const finder = `<div class="relative min-w-0 flex-1" data-add-ac><label class="block">${ui.textField({ role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": "add-ac-list", "aria-label": "상품 넣기", placeholder: "상품명 또는 상품 코드로 넣기", autocomplete: "off" })}</label><div id="add-ac-list" role="listbox" aria-label="넣을 수 있는 단위 상품" hidden class="absolute top-[calc(100%+4px)] right-0 left-0 z-20 max-h-[288px] overflow-y-auto overscroll-contain rounded-[2px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]"></div></div>`;
  // 추가 줄 - 찾기 칸(바로 추가) · [전체검색](일괄 추가 팝업). 아래 줄은 담은 상품 안 찾기 · 건수
  const addRow = `<div class="flex items-center gap-[6px]"><div class="flex w-[480px] max-w-full min-w-0 gap-[6px]">${finder}${x.dialogTrigger("전체검색", "pl-bulk", "soft")}</div></div>`;
  const findRow = `<div class="flex items-center justify-between gap-[12px] border-t border-erp-divider pt-[18px]"><label class="block w-[300px]">${ui.searchField(A, { placeholder: "상품명 또는 상품 코드로 찾기", label: "담은 상품 찾기" }).replace('type="search"', 'type="search" data-items-q')}</label><span class="text-[14px] text-erp-label" data-items-count></span></div>`;
  const items = m.box(
    `담은 상품${m.count(`<span data-n-items>${d.items.length}</span>`)}`,
    seg,
    `${addRow}${findRow}<div class="flex flex-col gap-[14px]">${table}${pager("담은 상품 페이지")}</div>`,
    { id: "l-items" },
  );

  // ── 일괄 추가 팝업 - 단위 상품 전체를 찾아 체크해 한 번에 추가한다. 한 쪽 건수는 다른 목록처럼 50 · 100(처음 50)이고, 보는 영역은 10줄 높이 그대로 두고 그 안에서 스크롤한다(열 이름 줄 고정, 2026-12-22 사용자 지정). 이미 담은 상품은 「추가됨」으로 막는다. 쪽을 넘기거나 다시 찾아도 체크는 유지한다 ──
  const bulkCols = [
    { header: `<span class="inline-flex align-middle">${ui.checkbox(A, "", false, { "data-bulk-page": "", "aria-label": "이 쪽 상품 모두 선택" })}</span>`, width: "w-[52px]" },
    { header: "상품", align: "left" },
    { header: "유형", width: "w-[80px]" },
    { header: "표준가격", width: "w-[110px]", align: "right" },
    { header: "상태", width: "w-[80px]" },
  ];
  const bulkRows = CATALOG.map(([code, name, type, price, on]) => {
    const inList = has.has(code);
    return ui
      .tableRow(bulkCols, [
        `<span class="inline-flex align-middle">${ui.checkbox(A, "", false, { "data-bulk-check": code, "aria-label": `${name} 선택`, ...(inList && { disabled: true }) })}</span>`,
        `<span class="flex min-w-0 items-center gap-[8px]">${nameWithCode(name, code)}<span data-bulk-added class="shrink-0"${inList ? "" : " hidden"}>${tag("추가됨")}</span></span>`,
        type === "SET" ? "세트" : "단일",
        won(price),
        activeBadge(on),
      ])
      .replace("<tr ", `<tr data-bulk-row="${code}" data-type="${type}" data-search="${name} ${code}" hidden `);
  }).join("");
  const bulkTable = `<div class="h-[503px] overflow-y-auto overscroll-contain border border-erp-thead-line [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1]" data-bulk-scroll>${ui
    .dataTable(bulkCols, [], "")
    .replace("border-x border-erp-thead-line ", "")
    .replace(/<tbody class="text-erp-ink">[\s\S]*<\/tbody>/, `<tbody class="text-erp-ink" data-bulk-rows>${bulkRows}<tr data-bulk-empty hidden class="h-[92px] border-b border-erp-thead-line"><td colspan="5" class="text-center text-erp-muted">조건에 맞는 상품이 없습니다.</td></tr></tbody>`)}</div>`;
  const bulkTools = `<div class="flex items-center gap-[6px]"><label class="block w-[300px]">${ui.searchField(A, { placeholder: "상품명 또는 상품 코드로 찾기", label: "추가할 상품 찾기" }).replace('type="search"', 'type="search" data-bulk-q')}</label><label class="block w-[140px]">${ui.select(["전체 유형", "단일", "세트"], { "aria-label": "상품 유형", "data-bulk-type": "" })}</label><span class="ml-[6px]">${ui.checkbox(A, "추가하지 않은 상품만", true, { "data-bulk-new": "" })}</span><span class="ml-auto text-[14px] text-erp-label" data-bulk-total></span><div class="w-[80px] shrink-0">${ui.select(["50", "100"], { "aria-label": "페이지당 건수", "data-bulk-size": "" })}</div></div>`;
  const bulkDialog = `<dialog id="pl-bulk" aria-labelledby="pl-bulk-t" class="m-auto w-[860px] max-w-[calc(100vw-32px)] rounded-[2px] border border-[#ebebeb] bg-white p-[23px] font-erp tracking-[-0.025em] text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] backdrop:bg-erp-nav/40"><h2 id="pl-bulk-t" class="text-[18px] font-semibold">상품 일괄 검색</h2><div class="mt-[12px] flex flex-col gap-[12px] text-[14px]">${bulkTools}${bulkTable}${pager("상품 일괄 검색 페이지")}</div><div class="mt-[24px] flex items-center gap-[6px]"><span class="text-[14px] text-erp-label">선택한 상품 <b class="font-semibold text-erp-ink" data-bulk-n>0</b>개</span><button type="button" data-bulk-clear class="ml-[4px] text-[13px] text-erp-link underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40" disabled>선택 해제</button><span class="ml-auto"></span>${ui.button("취소", { variant: "off", "data-close": true })}${ui.button("추가", { "data-bulk-add": true, disabled: true }).replace('class="', 'class="disabled:pointer-events-none disabled:opacity-40 ')}</div></dialog>`;

  // ── 왼쪽: 적용 점포 — 폐점 점포는 이미 적용된 것만 조회로 남는다 ──
  const stores = m.box(
    `적용 점포${m.count(`${d.stores}개점`)}`,
    ui.rowButton("저장", { variant: "primary", "data-store-save": true }),
    c.storePicker(A, { label: "적용할 점포 찾기", clearLabel: "전체 제거", bulk: STORE_POOL, picked: d.picked }) +
      // 판매 중인 점포 빼기 막기(2026-12-24, api 409 LIST_IN_USE_BY_STORES - 목업과 같은 문구)
      hint("이 리스트로 판매 중인 점포(기본 상품 리스트이거나 적용 기간이 끝나지 않은 점포)는 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.") +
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
    const meta = [period, picked && `선택한 점포 ${picked}`].filter(Boolean).join(" · ");
    return `<li class="flex flex-col gap-[4px] border-t border-erp-divider py-[12px] first:border-t-0 first:pt-0 last:pb-0${ended ? " opacity-60" : ""}"><div class="flex items-center gap-[8px] text-[14px]">${tag(kind === "general" ? "일반" : "프로모션")}<span class="min-w-0 flex-1 truncate">${ui.link(name, priceHref(R, id))}</span>${kind === "general" ? ui.badge("on", "사용") : promoBadge(state)}</div>${meta ? `<p class="text-[13px] text-erp-label">${meta}</p>` : ""}</li>`;
  };
  const prices = roundBox(
    `가격 리스트${m.count(d.prices.length)}`,
    d.prices.length ? `<ul class="flex flex-col">${d.prices.map(priceLine).join("")}</ul>` : m.empty("묶인 가격 리스트가 없습니다."),
    m.rowLink("가격 리스트 등록", href(R, "prices-new.html")),
  );

  // ── 복사 창 - 리스트명(기본 「원래 이름 복사본」, 50자) · 적용 점포도 함께 복사(처음엔 해제). 폐점 점포는 복사되지 않고, 폐점하지 않은 적용 점포가 없으면 체크 상자를 막는다.
  //    카테고리 리스트 · 가격 리스트 · 판매 일정은 복사되지 않고 새 리스트는 늘 비활성이다(api POST /products/lists/:id/copies, 2026-12-31) ──
  const openStores = d.picked.length;
  // 기본 이름은 「원본 복사본」을 50자에 맞춰 원본 쪽을 자른다(앱 productListCopyName)
  const copyHead = d.name.slice(0, 46);
  const copyName = `${(/[\uD800-\uDBFF]$/.test(copyHead) ? copyHead.slice(0, -1) : copyHead).trimEnd()} 복사본`;
  const storeNote = !openStores ? guide(d.closed ? "적용 점포가 모두 폐점 점포라 복사할 점포가 없습니다." : "복사할 적용 점포가 없습니다.") : d.closed ? guide("폐점한 점포 1곳은 복사되지 않습니다.") : "";
  const copyDialog = x.dialog(
    "pl-copy",
    "상품 리스트 복사",
    `<div class="flex flex-col gap-[18px]"><p class="break-keep break-words">${d.items.length ? `「${d.name}」에 포함한 상품 ${d.items.length}개를 같은 순서로 복사해 새 상품 리스트를 만듭니다.` : `「${d.name}」에 포함한 상품이 없어 빈 상품 리스트를 만듭니다.`}</p>` +
      `<div class="flex flex-col gap-[8px]"><div class="flex items-center text-[14px] font-medium text-erp-label"><label for="pl-copy-name">${req("리스트명")}</label><span class="ml-auto text-[13px] font-normal text-erp-muted" data-pl-copy-len>${copyName.length} / 50</span></div>${ui.textField({ id: "pl-copy-name", maxlength: 50, value: copyName, placeholder: "예: 겨울 메뉴", autocomplete: "off" })}<div data-pl-copy-err hidden></div></div>` +
      `<div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">적용 점포</p>${openStores ? ui.checkbox(A, `적용 점포도 함께 복사 (${openStores}곳)`) : `<div class="w-fit cursor-not-allowed opacity-40 [&_label]:pointer-events-none">${ui.checkbox(A, "적용 점포도 함께 복사", false, { disabled: true })}</div>`}${storeNote}</div>` +
      `<div class="flex flex-col gap-[8px]">${guide("카테고리 리스트 · 가격 리스트와 점포 상품 관리의 판매 일정은 복사되지 않습니다.")}${guide("복사한 리스트는 비활성 상태로 등록됩니다.")}</div></div>`,
    ui.button("취소", { variant: "off", "data-close": true }) + ui.button("복사", { "data-pl-copy-yes": true }),
    "w-[460px]",
  );

  // ── 확인창 ──
  const removeDialog = x.dialog(
    "rm-item",
    `<span data-rm-name></span>을(를) 리스트에서 빼시겠습니까?`,
    "이 리스트의 가격 리스트와 카테고리 배정에서도 빠집니다.",
    ui.button("취소", { variant: "off", "data-close": true }) + ui.button("빼기", { "data-close": true, "data-rm-yes": true }),
  );
  const deleteDialog = inUse
    ? inUseDialog("pl-inuse-del", "product", "delete", d.inUse) + inUseDialog("pl-inuse-off", "product", "off", d.inUse)
    : x.dialog(
        deleteId,
        `「${d.name}」를 삭제하시겠습니까?`,
        c.warnBand("삭제하면 복구할 수 없습니다. 담은 상품은 지워지지 않습니다."),
        ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { href: href(R, "product-lists.html") }),
      );
  // 적용 점포 빼기 막기 - 판매 중인 점포가 있을 때만 팝업을 둔다
  const removeBlock = d.selling.length ? inUseDialog("pl-inuse-remove", "product", "remove", d.selling.map(([n]) => n)) : "";
  // [복사] - 입력한 이름(앞뒤 공백 제거)으로 알리고 닫는다. 비우면 칸 아래 오류를 표시하고 막는다(앱과 같다)
  const copyScript = `<script>(() => {
    const dlg = document.getElementById("pl-copy"), inp = document.getElementById("pl-copy-name");
    const errBox = dlg.querySelector("[data-pl-copy-err]"), len = dlg.querySelector("[data-pl-copy-len]");
    inp.addEventListener("input", () => { len.textContent = inp.value.length + " / 50"; errBox.hidden = true; });
    dlg.querySelector("[data-pl-copy-yes]").addEventListener("click", () => {
      const nm = inp.value.trim();
      if (!nm) { errBox.hidden = false; errBox.innerHTML = ${JSON.stringify(err("리스트명을 입력해 주세요."))}; return inp.focus(); }
      dlg.close(); window.erpToast("「" + nm + "」 상품 리스트를 복사했습니다.");
    });
  })();</script>`;
  // 견본 상태 - 처음부터 「쓰는 점포」 · 「적용 점포 빼기 불가」 팝업을 연다
  const openScript =
    open === "copy"
      ? `<script>document.getElementById("pl-copy").showModal();</script>`
      : open === "inuse-del" && inUse
      ? `<script>document.getElementById("pl-inuse-del").showModal();</script>`
      : open === "inuse-remove" && removeBlock
        ? `<script>document.getElementById("pl-inuse-remove").showModal();</script>`
        : "";
  const status = m.statusDialogs("상품 리스트를 활성으로 바꾸시겠습니까?", "상품 리스트를 비활성으로 바꾸시겠습니까?", "비활성 상품 리스트의 상품은 부가서비스에 보이지 않습니다.");

  const body = ui.detailBody(
    `<div class="flex flex-col gap-[12px]">${head}${offBand}${strip}</div><div class="grid grid-cols-[7fr_5fr] items-start gap-[24px]"><div class="flex min-w-0 flex-col gap-[24px]">${items}</div><div class="flex min-w-0 flex-col gap-[24px]">${category}${prices}${stores}</div></div>` +
      removeDialog +
      copyDialog +
      bulkDialog +
      deleteDialog +
      removeBlock +
      status +
      openScript + copyScript,
  );
  const ALL = CATALOG.map(([code, name, , price]) => [code, name, price]);
  const TITLES = { base: "상품 리스트 상세", nocat: "상품 리스트 상세 · 카테고리 리스트 없음", none: "상품 리스트 상세 · 미배정만", many: "상품 리스트 상세 · 상품 많음" };
  return {
    title: TITLES[sample] + (open === "copy" ? " · 복사" : open === "inuse-del" ? " · 삭제 불가(쓰는 점포)" : open === "inuse-remove" ? " · 적용 점포 빼기 불가" : ""),
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "상품 정보 관리",
      body: body + m.STATUS_SCRIPT + `<script>window.PL_ALL = ${JSON.stringify(ALL)}; window.PL_PAGE = ${PAGE}; window.PL_SELLING = ${JSON.stringify(d.selling.map(([, c]) => c))};</script>` + ITEMS_SCRIPT + STORES_SCRIPT,
    }),
  };
};

// 담은 상품 — 넣기(찾기 칸 · ↑↓ · Enter · [전체검색] 팝업) · 빼기(확인창) · 전체/미배정만 · 담은 상품 찾기 · 쪽 이동(10개씩). 줄 수 · 요약 띠 숫자를 함께 고친다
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
  const qInput = document.querySelector("[data-items-q]");
  const countEl = document.querySelector("[data-items-count]");
  const PAGE = window.PL_PAGE;
  let page = 1;
  const rowOf = (code) => tbody.querySelector('[data-item="' + code + '"]');
  const inRows = () => [...tbody.querySelectorAll("[data-item][data-in]")];
  // 쪽 이동 - 번호는 지금 쪽 둘레 10개까지(공통 Pagination 과 같다). 한 쪽뿐이어도 1을 보인다
  const ON = "bg-erp-subtle font-semibold text-erp-ink", OFF = "bg-white text-erp-muted hover:border-erp-brand hover:text-erp-ink";
  const NUM = "size-[38px] rounded-[2px] border border-erp-subtle transition-[background-color,border-color,color] duration-150 ease-out ";
  window.plPager = (nav, cur, last, go) => {
    const start = Math.max(1, Math.min(cur - 5, last - 9));
    const nums = Array.from({ length: Math.min(10, last) }, (_, i) => start + i);
    nav.querySelector("ol").innerHTML = nums.map((n) => '<li><button type="button" data-n="' + n + '"' + (n === cur ? ' aria-current="page"' : "") + ' class="' + NUM + (n === cur ? ON : OFF) + '">' + n + "</button></li>").join("");
    nav.firstElementChild.disabled = cur <= 1;
    nav.lastElementChild.disabled = cur >= last;
    nav.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      go(b.dataset.n ? +b.dataset.n : b === nav.firstElementChild ? cur - 1 : cur + 1);
    };
  };
  const nav = document.querySelector('[data-pager][aria-label="담은 상품 페이지"]');
  const draw = () => {
    const q = qInput.value.trim().toLowerCase();
    const hits = inRows().filter((tr) => (only !== "none" || tr.hasAttribute("data-unassigned")) && (!q || (tr.dataset.name + " " + tr.dataset.item).toLowerCase().includes(q)));
    const last = Math.max(1, Math.ceil(hits.length / PAGE));
    page = Math.min(page, last);
    const shownRows = hits.slice((page - 1) * PAGE, page * PAGE);
    tbody.querySelectorAll("[data-item]").forEach((tr) => (tr.hidden = !shownRows.includes(tr)));
    const shown = shownRows.length;
    const n = inRows().length;
    countEl.textContent = hits.length === n ? "총 " + n.toLocaleString("ko-KR") + "개" : n.toLocaleString("ko-KR") + "개 중 " + hits.length.toLocaleString("ko-KR") + "개";
    window.plPager(nav, page, last, (p) => { page = p; draw(); });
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
            return '<div role="option" id="add-ac-' + i + '" data-i="' + i + '" aria-selected="false"' + (have ? ' aria-disabled="true"' : "") + ' class="flex items-center gap-[10px] rounded-[2px] px-[10px] py-[8px] text-[14px] text-erp-ink aria-selected:bg-erp-thead-bg ' + (have ? "cursor-default opacity-45" : "cursor-pointer hover:bg-erp-thead-bg") + '"><span class="min-w-0 flex-1 truncate">' + name + '</span><span class="shrink-0 text-[12px] text-erp-muted">' + code + '</span><span class="w-[64px] shrink-0 text-right text-[12px] text-erp-label">' + (have ? "추가됨" : price.toLocaleString("ko-KR") + "원") + "</span></div>";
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
    page = 1;
    draw();
    window.erpToast?.("「" + p[1] + "」을(를) 넣었습니다.");
  };
  qInput.addEventListener("input", () => { page = 1; draw(); });
  // 일괄 추가 팝업에서 [추가]를 누르면 체크한 상품을 맨 위로 옮긴다
  window.plAddMany = (codes) => {
    codes.slice().reverse().forEach((code) => {
      const tr = rowOf(code);
      if (!tr || tr.hasAttribute("data-in")) return;
      tr.setAttribute("data-in", "");
      tbody.prepend(tr);
    });
    page = 1;
    draw();
  };
  window.plHas = (code) => rowOf(code).hasAttribute("data-in");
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
      tbody.insertBefore(tr, emptyRow);
      draw();
      window.erpToast?.("「" + tr.dataset.name + "」을(를) 뺐습니다.");
      rm = null;
      return;
    }
    const o = e.target.closest("[data-only]");
    if (o) {
      only = o.dataset.only;
      page = 1;
      document.querySelectorAll("[data-only]").forEach((x) => x.setAttribute("aria-pressed", String(x === o)));
      draw();
    }
  });
  draw();
})();

// 일괄 추가 팝업 - 찾기 · 유형 · 추가하지 않은 상품만(열 때 체크, 2026-12-30 사용자 지정) · 쪽 이동(10개씩) · 쪽 단위 모두 선택. 체크는 쪽 · 찾기와 상관없이 유지한다
(() => {
  const dlg = document.getElementById("pl-bulk");
  const rows = [...dlg.querySelectorAll("[data-bulk-row]")];
  const q = dlg.querySelector("[data-bulk-q]"), type = dlg.querySelector("[data-bulk-type]"), onlyNew = dlg.querySelector("[data-bulk-new]");
  const pageBox = dlg.querySelector("[data-bulk-page]"), nav = dlg.querySelector("[data-pager]");
  const addBtn = dlg.querySelector("[data-bulk-add]"), clearBtn = dlg.querySelector("[data-bulk-clear]");
  const size = dlg.querySelector("[data-bulk-size]"), scroller = dlg.querySelector("[data-bulk-scroll]");
  let PAGE = +size.value;
  const picked = new Set();
  let page = 1, shownRows = [];
  const boxOf = (tr) => tr.querySelector("[data-bulk-check]");
  const sync = () => {
    rows.forEach((tr) => {
      const have = window.plHas(tr.dataset.bulkRow), b = boxOf(tr);
      b.disabled = have;
      b.checked = !have && picked.has(tr.dataset.bulkRow);
      tr.querySelector("[data-bulk-added]").hidden = !have;
      tr.classList.toggle("text-erp-muted", have);
    });
  };
  const draw = () => {
    const term = q.value.trim().toLowerCase(), t = type.value === "단일" ? "SINGLE" : type.value === "세트" ? "SET" : "";
    const hits = rows.filter((tr) => (!term || tr.dataset.search.toLowerCase().includes(term)) && (!t || tr.dataset.type === t) && (!onlyNew.checked || !window.plHas(tr.dataset.bulkRow)));
    const last = Math.max(1, Math.ceil(hits.length / PAGE));
    page = Math.min(page, last);
    shownRows = hits.slice((page - 1) * PAGE, page * PAGE);
    scroller.scrollTop = 0;
    rows.forEach((tr) => (tr.hidden = !shownRows.includes(tr)));
    dlg.querySelector("[data-bulk-empty]").hidden = hits.length > 0;
    // 「추가하지 않은 상품만」(기본)만 걸려 0건이면 조건 대신 이유를 말한다 - 앱과 같다
    dlg.querySelector("[data-bulk-empty] td").textContent = !term && !t && onlyNew.checked ? "이 상품 리스트에 추가하지 않은 상품이 없습니다." : "조건에 맞는 상품이 없습니다.";
    dlg.querySelector("[data-bulk-total]").textContent = "총 " + hits.length.toLocaleString("ko-KR") + "개";
    window.plPager(nav, page, last, (p) => { page = p; draw(); });
    const can = shownRows.filter((tr) => !boxOf(tr).disabled);
    const on = can.filter((tr) => boxOf(tr).checked).length;
    pageBox.disabled = !can.length;
    pageBox.checked = can.length > 0 && on === can.length;
    pageBox.indeterminate = on > 0 && on < can.length;
    dlg.querySelector("[data-bulk-n]").textContent = picked.size;
    addBtn.disabled = picked.size === 0;
    addBtn.textContent = picked.size ? picked.size + "개 추가" : "추가";
    clearBtn.disabled = picked.size === 0;
  };
  // 열 때마다 처음 상태로 - 이미 담은 상품을 다시 읽는다
  document.addEventListener("click", (e) => {
    if (!e.target.closest('[data-dialog="pl-bulk"]')) return;
    picked.clear(); q.value = ""; type.selectedIndex = 0; onlyNew.checked = true; page = 1; size.selectedIndex = 0; PAGE = +size.value;
    sync(); draw();
  }, true);
  dlg.addEventListener("change", (e) => {
    const b = e.target.closest("[data-bulk-check]");
    if (b) { b.checked ? picked.add(b.dataset.bulkCheck) : picked.delete(b.dataset.bulkCheck); return draw(); }
    if (e.target === pageBox) {
      shownRows.filter((tr) => !boxOf(tr).disabled).forEach((tr) => { boxOf(tr).checked = pageBox.checked; pageBox.checked ? picked.add(tr.dataset.bulkRow) : picked.delete(tr.dataset.bulkRow); });
      return draw();
    }
    if (e.target === size) { PAGE = +size.value; page = 1; return draw(); }
    if (e.target === type || e.target === onlyNew) { page = 1; draw(); }
  });
  q.addEventListener("input", () => { page = 1; draw(); });
  clearBtn.addEventListener("click", () => { picked.clear(); sync(); draw(); });
  addBtn.addEventListener("click", () => {
    const codes = rows.map((tr) => tr.dataset.bulkRow).filter((c) => picked.has(c));
    window.plAddMany(codes);
    dlg.close();
    window.erpToast?.("상품 " + codes.length + "개를 추가했습니다.");
  });
})();
</script>`;

export default (ctx) => render(ctx);

// 적용 점포 [저장] - 판매 중인 점포(PL_SELLING)를 뺐으면 저장하지 않고 「적용 점포 빼기 불가」 팝업을 띄우고 그 칩을 다시 넣는다. 아니면 저장 토스트.
// 칩은 처음 그린 것을 기억해 두었다가 다시 붙인다(점포 고르기 칩 모양 그대로 - config-parts storePicker)
const STORES_SCRIPT = `<script>
(() => {
  const box = document.querySelector("#l-stores [data-spick]");
  const list = box.querySelector("[data-spick-list]");
  const saved = {};
  // 저장 전 순서 - 다시 넣은 점포를 앱 restoreBlocked 와 같이 이 순서로 놓고, 저장 전에 없던 점포(새로 선택)는 그 앞에 유지한다
  const order = [...list.querySelectorAll("[data-code]")].map((li) => li.dataset.code);
  (window.PL_SELLING || []).forEach((c) => { const li = list.querySelector('[data-code="' + c + '"]'); if (li) saved[c] = li.outerHTML; });
  document.querySelector("[data-store-save]").addEventListener("click", () => {
    const has = (c) => !!list.querySelector('[data-code="' + c + '"]');
    const back = Object.keys(saved).filter((c) => !has(c));
    if (!back.length) { window.erpToast ? window.erpToast("저장되었습니다.") : null; return; }
    back.forEach((c) => list.insertAdjacentHTML("beforeend", saved[c]));
    const chips = [...list.querySelectorAll("[data-code]")];
    const at = (c) => chips.find((li) => li.dataset.code === c);
    [...chips.filter((li) => !order.includes(li.dataset.code)), ...order.map(at).filter(Boolean)].forEach((li) => list.appendChild(li));
    const n = list.querySelectorAll("[data-code]").length;
    const count = box.querySelector("[data-spick-count]");
    count.textContent = n + count.textContent.replace(/^\\d+/, "");
    const none = box.querySelector("[data-spick-none]");
    if (none) none.hidden = n > 0;
    document.getElementById("pl-inuse-remove").showModal();
  });
})();
</script>`;
