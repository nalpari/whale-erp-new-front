// 상품 정보 관리 · 단위 상품 상세. 목업 docs/mockup/master/products-detail.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 틀은 DESIGN.md 「상세 화면 틀」 — 이름 줄(이름 · 상태 스위치 · 코드 · 유형 + [삭제] [수정] [목록]) → 요약 띠 → 두 단.
// 왼쪽은 기본 정보 · 연결 상품(세트) · 옵션 · 가격 리스트, 오른쪽은 카테고리 · 상품 리스트 · 적용 점포 확인 상자와 스크롤을 따라오는 주문 화면 미리보기.
// render 의 sample: act(활성 · 아메리카노) · off(비활성으로 돌린 아메리카노) · never(한 번도 활성화하지 않은 딸기라떼) · was(활성화했다가 비활성인 시즌 밤라떼) · set(세트).
// 대상 점포는 기본이 전체(표준 상품 리스트를 건 점포 모두)이고, 점포를 고르면 그중 고른 점포에만 보인다(2026-12-11 사용자 결정 - 상품 방식을 없앴다). 노출 순서는 카테고리 정보 관리에서 정한다(2026-12-09 기초정보 회의).
// 근거: PL-13 · 14(한 번도 활성화하지 않은 상품만 삭제, 쟁점 4) · PL-15(점포 매핑 - 2026-12-11 사용자 결정으로 모든 점포를 고를 수 있다) · PL-22(미배정 상품은 부가서비스에 안 보임).
// 옵션 수량입력은 최대 수량이다 — 값이 있으면 「3개」, 없으면 「-」(2026-11-27 사용자 지정). 추가 가격은 수량과 상관없이 한 번이다.
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import * as c from "../../config-parts.mjs";
import { erpHeader } from "../../site.mjs";
import { blocked, noticeBand } from "../../store-parts.mjs";
import { PRICE_LISTS, PRODUCT_BADGES, badgeOf, badgeTag, categoriesOf, categoryOff, href, nil, productOf, priceHref, productHref, productListHref, promoBadge, roundBox, summaryStrip, tag, unassignedBadge, won, PRODUCT_OPTIONS, SET_OPTIONS, optionOf } from "../../master-parts.mjs";
import * as m from "../../master-product-parts.mjs";

// 옵션 줄: [옵션 상품명, 옵션 코드, 추가 가격, 최대 수량(0 = 수량 선택 없음), 기본 선택(수량 옵션은 기본 수량, 0 = 아님), 사용]
// 공용 옵션 SET(master-parts PRODUCT_OPTIONS)을 이 화면의 SET 모양으로 바꾼다
const toSet = (st) => [st.name, !!st.req, !!st.multi, st.opts.map(([c, max, dq = 0]) => { const [n, , price, on] = optionOf(c); return [n, c, price, max, dq, on]; })];
const setsOf = (code) => (PRODUCT_OPTIONS[code] ?? []).map(toSet);
// 옵션 SET: [이름, 필수, 다중선택, 옵션 줄]. 묶음: [제목(단일 상품은 빈 값), 옵션 SET 목록]
const AMERICANO = {
  name: "아메리카노", code: "PD000001", on: true, type: "단일 상품", price: 3000, cat: "커피 › 에스프레소", cats: categoriesOf(productOf("PD000001")),
  lcat: [["기본 카테고리", "커피 › 아메리카노"], ["여름 카테고리", "아이스 커피 › 아메리카노"]],
  tax: "과세 (부가세 포함)", order: 1, img: ["americano.jpg", "120KB"],
  desc: "에스프레소에 물을 더한 깔끔한 기본 커피입니다.", ml: "영어 Americano · 중국어 간체 美式咖啡 · 중국어 번체 美式咖啡 · 일본어 アメリカーノ",
  created: "2026-10-02 10:00 · 정하윤", updated: "2026-11-05 15:40 · 정하윤",
  // 가격 리스트 id → 이 상품의 가격(null 은 빈 칸 — 표준가격이 적용된다)
  prices: [["gibon", 3200], ["yeok", 3300], ["sangkwon", 3000], ["nov", 2500], ["win", null], ["yearend", 2900], ["unitend", 2700], ["aug", 2800]],
  bundles: [["", setsOf("PD000001")]],
  lists: ["basic", "summer", "fall"], stores: [["모리커피 서초점", "직영"]], picked: [["모리커피 서초점", "ST000001", "직영점포"]], del: false,
};
const SAMPLES = {
  act: AMERICANO,
  off: { ...AMERICANO, on: false, updated: "2026-11-18 09:10 · 정하윤" },
  never: {
    name: "딸기라떼", code: "PD000009", on: false, type: "단일 상품", price: 5500, cat: "논커피 › 시즌", catOff: true, lcat: [], tax: "과세 (부가세 포함)", order: 9, img: null,
    desc: "딸기 과육을 넣은 시즌 라떼입니다.", ml: "", created: "2026-11-02 11:20 · 정하윤", updated: "", prices: [], bundles: [], lists: [], stores: [], picked: [], del: true,
  },
  was: {
    name: "시즌 밤라떼", code: "PD000010", on: false, type: "단일 상품", price: 5000, cat: "", lcat: [], tax: "과세 (부가세 포함)", order: 10, img: null,
    desc: "밤 시럽을 넣은 가을 한정 라떼입니다.", ml: "", created: "2026-11-12 09:45 · 정하윤", updated: "2026-11-16 17:05 · 정하윤", prices: [], bundles: [], lists: ["fall"], stores: [], picked: [], del: false,
  },
  set: {
    name: "아메리카노 2잔 + 치즈케익 세트", code: "PD000012", on: false, type: "세트 상품", price: 9500, cat: "", lcat: [], tax: "과세 (부가세 포함)", order: 11, img: null,
    desc: "아메리카노 2잔과 치즈케익 1개를 함께 파는 세트입니다.", ml: "", created: "2026-11-25 14:10 · 정하윤", updated: "", prices: [], lists: [], stores: [], picked: [], del: true,
    links: [["아메리카노", "PD000001", "act"], ["아메리카노", "PD000001", "act"], ["치즈케익", "PD000011", "act"]],
    bundles: [["세트 공통", SET_OPTIONS.PD000012.common.map(toSet)], ...SET_OPTIONS.PD000012.parts.map(([label, code]) => [`${label} · ${code}`, setsOf(code)])],
  },
};
const LIST_NAME = { basic: "기본 메뉴", summer: "여름 메뉴", fall: "가을 메뉴(준비)" };
// 점포 매핑 후보 — 모든 점포를 고를 수 있다(2026-12-11 사용자 결정 - 상품 방식을 없애 흐린 점포도 없앴다)
const STORE_POOL = [
  ["모리커피 서초점", "ST000001", "직영점포"],
  ["모리커피 성수점", "ST000002", "직영점포"],
  ["모리커피 을지로점", "ST000005", "가맹점포"],
  ["모리커피 연남점", "ST000006", "가맹점포"],
  ["모리커피 청담점", "ST000007", "가맹점포"],
];

export const render = ({ A, R }, { sample = "act" } = {}) => {
  const d = SAMPLES[sample];
  // 표준 카테고리는 여러 개 — 꼬리표로 나란히 두고, 미사용 분류는 그 꼬리표에 「미사용」, 모두 미사용이면 뒤에 「미배정」(2026-12-09 사용자 지정)
  const cats = d.cats ?? (d.cat ? [d.cat] : []);
  const allOff = cats.length && cats.every(categoryOff);
  // 꼬리표는 상품 등록의 카테고리 꼬리표와 같은 모양(28px · 표 머리 바탕 · 표 선) — × 만 없다(2026-12-09 사용자 지정)
  const catTag = (c) => `<span class="inline-flex h-[28px] items-center gap-[6px] rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[8px] text-[14px] text-erp-ink">${c}${categoryOff(c) ? ` ${ui.badge("closed", "미사용")}` : ""}</span>`;
  const catChips = `<span class="inline-flex flex-wrap items-center gap-[6px]">${cats.map(catTag).join("")}${allOff ? unassignedBadge() : ""}</span>`;
  const isSet = !!d.links;
  const setCount = d.bundles.reduce((n, b) => n + b[1].length, 0);
  const deleteId = x.dialogId();
  const mapId = x.dialogId();

  // ── 이름 줄 ──
  // 삭제는 한 번도 활성화하지 않은 상품만(PL-14). 활성화한 적이 있으면 막힌 버튼 + 이유. 한 번도 활성화하지 않은 상품을 이 화면에서 활성으로 바꾸면 그때부터 막힌다(STATUS_SCRIPT)
  const lockReason = `활성화한 적이 있는 상품은 삭제할 수 없습니다.${d.on ? " 비활성으로 바꿔 주세요." : ""}`;
  const lock = blocked("삭제", "활성화한 적이 있는 상품은 삭제할 수 없습니다. 비활성으로 바꿔 주세요.");
  const del = d.del
    ? `<span data-del-ok class="inline-flex">${x.dialogTrigger("삭제", deleteId, "soft")}</span><span data-del-lock hidden class="inline-flex">${lock}</span>`
    : blocked("삭제", lockReason);
  const actions = del + ui.button("수정", { variant: "soft", href: href(R, isSet ? "products-edit-set.html" : "products-edit.html") }) + ui.button("목록", { href: href(R, "products.html") });
  const head = m.detailHead(d.name, [m.statusControl("상품 상태", d.on), `<span class="tabular-nums">${d.code}</span>`, tag(d.type)], actions);
  const offBand = `<div data-off-band${d.on ? " hidden" : ""}>${noticeBand("info", "비활성 상품은 부가서비스와 점포에 보이지 않습니다.")}</div>`;

  // ── 요약 띠 ──
  const strip = summaryStrip([
    ["표준가격", won(d.price)],
    ["카테고리", cats.length ? catChips : `<span class="text-erp-off">미배정</span>`], // 오른쪽 「카테고리」 상자와 같은 꼬리표(2026-12-09 사용자 지정)
    ...(isSet ? [["연결 상품", `${d.links.length}개`]] : []),
    ["옵션", setCount ? `묶음 ${setCount}` : "없음"],
    ["상품 리스트", `${d.lists.length}개`],
    ["대상 점포", d.stores.length ? `${d.stores.length}개점` : "전체"],
    ["최종수정", (d.updated || d.created).split(" · ")[0]],
  ]);

  // ── 왼쪽: 기본 정보 ──
  const info = m.kvGrid("기본 정보", [
    ["상품 유형", d.type],
    ["과세", d.tax],
    // 상품 뱃지 - 상품 뱃지 관리에서 등록한 뱃지를 그 색으로(2026-12-15 사용자 지정, 전엔 마케팅 표시 · 온도 두 줄)
    ["상품 뱃지", (PRODUCT_BADGES[d.code] ?? []).length ? `<span class="flex flex-wrap gap-[4px]">${PRODUCT_BADGES[d.code].map((b) => badgeTag(badgeOf(b)[1], badgeOf(b)[2])).join("")}</span>` : nil],
    ["목록 이미지", d.img ? `${ui.link(d.img[0], "#")}${m.sub(d.img[1])}` : nil],
    ["상품소개", d.desc || nil, true],
    ["다국어 이름", d.ml || nil, true],
    ["등록", d.created],
    ["최종수정", d.updated || nil],
  ]);

  // ── 왼쪽: 연결 상품(세트만) — 같은 상품을 두 번 연결할 수 있다(수량 칸 없음) ──
  const links = isSet
    ? m.box(
        `연결 상품${m.count(d.links.length)}`,
        "",
        m.plainTable(
          [
            { header: "순번", width: "w-[70px]" },
            { header: "상품명", align: "left" },
            { header: "상품 코드", width: "w-[140px]" },
          ],
          d.links.map(([name, code, s], i) => [i + 1, ui.link(name, productHref(R, s)), code]),
          "연결 상품이 없습니다.",
        ),
        { flush: true },
      )
    : "";

  // ── 왼쪽: 옵션 — 묶음(세트 공통 · 연결 상품마다)마다 옵션 SET 표 ──
  const optCols = [
    { header: "옵션 상품명", align: "left" },
    { header: "옵션 코드", width: "w-[110px]" },
    { header: "추가 가격", width: "w-[110px]", align: "right" },
    { header: "수량입력", width: "w-[90px]" },
    { header: "기본선택", width: "w-[90px]" },
    { header: "상태", width: "w-[80px]" },
  ];
  const optSet = ([name, required, multiple, opts]) =>
    `<div class="flex flex-col gap-[8px]"><div class="flex items-center gap-[6px]"><span class="text-[14px] font-semibold text-erp-ink">${name}</span>${tag(required ? "필수" : "선택")}${tag(multiple ? "다중선택" : "단일선택")}</div>${ui.dataTable(
      optCols,
      opts.map(([oname, code, price, max, dflt, use]) => [oname, code, `+${price.toLocaleString("ko-KR")}원`, max ? `${max}개` : nil, dflt ? (max ? `기본 ${dflt}개` : "기본") : nil, use ? ui.badge("on", "사용") : ui.badge("closed", "미사용")]),
      "옵션이 없습니다.",
    )}</div>`;
  const noOption = m.empty("옵션이 없습니다.");
  const options = m.box(
    `옵션${m.count(setCount ? `묶음 ${setCount}` : "없음")}`,
    m.rowLink("옵션 상품 관리", href(R, "option-products.html")),
    d.bundles.length
      ? d.bundles
          .map(([title, sets]) =>
            title
              ? `<div class="flex flex-col gap-[12px]"><p class="border-b border-erp-divider pb-[8px] text-[14px] font-semibold text-erp-ink">${title}</p>${sets.length ? sets.map(optSet).join("") : noOption}</div>`
              : sets.map(optSet).join(""),
          )
          .join("")
      : noOption,
    { id: "d-opts" },
  );

  // ── 왼쪽: 가격 리스트 — 이 상품이 들어간 상품 리스트에 묶인 가격 리스트. 끝난 프로모션은 흐리게 ──
  const priceRows = d.prices.map(([id, price]) => {
    const [, kind, name, , , state] = PRICE_LISTS.find((p) => p[0] === id);
    return [ui.link(name, priceHref(R, id)), tag(kind === "general" ? "일반" : "프로모션"), kind === "general" ? nil : promoBadge(state), price == null ? nil : won(price)];
  });
  let priceTable = m.plainTable(
    [
      { header: "가격 리스트", align: "left" },
      { header: "유형", width: "w-[110px]" },
      { header: "상태", width: "w-[110px]" },
      { header: "가격", width: "w-[130px]", align: "right" },
    ],
    priceRows,
    "들어간 가격 리스트가 없습니다.",
  );
  // 끝난 프로모션 줄은 흐리게
  d.prices
    .map(([id]) => PRICE_LISTS.find((p) => p[0] === id))
    .filter((p) => p[5] === "종료")
    .forEach((p) => {
      const TR = '<tr class="h-[46px] border-b border-erp-thead-line">';
      const at = priceTable.lastIndexOf(TR, priceTable.indexOf(`>${p[2]}</a>`));
      priceTable = priceTable.slice(0, at) + TR.replace('">', ' text-erp-muted opacity-60">') + priceTable.slice(at + TR.length);
    });
  const prices = m.box(`가격 리스트${m.count(d.prices.length)}`, "", priceTable, { id: "d-price", flush: true });

  // ── 오른쪽: 카테고리 · 상품 리스트 · 적용 점포 ──
  // 표준 카테고리 분류가 미사용이거나 삭제되었으면 미배정이다(2026-12-09 기초정보 회의) — 부가서비스에 안 보인다
  const category = roundBox(
    "카테고리",
    m.roundRows([
      ["표준 카테고리", cats.length ? catChips : `${unassignedBadge()} <span class="text-[13px] text-erp-label">분류 삭제</span>`],
      ...(d.lcat.length ? d.lcat : [["카테고리 리스트", nil]]),
    ]),
    m.rowLink("카테고리 정보 관리", href(R, "categories.html")),
  );
  const lists = roundBox(
    `상품 리스트${m.count(d.lists.length)}`,
    d.lists.length ? m.chips(d.lists.map((k) => m.chip(ui.link(LIST_NAME[k], productListHref(R, k))))) : m.empty("담긴 상품 리스트가 없습니다."),
  );
  const stores = roundBox(
    `대상 점포${m.count(d.stores.length ? `${d.stores.length}개점` : "전체")}`,
    (d.stores.length
      ? m.chips(d.stores.map(([name, type]) => m.chip(`${name}${tag(type)}${ui.badge("on", "운영")}`)))
      : m.chips([m.chip("전체 점포")])) + `<div class="mt-[8px]"><p class="text-[13px] leading-[1.6] text-erp-label">대상 점포를 고르지 않으면 표준 상품 리스트를 건 모든 점포에 보입니다. 점포를 고르면 그중 고른 점포에만 보입니다.</p></div>`,
    `<button type="button" data-dialog="${mapId}" class="inline-flex h-[26px] shrink-0 items-center justify-center rounded-[2px] border border-erp-brand bg-white px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle">대상 점포 설정</button>`,
  );

  // ── 오른쪽: 주문 화면 미리보기 — 옵션을 고르면 손님 결제 금액이 바뀐다(PREVIEW_SCRIPT). 수량을 올려도 추가 가격은 한 번이다 ──
  let grp = 0;
  const pill = (labelHtml) =>
    labelHtml.replace('<label class="flex items-center gap-[8px] text-[14px] text-erp-ink">', '<label class="flex h-[34px] items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white px-[10px] text-[14px] text-erp-ink transition-[border-color] duration-150 ease-out has-checked:border-erp-brand">');
  const plus = (n) => (n ? ` <span class="text-erp-label tabular-nums">+${n.toLocaleString("ko-KR")}</span>` : "");
  const STEP = "grid size-[24px] place-items-center rounded-[2px] border border-erp-button-line bg-white text-[14px] text-erp-ink disabled:opacity-40";
  const pvSet = ([name, required, multiple, opts]) => {
    const g = `pv${++grp}`;
    const a = (price) => ({ "data-price": price, "data-grp": g, "data-single": String(!multiple) });
    const items = opts
      .filter((o) => o[5])
      .map(([oname, , price, max, dflt]) => {
        // 기본 수량이 있으면 그 수로 시작하고 1 밑으로 내릴 수 없다. 기본 수량만큼은 금액에 들어 있어 넘겨 더한 개수만큼만 추가 가격을 더하고, 기본 수량 밑으로 내려도 금액은 줄지 않는다. 없으면 0 에서 시작하고 최대 수량까지 올려도 추가 가격은 한 번이다(2026-12-10 사용자 지정)
        const n0 = max && dflt ? Math.min(max, dflt) : 0, min = n0 ? 1 : 0;
        return max
          ? `<span data-pvq data-max="${max}" data-min="${min}" data-per="${n0}" data-price="${price}" data-grp="${g}" data-single="${!multiple}" class="flex h-[34px] items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white pr-[6px] pl-[10px] text-[14px] text-erp-ink transition-[border-color] duration-150 ease-out${n0 ? " border-erp-brand" : ""}">${oname}${plus(price)}<button type="button" data-step="-1" aria-label="${oname} 빼기" class="${STEP}"${n0 > min ? "" : " disabled"}>−</button><b data-n class="w-[14px] text-center font-semibold tabular-nums">${n0}</b><button type="button" data-step="1" aria-label="${oname} 더하기" class="${STEP}"${n0 >= max ? " disabled" : ""}>+</button><span data-maxt class="text-[12px] ${n0 >= max ? "text-erp-off" : "text-erp-label"}">최대 ${max}개</span></span>`
          : pill(multiple ? ui.checkbox(A, `${oname}${plus(price)}`, !!dflt, a(price)) : ui.radio(`${oname}${plus(price)}`, g, !!dflt, a(price)));
      })
      .join("");
    return `<div class="flex flex-col gap-[8px]"><div class="flex items-center gap-[6px]"><span class="text-[14px] font-semibold">${name}</span>${tag(required ? "필수" : "선택")}</div><div class="flex flex-wrap gap-[6px]">${items}</div></div>`;
  };
  const pvBundles = d.bundles
    .filter((b) => b[1].length || isSet)
    .map(
      ([title, sets]) =>
        `<div class="flex flex-col gap-[12px] border-t border-erp-divider pt-[12px]">${title ? `<p class="text-[14px] font-semibold text-erp-ink">${title.split(" · ")[0]}</p>` : ""}${sets.length ? sets.map(pvSet).join("") : m.empty("고를 옵션이 없습니다.")}</div>`,
    )
    .join("");
  // aside 로 감싼다 — 미리보기 라디오를 erp.js 목록 거르기가 옵션 · 가격 표의 거르기 칸으로 잡지 않게
  const preview = `<aside aria-label="주문 화면 미리보기" class="sticky top-0">${roundBox(
    "주문 화면 미리보기",
    `<div data-pv data-base="${d.price}" class="flex flex-col gap-[12px]"><div class="flex flex-col gap-[4px] rounded-[2px] border border-erp-thead-line bg-erp-thead-bg p-[12px]"><span class="text-[15px] font-semibold text-erp-ink">${d.name}</span><span class="text-[13px] leading-[1.5] text-erp-label">${d.desc}</span><span class="text-[14px] font-semibold tabular-nums">${won(d.price)}</span></div>${pvBundles}<div class="flex items-center justify-between rounded-[2px] border border-erp-brand px-[12px] py-[10px]"><span class="text-[14px] font-medium text-erp-label">손님 결제 금액</span><b data-total class="text-[18px] font-semibold tabular-nums">${won(d.price)}</b></div></div>`,
  )}</aside>`;

  // ── 확인창 ──
  const deleteDialog = d.del
    ? x.dialog(
        deleteId,
        "이 상품을 삭제하시겠습니까?",
        c.warnBand("삭제하면 복구할 수 없습니다."),
        ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { href: href(R, "products.html") }),
      )
    : "";
  const mapDialog = x.dialog(
    mapId,
    "대상 점포 설정",
    `<div class="mb-[12px]"><p class="text-[13px] leading-[1.6] text-erp-label">대상 점포를 고르지 않으면 표준 상품 리스트를 건 모든 점포에 보입니다. 점포를 고르면 그중 고른 점포에만 보입니다.</p></div>` +
    c.storePicker(A, { label: "대상 점포 찾기", clearLabel: "전체 제거", bulk: STORE_POOL, picked: d.picked }),
    ui.button("취소", { variant: "off", "data-close": true }) + ui.button("저장", { "data-close": true }),
    "w-[640px]",
  );
  const status = m.statusDialogs("상품을 활성으로 바꾸시겠습니까?", "상품을 비활성으로 바꾸시겠습니까?", "비활성 상품은 부가서비스와 점포에 보이지 않습니다.");

  const left = info + links + options + prices;
  const right = category + lists + stores + preview;
  const body = ui.detailBody(
    `<div class="flex flex-col gap-[12px]">${head}${offBand}${strip}</div><div class="grid grid-cols-[7fr_5fr] gap-[24px]"><div class="flex min-w-0 flex-col gap-[24px] self-start">${left}</div><div class="flex min-w-0 flex-col gap-[24px]">${right}</div></div>` +
      deleteDialog +
      mapDialog +
      status,
  );

  const TITLES = { act: "상품 상세", off: "상품 상세 · 비활성", never: "상품 상세 · 한 번도 활성화 안 함", was: "상품 상세 · 활성화했다가 비활성", set: "상품 상세 · 세트 상품" };
  return {
    title: TITLES[sample],
    html: ui.erpFrame({ header: erpHeader(A, R), title: "상품 정보 관리", body: body + m.STATUS_SCRIPT + PREVIEW_SCRIPT }),
  };
};

// 주문 화면 미리보기 — 단일선택 SET 은 하나만 고른다(수량 옵션을 올리면 같은 SET 의 다른 옵션이 풀린다). 수량은 0 ~ 최대, 최대에 닿으면 [+]가 막히고 「최대 N개」가 빨갛게.
// 기본 수량이 있는 옵션은 1 ~ 최대이고 기본 수량을 넘겨 더한 개수만큼 추가 가격을 더한다(2026-12-10 사용자 지정)
const PREVIEW_SCRIPT = `<script>
(() => {
  const pv = document.querySelector("[data-pv]");
  if (!pv) return;
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const total = () => {
    let sum = +pv.dataset.base;
    pv.querySelectorAll("input:checked").forEach((i) => (sum += +i.dataset.price));
    // 기본 수량이 있으면 넘겨 더한 개수만큼 추가 가격을 더하고(기본 수량 밑으로 내려도 줄지 않는다), 없으면 한 번
    pv.querySelectorAll("[data-pvq]").forEach((q) => { const n = +q.querySelector("[data-n]").textContent; if (n > 0) sum += +q.dataset.price * (+q.dataset.per ? Math.max(0, n - q.dataset.per) : 1); });
    pv.querySelector("[data-total]").textContent = won(sum);
  };
  // force — 단일선택 SET 에서 다른 옵션을 골라 비울 때는 기본 수량이 있어도 0 으로
  const setQty = (q, n, force) => {
    const max = +q.dataset.max;
    n = Math.max(force ? 0 : +q.dataset.min, Math.min(max, n));
    q.querySelector("[data-n]").textContent = n;
    q.querySelector('[data-step="-1"]').disabled = n <= +q.dataset.min;
    q.querySelector('[data-step="1"]').disabled = n >= max;
    q.querySelector("[data-maxt]").classList.toggle("text-erp-off", n >= max);
    q.classList.toggle("border-erp-brand", n > 0);
  };
  const clearGroup = (g, keep) =>
    pv.querySelectorAll('[data-grp="' + g + '"]').forEach((el) => {
      if (el === keep) return;
      if (el.matches("[data-pvq]")) setQty(el, 0, true);
      else el.checked = false;
    });
  pv.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const q = b.closest("[data-pvq]");
    const n = +q.querySelector("[data-n]").textContent + +b.dataset.step;
    if (n > 0 && q.dataset.single === "true") clearGroup(q.dataset.grp, q);
    setQty(q, n);
    total();
  });
  pv.addEventListener("change", (e) => {
    const i = e.target.closest("input");
    if (!i) return;
    if (i.checked && i.dataset.single === "true") clearGroup(i.dataset.grp, i);
    total();
  });
  total();
})();
</script>`;

export default (ctx) => render(ctx);
