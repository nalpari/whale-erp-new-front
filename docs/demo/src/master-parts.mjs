// 기초정보관리(상품 · 카테고리 · 가격 · 옵션 상품 · 점포 상품) 데모가 같이 쓰는 값과 부품.
// 기준은 목업 docs/mockup/master 의 「· UI 보완」 화면이다(2026-11-30 사용자 지정) — 기능은 원래 화면과 같고 화면 구성만 쉽게 바꾼 안.
// 근거 정책: 「기초정보(상품 · 카테고리 · 가격) 정책서」 PL-10 ~ 48(okf/master.md). 앱 화면은 옵션 상품 관리 · 상품 뱃지 관리 둘만 있다(2차).
// 값은 목업과 같게 둔다 — 화면마다 다른 숫자가 나오지 않게 상품 · 리스트 · 카테고리는 여기서만 정한다.
import * as ui from "./ui.mjs";
import * as x from "./extra.mjs";
import { tag } from "./config-parts.mjs";
import { STORES, link } from "./site.mjs";
import { storeTypeTag } from "./staff-parts.mjs";

export { tag };

// 단위 상품. 줄: 코드 · 이름 · 유형(SINGLE/SET) · 표준가격 · 활성 · 카테고리(1단계 › 2단계, 비면 미배정) · 상품 리스트 수 · 등록일 · 상세 견본
// 상세 견본: act(활성) · never(한 번도 활성 아님) · was(활성이었다 비활성) · set(세트 상품)
export const PRODUCTS = [
  ["PD000012", "아메리카노 2잔 + 치즈케익 세트", "SET", 9500, false, "", 0, "2026-11-25", "set"],
  ["PD000011", "치즈케익", "SINGLE", 4800, true, "", 0, "2026-11-20", "act"],
  ["PD000001", "아메리카노", "SINGLE", 3000, true, "커피 › 에스프레소", 3, "2026-10-02", "act"],
  ["PD000002", "카페라떼", "SINGLE", 3500, true, "논커피 › 라떼", 3, "2026-10-02", "act"],
  ["PD000003", "바닐라라떼", "SINGLE", 4000, true, "논커피 › 라떼", 2, "2026-10-05", "act"],
  ["PD000004", "콜드브루", "SINGLE", 4200, true, "커피 › 콜드브루", 2, "2026-10-05", "act"],
  ["PD000005", "흑당라떼", "SINGLE", 4500, true, "논커피 › 라떼", 1, "2026-10-12", "act"],
  ["PD000006", "크루아상", "SINGLE", 3200, true, "베이커리", 1, "2026-10-14", "act"],
  ["PD000009", "딸기라떼", "SINGLE", 5500, false, "논커피 › 시즌", 0, "2026-11-02", "never"],
  ["PD000010", "시즌 밤라떼", "SINGLE", 5000, false, "", 1, "2026-11-12", "was"],
];
export const productOf = (code) => PRODUCTS.find((p) => p[0] === code);

// 표준 카테고리. 1단계 [이름, 2단계 목록]. 2단계 [이름, 사용 여부]. 2단계가 있는 1단계에는 상품을 배정하지 않는다(PL-21)
export const CATEGORIES = [
  ["커피", [["에스프레소", true], ["콜드브루", true]]],
  ["논커피", [["라떼", true], ["시즌", false]]],
  ["베이커리", []],
];

// 상품 리스트. 줄: 키 · 이름 · 활성 · 상품 수 · 카테고리 리스트 · 가격 리스트 요약 · 적용 점포 수 · 최종수정
export const PRODUCT_LISTS = [
  ["fall", "가을 메뉴(준비)", false, 3, "", "", 0, "2026-11-17 16:20 · 정하윤"],
  ["summer", "여름 메뉴", true, 5, "여름 카테고리", "일반 2 · 프로모션 2", 4, "2026-11-12 16:08 · 정하윤"],
  ["basic", "기본 메뉴", true, 5, "기본 카테고리", "일반 1 · 프로모션 2", 2, "2026-11-10 14:02 · 정하윤"],
];

// 가격 리스트. 줄: id · 유형(general/promotion) · 이름 · 상품 리스트 키 · 기간(프로모션만) · 상태(프로모션: 대기 · 진행 중 · 종료) · 최종수정
export const PRICE_LISTS = [
  ["yeok", "general", "역세권가", "summer", "", "", "2026-11-17 14:20 · 정하윤"],
  ["gibon", "general", "기본가", "basic", "", "", "2026-11-10 09:00 · 정하윤"],
  ["sangkwon", "general", "상권 일반가", "summer", "", "", "2026-11-03 11:05 · 이도윤"],
  // 연말 감사 할인 — 점포 상품 관리에서 여름 메뉴(기본 상품 리스트)의 프로모션을 고를 수 있게 둔 견본(종료된 8월 할인만 있으면 고를 것이 없다, 2026-12-09 사용자 지정)
  ["yearend", "promotion", "연말 감사 할인", "summer", "2026-12-15 ~ 2026-12-31", "대기", "2026-11-28 10:00 · 정하윤"],
  // 연말 단위 상품 할인 — 표준 상품 리스트의 프로모션. 점포 상품 관리에서 표준 상품 리스트를 건 점포 줄(기본 · 기간)의 프로모션 가격 리스트로 고른다(2026-12-11 사용자 결정)(리뷰 반영)
  ["unitend", "promotion", "연말 단위 상품 할인", "std", "2026-12-20 ~ 2026-12-31", "대기", "2026-11-28 10:30 · 정하윤"],
  ["win", "promotion", "겨울 시즌 할인", "basic", "2026-12-01 ~ 2026-12-31", "대기", "2026-11-20 10:30 · 정하윤"],
  ["nov", "promotion", "11월 감사제", "basic", "2026-11-01 ~ 2026-11-30", "진행 중", "2026-10-28 15:12 · 정하윤"],
  ["aug", "promotion", "8월 할인", "summer", "2026-08-01 ~ 2026-08-31", "종료", "2026-07-25 09:40 · 정하윤"],
];

// 화면 경로 — 데모 루트(R)에서 본 주소. 아직 없는 화면이면 site.link 가 # 로 바꾼다
export const href = (R, path) => link(R, `master/${path}`);
export const productHref = (R, sample = "act") =>
  href(R, { act: "products-detail.html", never: "products-detail-never.html", was: "products-detail-was.html", set: "products-detail-set.html", off: "products-detail-off.html" }[sample] ?? "products-detail.html");
export const productListHref = (R, key) => href(R, key === "fall" ? "product-lists-detail-nocat.html" : "product-lists-detail.html");
export const priceHref = (R, id) => href(R, `prices-detail${id === "yeok" ? "" : `-${id}`}.html`);

// 부품
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
// 활성은 파랑(운영과 같은 on), 비활성은 회색(closed) — 색만으로 말하지 않게 글자를 함께 둔다
export const activeBadge = (on) => ui.badge(on ? "on" : "closed", on ? "활성" : "비활성");
// 카테고리에 배정되지 않은 상품은 부가서비스에 보이지 않아(PL-22) 손볼 일이라 빨강
export const unassignedBadge = () => ui.badge("off", "미배정");
// 표준 카테고리 미배정 — 상품에 표준 카테고리를 등록했지만 그 분류가 삭제되었거나(카테고리 글자가 빈 상품) 미사용인 것(2026-12-09 기초정보 회의).
// 표준 카테고리는 필수가 아니라(2026-12-10 회의) 고르지 않은 상품도 있다. 미사용 분류에 든 상품은 분류 이름 뒤에 「미사용」을 붙인다
export const categoryOff = (c) => {
  const [c1, c2] = (c || "").split(" › ");
  return !!c2 && CATEGORIES.some(([n, subs]) => n === c1 && subs.some(([s, use]) => s === c2 && !use));
};
// 표준 카테고리는 상품마다 여러 개(2026-12-09 사용자 지정) — PRODUCTS 의 카테고리 칸은 첫 번째, 나머지는 여기에 둔다.
// 아메리카노는 미사용 분류(논커피 › 시즌)도 넣어 꼬리표마다 미사용이 붙는 것을 보인다 — 다른 분류가 살아 있어 미배정은 아니다
export const MORE_CATEGORIES = { PD000001: ["논커피 › 시즌"], PD000002: ["커피 › 에스프레소"] };
export const categoriesOf = (p) => [p[5], ...(MORE_CATEGORIES[p[0]] ?? [])].filter(Boolean);
// 미배정 — 넣은 카테고리가 모두 삭제 · 미사용이라 어느 분류에도 보이지 않는 상품
export const isUnassigned = (p) => !categoriesOf(p).some((c) => !categoryOff(c));
export const categoryText = (c) => (!c ? `${unassignedBadge()} <span class="text-[13px] text-erp-label">분류 삭제</span>` : categoryOff(c) ? `${c} ${ui.badge("off", "미배정")} <span class="text-[13px] text-erp-label">미사용</span>` : c);
// 단위 상품 목록의 카테고리 칸 — 살아 있는 분류를 앞에 두고 첫 번째 + 「외 N」(마우스를 올리면 모두, 2026-12-09 사용자 지정)
export const categoriesText = (p) => {
  const cs = categoriesOf(p).sort((a, b) => categoryOff(a) - categoryOff(b));
  if (!cs.length) return categoryText("");
  const first = categoryOff(cs[0]) ? categoryText(cs[0]) : cs[0];
  // 나머지 살아 있는 분류는 화면에 숨긴 글자로도 둔다 — 목록 「카테고리」 거르기가 둘째 분류로도 찾게. 미사용 분류는 그 분류에 보이지 않으니 넣지 않는다(리뷰 반영)
  return cs.length > 1 ? `${first} <span class="text-erp-label" title="${cs.join(", ")}">외 ${cs.length - 1}</span>${cs.slice(1).some((c) => !categoryOff(c)) ? `<span class="sr-only">, ${cs.slice(1).filter((c) => !categoryOff(c)).join(", ")}</span>` : ""}` : first;
};
export const typeText = (t) => (t === "SET" ? tag("세트 상품") : "단일 상품");
// 프로모션 상태 — 진행 중은 파랑, 대기는 회색 꼬리표, 종료는 흐린 글자(끝난 일)
export const promoBadge = (s) => (s === "진행 중" ? ui.badge("on", s) : s === "종료" ? `<span class="text-erp-muted">${s}</span>` : tag(s));
// 빈 값 — 흐린 「-」
export const nil = `<span class="text-erp-muted">-</span>`;
// 상품 이미지 자리(40px, 사진이 없을 때의 회색 칸)
export const thumb = (size = 40) =>
  `<span class="inline-grid size-[${size}px] shrink-0 place-items-center rounded-[2px] border border-erp-thead-line bg-erp-thead-bg align-middle text-erp-muted" aria-hidden="true"><svg viewBox="0 0 24 24" class="size-[18px] fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg></span>`;
// 이름 아래 코드 한 줄(목록 · 상세 공통)
export const nameWithCode = (name, code, url) =>
  `<span class="flex min-w-0 flex-col gap-[2px] text-left leading-[1.3]">${url ? ui.link(name, url) : `<span class="truncate">${name}</span>`}<span class="truncate text-[12px] text-erp-label">${code}</span></span>`;
// 요약 띠(DESIGN.md 「상세 화면 틀」 SummaryStrip) — 둥근 8px 상자, 칸마다 이름(13px 회색) 위 · 값(15px 600) 아래
export const summaryStrip = (cells) =>
  `<div class="flex rounded-[8px] border border-[#c9d1de] bg-white px-[12px] py-[8px]">${cells
    .map(
      ([label, value], i) =>
        `<div class="flex min-w-0 flex-1 flex-col gap-[4px] px-[12px] py-[4px]${i ? " border-l border-erp-divider" : ""}"><span class="truncate text-[13px] font-medium text-erp-label">${label}</span><span class="truncate text-[15px] font-semibold text-erp-ink">${value}</span></div>`,
    )
    .join("")}</div>`;
// 확인 상자(DESIGN.md RoundBox) — 오른쪽 단의 보조 정보 상자
export const roundBox = (title, body, right = "") =>
  `<section class="flex flex-col rounded-[8px] border border-[#c9d1de] bg-white px-[20px] py-[16px]"><div class="flex items-center gap-[6px] border-b border-[#c9d1de] pb-[12px]"><h3 class="flex-1 text-[15px] font-semibold text-erp-ink">${title}</h3>${right}</div><div class="pt-[12px]">${body}</div></section>`;
// 칸 아래 오류 문구(저장을 눌러 검사에 걸린 견본)
export const err = (t) => `<p role="alert" class="text-[13px] leading-[1.5] text-erp-off">${t}</p>`;
// 칸 아래 회색 안내 한 줄
export const hint = (t) => `<p class="text-[13px] leading-[1.6] text-erp-label">${t}</p>`;
// 목록 위 탭(단위 상품 · 상품 리스트) — 두 탭이 필터가 달라 화면을 나누고, 탭은 그 화면으로 가는 링크다. 생김새는 공통 탭(extra.tabs)과 같다
const TAB_ON = "border-erp-brand font-semibold text-erp-ink";
const TAB_OFF = "border-transparent font-medium text-erp-label hover:text-erp-ink";
export const linkTabs = (items, active) =>
  `<nav aria-label="보기" class="flex shrink-0 border-b border-erp-bar-line">${items
    .map(
      ([id, label, url, count]) =>
        `<a href="${url}"${id === active ? ' aria-current="page"' : ""} class="-mb-px flex h-[42px] items-center gap-[6px] border-b-2 px-[18px] text-[15px] transition-colors duration-150 ease-out ${id === active ? TAB_ON : TAB_OFF}">${label}${count != null ? `<span class="text-[13px] font-medium text-erp-label">${count}</span>` : ""}</a>`,
    )
    .join("")}</nav>`;
export const productTabs = (R, active) =>
  linkTabs(
    [
      ["units", "단위 상품", href(R, "products.html"), PRODUCTS.length],
      ["lists", "상품 리스트", href(R, "product-lists.html"), PRODUCT_LISTS.length],
    ],
    active,
  );

// ── 상품 뱃지 — 상품 뱃지 관리 · 상품 등록 · 상세가 모두 이 값을 쓴다(2026-12-15 사용자 지정).
// 전엔 상품 등록의 「마케팅 표시」 · 「온도」가 공통코드(PRODUCT_MARKETING · PRODUCT_TEMPERATURE)에서 값을 받았다. 이제 BP 가 상품 뱃지 관리에서
// 명칭 · 색상 · 활성 여부로 등록하고(분류는 2026-12-16 사용자 지정으로 없앴다), 상품 등록은 「상품 뱃지」 한 칸에서 활성 뱃지를 3개까지 고른다 - 카페가 아닌 업종도 제 뱃지를 쓴다.
// 색상은 256색 중 하나다. 뱃지는 고른 색을 바탕 · 테두리에 칠하고 글자는 흰색이다(2026-12-15 사용자 지정, 픽업오더 Figma 뱃지) — 「색은 상태다」 규칙의 예외(뱃지 색은 BP 가 정한다).
// 앞의 다섯(NEW · BEST · 추천 · ICED · HOT)은 BP 가 생길 때 미리 등록되는 기본 뱃지다(2026-12-16 사용자 지정) - HOT 빨강 · ICED 파랑은 지정, 추천 보라는 확정(2026-12-16), NEW 초록 · BEST 금색은 제안.
// 뒤의 둘은 BP 가 더 등록한 견본이다. 줄: 코드(화면에는 보이지 않는다) · 명칭 · 색상 · 활성 · 최종수정
export const BADGES = [
  ["BG000001", "NEW", "#00875f", true, "2026-12-01"],
  ["BG000002", "BEST", "#d78700", true, "2026-12-01"],
  ["BG000003", "추천", "#af5fd7", true, "2026-12-01"],
  ["BG000004", "ICED", "#0087d7", true, "2026-12-01"],
  ["BG000005", "HOT", "#d70000", true, "2026-12-01"],
  ["BG000006", "디카페인", "#875f00", true, "2026-12-03"],
  ["BG000007", "시즌 한정", "#d75f87", false, "2026-12-05"],
];
// 상품 하나에 다는 뱃지 수(2026-12-16 사용자 지정)
export const BADGE_MAX = 3;
export const badgeOf = (code) => BADGES.find((b) => b[0] === code);
// 상품에 단 뱃지 — 등록한 순서, 최대 3개
export const PRODUCT_BADGES = {
  PD000001: ["BG000002", "BG000004", "BG000005"],
  PD000002: ["BG000002", "BG000004", "BG000005"],
  PD000004: ["BG000004"],
  PD000009: ["BG000004"],
  PD000010: ["BG000005"],
  PD000011: ["BG000001"],
};
// 뱃지를 단 상품 이름(코드 순) — 상품 뱃지 관리의 삭제 막기
export const badgeUses = (code) =>
  Object.keys(PRODUCT_BADGES)
    .sort()
    .filter((p) => PRODUCT_BADGES[p].includes(code))
    .map((p) => productOf(p)[1]);
// 뱃지 모양 — 바탕 · 테두리는 고른 색, 글자는 흰색, 알약형(2026-12-15 사용자 지정 — 픽업오더 Figma 뱃지)
export const badgeStyle = (hex) => `color:#fff;border-color:${hex};background-color:${hex}`;
export const badgeTag = (name, hex) =>
  `<span class="inline-flex h-[22px] shrink-0 items-center rounded-full border px-[8px] text-[12px] font-semibold whitespace-nowrap" style="${badgeStyle(hex)}">${name}</span>`;

// ── 옵션 상품과 상품별 옵션 SET — 상품 등록 · 상세 · 옵션 상품 관리가 모두 이 값을 쓴다(2026-11-30 사용자 지정).
// 옵션 상품 관리의 「쓰는 단위 상품」은 따로 적지 않고 아래 상품 옵션에서 거꾸로 센다 — 화면끼리 숫자가 어긋나지 않게.
// 옵션 상품. 줄: 이름 · 코드 · 기본 추가 가격 · 활성 · 최종수정
export const OPTION_PRODUCTS = [
  ["샷 추가", "OP000001", 500, true, "2026-11-10"],
  ["바닐라 시럽", "OP000002", 500, true, "2026-11-18"],
  ["헤이즐넛 시럽", "OP000003", 500, true, "2026-11-18"],
  ["휘핑 추가", "OP000004", 500, true, "2026-11-20"],
  ["디카페인 원두", "OP000005", 500, true, "2026-11-20"],
  ["라지 사이즈", "OP000006", 700, true, "2026-11-24"],
  ["얼음 많이", "OP000007", 0, false, "2026-11-24"],
  ["포장 봉투", "OP000008", 100, true, "2026-11-25"],
];
export const optionOf = (code) => OPTION_PRODUCTS.find((o) => o[1] === code);
// 단일 상품의 옵션 SET. { name, req(필수), multi(다중선택), opts: [[옵션 코드, 최대 수량(0 = 수량 선택 없음), 기본 수량]] }
// 기본 수량(2026-12-10 사용자 지정) — 기본 선택한 수량 옵션을 주문 화면에서 골라 둘 수량이다(0 · 생략 = 기본 선택 아님, 최대 수량까지). 상품 등록 · 수정의 옵션 줄에서 정하고,
// 점포마다 다르면 점포 상품 관리에서 그 점포만 바꾼다. 아메리카노 · 카페라떼의 샷 추가가 예시(기본 1개)
export const PRODUCT_OPTIONS = {
  PD000001: [
    { name: "원두 선택", req: true, opts: [["OP000005", 0]] },
    { name: "추가", multi: true, opts: [["OP000001", 3, 1], ["OP000002", 0]] },
  ],
  PD000002: [{ name: "추가", multi: true, opts: [["OP000001", 3, 1], ["OP000002", 0]] }],
  PD000003: [{ name: "추가", multi: true, opts: [["OP000001", 0]] }],
  PD000004: [{ name: "얼음 양", opts: [["OP000007", 0]] }],
  PD000006: [{ name: "포장", opts: [["OP000008", 0]] }],
};
// 세트 상품 — 세트 공통 SET 과 연결 상품. 연결 상품 칸의 옵션은 그 단일 상품의 옵션 SET 을 「가져오기」로 복사한 것이다
export const SET_OPTIONS = {
  PD000012: {
    common: [{ name: "포장", opts: [["OP000008", 0]] }],
    parts: [["아메리카노 1", "PD000001"], ["아메리카노 2", "PD000001"], ["치즈케익", "PD000011"]],
  },
};
// 옵션을 쓰는 단위 상품 [[상품명, 그 상품 안 SET 위치]] — 단일 상품을 코드 순으로, 세트는 그 뒤에. 세트 안 여러 곳에서 쓰면 위치를 「 / 」로 잇는다
export const optionUses = (optCode) => {
  const has = (sets) => sets.filter((s) => s.opts.some(([c]) => c === optCode)).map((s) => s.name);
  const singles = Object.keys(PRODUCT_OPTIONS)
    .sort()
    .flatMap((code) => has(PRODUCT_OPTIONS[code]).map((set) => [productOf(code)[1], set]));
  const sets = Object.entries(SET_OPTIONS).flatMap(([code, { common, parts }]) => {
    const where = [...has(common).map((s) => `세트 공통 · ${s}`), ...parts.flatMap(([label, p]) => has(PRODUCT_OPTIONS[p] ?? []).map((s) => `${label} · ${s}`))];
    return where.length ? [[productOf(code)[1], where.join(" / ")]] : [];
  });
  return [...singles, ...sets];
};

// 「쓰는 점포」 팝업 - 점포가 쓰는 리스트(상품 · 카테고리 · 가격)의 끄기 · 삭제를 확인창 대신 이 팝업으로 막는다(2026-12-22 사용자 지정).
// 앱 components/base-info/in-use-stores.tsx 의 InUseStoresDialog 와 같은 모양 - 확인창 폭 600 · [확인] 하나 · 문구(api 409 와 같다) · 「쓰는 점포 N곳」 · 점포 표(최대 280px, 열 이름 줄 고정).
// subject: product · category · price, action: off(상품 리스트 비활성 · 카테고리 리스트 미사용) · delete. names: 쓰는 점포 이름(폐점 제외) - 표는 점포명 가나다순
const IN_USE_SUBJECT = { product: "상품 리스트", category: "카테고리 리스트", price: "가격 리스트" };
// 점포가 어떻게 쓰는 리스트인지 - 상품 · 카테고리 리스트는 점포 상품 관리의 끝나지 않은 기본 · 기간 줄이 선택한 것만 센다(2026-12-30 api)
const IN_USE_USED = { product: "점포 상품 관리에서 쓰는 상품 리스트", category: "점포 상품 관리에서 쓰는 상품 리스트의 카테고리 리스트", price: "쓰는 가격 리스트" };
const IN_USE_NEXT = { product: "점포 상품 관리에서 그 점포의 상품 리스트 선택을 먼저 바꿔 주세요.", category: "점포 상품 관리에서 그 점포의 상품 리스트 선택을 먼저 바꿔 주세요.", price: "점포의 가격 리스트 선택을 먼저 바꿔 주세요." };
const IN_USE_OFF = { product: "비활성", category: "미사용", price: "비활성" };
// action: off · delete · remove(상품 리스트 적용 점포 빼기 - 판매 중인 점포, 2026-12-24 앱 in-use-stores.ts 와 같은 문구)
export const inUseTitle = (subject, action) => (action === "remove" ? "적용 점포 빼기 불가" : `${IN_USE_SUBJECT[subject]} ${action === "delete" ? "삭제" : `${IN_USE_OFF[subject]} 변경`} 불가`);
export const inUseMessage = (subject, action, count) =>
  action === "remove" ? `점포 ${count}곳이 이 상품 리스트로 판매하고 있어 뺄 수 없습니다. 점포의 상품 리스트 선택을 먼저 바꿔 주세요.` : `점포 ${count}곳이 ${IN_USE_USED[subject]}라 ${action === "delete" ? "삭제할 수 없습니다" : `${IN_USE_OFF[subject]}으로 바꿀 수 없습니다`}. ${IN_USE_NEXT[subject]}`;
const IN_USE_COLS = [
  { header: "유형", width: "w-[70px]" },
  { header: "점포명", align: "left" },
  { header: "점포코드", width: "w-[110px]" },
  { header: "상태", width: "w-[80px]" },
];
// 점포 이름 → 표 줄(유형 꼬리표 · 점포명 · 점포코드 · 운영 파랑 / 미운영 빨강 배지). 공용 STORES 에 없는 이름은 건너뛴다
export const inUseRows = (names) =>
  STORES.filter((s) => names.includes(s[1]))
    .sort((a, b) => a[1].localeCompare(b[1], "ko"))
    .map(([code, name, type, status]) => [storeTypeTag(type.replace("점포", "")), name, code, ui.badge(status === "운영" ? "on" : "off", status)]);
export function inUseDialog(id, subject, action, names) {
  const rows = inUseRows(names);
  const table = `<div class="max-h-[280px] overflow-y-auto overscroll-contain border-y border-erp-thead-line [&_tbody_tr:last-child]:border-b-0 [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1] [&_thead]:shadow-[0_1px_0_var(--color-erp-thead-line)] [&_thead_tr]:border-y-0">${ui.dataTable(IN_USE_COLS, rows)}</div>`;
  return x.dialog(
    id,
    inUseTitle(subject, action),
    `<div class="flex flex-col gap-[12px] break-keep"><p>${inUseMessage(subject, action, rows.length)}</p><p class="text-[14px] font-medium text-erp-label">${action === "remove" ? "판매 중인 점포" : "쓰는 점포"} ${rows.length}곳</p>${table}</div>`,
    ui.button("확인", { "data-close": true }),
    "w-[600px]",
  );
}
