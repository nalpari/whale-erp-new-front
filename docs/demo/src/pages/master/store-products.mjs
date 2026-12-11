// 점포 상품 관리. 목업 docs/mockup/master/store-products.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음). 기능은 원래 화면 store-products.html 과 같다.
// 점포 하나를 찾기 선택칸으로 고르고 → 점포 적용(상품 방식 · 기본 · 기간 상품 리스트 · 리스트마다 일반 · 프로모션 가격 리스트)을 정하고 →
// 그 점포의 상품(노출 · 적용 가격 · 품절 · 판매 채널 · 옵션)과 카테고리 분류 사용을 본다. 근거: PL-6 · PL-36 · PL-38 ~ PL-43.
// 상품 탭은 카테고리 분류 탭처럼 선택칸으로 기본 · 기간 상품 리스트를 골라 그 리스트의 상품을 본다 — 기간 상품 리스트의 상품도 기간 전에 품절 · 판매 상태를
// 정한다(2026-12-09 사용자 지정). 품절 · 판매 상태는 점포 상품마다 하나라 같은 상품이 다른 리스트에도 있으면 함께 바뀐다.
// render 의 sample(목업 상태 · 점포를 화면으로 나눴다):
//   base(을지로점, 상품 리스트 방식) · unit(서초점, 단위 상품 방식) · empty(청담점, 기본 상품 리스트를 고르지 않아 상품 없음)
//   periods(기간 상품 리스트 7개 — 표 안 스크롤) · many(상품 30개 — 표 안 스크롤) · franchise(가맹 마스터 — 점포 적용은 보기만)
//   copied(다른 점포에 복사 뒤 일부 적용 안내 띠) · error(기간이 겹치거나 종료일이 앞선 채 고치는 중 — 저장하지 않은 변경)
// 목업 전용(목업 권한 · 목업 상태 줄, 보완안 · 1팀 작업 배지, 경로 표시, Q9 · 쟁점 3 꼬리표, 안내 · 도움말 문단)은 옮기지 않았다.
// 동작(점포 찾기 · 상품 방식 · 기간 줄 더하기 · 빼기 · 기간 상태 · 오류 다시 셈, 판매 채널 칩 · 품절 · 노출 다시 셈, 상품 거르기 · 일괄 처리,
// 옵션 펼치기, 카테고리 분류 사용)은 끝의 인라인 스크립트가 한다. 오늘은 목업과 같이 2026-11-30 으로 둔다.
// 수량 옵션의 기본 수량(2026-12-10 사용자 지정)은 상품 등록 · 수정에서 정한 값을 따르고, 옵션 줄에서 이 점포만 바꿀 수 있다(0 = 이 점포에서는 기본 선택 아님,
// 비우면 상품 값을 따른다, 최대 수량까지). 품절처럼 바로 저장하고 다른 상품 리스트의 같은 옵션 줄도 함께 바뀐다.
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { kv, storePicker, tag, warnBand } from "../../config-parts.mjs";
import { req } from "../../biz-form.mjs";
import { noticeBand } from "../../store-parts.mjs";
import { STORES, erpHeader } from "../../site.mjs";
import { PRICE_LISTS, PRODUCT_LISTS, PRODUCT_OPTIONS, href, nil, optionOf, productHref, productOf, won } from "../../master-parts.mjs";

const TODAY = "2026-11-30";
const CH = ["POS", "KIOSK", "테이블오더", "픽업오더", "QR오더"];
const listOf = (key) => PRODUCT_LISTS.find((l) => l[0] === key);
const SUMMER = listOf("summer")[1];
const BASIC = listOf("basic")[1];

// 상품 리스트마다 붙은 가격 리스트 — 고를 수 있는 것은 그 리스트에 붙은 것뿐이다(PL-34 · PL-36). 끝난 프로모션은 고를 수 없다
const PRICE = Object.fromEntries(
  PRODUCT_LISTS.map(([key, name]) => [
    name,
    {
      normal: PRICE_LISTS.filter((p) => p[3] === key && p[1] === "general").map((p) => p[2]),
      // 프로모션 선택지는 이름 — 상태만, 고르면 칸 아래에 적용 기간(「2026.12.01 ~ 2026.12.31」)을 보인다. 종료된 프로모션은 넣지 않는다(2026-12-09 사용자 지정)
      promo: PRICE_LISTS.filter((p) => p[3] === key && p[1] === "promotion" && p[5] !== "종료").map((p) => ({ name: p[2], label: `${p[2]} — ${p[5]}`, period: p[4].replaceAll("-", "."), off: false })),
    },
  ]),
);
// 목업 상태 「기간 상품 리스트 많음」 — 을지로점에 기간 상품 리스트 7개(종료 · 진행 중 · 예정)
const MANY = [
  [BASIC, "2026-11-01", "2026-11-15", "기본가"],
  ["겨울 메뉴", "2026-11-25", "2026-12-10", "겨울가"],
  ["크리스마스 메뉴", "2026-12-20", "2026-12-25", "기념일가"],
  ["신년 메뉴", "2026-12-31", "2027-01-03", "기념일가"],
  ["설 메뉴", "2027-02-14", "2027-02-18", "기념일가"],
  ["봄 메뉴", "2027-03-01", "2027-03-31", "봄가"],
  ["벚꽃 메뉴", "2027-04-01", "2027-04-10", "봄가"],
];
MANY.forEach(([name, , , price]) => (PRICE[name] ??= { normal: [price], promo: [] }));

// ── 브라우저와 함께 쓰는 셈(스크립트에 그대로 싣는다 — 바깥 값을 쓰지 않는다) ──
function periodState(p, today) {
  if (!p.from || !p.to) return "-";
  if (p.to < today) return "종료";
  if (p.from > today) return "예정";
  return "진행 중";
}
// 기간 오류 — 종료일이 시작일보다 앞서거나, 기간 상품 리스트끼리 기간이 겹치면 그 줄을 칠하고 아래 띠에 적는다
function periodErrors(ps) {
  const bad = {};
  const msgs = [];
  ps.forEach((p, i) =>
    ps.forEach((q, j) => {
      // 종료일이 앞선 줄은 겹침을 따지지 않는다(그 줄은 종료일 오류로만 알린다)
      const ok = (r) => r.from && r.to && r.from <= r.to;
      if (i < j && ok(p) && ok(q) && p.from <= q.to && q.from <= p.to) bad[i] = bad[j] = "overlap";
    }),
  );
  ps.forEach((p, i) => {
    const n = p.list || "상품 리스트 선택 전";
    if (p.from && p.to && p.to < p.from) {
      bad[i] = "rev";
      msgs.push("기간 " + (i + 1) + "(" + n + "): 종료일은 시작일 이후로 골라 주세요.");
    } else if (bad[i]) msgs.push("기간 " + (i + 1) + "(" + n + "): 다른 기간 상품 리스트와 기간이 겹칩니다.");
  });
  return { bad, msgs };
}
// 노출 — 막힌 이유(미배정 · 비활성 · 분류 미사용)가 있으면 안 보임, 판매 채널을 모두 끄면 안 보임, 일부 끄면 일부 안 보임.
// 품절은 보이되 주문만 막혀 노출로 센다(PL-38 · PL-39)
function visOf(blocked, offs, total) {
  if (blocked) return { k: "hide", why: "" };
  if (offs.length === total) return { k: "hide", why: "판매 중지(모든 채널)" };
  if (offs.length) return { k: "part", why: "판매 중지(" + offs.join(" · ") + ")" };
  return { k: "ok", why: "" };
}

// ── 자료 ──
// 옵션 줄의 최대 수량 · 상품 기본 수량은 상품 옵션(master-parts PRODUCT_OPTIONS)에서 읽는다 — max 0 이면 수량 옵션이 아니다
const qtyOf = (code, o) => {
  const hit = (PRODUCT_OPTIONS[code] ?? []).find((st) => st.name === o.grp)?.opts.find(([c]) => optionOf(c)[0] === o.name);
  return { max: hit?.[1] ?? 0, dq: hit?.[2] ?? 0 };
};
const prod = (code, price, src, cat, more = {}) => {
  const p = { code, name: productOf(code)[1], sample: productOf(code)[8], price, src, cat, sold: false, offs: [], block: [], opts: [], ...more };
  p.opts = p.opts.map((o) => ({ ...qtyOf(code, o), ...o }));
  return p;
};
// sdq = 이 점포에서 바꾼 기본 수량(null 이면 상품 값을 따른다)
const opt = (grp, name, note = "", sdq = null) => ({ grp, name, note, sold: false, offs: [], sdq });
const LATTE_OPTS = () => [opt("추가", "샷 추가"), opt("추가", "바닐라 시럽")];
const AMERICANO_OPTS = () => [opt("원두 선택", "디카페인 원두"), opt("추가", "샷 추가"), opt("추가", "바닐라 시럽")];
// 여름 메뉴의 상품(을지로점). 가격은 일반 가격 리스트 「역세권가」 값, 표준은 표준가격 그대로
const summerProducts = (R) => [
  // 을지로점은 아메리카노 샷 추가를 기본 2개로 바꿨다(상품 기본 1개) — 점포마다 기본 수량을 바꾸는 예시
  prod("PD000001", 3300, "일반", "아이스 커피 › 아메리카노", { opts: [opt("원두 선택", "디카페인 원두"), opt("추가", "샷 추가", "", 2), opt("추가", "바닐라 시럽")] }),
  prod("PD000002", 3800, "일반", "라떼 › 카페라떼", { offs: ["KIOSK"], opts: LATTE_OPTS() }),
  prod("PD000004", 4500, "일반", "아이스 커피 › 콜드브루", { sold: true, opts: [opt("얼음 양", "얼음 많이", "옵션 상품 비활성")] }),
  prod("PD000005", 4500, "표준", "", { block: [["카테고리 미배정 — 여름 카테고리의 분류에 배정되지 않았습니다.", "카테고리에서 배정 ›", href(R, "categories.html")]] }),
  prod("PD000003", 4000, "표준", "", { block: [["카테고리 미배정 — 여름 메뉴에 넣은 뒤 분류를 정하지 않았습니다.", "여름 카테고리 ›", href(R, "categories-list.html")]], opts: [opt("추가", "샷 추가")] }),
];
// 기본 메뉴의 상품(을지로점 기간 상품 리스트). 가격은 일반 가격 리스트 「기본가」 값, 카테고리는 기본 카테고리 분류
const basicProducts = () => [
  prod("PD000001", 3200, "일반", "커피 › 아메리카노", { opts: AMERICANO_OPTS() }),
  prod("PD000004", 4500, "일반", "커피 › 콜드브루", { opts: [opt("얼음 양", "얼음 많이", "옵션 상품 비활성")] }),
  prod("PD000002", 3600, "일반", "라떼 › 카페라떼", { opts: LATTE_OPTS() }),
  prod("PD000003", 4100, "일반", "라떼 › 카페라떼", { opts: [opt("추가", "샷 추가")] }),
  prod("PD000006", 3200, "표준", "베이커리", { opts: [opt("포장", "포장 봉투")] }),
];
// 그 밖의 기간 상품 리스트(기간 상품 리스트 많음) — 표준가격 그대로
const simpleProducts = () => [
  prod("PD000001", 3000, "표준", "커피 › 아메리카노", { opts: AMERICANO_OPTS() }),
  prod("PD000002", 3500, "표준", "커피 › 카페라떼", { opts: LATTE_OPTS() }),
  prod("PD000005", 4500, "표준", "시즌"),
  prod("PD000006", 3200, "표준", "시즌", { opts: [opt("포장", "포장 봉투")] }),
];
// 품절 · 판매 채널은 점포 상품마다 하나다 — 같은 상품이 여러 상품 리스트에 있으면 처음 것의 값을 함께 쓴다(옵션도 같은 상품의 것)
const linkLists = (plists) => {
  const first = {};
  plists.forEach((l) =>
    l.products.forEach((p) => {
      const f = (first[p.code] ??= p);
      if (f !== p) Object.assign(p, { sold: f.sold, offs: f.offs, opts: f.opts });
    }),
  );
  return plists;
};
// 상품 많음 — 여름 메뉴 5개에 25개를 더해 30개. 몇 개는 품절 · 판매 중지
const EXTRA = [["아이스티", 3000], ["레몬에이드", 4500], ["자몽에이드", 4800], ["녹차라떼", 4300], ["초코라떼", 4300], ["딸기스무디", 5300], ["망고스무디", 5300], ["플레인요거트", 5000], ["카라멜마키아토", 4600], ["카푸치노", 3800], ["에스프레소", 2800], ["돌체라떼", 4800], ["토피넛라떼", 4800], ["밀크티", 4500], ["고구마라떼", 4500], ["유자차", 4000], ["캐모마일", 3800], ["페퍼민트", 3800], ["얼그레이", 3800], ["크루아상", 3200], ["치즈케익", 4800], ["티라미수", 5500], ["마카롱", 2500], ["스콘", 3000], ["베이글", 3300]];
const extraProducts = () =>
  EXTRA.map(([name, price], i) => ({
    code: "PD" + String(101 + i).padStart(6, "0"),
    name,
    sample: "act",
    price,
    src: i % 4 === 0 ? "표준" : "일반",
    cat: i >= 19 ? "베이커리" : "음료 › " + (i < 8 ? "에이드 · 스무디" : "라떼 · 티"),
    sold: i % 7 === 3,
    offs: i % 6 === 2 ? ["KIOSK"] : i % 9 === 5 ? ["테이블오더", "QR오더"] : [],
    block: [],
    opts: i % 3 === 0 ? [opt("추가", "샷 추가")] : [],
  }));

// 카테고리 분류. 줄: [이름, 배정 상품 수, 하위 [[이름, 수, 본사 미사용?]]]. 하위가 있는 1단계는 상품을 직접 배정하지 않는다(PL-21)
const tree = (rows) => rows.map(([name, n, kids = []]) => ({ name, n, use: true, kids: kids.map(([kn, kc, hq]) => ({ name: kn, n: kc, use: !hq, hq: !!hq })) }));
const SUMMER_CAT = () => ({ key: SUMMER, catName: listOf("summer")[4], use: true, tree: tree([["아이스 커피", 0, [["아메리카노", 1], ["콜드브루", 1]]], ["라떼", 0, [["카페라떼", 1]]]]) });
const BASIC_CAT = () => ({ key: BASIC, catName: listOf("basic")[4], use: true, tree: tree([["커피", 0, [["아메리카노", 1], ["콜드브루", 1]]], ["라떼", 0, [["카페라떼", 2]]], ["베이커리", 1]]) });
const simpleCat = (list) => ({ key: list, catName: list.replace(" 메뉴", "") + " 카테고리", use: true, tree: tree([["커피", 0, [["아메리카노", 1], ["카페라떼", 1]]], ["시즌", 2]]) });

const storeRow = (code) => STORES.find((s) => s[0] === code);
const storeOf = (sample, R) => {
  if (sample === "unit") {
    const s = storeRow("ST000001");
    return {
      code: s[0], name: s[1], type: "직영",
      apply: { mode: "unit", base: null, periods: [] }, mapped: [], units: 5,
      products: [
        prod("PD000001", 3000, "표준", "커피 › 에스프레소", { opts: AMERICANO_OPTS() }),
        prod("PD000002", 3500, "표준", "논커피 › 라떼", { opts: LATTE_OPTS() }),
        prod("PD000009", 5500, "표준", "논커피 › 시즌", {
          block: [
            ["비활성 — 상품을 활성으로 바꿔야 보입니다.", "상품 상세 ›", productHref(R, "never")],
            ["분류 미사용(시즌) — 본사가 시즌 분류를 미사용으로 두었습니다.", "카테고리 ›", href(R, "categories.html")],
          ],
        }),
        // 대상 점포가 전체인 단위 상품은 모두 보인다 — 시즌 밤라떼 · 세트도(리뷰 반영). 비활성 · 분류 삭제라 부가서비스에는 안 보인다
        prod("PD000010", 5000, "표준", "", {
          block: [
            ["비활성 — 상품을 활성으로 바꿔야 보입니다.", "상품 상세 ›", productHref(R, "was")],
            ["카테고리 미배정 — 표준 카테고리 분류가 삭제되었습니다.", "카테고리 ›", href(R, "categories.html")],
          ],
        }),
        prod("PD000012", 9500, "표준", "", {
          block: [
            ["비활성 — 상품을 활성으로 바꿔야 보입니다.", "상품 상세 ›", productHref(R, "set")],
            ["카테고리 미배정 — 표준 카테고리 분류가 삭제되었습니다.", "카테고리 ›", href(R, "categories.html")],
          ],
        }),
      ],
      cats: [{ key: "std", catName: "표준 카테고리", use: true, tree: tree([["커피", 0, [["에스프레소", 1], ["콜드브루", 1]]], ["논커피", 0, [["라떼", 3], ["시즌", 1, true]]], ["베이커리", 1]]) }],
    };
  }
  if (sample === "empty") {
    const s = storeRow("ST000007");
    return { code: s[0], name: s[1], type: "가맹", apply: { mode: "list", base: null, periods: [] }, mapped: [SUMMER], products: [], cats: [] };
  }
  const s = storeRow("ST000005");
  const st = {
    code: s[0], name: s[1], type: "가맹",
    apply: { mode: "list", base: { list: SUMMER, normal: "역세권가", promo: "" }, periods: [{ list: BASIC, from: "2026-12-20", to: "2026-12-31", normal: "기본가", promo: "" }] },
    mapped: [SUMMER, BASIC], products: summerProducts(R), cats: [SUMMER_CAT(), BASIC_CAT()],
  };
  if (sample === "many") st.products.push(...extraProducts());
  st.plists = [{ key: SUMMER, products: st.products }, { key: BASIC, products: basicProducts() }];
  if (sample === "periods") {
    st.apply.periods = MANY.map(([list, from, to, normal]) => ({ list, from, to, normal, promo: "" }));
    st.mapped = [SUMMER, ...MANY.map((m) => m[0])];
    st.cats = [SUMMER_CAT(), BASIC_CAT(), ...MANY.slice(1).map((m) => simpleCat(m[0]))];
    st.plists.push(...MANY.slice(1).map((m) => ({ key: m[0], products: simpleProducts() })));
  }
  // 「단위 상품」 카드를 고르면 상품 · 카테고리 분류 탭이 단위 상품(std)으로 바뀐다 — 상품 리스트 선택칸은 숨긴다(단위 상품은 표준 상품 리스트 하나뿐, 2026-12-09 사용자 지정)
  const u = storeOf("unit", R);
  // 상품 리스트끼리만 묶는다 — 단위 상품 미리보기(std)는 서초점 단위 상품 그대로이고 저장된 리스트 줄과 상태를 나누지 않는다(리뷰 반영)
  linkLists(st.plists);
  st.plists.push({ key: "std", products: u.products, preview: true });
  st.cats.push({ ...u.cats[0], preview: true });
  return st;
};
// 상품 탭의 상품 리스트 — 상품 리스트 방식은 점포에 걸린 기본 · 기간 상품 리스트마다, 단위 상품 방식은 하나(std)
const plistsOf = (st) => st.plists ?? (st.products.length ? [{ key: "std", products: st.products }] : []);
// 선택칸 글자(상품 탭 · 카테고리 분류 탭 공통) — 「여름 메뉴 — 기본」, 「기본 메뉴 — 기간 12.20 ~ 12.31 · 예정」
const listLabel = (st, key) => {
  const a = st.apply;
  const short = (s) => s.slice(5).replace("-", ".");
  if (a.base?.list === key) return `${key} — 기본`;
  const p = a.periods.find((q) => q.list === key);
  return p ? `${key} — 기간 ${short(p.from)} ~ ${short(p.to)} · ${periodState(p, TODAY)}` : key;
};
// 고치는 중(error) — 저장된 것은 을지로점 그대로, 화면에는 겹치는 기간 · 종료일이 앞선 기간을 더한 채로 연다
const ERROR_DRAFT = [
  { list: BASIC, from: "2026-12-20", to: "2026-12-31", normal: "기본가", promo: "" },
  { list: BASIC, from: "2026-12-28", to: "2027-01-05", normal: "기본가", promo: "" },
  { list: SUMMER, from: "2027-02-10", to: "2027-02-01", normal: "역세권가", promo: "" },
];

// ── 부품 ──
const SELECT = `${ui.FIELD} appearance-none bg-[url(/icons/select-arrow.svg)] bg-[length:30px_30px] bg-[position:right_center] bg-no-repeat pr-[30px]`;
const sel = (a, options, value) =>
  `<select ${a} class="${SELECT}">${options.map((o) => `<option value="${o.v}"${o.period ? ` data-period="${o.period}"` : ""}${o.v === value ? " selected" : ""}${o.off ? " disabled" : ""}>${o.t}</option>`).join("")}</select>`;
const listOpts = (mapped) => [{ v: "", t: "선택" }, ...mapped.map((n) => ({ v: n, t: n }))];
const normalOpts = (list) => [{ v: "", t: "선택 안 함 (표준가격)" }, ...(PRICE[list]?.normal ?? []).map((n) => ({ v: n, t: n }))];
const promoOpts = (list) => [{ v: "", t: "선택 안 함" }, ...(PRICE[list]?.promo ?? []).map((p) => ({ v: p.name, t: p.label, period: p.period, off: p.off }))];
const promoLabel = (list, name) => PRICE[list]?.promo.find((p) => p.name === name)?.label ?? name;
// 프로모션 기간 칸 — 기간 칸처럼 날짜칸 둘(읽기 전용). 프로모션을 고르면 그 적용 기간이 채워지고, 고르지 않으면 비운다(2026-12-09 사용자 지정)
const promoPeriod = (list, name) => PRICE[list]?.promo.find((p) => p.name === name)?.period ?? "";
const RO_FIELD = `${ui.FIELD} bg-erp-thead-bg`;
const periodBox = (period, label = "프로모션") => {
  const [from = "", to = ""] = period ? period.split(" ~ ") : [];
  return `<div data-promo-period class="flex items-center gap-[6px]"><input readonly class="${RO_FIELD} w-[104px]" aria-label="${label} 시작일" value="${from}"><span class="text-erp-label">~</span><input readonly class="${RO_FIELD} w-[104px]" aria-label="${label} 종료일" value="${to}"></div>`;
};
const promoText = (list, name) => (name ? promoLabel(list, name) : "선택 안 함");

// 표 — 공통 표(ui.dataTable)와 같은 선 · 바탕이고, 줄에 동작 단서를 달려고 직접 그린다
const thead = (cols) =>
  `<colgroup>${cols.map((c) => (c.w ? `<col class="${c.w}">` : "<col>")).join("")}</colgroup><thead><tr class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg">${cols
    .map((c) => `<th scope="col" class="px-[10px] text-center font-medium text-erp-thead-text">${c.h}</th>`)
    .join("")}</tr></thead>`;
const TABLE = "w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]";
// 표 영역 안에서만 세로로 민다(열 이름 줄 고정). 위아래 선은 감싸는 상자가 긋는다(변경이력 팝업 표와 같은 방식)
const scrollBox = (maxH, table, attr = "") =>
  `<div ${attr} class="${maxH} overflow-y-auto overscroll-contain border-y border-erp-thead-line [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1] [&_thead]:shadow-[0_1px_0_var(--color-erp-thead-line)] [&_thead_tr]:border-y-0">${table}</div>`;

// 켜고 끄는 스위치(extra.toggle 과 같은 생김새) — 줄 단서와 막힘을 달 수 있게 직접 그린다
const sw = (label, checked, a = "", disabled = false, title = "") =>
  `<label class="inline-flex items-center gap-[8px] text-[14px] text-erp-ink"${title ? ` title="${title}"` : ""}><span class="relative inline-flex h-[20px] w-[36px] shrink-0"><input type="checkbox" role="switch" ${a} class="peer absolute inset-0 appearance-none rounded-full bg-erp-field-line transition-colors duration-150 ease-out checked:bg-erp-brand disabled:cursor-not-allowed disabled:opacity-40"${checked ? " checked" : ""}${disabled ? " disabled" : ""}><span class="pointer-events-none absolute top-[2px] left-[2px] size-[16px] rounded-full bg-white transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:translate-x-[16px] motion-reduce:transition-none"></span></span>${label}</label>`;
const sr = (t) => `<span class="sr-only">${t}</span>`;

// 점포 유형 꼬리표(DESIGN StoreTypeTag) — 글자 · 선은 같고 바탕만 가른다
const typeTag = (t) =>
  `<span class="inline-block shrink-0 rounded-[2px] border border-erp-thead-line px-[4px] py-px text-[12px] font-medium whitespace-nowrap text-erp-sub ${t === "직영" ? "bg-erp-on-bg" : "bg-erp-thead-bg"}">${t}</span>`;

// 기간 상태 — 진행 중은 파랑, 예정은 회색 꼬리표, 종료는 흐린 글자(끝난 일)
const STATE_HTML = { "진행 중": ui.badge("on", "진행 중"), 예정: tag("예정"), 종료: `<span class="text-erp-muted">종료</span>`, "-": nil };
// 노출 — 노출은 파랑, 일부 안 보임은 회색 꼬리표, 안 보임은 회색 배지(줄 왼쪽 빨간 선으로 손볼 줄임을 보인다)
const VIS_HTML = { ok: ui.badge("on", "노출"), part: tag("일부 안 보임"), hide: ui.badge("closed", "안 보임") };
const SOLD = ui.badge("off", "품절");
// 옵션 줄의 기본 수량 칸 — 수량 옵션만. 비우면 상품 값(placeholder), 바꾸면 옆 글이 「이 점포만 · 상품 기본 N개」가 된다
const dqNote = (o) => (o.sdq == null ? `상품 기본 ${o.dq}개` : `이 점포만 바꿈 · 상품 기본 ${o.dq}개`);
const dqCell = (o) =>
  o.max > 0
    ? `<div class="flex items-center gap-[6px] text-[13px] text-erp-ink"><span class="font-medium text-erp-label">기본 수량</span><span class="w-[44px]"><input data-dq data-dq-max="${o.max}" data-dq-base="${o.dq}" inputmode="numeric" maxlength="2" placeholder="${o.dq}" aria-label="${o.name} 기본 수량(비우면 상품 값)" value="${o.sdq ?? ""}" autocomplete="off" class="${ui.FIELD_BOX} h-[30px] pl-[8px] pr-[8px] text-right"></span>개<span data-dq-note class="text-erp-label">${dqNote(o)}</span></div>`
    : "";

// 판매 채널 칩 — 누르면 켜고 끈다(바로 저장). 끈 채널은 회색 바탕에 줄을 긋는다
const chip = (c, on, name) =>
  `<button type="button" data-ch="${c}" aria-pressed="${on}" aria-label="${name} ${c} 판매" class="h-[26px] shrink-0 rounded-[2px] border border-erp-field-line bg-erp-thead-bg px-[8px] text-[13px] text-erp-muted line-through transition-colors duration-150 ease-out hover:border-erp-brand aria-pressed:border-erp-brand aria-pressed:bg-white aria-pressed:font-medium aria-pressed:text-erp-ink aria-pressed:no-underline">${c}</button>`;
const chips = (item) => `<div class="flex flex-wrap gap-[4px]">${CH.map((c) => chip(c, !item.offs.includes(c), item.name)).join("")}</div>`;

// ── 점포 고르기 — 찾기 선택칸(직영 · 가맹 묶음, 점포명 · 코드로 거름). 데모에 화면이 있는 점포만 열린다 ──
const PAGES = {
  bp: { ST000005: "store-products.html", ST000001: "store-products-unit.html", ST000007: "store-products-empty.html" },
  fr: { ST000005: "store-products-franchise.html" },
};
const storePick = (A, R, st, role) => {
  const pages = PAGES[role];
  const pool = STORES.filter((s) => role === "bp" || s[2] === "가맹점포");
  const option = ([code, name]) => {
    const page = pages[code];
    const cls = "flex w-full items-center gap-[10px] rounded-[2px] px-[10px] py-[8px] text-left text-[14px]";
    return page
      ? `<a href="${href(R, page)}" role="option" aria-selected="${code === st.code}" data-search="${name} ${code}" class="${cls} text-erp-ink hover:bg-erp-thead-bg aria-selected:bg-erp-thead-bg aria-selected:font-semibold"><span class="min-w-0 flex-1 truncate">${name}</span><span class="shrink-0 text-[12px] font-normal text-erp-muted">${code}</span></a>`
      : `<div role="option" aria-disabled="true" aria-selected="false" data-search="${name} ${code}" title="데모에 이 점포 화면은 없습니다." class="${cls} cursor-not-allowed text-erp-muted"><span class="min-w-0 flex-1 truncate">${name}</span><span class="shrink-0 text-[12px]">${code}</span></div>`;
  };
  const groups = ["직영점포", "가맹점포"]
    .map((t) => [t, pool.filter((s) => s[2] === t)])
    .filter(([, xs]) => xs.length)
    .map(([t, xs]) => `<div data-spp-grp><p class="px-[10px] pt-[8px] pb-[4px] text-[12px] font-medium text-erp-label">${t} · <span data-spp-n>${xs.length}</span></p>${xs.map(option).join("")}</div>`)
    .join("");
  return `<div class="relative" data-spp>
    <button type="button" data-spp-btn aria-haspopup="listbox" aria-expanded="false" aria-label="점포 선택" class="flex h-[34px] w-[320px] items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white pl-[10px] text-left text-[14px] text-erp-ink transition-[border-color] duration-150 ease-out hover:border-erp-brand aria-expanded:border-erp-brand"><span class="min-w-0 flex-1 truncate font-medium">${st.name}</span><span class="shrink-0 text-[13px] text-erp-label">${st.code}</span>${ui.img(A, "select-arrow.svg", 30, 30, "shrink-0")}</button>
    <div data-spp-pop hidden class="absolute top-[calc(100%+4px)] left-0 z-20 flex w-[320px] flex-col gap-[6px] rounded-[2px] border border-[#ebebeb] bg-white p-[6px] shadow-[0_2px_6px_rgba(40,47,55,0.08)]">
      <input type="text" data-spp-q aria-label="점포 찾기" placeholder="점포명 또는 점포코드" autocomplete="off" class="${ui.FIELD}">
      <div role="listbox" aria-label="점포" class="max-h-[288px] overflow-y-auto overscroll-contain">${groups}<p data-spp-none hidden class="px-[10px] py-[14px] text-center text-[13px] text-erp-label">찾는 점포가 없습니다.</p></div>
    </div>
  </div>`;
};

// ── 점포 적용 ──
const priceText = (p) => (p.list ? `일반 ${p.normal || "선택 안 함(표준가격)"}${p.promo ? ` · 프로모션 ${p.promo}` : ""}` : "");
const modeCard = (m, label, on) =>
  `<button type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-sp-mode="${m}" class="group flex h-[42px] w-[200px] items-center gap-[10px] rounded-[2px] border border-erp-panel-line bg-white px-[14px] text-[14px] text-erp-ink transition-colors duration-150 ease-out hover:border-erp-brand aria-checked:border-erp-brand aria-checked:bg-erp-thead-bg aria-checked:font-semibold"><span class="grid size-[18px] shrink-0 place-items-center rounded-full border border-erp-field-line bg-white transition-colors duration-150 group-aria-checked:border-erp-brand"><span class="size-[8px] rounded-full bg-erp-brand opacity-0 transition-opacity duration-150 group-aria-checked:opacity-100"></span></span>${label}</button>`;
const label = (t, right = "") => `<div class="flex min-h-[34px] items-center gap-[8px]"><p class="text-[14px] font-medium text-erp-label">${t}</p>${right}</div>`;

const applySection = (A, R, st, { ro, draft, copyId }) => {
  const d = draft;
  const b = d.base ?? { list: "", normal: "", promo: "" };
  const cell = (html, cls = "px-[10px]") => `<td class="${cls}">${html}</td>`;
  // 보기만(가맹) — 고른 값을 글자로 보인다
  const text = (v) => v || nil;

  const mode = ro
    ? label("상품 방식", `<span class="text-[14px] text-erp-ink">${d.mode === "unit" ? "단위 상품" : "상품 리스트"}</span>`)
    : `<div class="flex flex-col gap-[8px]">${label("상품 방식")}<div role="radiogroup" aria-label="상품 방식" class="flex gap-[6px]">${modeCard("unit", "단위 상품", d.mode === "unit")}${modeCard("list", "상품 리스트", d.mode === "list")}</div></div>`;

  const unit = `<div data-mode-unit${d.mode === "unit" ? "" : " hidden"} class="border-t border-erp-thead-line">${ui.detailTable(null, [
    // 2026-12-09 기초정보 회의: 단위 상품은 대상 점포가 전체(기본)이거나 이 점포를 고른 것이 보인다. 표준 상품 리스트 · 프로모션 가격 리스트도 만든다(회의 7번)
    ["상품", `<span class="inline-flex items-center gap-[6px]">표준 상품 리스트</span>${st.apply.mode === "unit" ? `<span class="text-erp-label">대상 점포가 전체이거나 이 점포를 고른 단위 상품 ${st.units}개</span>` : ""}${ui.link("단위 상품 보기 ›", href(R, "products.html"))}`],
    ["카테고리", "표준 카테고리"],
    ["가격", "표준가격"],
    // 이름은 「프로모션」 — 상세 표 이름 칸(110px, 여백 빼면 86px)에 「프로모션 가격 리스트」가 들어가지 않아 말줄임으로 잘렸다(2026-12-09 사용자 지정)
    ["프로모션", ro ? "선택 안 함" : `<span data-promo-wrap class="flex items-center gap-[12px]"><label class="w-[300px]">${sel('data-unit-promo aria-label="표준 상품 리스트 프로모션 가격 리스트"', [{ v: "", t: "선택 안 함" }, ...PRICE_LISTS.filter((p) => p[3] === "std" && p[1] === "promotion" && p[5] !== "종료").map((p) => ({ v: p[2], t: `${p[2]} — ${p[5]}`, period: p[4].replaceAll("-", ".") }))], "")}</label>${periodBox("", "표준 상품 리스트 프로모션")}</span><span class="text-[13px] text-erp-label">기간 안에는 표준가격 대신 이 가격이 적용됩니다.</span>`, !ro],
    // ↑ 선택칸 · 날짜칸(34px)이 든 줄은 multiline 으로 둔다 — 46px 고정 줄은 안쪽 여백(12px)을 빼면 22px 라 칸이 위아래로 잘렸다(2026-12-09 사용자 지정)
  ])}</div>`;

  const baseCols = [{ h: "상품 리스트" }, { h: "일반 가격 리스트", w: "w-[260px]" }, { h: "프로모션 가격 리스트", w: "w-[260px]" }, { h: "프로모션 기간", w: "w-[260px]" }];
  const baseRow = ro
    ? `<tr class="h-[46px] border-b border-erp-thead-line">${cell(text(b.list))}${cell(text(b.list && (b.normal || "선택 안 함 (표준가격)")))}${cell(b.list ? promoText(b.list, b.promo) : text(""))}${cell(promoPeriod(b.list, b.promo))}</tr>`
    : `<tr data-brow class="h-[46px] border-b border-erp-thead-line">${cell(sel('data-f="list" aria-label="기본 상품 리스트"', listOpts(st.mapped), b.list))}${cell(sel('data-f="normal" aria-label="기본 상품 리스트 일반 가격 리스트"', normalOpts(b.list), b.normal))}${cell(sel('data-f="promo" aria-label="기본 상품 리스트 프로모션 가격 리스트"', promoOpts(b.list), b.promo))}${cell(periodBox(promoPeriod(b.list, b.promo), "기본 상품 리스트 프로모션"))}</tr>`;

  const { bad, msgs } = periodErrors(d.periods);
  // 열이 많아 모든 열에 폭을 주고, 합이 표 상자보다 넓으면 표 상자 안에서 가로로 민다(DataTable minWidth 와 같은 방식) — 선택칸 글자가 잘리지 않게(2026-12-09 사용자 지정)
  const pCols = [
    { h: "상품 리스트", w: "w-[200px]" },
    { h: "기간", w: "w-[340px]" },
    { h: "상태", w: "w-[90px]" },
    { h: "일반 가격 리스트", w: "w-[210px]" },
    { h: "프로모션 가격 리스트", w: "w-[240px]" },
    { h: "프로모션 기간", w: "w-[260px]" },
    ...(ro ? [] : [{ h: sr("빼기"), w: "w-[80px]" }]),
  ];
  const periodRow = (p, i, spare = false) =>
    ro
      ? `<tr class="h-[46px] border-b border-erp-thead-line">${cell(p.list)}${cell(`${p.from} ~ ${p.to}`, "px-[10px] text-center")}${cell(STATE_HTML[periodState(p, TODAY)], "text-center")}${cell(p.normal || "선택 안 함 (표준가격)")}${cell(promoText(p.list, p.promo))}${cell(promoPeriod(p.list, p.promo))}</tr>`
      : `<tr data-prow${spare ? " data-spare hidden" : ""}${bad[i] ? " data-err" : ""} class="h-[46px] border-b border-erp-thead-line data-[err]:bg-erp-off-bg">` +
        cell(sel(`data-f="list" aria-label="기간 상품 리스트 ${spare ? "" : i + 1}"`, listOpts(st.mapped), p.list)) +
        cell(`<div class="flex items-center gap-[6px]"><div class="w-[140px]" data-f="from">${ui.dateField(A, { label: "시작일", value: p.from })}</div><span class="text-erp-label">~</span><div class="w-[140px]" data-f="to">${ui.dateField(A, { label: "종료일", value: p.to })}</div></div>`) +
        cell(STATE_HTML[periodState(p, TODAY)], "text-center") +
        cell(sel('data-f="normal" aria-label="기간 상품 리스트 일반 가격 리스트"', normalOpts(p.list), p.normal)) +
        cell(sel('data-f="promo" aria-label="기간 상품 리스트 프로모션 가격 리스트"', promoOpts(p.list), p.promo)) +
        cell(periodBox(promoPeriod(p.list, p.promo))) +
        cell(ui.rowButton("빼기", { "data-pdel": true }), "text-center") +
        `</tr>`;
  const blank = { list: "", from: "", to: "", normal: "", promo: "" };
  // [추가]로 열 줄을 미리 그려 둔다 — 날짜칸 달력은 처음 그릴 때 붙으므로(erp.js)
  const spares = ro ? "" : Array.from({ length: 5 }, () => periodRow(blank, 0, true)).join("");
  const none = `<tr data-pnone${d.periods.length ? " hidden" : ""}><td colspan="${pCols.length}" class="h-[92px] text-center text-erp-muted">등록된 기간 상품 리스트가 없습니다.</td></tr>`;
  const periodTable = scrollBox(
    "max-h-[276px]",
    `<table class="${TABLE} ${ro ? "min-w-[1340px]" : "min-w-[1420px]"}">${thead(pCols)}<tbody class="text-erp-ink">${none}${d.periods.map((p, i) => periodRow(p, i)).join("")}${spares}</tbody></table>`,
    "data-ptbl",
  );

  const allMsgs = [...(d.mode === "list" && !b.list ? ["기본 상품 리스트를 고르지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다."] : []), ...msgs];
  const list = `<div data-mode-list${d.mode === "list" ? "" : " hidden"} class="flex flex-col gap-[18px]">
    <div class="flex flex-col gap-[8px]">${label("기본 상품 리스트")}<table class="${TABLE}">${thead(baseCols)}<tbody class="text-erp-ink">${baseRow}</tbody></table></div>
    <div class="flex flex-col gap-[8px]">${label("기간 상품 리스트", `<span data-pcnt class="text-[14px] text-erp-label">${d.periods.length}개</span>${ro ? "" : `<span class="ml-auto">${ui.button("기간 상품 리스트 추가", { variant: "soft", "data-padd": true })}</span>`}`)}${periodTable}</div>
  </div>`;
  const band = `<div data-perr role="alert" class="flex flex-col rounded-[2px] border border-erp-off bg-erp-off-bg px-[16px] py-[12px] text-[14px] leading-[1.6] font-medium text-erp-off"${allMsgs.length ? "" : " hidden"}>${allMsgs.map((m) => `<p>${m}</p>`).join("")}</div>`;
  const dirty = JSON.stringify(d) !== JSON.stringify(st.apply);
  const foot = ro
    ? ""
    : `<div class="flex items-center gap-[6px]">${x.dialogTrigger("다른 점포에 복사", copyId, "soft")}<span class="flex-1"></span><span data-dirty class="mr-[6px] text-[13px] text-erp-label"${dirty ? "" : " hidden"}>저장하지 않은 변경이 있습니다.</span>${ui.button("되돌리기", { variant: "off", "data-sp-reset": true })}${ui.button("저장", { "data-sp-save": true, "data-toast": "" })}</div>`;

  return `<section class="flex flex-col gap-[12px]">
    ${ui.sectionHead(`점포 적용${ro ? `<span class="ml-[10px] inline-flex align-middle">${tag("본사가 정합니다")}</span>` : ""}`)}
    <div data-apply${ro ? "" : " data-editable"} data-mode="${d.mode}" class="flex flex-col gap-[18px] rounded-[2px] border border-erp-panel-line bg-white px-[16px] py-[20px]">
      ${mode}${ro && d.mode === "unit" ? unit.replace(" hidden", "") : ro ? list : unit + list}${band}${foot}
    </div>
  </section>`;
};

// ── 상품 탭 ──
const productsPanel = (A, R, st, role) => {
  if (!st.products.length) {
    const why =
      st.apply.mode === "list" && !st.apply.base
        ? st.mapped.length
          ? `매핑된 상품 리스트(${st.mapped.join(" · ")})는 있지만 기본 상품 리스트를 고르지 않았습니다.`
          : "이 점포에 매핑된 상품 리스트가 없습니다."
        : "대상 점포가 전체이거나 이 점포를 고른 단위 상품이 없습니다.";
    const go = role === "bp" && st.apply.mode === "list" ? `<div class="mt-[12px]">${ui.button("기본 상품 리스트 고르기", { "data-go-base": true })}</div>` : "";
    return `<div class="flex min-h-[220px] flex-col items-center justify-center gap-[6px] rounded-[2px] border border-erp-thead-line text-center text-[14px]"><p class="font-medium text-erp-ink">이 점포에 보이는 상품이 없습니다.</p><p class="text-erp-label">${why}</p>${go}</div>`;
  }
  // 줄은 모든 상품 리스트의 것을 그려 두고, 선택칸에서 고른 리스트의 줄만 보인다(처음은 첫 리스트 — 기본 상품 리스트)
  const lists = plistsOf(st);
  const first = lists[0].key;
  const allRows = lists.flatMap((l) => l.products.map((p) => ({ p, list: l.key, v: visOf(p.block.length > 0, p.offs, CH.length) })));
  const rows = allRows.filter((r) => r.list === first);
  const c = { all: rows.length, show: rows.filter((r) => r.v.k === "ok").length, sold: rows.filter((r) => r.p.sold).length };
  c.hide = c.all - c.show;
  const seg = [["all", "전체"], ["show", "노출"], ["hide", "안 보임"], ["sold", "품절"]]
    .map(
      ([k, t], i) =>
        `<button type="button" data-pf="${k}" aria-pressed="${i === 0}" class="flex h-[32px] items-center gap-[6px] px-[12px] text-[14px] text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink ${i ? "border-l border-erp-button-line" : ""}">${t}<span data-pc="${k}" class="${k === "hide" ? "text-erp-off" : ""}">${c[k]}</span></button>`,
    )
    .join("");
  // 상품 리스트 선택칸 — 카테고리 분류 탭과 같은 자리 · 모양. 기간 상품 리스트의 상품도 기간 전에 품절 · 판매 상태를 미리 정한다(2026-12-09 사용자 지정)
  // 기간 상품 리스트를 골라도 「…는 기간(…)에만 이 점포에 보입니다」 띠는 두지 않는다 — 선택칸 글자에 기간 · 상태가 이미 있다(2026-12-09 사용자 지정)
  const periodBand = () => "";
  const pickList =
    first === "std"
      ? ""
      : `<div data-plist-wrap class="flex items-center gap-[10px]"><label class="flex items-center gap-[10px]"><span class="text-[14px] font-medium text-erp-label">상품 리스트</span><span class="w-[360px]">${sel("data-plist", lists.filter((l) => !l.preview).map((l) => ({ v: l.key, t: listLabel(st, l.key) })), first)}</span></label><p class="ml-auto text-[13px] text-erp-label">품절 · 판매 상태는 점포 상품마다 하나입니다 — 같은 상품이 다른 상품 리스트에도 있으면 함께 바뀝니다.</p></div>${lists.map((l) => periodBand(l.key)).join("")}`;
  const tools = `<div class="flex items-center gap-[10px]">
    <div class="w-[260px]">${ui.searchField(A, { placeholder: "상품명 · 상품 코드", label: "상품 찾기" }).replace('type="search"', 'type="text" data-pq autocomplete="off"')}</div>
    <div role="group" aria-label="노출 상태" class="flex shrink-0 overflow-hidden rounded-[2px] border border-erp-button-line">${seg}</div>
    <p class="ml-auto text-[14px] text-erp-ink">총 <b class="font-semibold" data-ptotal>${rows.length}</b> 건</p>
  </div>`;
  // 체크한 상품을 한꺼번에 — 품절 · 품절 해제 · 채널별 판매 켜기 · 끄기(가맹 역할도 된다)
  const bar = `<div data-bulk hidden class="flex items-center gap-[6px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[12px] py-[6px] text-[14px]">
    <b class="font-semibold" data-bulkn>0개 선택</b><span class="mx-[6px] h-[14px] w-px bg-[#d9d9d9]"></span>
    ${ui.rowButton("품절", { "data-bulk-act": "sold" })}${ui.rowButton("품절 해제", { "data-bulk-act": "unsold" })}<span class="mx-[6px] h-[14px] w-px bg-[#d9d9d9]"></span>
    <label class="w-[140px]">${sr("판매 채널")}${sel("data-bulk-ch", [{ v: "*", t: "모든 채널" }, ...CH.map((ch) => ({ v: ch, t: ch }))], "*")}</label>
    ${ui.rowButton("판매 켜기", { "data-bulk-act": "on" })}${ui.rowButton("판매 끄기", { "data-bulk-act": "off" })}
    <button type="button" data-bulk-act="clear" class="ml-auto text-erp-link hover:underline">선택 풀기</button>
  </div>`;

  const cols = [
    { h: ui.checkbox(A, sr("보이는 상품 모두 선택"), false, { "data-sp-pickall": true }).replace('class="flex', 'class="inline-flex'), w: "w-[52px]" },
    { h: "상품" },
    { h: "노출", w: "w-[300px]" },
    { h: "적용 가격", w: "w-[130px]" },
    { h: "품절", w: "w-[80px]" },
    { h: "판매 채널", w: "w-[340px]" },
    { h: "옵션", w: "w-[110px]" },
  ];
  const chev = `<svg viewBox="0 0 10 10" aria-hidden="true" class="ml-[4px] size-[10px] fill-none stroke-current transition-transform duration-150 ease-out" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3.5l3 3 3-3"/></svg>`;
  const body = allRows
    .map(({ p, v, list }, i) => {
      const why = p.block.length ? p.block.map(([w, t, u]) => `<p>${w} ${ui.link(t, u)}</p>`).join("") : v.why;
      const main =
        `<tr data-p="${i}" data-list="${list}" data-sync="${list === "std" ? "std|" : ""}${p.code}" data-k="${v.k}" data-block="${p.block.length ? 1 : 0}" data-name="${p.name}" data-code="${p.code}"${v.k === "ok" ? "" : " data-hide"}${list === first ? "" : " hidden"} class="border-b border-erp-thead-line [&[data-hide]>td:first-child]:shadow-[inset_3px_0_0_var(--color-erp-off)]">` +
        `<td class="h-[46px] text-center">${ui.checkbox(A, sr(`${p.name} 선택`), false, { "data-sp-pick": true }).replace('class="flex', 'class="inline-flex')}</td>` +
        `<td class="px-[10px] py-[8px] text-left"><div class="flex min-w-0 flex-col gap-[2px] leading-[1.3]"><span class="flex items-center gap-[6px]">${ui.link(p.name, productHref(R, p.sample))}<span data-soldtag${p.sold ? "" : " hidden"}>${SOLD}</span></span><span class="truncate text-[12px] text-erp-label">${p.code}${p.cat ? ` · ${p.cat}` : ""}</span></div></td>` +
        `<td class="px-[10px] py-[8px] text-left"><div class="flex flex-col items-start gap-[4px]"><span data-visbadge>${VIS_HTML[v.k]}</span><div data-why class="text-[13px] leading-[1.5] text-erp-label"${why ? "" : " hidden"}>${why}</div></div></td>` +
        `<td class="pr-[18px] text-right">${won(p.price)}<span class="block text-[12px] text-erp-label">${p.src === "일반" ? "일반 가격" : "표준가격"}</span></td>` +
        `<td class="text-center">${sw(sr(`${p.name} 품절`), p.sold, "data-sold")}</td>` +
        `<td class="px-[10px] py-[8px]">${chips(p)}</td>` +
        `<td class="text-center">${p.opts.length ? ui.rowButton(`옵션 ${p.opts.length}${chev}`, { "data-optbtn": true, "aria-expanded": "false" }) : nil}</td></tr>`;
      // 옵션 줄 — 옵션마다 품절 · 판매 채널을 따로 둔다
      const opts = p.opts
        .map(
          (o) =>
            `<tr data-opt-of="${i}" data-sync="${list === "std" ? "std|" : ""}${p.code}|${o.grp}|${o.name}" data-name="${p.name} ${o.name}" hidden class="border-b border-erp-thead-line bg-erp-thead-bg"><td></td>` +
            `<td class="h-[46px] px-[10px] text-left"><span class="flex items-center gap-[6px]"><span class="text-erp-label">└ ${o.grp} ›</span>${o.name}${o.note ? tag(o.note) : ""}<span data-soldtag${o.sold ? "" : " hidden"}>${SOLD}</span></span></td><td class="px-[10px] text-left">${dqCell(o)}</td><td></td>` +
            `<td class="text-center">${sw(sr(`${o.name} 품절`), o.sold, "data-sold")}</td><td class="px-[10px] py-[8px]">${chips(o)}</td><td></td></tr>`,
        )
        .join("");
      return main + opts;
    })
    .join("");
  const empty = `<tr data-pnone-row hidden><td colspan="${cols.length}" class="h-[92px] text-center text-erp-muted">조건에 맞는 상품이 없습니다.</td></tr>`;
  return `<div class="flex flex-col gap-[12px]">${pickList}${tools}${bar}${scrollBox("max-h-[600px]", `<table class="${TABLE}">${thead(cols)}<tbody class="text-erp-ink">${empty}${body}</tbody></table>`, "data-ptable")}</div>`;
};

// ── 카테고리 분류 탭 — 상품 리스트를 고르고 그 리스트의 분류 · 배정 상품 수 · 이 점포에서 사용(바로 저장) ──
const catsPanel = (st) => {
  if (!st.cats.length)
    return `<div class="flex min-h-[220px] items-center justify-center rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">이 점포에 적용된 카테고리가 없습니다.</div>`;
  const optLabel = (c) => listLabel(st, c.key);
  const pickRow =
    st.cats[0].key === "std"
      ? ""
      : `<label data-catlist-wrap class="flex items-center gap-[10px]"><span class="text-[14px] font-medium text-erp-label">상품 리스트</span><span class="w-[360px]">${sel("data-catlist", st.cats.filter((c) => !c.preview).map((c) => ({ v: c.key, t: optLabel(c) })), st.cats[0].key)}</span></label>`;
  const cols = [{ h: "분류" }, { h: "배정 상품", w: "w-[160px]" }, { h: "이 점포에서 사용", w: "w-[160px]" }];
  const panel = (c, i) => {
    const std = c.key === "std";
    const rows = c.tree
      .map((t, ti) => {
        const parent = `<tr class="h-[46px] border-b border-erp-thead-line"><td class="px-[16px] text-left font-semibold">${t.name}</td><td class="text-center">${t.kids.length ? nil : `${t.n}개`}</td><td class="text-center">${sw(sr(`${t.name} 이 점포에서 사용`), t.use, `data-catnode="${ti}"`)}</td></tr>`;
        // 상위 분류가 미사용이면 하위 줄에 회색 바탕만 깐다 — 하위 스위치 값 · 동작은 그대로다
        const kids = t.kids
          .map(
            (k) =>
              `<tr data-kid-of="${ti}" class="h-[46px] border-b border-erp-thead-line${t.use ? "" : " bg-erp-thead-bg"}"><td class="px-[16px] text-left"><span class="flex items-center gap-[6px] pl-[20px]"><span class="text-erp-label">└</span>${k.name}${k.hq ? tag("본사 미사용") : ""}</span></td><td class="text-center">${k.n}개</td><td class="text-center">${sw(sr(`${k.name} 이 점포에서 사용`), k.use, "data-catkid", k.hq, k.hq ? "본사에서 미사용으로 둔 분류입니다." : "")}</td></tr>`,
          )
          .join("");
        return parent + kids;
      })
      .join("");
    return `<div data-catpanel="${c.key}"${i ? " hidden" : ""} class="flex flex-col gap-[12px]">
      <div class="flex min-h-[34px] items-center gap-[10px] text-[14px]"><span class="font-medium text-erp-label">카테고리 리스트</span><b class="font-semibold text-erp-ink">${c.catName}</b>${std ? "" : `<span class="ml-auto">${sw("카테고리 사용", c.use, "data-catuse")}</span>`}</div>
      <div data-catoff${c.use ? " hidden" : ""}>${noticeBand("info", "카테고리 사용을 껐습니다. 이 상품 리스트의 상품은 분류 없이 보입니다.")}</div>
      <div data-cattable class="transition-opacity duration-150${c.use ? "" : " opacity-40"}"><table class="${TABLE}">${thead(cols)}<tbody class="text-erp-ink">${rows}</tbody></table></div>
    </div>`;
  };
  return `<div class="flex flex-col gap-[12px]">${pickRow}${st.cats.map(panel).join("")}</div>`;
};

// ── 확인창 ──
// 다른 점포에 복사 — 지금 점포에 「저장된」 설정을 고른 점포들에 넣는다. 점포 적용은 늘 복사, 분류 사용 · 판매 상태 · 품절은 골라서
const copyDialog = (A, R, st, id) => {
  const a = st.apply;
  const rows = [
    ["상품 방식", a.mode === "unit" ? "단위 상품" : "상품 리스트"],
    ...(a.mode === "list"
      ? [
          ["기본", a.base ? `${a.base.list} <span class="text-erp-label">· ${priceText(a.base)}</span>` : nil],
          ...a.periods.map((p) => ["기간", `${p.list} <span class="text-erp-label">· ${p.from} ~ ${p.to} · ${priceText(p)}</span>`]),
        ]
      : []),
  ];
  const pool = STORES.filter((s) => s[0] !== st.code).map(([code, name, type]) => [name, code, type]);
  const picked = pool.filter((s) => ["ST000006", "ST000007"].includes(s[1]));
  const body = `<div class="flex flex-col gap-[18px]">
    <div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">기준 점포 <b class="font-semibold text-erp-ink">${st.name}</b>의 저장된 설정</p>${kv(rows, 72)}</div>
    <div role="group" aria-label="복사할 항목" class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">복사할 항목</p>${ui.checkbox(A, "점포 적용", true, { disabled: true })}${ui.checkbox(A, "카테고리 분류 사용 여부", true)}${ui.checkbox(A, "상품 판매 상태 · 품절", false)}</div>
    <div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">${req("대상 점포")}</p>${storePicker(A, { picked, label: "복사할 점포 찾기", clearLabel: "전체 제거", bulk: pool })}</div>
    ${warnBand("고른 점포의 기존 설정은 기준 점포의 설정으로 바뀝니다.\n단위 상품 방식 점포(서초점)를 고르면 그 점포의 단위 상품 매핑이 풀립니다.")}
  </div>`;
  return x.dialog(id, "다른 점포에 복사", body, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("복사", { href: href(R, "store-products-copied.html") }), "w-[640px]");
};
// 상품 방식 변경 확인(PL-6) — 저장된 방식과 다르면 연다
const modeText = (st) =>
  st.apply.mode === "unit"
    ? { title: "상품 리스트 방식으로 바꾸시겠습니까?", text: `이 점포에 보이던 단위 상품 ${st.units}개가 빠집니다.`, sub: "저장한 뒤 기본 상품 리스트를 골라야 이 점포에 상품이 보입니다." }
    : {
        title: "단위 상품 방식으로 바꾸시겠습니까?",
        text: `이 점포의 상품 리스트 매핑 ${st.mapped.length}건(${st.mapped.join(" · ")})이 풀립니다.`,
        sub: "기본 · 기간 상품 리스트와 가격 리스트 선택도 함께 풀립니다. 대상 점포가 전체이거나 이 점포를 고른 단위 상품이 보입니다.",
      };

export const render = ({ A, R }, { sample = "base" } = {}) => {
  const st = storeOf(sample, R);
  const role = sample === "franchise" ? "fr" : "bp";
  const ro = role !== "bp";
  const draft = sample === "error" ? { ...st.apply, periods: ERROR_DRAFT } : st.apply;
  const copyId = ui.uid("dialog");
  const modeId = ui.uid("dialog");
  const mt = modeText(st);

  const copied =
    sample === "copied"
      ? `<div data-copy-band class="relative">${noticeBand(
          "info",
          "2개 점포에 복사했습니다. 1개 점포는 일부만 적용되었습니다.",
          `<ul class="mt-[4px] list-disc pl-[18px]"><li>모리커피 연남점 — 모두 적용</li><li>모리커피 청담점 — 일부 적용: 기간 상품 리스트 「${BASIC}」는 청담점에 매핑되지 않아 적용하지 못했습니다.</li></ul>`,
        )}<button type="button" aria-label="닫기" data-copy-close class="absolute top-[10px] right-[10px] grid size-[26px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 hover:text-erp-ink"><svg viewBox="0 0 8 8" class="size-[10px] stroke-current" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke-width="1.5" stroke-linecap="round" fill="none"></path></svg></button></div>`
      : "";
  const frBand = ro ? noticeBand("info", "맡은 가맹 점포만 볼 수 있습니다. 판매 상태 · 품절 · 분류 사용만 바꿀 수 있습니다.") : "";
  const top = `<div class="flex items-center gap-[10px]"><span class="text-[14px] font-medium text-erp-label">점포</span>${storePick(A, R, st, role)}${typeTag(st.type)}</div>`;

  const tabs = x.tabs([
    { id: "sp-products", label: `상품<span data-ptab-n class="ml-[6px] text-[13px] font-medium text-erp-label">${st.products.length}</span>`, html: productsPanel(A, R, st, role) },
    { id: "sp-cats", label: "카테고리 분류", html: catsPanel(st) },
  ]);

  const data = {
    today: TODAY,
    ch: CH,
    price: PRICE,
    saved: st.apply,
    mapped: st.apply.mode === "unit" ? st.units : st.mapped.length,
    modeDialog: modeId,
    resetHref: sample === "error" ? href(R, "store-products.html") : "",
    stateHtml: STATE_HTML,
    visHtml: VIS_HTML,
    noBase: "기본 상품 리스트를 고르지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다.",
  };

  const content = [copied, frBand, top, applySection(A, R, st, { ro, draft, copyId }), `<div class="flex flex-col gap-[12px]">${tabs}</div>`].filter(Boolean).join("");
  const dialogs =
    (ro ? "" : copyDialog(A, R, st, copyId)) +
    x.dialog(
      modeId,
      `<span data-pm-title>${mt.title}</span>`,
      `<p>${mt.text}</p><p class="mt-[6px] text-[13px] text-erp-label">${mt.sub}</p>`,
      ui.button("취소", { variant: "off", "data-close": true }) + ui.button("변경", { "data-close": true, "data-pm-go": true }),
    );
  const script =
    `<script type="application/json" id="sp-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` +
    `<script>(() => {\n${periodState}\n${periodErrors}\n${visOf}\n(${client})();\n})();</script>`;

  return {
    title: { base: "점포 상품 관리", unit: "점포 상품 관리 · 단위 상품 방식", empty: "점포 상품 관리 · 상품 없음", periods: "점포 상품 관리 · 기간 상품 리스트 많음", many: "점포 상품 관리 · 상품 많음", franchise: "점포 상품 관리 · 가맹 마스터", copied: "점포 상품 관리 · 복사 결과", error: "점포 상품 관리 · 기간 오류" }[sample],
    html: ui.erpFrame({ header: erpHeader(A, R), title: "점포 상품 관리", body: ui.detailBody(content) + dialogs + script }),
  };
};

export default (ctx) => render(ctx);

// ── 화면 동작(브라우저). 위 periodState · periodErrors · visOf 와 함께 인라인 스크립트로 실린다 ──
function client() {
  const D = JSON.parse(document.getElementById("sp-data").textContent);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // 토스트는 erp.js 의 data-toast 를 빌린다
  const toast = (msg) => {
    const b = document.createElement("button");
    b.type = "button";
    b.hidden = true;
    b.dataset.toast = msg;
    document.body.append(b);
    b.click();
    b.remove();
  };
  const isDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

  // ── 점포 고르기 ──
  const pick = $("[data-spp]");
  if (pick) {
    const btn = $("[data-spp-btn]", pick);
    const pop = $("[data-spp-pop]", pick);
    const q = $("[data-spp-q]", pick);
    const filterOpts = () => {
      const t = q.value.replace(/\s/g, "").toLowerCase();
      let any = 0;
      $$("[data-spp-grp]", pick).forEach((g) => {
        let n = 0;
        $$("[data-search]", g).forEach((o) => {
          const hit = !t || o.dataset.search.replace(/\s/g, "").toLowerCase().includes(t);
          o.hidden = !hit;
          n += hit ? 1 : 0;
        });
        g.hidden = !n;
        $("[data-spp-n]", g).textContent = n;
        any += n;
      });
      $("[data-spp-none]", pick).hidden = any > 0;
    };
    const open = (on) => {
      pop.hidden = !on;
      btn.setAttribute("aria-expanded", String(on));
      if (on) {
        q.value = "";
        filterOpts();
        q.focus();
      }
    };
    btn.addEventListener("click", () => open(pop.hidden));
    q.addEventListener("input", filterOpts);
    q.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        open(false);
        btn.focus();
      }
      if (e.key === "Enter") $$("a[data-search]", pick).find((a) => !a.hidden)?.click();
    });
    document.addEventListener("click", (e) => !pick.contains(e.target) && !pop.hidden && open(false));
  }

  // 프로모션을 고르면 같은 줄 「프로모션 기간」 날짜칸(읽기 전용)에 그 적용 기간을 채운다(2026-12-09 사용자 지정)
  const showPeriod = (s) => {
    const box = s && (s.closest("tr") || s.closest("[data-promo-wrap]"))?.querySelector("[data-promo-period]");
    if (!box) return;
    const [from = "", to = ""] = (s.selectedOptions[0]?.dataset.period || "").split(" ~ ");
    const [a, b] = box.querySelectorAll("input");
    a.value = from;
    b.value = to;
  };
  document.addEventListener("change", (e) => e.target.matches('[data-f="promo"], [data-unit-promo]') && showPeriod(e.target));

  // ── 점포 적용 ──
  const ap = $("[data-apply][data-editable]");
  const baseRow = ap && $("[data-brow]", ap);
  if (ap) {
    let mode = ap.dataset.mode;
    const val = (tr, f) => {
      const el = $('[data-f="' + f + '"]', tr);
      if (!el) return "";
      return el.tagName === "SELECT" ? el.value : isDate($("input", el).value.trim());
    };
    const rows = () => $$("[data-prow]", ap).filter((tr) => !tr.hidden);
    // 단위 상품 방식의 「프로모션」 선택도 저장 상태 · 변경 비교에 넣는다(리뷰 반영)
    const read = () => ({
      mode,
      unitPromo: $("[data-unit-promo]", ap)?.value || "",
      base: { list: val(baseRow, "list"), normal: val(baseRow, "normal"), promo: val(baseRow, "promo") },
      periods: rows().map((tr) => ({ list: val(tr, "list"), from: val(tr, "from"), to: val(tr, "to"), normal: val(tr, "normal"), promo: val(tr, "promo") })),
    });
    const key = (a) => {
      const b = a.base || {};
      return a.mode === "unit" ? "unit|" + (a.unitPromo || "") : JSON.stringify([b.list || "", b.normal || "", b.promo || "", a.periods.map((p) => [p.list, p.from, p.to, p.normal, p.promo])]);
    };
    const fill = (s, items, first) => {
      s.innerHTML = '<option value="">' + first + "</option>" + items.map((o) => '<option value="' + o.v + '"' + (o.period ? ' data-period="' + o.period + '"' : "") + (o.off ? " disabled" : "") + ">" + o.t + "</option>").join("");
    };
    // 상품 리스트를 바꾸면 그 리스트에 붙은 가격 리스트로 다시 채운다
    const refill = (tr) => {
      const pr = D.price[$('[data-f="list"]', tr).value] || { normal: [], promo: [] };
      fill($('[data-f="normal"]', tr), pr.normal.map((n) => ({ v: n, t: n })), "선택 안 함 (표준가격)");
      fill($('[data-f="promo"]', tr), pr.promo.map((p) => ({ v: p.name, t: p.label, period: p.period, off: p.off })), "선택 안 함");
      showPeriod($('[data-f="promo"]', tr));
    };
    const refresh = () => {
      const a = read();
      const msgs = [];
      if (mode === "list") {
        if (!a.base.list) msgs.push(D.noBase);
        const er = periodErrors(a.periods);
        rows().forEach((tr, i) => {
          tr.toggleAttribute("data-err", !!er.bad[i]);
          $("td:nth-child(3)", tr).innerHTML = D.stateHtml[periodState(a.periods[i], D.today)];
        });
        msgs.push(...er.msgs);
        $("[data-pnone]", ap).hidden = rows().length > 0;
        $("[data-pcnt]", ap).textContent = rows().length + "개";
      }
      const band = $("[data-perr]", ap);
      band.innerHTML = msgs.map((m) => "<p>" + m + "</p>").join("");
      band.hidden = !msgs.length;
      $("[data-dirty]", ap).hidden = key(a) === key(D.saved);
    };
    const setMode = (m) => {
      mode = m;
      $$("[data-sp-mode]", ap).forEach((b) => {
        b.setAttribute("aria-checked", String(b.dataset.spMode === m));
        b.tabIndex = b.dataset.spMode === m ? 0 : -1;
      });
      $("[data-mode-unit]", ap).hidden = m !== "unit";
      $("[data-mode-list]", ap).hidden = m !== "list";
      document.dispatchEvent(new CustomEvent("sp-mode", { detail: m }));
      refresh();
    };
    const commit = () => {
      D.saved = read();
      D.mapped = D.saved.mode === "unit" ? 0 : D.mapped;
      refresh();
      toast("점포 적용을 저장했습니다.");
    };
    ap.addEventListener("click", (e) => {
      const m = e.target.closest("[data-sp-mode]");
      if (m) return setMode(m.dataset.spMode);
      if (e.target.closest("[data-padd]")) {
        const s = $$("[data-prow][data-spare]", ap).find((tr) => tr.hidden && !tr.hasAttribute("data-gone"));
        if (!s) return toast("데모에서는 다섯 줄까지 더할 수 있습니다.");
        s.hidden = false;
        refresh();
        const box = $("[data-ptbl]", ap);
        box.scrollTop = box.scrollHeight;
        $('[data-f="list"]', s).focus();
        return;
      }
      const del = e.target.closest("[data-pdel]");
      if (del) {
        const tr = del.closest("tr");
        tr.hidden = true;
        tr.setAttribute("data-gone", "");
        return refresh();
      }
      if (e.target.closest("[data-sp-reset]")) return D.resetHref ? (location.href = D.resetHref) : location.reload();
      if (e.target.closest("[data-sp-save]")) {
        const a = read();
        if (a.mode === "list" && a.periods.some((p) => p.from && p.to && p.to < p.from)) return toast("기간을 확인해 주세요.");
        if (a.mode !== D.saved.mode && D.mapped > 0) return document.getElementById(D.modeDialog).showModal();
        commit();
      }
    });
    ap.addEventListener("keydown", (e) => {
      const m = e.target.closest("[data-sp-mode]");
      if (!m || !/^Arrow/.test(e.key)) return;
      e.preventDefault();
      const other = $$("[data-sp-mode]", ap).find((b) => b !== m);
      setMode(other.dataset.spMode);
      other.focus();
    });
    ap.addEventListener("change", (e) => {
      const s = e.target.closest('[data-f="list"]');
      if (s) refill(s.closest("tr"));
      refresh();
    });
    ap.addEventListener("input", refresh);
    ap.addEventListener("focusout", () => setTimeout(refresh));
    // 달력에서 날짜를 고르면 값만 바뀌고 사건이 없어 한 박자 뒤에 다시 센다
    document.addEventListener("click", () => setTimeout(refresh));
    document.addEventListener("click", (e) => e.target.closest("[data-pm-go]") && commit());
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-copy-close]")) e.target.closest("[data-copy-band]").remove();
    if (e.target.closest("[data-go-base]") && baseRow) {
      baseRow.scrollIntoView({ block: "center" });
      $('[data-f="list"]', baseRow).focus();
    }
  });

  // ── 상품 ──
  const pt = $("[data-ptable]");
  if (pt) {
    const prows = $$("tr[data-p]", pt);
    let filter = "all";
    // 상품 리스트 선택칸 — 고른 리스트의 줄만 다룬다(단위 상품 방식은 선택칸이 없어 모든 줄)
    const plist = $("[data-plist]");
    let cur = plist ? plist.value : null;
    const listRows = () => prows.filter((tr) => !cur || tr.dataset.list === cur);
    // 품절 · 판매 채널은 점포 상품마다 하나 — 다른 상품 리스트의 같은 상품(옵션) 줄도 같은 값으로 맞춘다
    const syncFrom = (tr) => {
      const k = tr.dataset.sync;
      $$("[data-sync]", pt)
        .filter((o) => o !== tr && o.dataset.sync === k)
        .forEach((o) => {
          $("[data-sold]", o).checked = $("[data-sold]", tr).checked;
          $("[data-soldtag]", o).hidden = $("[data-soldtag]", tr).hidden;
          const on = Object.fromEntries($$("[data-ch]", tr).map((b) => [b.dataset.ch, b.getAttribute("aria-pressed")]));
          $$("[data-ch]", o).forEach((b) => b.setAttribute("aria-pressed", on[b.dataset.ch]));
          if (o.hasAttribute("data-p")) vis(o);
        });
    };
    const soldOf = (tr) => $("[data-sold]", tr).checked;
    const pickOf = (tr) => $("[data-sp-pick]", tr);
    const vis = (tr) => {
      const offs = $$("[data-ch]", tr).filter((b) => b.getAttribute("aria-pressed") !== "true").map((b) => b.dataset.ch);
      const v = visOf(tr.dataset.block === "1", offs, D.ch.length);
      tr.dataset.k = v.k;
      tr.toggleAttribute("data-hide", v.k !== "ok");
      $("[data-visbadge]", tr).innerHTML = D.visHtml[v.k];
      if (tr.dataset.block !== "1") {
        const w = $("[data-why]", tr);
        w.textContent = v.why;
        w.hidden = !v.why;
      }
    };
    const counts = () => {
      const rs = listRows();
      const c = { all: rs.length, show: 0, hide: 0, sold: 0 };
      rs.forEach((tr) => {
        if (tr.dataset.k === "ok") c.show++;
        else c.hide++;
        if (soldOf(tr)) c.sold++;
      });
      Object.keys(c).forEach((k) => ($('[data-pc="' + k + '"]').textContent = c[k]));
      const tab = $("[data-ptab-n]");
      if (tab) tab.textContent = c.all;
    };
    const bulk = () => {
      const picked = prows.filter((tr) => pickOf(tr).checked);
      $("[data-bulk]").hidden = !picked.length;
      $("[data-bulkn]").textContent = picked.length + "개 선택";
      prows.forEach((tr) => tr.classList.toggle("bg-erp-subtle", pickOf(tr).checked));
      const shown = listRows().filter((tr) => !tr.hidden);
      const on = shown.filter((tr) => pickOf(tr).checked).length;
      const all = $("[data-sp-pickall]");
      all.checked = shown.length > 0 && on === shown.length;
      all.indeterminate = on > 0 && on < shown.length;
    };
    const apply = () => {
      const q = ($("[data-pq]").value || "").trim().toLowerCase();
      let n = 0;
      prows.forEach((tr) => {
        let ok = (!cur || tr.dataset.list === cur) && (!q || tr.dataset.name.toLowerCase().includes(q) || tr.dataset.code.toLowerCase().includes(q));
        if (ok && filter === "show") ok = tr.dataset.k === "ok";
        if (ok && filter === "hide") ok = tr.dataset.k !== "ok";
        if (ok && filter === "sold") ok = soldOf(tr);
        tr.hidden = !ok;
        n += ok ? 1 : 0;
        const open = $("[data-optbtn]", tr)?.getAttribute("aria-expanded") === "true";
        $$('[data-opt-of="' + tr.dataset.p + '"]', pt).forEach((o) => (o.hidden = !(ok && open)));
      });
      const none = $("[data-pnone-row]", pt);
      none.hidden = n > 0;
      $("td", none).textContent = filter === "hide" ? "안 보이는 상품이 없습니다." : filter === "sold" ? "품절인 상품이 없습니다." : "조건에 맞는 상품이 없습니다.";
      $("[data-ptotal]").textContent = n;
      bulk();
    };
    pt.addEventListener("click", (e) => {
      const ch = e.target.closest("[data-ch]");
      if (ch) {
        const on = ch.getAttribute("aria-pressed") !== "true";
        ch.setAttribute("aria-pressed", String(on));
        const tr = ch.closest("tr");
        if (tr.hasAttribute("data-p")) vis(tr);
        syncFrom(tr);
        counts();
        apply();
        return toast(tr.dataset.name + " · " + ch.dataset.ch + " 판매를 " + (on ? "켰습니다." : "껐습니다."));
      }
      const ob = e.target.closest("[data-optbtn]");
      if (ob) {
        const on = ob.getAttribute("aria-expanded") !== "true";
        ob.setAttribute("aria-expanded", String(on));
        $("svg", ob).classList.toggle("rotate-180", on);
        apply();
      }
    });
    // 기본 수량 — 숫자만, 최대 수량까지. 바꾸면 바로 저장하고 다른 상품 리스트의 같은 옵션 줄도 맞춘다
    pt.addEventListener("input", (e) => {
      const q = e.target.closest("[data-dq]");
      if (!q) return;
      q.value = q.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
      if (q.value && +q.value > +q.dataset.dqMax) q.value = q.dataset.dqMax;
    });
    const dqText = (q) => (q.value === "" ? "상품 기본 " + q.dataset.dqBase + "개" : "이 점포만 바꿈 · 상품 기본 " + q.dataset.dqBase + "개");
    pt.addEventListener("change", (e) => {
      const q = e.target.closest("[data-dq]");
      if (q) {
        const tr = q.closest("tr");
        $$("[data-sync]", pt).filter((o) => o.dataset.sync === tr.dataset.sync).forEach((o) => { const x = $("[data-dq]", o); x.value = q.value; $("[data-dq-note]", o).textContent = dqText(x); });
        const n = q.value === "" ? +q.dataset.dqBase : +q.value;
        return toast(tr.dataset.name + (q.value === "" ? " 기본 수량을 상품 값(" + n + "개)으로 되돌렸습니다." : n ? " 기본 수량을 이 점포에서 " + n + "개로 바꿨습니다." : " 이 점포에서는 기본으로 고르지 않습니다."));
      }
      const s = e.target.closest("[data-sold]");
      if (s) {
        const tr = s.closest("tr");
        $("[data-soldtag]", tr).hidden = !s.checked;
        syncFrom(tr);
        counts();
        apply();
        return toast(tr.dataset.name + (s.checked ? " 품절로 바꿨습니다." : " 품절을 풀었습니다."));
      }
      if (e.target.matches("[data-sp-pickall]")) prows.filter((tr) => !tr.hidden).forEach((tr) => (pickOf(tr).checked = e.target.checked));
      bulk();
    });
    $$("[data-pf]").forEach((b) =>
      b.addEventListener("click", () => {
        filter = b.dataset.pf;
        $$("[data-pf]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
        apply();
      }),
    );
    $("[data-pq]").addEventListener("input", apply);
    const showList = (key) => {
      cur = key;
      prows.forEach((tr) => (pickOf(tr).checked = false));
      counts();
      apply();
    };
    plist?.addEventListener("change", () => showList(plist.value));
    // 점포 적용에서 「단위 상품」을 고르면 상품 리스트 선택칸을 숨기고 단위 상품(std) 줄만, 「상품 리스트」로 돌아오면 고른 리스트 줄로
    if (plist && prows.some((tr) => tr.dataset.list === "std"))
      document.addEventListener("sp-mode", (e) => {
        const unit = e.detail === "unit";
        $("[data-plist-wrap]").hidden = unit;
        showList(unit ? "std" : plist.value);
      });
    $("[data-bulk]").addEventListener("click", (e) => {
      const b = e.target.closest("[data-bulk-act]");
      if (!b) return;
      const act = b.dataset.bulkAct;
      const picked = prows.filter((tr) => pickOf(tr).checked);
      if (act !== "clear") {
        const chv = $("[data-bulk-ch]").value;
        picked.forEach((tr) => {
          if (act === "sold" || act === "unsold") {
            $("[data-sold]", tr).checked = act === "sold";
            $("[data-soldtag]", tr).hidden = act !== "sold";
          } else {
            $$("[data-ch]", tr).forEach((c) => (chv === "*" || chv === c.dataset.ch) && c.setAttribute("aria-pressed", String(act === "on")));
            vis(tr);
          }
          syncFrom(tr);
        });
        const chName = chv === "*" ? "모든 채널" : chv;
        toast(picked.length + "개 상품을 " + { sold: "품절로 바꿨습니다.", unsold: "품절을 풀었습니다.", on: chName + " 판매를 켰습니다.", off: chName + " 판매를 껐습니다." }[act]);
      }
      picked.forEach((tr) => (pickOf(tr).checked = false));
      counts();
      apply();
    });
  }

  // ── 카테고리 분류 ──
  const catlist = $("[data-catlist]");
  const showCat = (key) => $$("[data-catpanel]").forEach((p) => (p.hidden = p.dataset.catpanel !== key));
  catlist?.addEventListener("change", (e) => showCat(e.target.value));
  if (catlist && $('[data-catpanel="std"]'))
    document.addEventListener("sp-mode", (e) => {
      const unit = e.detail === "unit";
      $("[data-catlist-wrap]").hidden = unit;
      showCat(unit ? "std" : catlist.value);
    });
  document.addEventListener("change", (e) => {
    const t = e.target;
    const panel = t.closest("[data-catpanel]");
    if (!panel) return;
    if (t.matches("[data-catuse]")) {
      $("[data-catoff]", panel).hidden = t.checked;
      $("[data-cattable]", panel).classList.toggle("opacity-40", !t.checked);
      toast("카테고리 사용을 바꿨습니다.");
    } else if (t.matches("[data-catnode]")) {
      $$('[data-kid-of="' + t.dataset.catnode + '"]', panel).forEach((r) => r.classList.toggle("bg-erp-thead-bg", !t.checked));
      toast("분류 사용을 바꿨습니다.");
    } else if (t.matches("[data-catkid]")) toast("분류 사용을 바꿨습니다.");
  });
}
