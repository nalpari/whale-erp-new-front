// 점포 상품 관리. 목업 docs/mockup/master/store-products.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음). 기능은 원래 화면 store-products.html 과 같다.
// 점포 하나를 찾기 선택칸으로 고르고 → 상품 리스트 일정(기본 · 기간 상품 리스트 · 리스트마다 일반 · 프로모션 가격 리스트)을 정하고 →
// 그 점포의 상품(노출 · 적용 가격 · 품절 · 판매 채널 · 옵션)과 카테고리 분류 사용을 본다. 근거: PL-36 · PL-38 ~ PL-43.
// 2026-12-11 사용자 결정: 상품 방식(단위 상품 / 상품 리스트)을 없애고 상품 리스트 하나로 합쳤다. 기본 · 기간 상품 리스트 선택지 맨 위에 「표준 상품 리스트」를 둔다 -
// 고르면 상품은 표준 상품 리스트(대상 점포가 전체이거나 이 점포를 고른 단위 상품), 카테고리는 표준 카테고리, 일반 가격 리스트는 없어 「표준가격」 고정,
// 프로모션 가격 리스트는 표준 상품 리스트에 붙은 것(연말 단위 상품 할인)에서 고른다. 단위 상품 방식의 「프로모션」 [적용] · 방식 변경 확인창(PL-6)도 함께 없앴다.
// 상품 · 카테고리 분류 탭의 상품 리스트 선택칸은 「저장된」 상품 리스트 일정(기본 먼저, 다음 기간)의 리스트를 보이고, [저장]하면 다시 채운다.
// 상품 탭은 카테고리 분류 탭처럼 선택칸으로 기본 · 기간 상품 리스트를 골라 그 리스트의 상품을 본다 — 기간 상품 리스트의 상품도 기간 전에 품절 · 판매 상태를
// 정한다(2026-12-09 사용자 지정). 품절 · 판매 상태는 상품 리스트마다 따로라, 같은 상품이 다른 리스트에도 있어도 그 리스트에만 적용된다(옵션 품절도 같다, 2026-12-24 1팀 결정).
// render 의 sample(목업 상태 · 점포를 화면으로 나눴다):
//   base(을지로점, 여름 메뉴 기본) · unit(서초점, 기본 상품 리스트 = 표준 상품 리스트) · empty(청담점, 새로 등록한 점포 - 기본 = 표준 상품 리스트로 시작, 여름 메뉴 매핑)
//   periods(기간 상품 리스트 7개 — 달력 막대 7개) · many(상품 30개 — 표 안 스크롤) · franchise(가맹 마스터 — 상품 리스트 일정은 보기만)
//   copied(다른 점포에 복사 뒤 일부 적용 안내 띠) · error(기간이 겹치거나 종료일이 앞선 채 고치는 중 — 저장하지 않은 변경)
// 목업 전용(목업 권한 · 목업 상태 줄, 보완안 · 1팀 작업 배지, 경로 표시, Q9 · 쟁점 3 꼬리표, 안내 · 도움말 문단)은 옮기지 않았다.
// 상품 리스트 일정은 기간 달력이다(src/store-cal.mjs 의 spCal - 목업과 같은 코드, 2026-12-11 사용자 요청 「드래그 앤 드롭으로 조합하고, 날짜순으로 눈에 잘 보이게」).
// 왼쪽 상품 리스트 선택에서 조합 카드(상품 리스트 · 일반 가격 · 프로모션)를 만들어 달력 기간 줄 날짜 위(7일짜리 기간) · 기본 줄(기본 바꾸기)에 끌어 놓고,
// 막대를 끌어 옮기거나 늘리고 줄이며, 막대를 누르면 아래 편집 칸에서 기간 · 상품 리스트 · 가격을 고친다. ‹ › 는 4주씩 넘기고 끝에 닿으면 한 달씩 붙인다.
// 동작(점포 찾기 · 기간 달력 · 오류 다시 셈, 판매 채널 칩 · 품절 · 노출 다시 셈, 상품 거르기 · 일괄 처리,
// 옵션 펼치기, 카테고리 분류 사용)은 끝의 인라인 스크립트가 한다. 오늘은 목업과 같이 2026-11-30 으로 둔다.
// 수량 옵션의 기본 수량(2026-12-10 사용자 지정)은 상품 등록 · 수정에서 정한 값 하나다. 옵션 줄은 「기본 N개 · 최대 M개」를 읽기만 하고 점포에서 바꾸지 않는다(2026-12-14 사용자 결정).
// 상품 표의 「프로모션 가격」 열(2026-12-10 회의) - 고른 상품 리스트 줄(기본 · 기간)에 건 프로모션 가격 리스트의 상품별 가격. 표준 상품 리스트도 같다(따로 [적용] 없음).
// 프로모션 여러 개 걸기는 하지 않는다(추후 논의 · 개발 검토).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { kv, storePicker, tag, warnBand } from "../../config-parts.mjs";
import { req } from "../../biz-form.mjs";
import { noticeBand } from "../../store-parts.mjs";
import { STORES, erpHeader } from "../../site.mjs";
import { PRICE_LISTS, PRODUCT_LISTS, PRODUCT_OPTIONS, href, nil, optionOf, productHref, productOf } from "../../master-parts.mjs";
import { DETAIL, STD_LIST } from "../../master-price-parts.mjs";
import { SPCAL_CSS, spCal } from "../../store-cal.mjs";

const TODAY = "2026-11-30";
const CH = ["POS", "KIOSK", "테이블오더", "픽업오더", "QR오더"];
const listOf = (key) => PRODUCT_LISTS.find((l) => l[0] === key);
const SUMMER = listOf("summer")[1];
const BASIC = listOf("basic")[1];

// 상품 리스트마다 붙은 가격 리스트 — 고를 수 있는 것은 그 리스트에 붙은 것뿐이다(PL-34 · PL-36). 끝난 프로모션은 고를 수 없다
// 프로모션 선택지는 이름 — 상태만, 고르면 칸 아래에 적용 기간(「2026.12.01 ~ 2026.12.31」)을 보인다. 종료된 프로모션은 넣지 않는다(2026-12-09 사용자 지정)
// prices 는 상품 코드 → 그 프로모션 가격 리스트의 적용 가격(가격 정보 관리 데모 master-price-parts DETAIL 값). 비운 상품은 넣지 않는다 —
// 상품 목록 「프로모션 가격」 열에 「-」로 보인다(2026-12-10 회의). short 는 그 열 아래 줄의 기간(「12.15 ~ 12.31」)
const promoEntries = (key) =>
  PRICE_LISTS.filter((p) => p[3] === key && p[1] === "promotion" && p[5] !== "종료").map((p) => ({
    name: p[2],
    label: `${p[2]} — ${p[5]}`,
    period: p[4].replaceAll("-", "."),
    off: false,
    state: p[5],
    short: p[4].replace(/\d{4}-(\d{2})-(\d{2})/g, "$1.$2"),
    from: p[4].slice(0, 10),
    to: p[4].slice(-10),
    prices: Object.fromEntries(Object.entries(DETAIL[p[0]]?.p ?? {}).filter(([, v]) => v[0] != null).map(([code, v]) => [code, v[0]])),
  }));
const PRICE = Object.fromEntries(
  PRODUCT_LISTS.map(([key, name]) => [
    name,
    {
      normal: PRICE_LISTS.filter((p) => p[3] === key && p[1] === "general").map((p) => p[2]),
      promo: promoEntries(key),
    },
  ]),
);
// 표준 상품 리스트 - 일반 가격 리스트 없이 프로모션만(2026-12-09 기초정보 회의). std 가 참이면 일반 가격 리스트 칸이 「표준가격」 고정이다(2026-12-11 사용자 결정)
const STD = STD_LIST;
PRICE[STD] = { std: true, normal: [], promo: promoEntries("std") };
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
// 상품 리스트 일정에 건 상품 리스트(기본 먼저, 다음 기간 · 겹치면 한 번) - 상품 · 카테고리 분류 탭 선택칸의 차례
function appliedKeys(a, today) {
  const ks = [];
  [a.base, a.nextBase, ...(a.periods || [])].forEach((p) => p && p.list && !ks.includes(p.list) && ks.push(p.list));
  // 선택칸 처음 값은 오늘 판매 중인 리스트(PL-6, 2026-12-24 결정) — 품절을 판매하지 않는 리스트에 잘못 켜지 않게
  const on = today && sellingOf(a, today);
  if (on && ks.includes(on.list)) { ks.splice(ks.indexOf(on.list), 1); ks.unshift(on.list); }
  return ks;
}
// 오늘 판매 중인 줄 — 오늘 걸린 기간 → 없으면 기본(PL-3 판매 규칙)
function sellingOf(a, today) {
  return (a.periods || []).find((p) => p.list && p.from && p.to && p.from <= today && today <= p.to) || (a.base && a.base.list ? a.base : null);
}
// 선택칸 글자(상품 탭 · 카테고리 분류 탭 공통)
// 선택칸에는 상품 리스트 이름만 둔다 — 같은 리스트를 기간 여럿에 걸어도 한 줄이다(2026-12-18 사용자 지정). 어느 기간의 가격인지는 가격 기준일 안내 줄이 말한다
function listLabelOf(a, key, today) {
  const on = today && sellingOf(a, today);
  return key + (on && on.list === key ? " · 오늘 판매 중" : "");
}
// 기간 오류 — 종료일이 시작일보다 앞서거나, 기간 상품 리스트끼리 기간이 겹치면 그 줄을 칠하고 아래 띠에 적는다
// lock(p) 은 달력이 처음 본 값으로 가른 지난 기간(종료 · 진행 중) — 지난 날짜는 바꾸지 않는다(2026-12-23 사용자 결정)
function periodErrors(ps, lock, today) {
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
    const sh = (v) => (v ? v.slice(5).replace("-", ".") : "");
    const n = (p.list || "상품 리스트 선택 전") + "(" + sh(p.from) + " ~ " + sh(p.to) + ")";
    if (p.from && p.to && p.to < p.from) {
      bad[i] = "rev";
      msgs.push(n + ": 종료일은 시작일 이후로 선택해 주세요.");
    } else if (bad[i]) msgs.push(n + ": 다른 기간 상품 리스트와 기간이 겹칩니다.");
    const k = lock ? lock(p) : null;
    if (lock && !k && p.from && p.from < today) msgs.push(n + ": 지난 날짜에는 기간을 등록하거나 옮길 수 없습니다. 시작일은 오늘 이후로 선택해 주세요.");
    if (k === "running" && p.to && p.to < today) msgs.push(n + ": 진행 중인 기간의 종료일은 오늘 이후로 선택해 주세요.");
  });
  return { bad, msgs };
}
// 노출 — 막힌 이유(미배정 · 비활성 · 분류 미사용)가 있으면 안 보임, 판매 채널을 모두 끄면 안 보임, 일부 끄면 일부 안 보임.
// 품절은 보이되 주문만 막혀 노출로 센다(PL-38 · PL-39)
// 상품 목록 「프로모션 가격」 칸(2026-12-10 회의) — 고른 프로모션 가격 리스트에 그 상품 가격이 있으면 가격 + 아래 줄 「상태 · 기간」(대기면 아직 적용 전임을 보인다),
// 프로모션을 고르지 않았거나 그 상품이 프로모션에 없으면 「-」. 0원은 가격 정보 관리처럼 「무료」. 종료된 프로모션은 고를 수 없어 오지 않는다
function promoCellHtml(pr, code, nilHtml, date) {
  const v = pr && pr.prices ? pr.prices[code] : null;
  // 기준일이 프로모션 기간 밖이면 그 날은 프로모션 가격이 아니다
  if (date && pr && pr.from && (date < pr.from || date > pr.to)) return nilHtml;
  if (v == null) return nilHtml;
  return (v === 0 ? "무료" : v.toLocaleString("ko-KR") + "원") + '<span class="block text-[12px] whitespace-nowrap text-erp-label">' + pr.state + " · " + pr.short + "</span>";
}
// 가격 기준일(2026-12-18 사용자 지정) — 같은 상품 리스트를 기간마다 다른 일반 가격 · 프로모션으로 여러 번 걸 수 있어, 상품 탭의 「적용 가격」 · 「프로모션 가격」은
// 고른 날짜에 그 상품 리스트로 걸린 줄(기간이 먼저, 그 날 기간이 없으면 기본)의 가격으로 보인다. 그 날 다른 기간 상품 리스트가 걸려 있거나 이 리스트가 없으면 null
function rowAt(a, key, date) {
  const ps = (a.periods || []).filter((p) => p.from && p.to && p.from <= date && date <= p.to);
  if (ps.length) return ps.find((p) => p.list === key) || null;
  // 예정된 기본(익일부터 복사로 받은 기본, PL-3)은 그 시작일부터
  const b = a.nextBase && date >= a.nextBase.from ? a.nextBase : a.base;
  return b && b.list === key ? Object.assign({ kind: "base" }, b) : null;
}
// 상품 리스트를 고르면 기준일 — 기본 상품 리스트면 오늘, 기간 상품 리스트면 그 리스트가 걸린 첫 기간의 시작일(2026-12-18 사용자 지정)
function firstDateOf(a, key, today) {
  const on = sellingOf(a, today);
  if ((on && on.list === key) || (a.base && a.base.list === key)) return today;
  const froms = (a.periods || []).filter((p) => p.list === key && p.from).map((p) => p.from).sort();
  return froms[0] || (a.nextBase && a.nextBase.list === key ? a.nextBase.from : today);
}
// 「적용 가격」 칸 — 그 줄에 일반 가격 리스트가 있고 그 상품 가격이 있으면 일반 가격, 아니면 표준가격(쟁점 1).
// 기준일에 이 상품 리스트가 걸려 있지 않아도(row 없음) 표준가격이다(2026-12-18 사용자 지정)
function priceCellHtml(row, gen, std) {
  const general = row && row.normal && gen != null;
  return (general ? gen : std).toLocaleString("ko-KR") + '원<span class="block truncate text-[12px] text-erp-label">' + (general ? "일반 가격 · " + row.normal : "표준가격") + "</span>";
}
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
const opt = (grp, name, note = "") => ({ grp, name, note, sold: false, offs: [] });
const LATTE_OPTS = () => [opt("추가", "샷 추가"), opt("추가", "바닐라 시럽")];
const AMERICANO_OPTS = () => [opt("원두 선택", "디카페인 원두"), opt("추가", "샷 추가"), opt("추가", "바닐라 시럽")];
// 여름 메뉴의 상품(을지로점). 가격은 일반 가격 리스트 「역세권가」 값, 표준은 표준가격 그대로
const summerProducts = (R) => [
  prod("PD000001", 3300, "일반", "아이스 커피 › 아메리카노", { opts: [opt("원두 선택", "디카페인 원두"), opt("추가", "샷 추가"), opt("추가", "바닐라 시럽")] }),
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

// 표준 상품 리스트의 상품(대상 점포가 전체이거나 이 점포를 고른 단위 상품) · 표준 카테고리 - 서초점 견본 값을 모든 점포가 쓴다
const stdProducts = (R) => [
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
];
const STD_CAT = () => ({ key: STD, catName: "표준 카테고리", use: true, tree: tree([["커피", 0, [["에스프레소", 1], ["콜드브루", 1]]], ["논커피", 0, [["라떼", 3], ["시즌", 1, true]]], ["베이커리", 1]]) });

const storeRow = (code) => STORES.find((s) => s[0] === code);
const storeOf = (sample, R) => {
  // 서초점 - 기본 상품 리스트로 표준 상품 리스트를 건 견본(예전 단위 상품 방식 점포, 2026-12-11 사용자 결정으로 옮김). 매핑된 상품 리스트는 없다
  if (sample === "unit") {
    const s = storeRow("ST000001");
    const products = stdProducts(R);
    return {
      code: s[0], name: s[1], type: "직영",
      apply: { base: { list: STD, normal: "", promo: "" }, periods: [] }, mapped: [],
      products, plists: [{ key: STD, products }], cats: [STD_CAT()],
    };
  }
  if (sample === "empty") {
    const s = storeRow("ST000007");
    // 청담점 - 새로 등록한 점포. 기본은 표준 상품 리스트로 시작한다(2026-12-14 사용자 결정 - 기본은 점포마다 꼭 하나)
    const products = stdProducts(R);
    return { code: s[0], name: s[1], type: "가맹", apply: { base: { list: STD, normal: "", promo: "" }, periods: [] }, mapped: [SUMMER], products, plists: [{ key: STD, products }], cats: [STD_CAT()] };
  }
  const s = storeRow("ST000005");
  const st = {
    code: s[0], name: s[1], type: "가맹",
    // 기본 메뉴를 기간마다 다른 프로모션 · 일반 가격으로 세 번 건다 — 상품 탭은 가격 기준일로 어느 줄의 가격인지 고른다(2026-12-18 사용자 지정)
    // 11-09 까지는 기본이 표준 상품 리스트였다 — 지난 기본은 이력이라 바꿀 수 없다(PL-3, 2026-12-23 1팀 결정)
    pastBases: [{ list: STD, normal: "", promo: "", from: null, to: "2026-11-09" }],
    // 상품 리스트 일정 변경 이력(PL-3, 2026-12-24 사용자 결정) — 일정 줄을 등록 · 수정 · 삭제할 때마다 변경 후 값(삭제는 삭제된 값). 처음 등록부터 쌓이고 지금 값도 보인다. 최신이 위
    hist: [
      { at: "2026-11-30 18:00", by: "정하윤", kind: "등록", role: "기본", list: BASIC, from: "2026-12-01", to: "", normal: "기본가", promo: "" },
      { at: "2026-11-28 15:20", by: "정하윤", kind: "수정", role: "기간", list: BASIC, from: "2026-12-20", to: "2026-12-31", normal: "기본가", promo: "" },
      { at: "2026-11-25 11:02", by: "정하윤", kind: "삭제", role: "기간", list: SUMMER, from: "2026-12-02", to: "2026-12-13", normal: "역세권가", promo: "겨울 시즌 할인" },
      { at: "2026-11-25 11:02", by: "정하윤", kind: "등록", role: "기간", list: BASIC, from: "2026-12-02", to: "2026-12-13", normal: "", promo: "겨울 시즌 할인" },
      { at: "2026-11-20 10:05", by: "정하윤", kind: "등록", role: "기간", list: BASIC, from: "2026-12-20", to: "2026-12-25", normal: "", promo: "" },
      { at: "2026-11-17 09:00", by: "김민준", kind: "수정", role: "기간", list: BASIC, from: "2026-11-17", to: "2026-11-30", normal: "", promo: "11월 감사제" },
      { at: "2026-11-12 09:30", by: "정하윤", kind: "등록", role: "기간", list: SUMMER, from: "2026-12-02", to: "2026-12-13", normal: "역세권가", promo: "겨울 시즌 할인" },
      { at: "2026-11-10 14:10", by: "김민준", kind: "등록", role: "기간", list: BASIC, from: "2026-11-17", to: "2026-11-23", normal: "", promo: "11월 감사제" },
      { at: "2026-11-10 08:30", by: "정하윤", kind: "수정", role: "기본", list: SUMMER, from: "2026-11-10", to: "", normal: "역세권가", promo: "" },
      { at: "2026-10-01 09:00", by: "정하윤", kind: "등록", role: "기본", list: STD, from: "2026-10-01", to: "", normal: "", promo: "" },
    ],
    apply: {
      base: { list: SUMMER, normal: "역세권가", promo: "" },
      // 예정된 기본 — 본점에서 「익일부터 적용」으로 복사받아 12-01 부터 바뀐다(PL-3 · PL-7, 2026-12-24 결정). 오늘 기본을 바꿔 저장하면 취소된다
      nextBase: { list: BASIC, from: "2026-12-01", normal: "기본가", promo: "" },
      periods: [
        { list: BASIC, from: "2026-11-17", to: "2026-11-30", normal: "", promo: "11월 감사제" },
        { list: BASIC, from: "2026-12-02", to: "2026-12-13", normal: "", promo: "겨울 시즌 할인" },
        { list: BASIC, from: "2026-12-20", to: "2026-12-31", normal: "기본가", promo: "" },
      ],
    },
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
  // 표준 상품 리스트 줄 · 표준 카테고리도 미리 그려 둔다 - 상품 리스트 일정에서 표준 상품 리스트를 골라 [저장]하면 상품 · 카테고리 분류 탭 선택칸에 들어온다.
  st.plists.push({ key: STD, products: stdProducts(R) });
  st.cats.push(STD_CAT());
  return st;
};
// 상품 탭의 상품 리스트(그려 둔 것 모두) · 선택칸 차례는 저장된 상품 리스트 일정의 차례(appliedKeys)
const plistsOf = (st) => st.plists ?? [];
const pickKeys = (st, have) => appliedKeys(st.apply, TODAY).filter((k) => have.includes(k));
const listLabel = (st, key) => listLabelOf(st.apply, key, TODAY);
// 고치는 중(error) — 저장된 것은 을지로점 그대로, 화면에는 겹치는 기간 · 종료일이 앞선 기간을 더한 채로 연다
const ERROR_DRAFT = [
  { list: BASIC, from: "2026-12-20", to: "2026-12-31", normal: "기본가", promo: "" },
  { list: BASIC, from: "2026-12-28", to: "2027-01-05", normal: "기본가", promo: "" },
  { list: SUMMER, from: "2027-02-10", to: "2027-02-01", normal: "역세권가", promo: "" },
];

// ── 부품 ──
// 막힌 선택칸(표준 상품 리스트의 일반 가격 리스트)은 읽기 전용 바탕 · 금지 커서
const SELECT = `${ui.FIELD} disabled:bg-erp-thead-bg disabled:bg-none! disabled:cursor-not-allowed appearance-none bg-[url(/icons/select-arrow.svg)] bg-[length:30px_30px] bg-[position:right_center] bg-no-repeat pr-[30px]`;
const sel = (a, options, value) =>
  `<select ${a} class="${SELECT}">${options.map((o) => `<option value="${o.v}"${o.period ? ` data-period="${o.period}"` : ""}${o.v === value ? " selected" : ""}${o.off ? " disabled" : ""}>${o.t}</option>`).join("")}</select>`;
// 상품 리스트 선택지 - 맨 위에 표준 상품 리스트(모든 점포가 고를 수 있다), 그 아래 이 점포에 매핑된 상품 리스트(2026-12-11 사용자 결정)
const listChoices = (mapped) => [STD, ...mapped.filter((n) => n !== STD)];
const isStd = (list) => !!PRICE[list]?.std;
// 상품 목록 「프로모션 가격」 열이 쓰는 프로모션 - 가격 기준일에 그 리스트로 걸린 줄(rowAt)에 고른 것. 표준 상품 리스트도 같다(2026-12-10 회의 · 2026-12-18 사용자 지정)
const promoEntry = (key, name) => (name ? PRICE[key]?.promo.find((p) => p.name === name) : null);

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

// 노출 — 노출은 파랑, 일부 안 보임은 회색 꼬리표, 안 보임은 회색 배지(줄 왼쪽 빨간 선으로 손볼 줄임을 보인다)
const VIS_HTML = { ok: ui.badge("on", "노출"), part: tag("일부 안 보임"), hide: ui.badge("closed", "안 보임") };
const SOLD = ui.badge("off", "품절");
// 옵션 줄의 수량 — 수량 옵션만. 상품 등록에서 정한 값을 읽기만 한다(2026-12-14 사용자 결정 「등록된 옵션정보만 보여주면 돼」)
const dqCell = (o) => (o.max > 0 ? `<span class="text-[13px] text-erp-label">${o.dq ? `기본 ${o.dq}개 · ` : ""}최대 ${o.max}개</span>` : "");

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

// ── 상품 리스트 일정 ──
const priceText = (p) => (p.list ? `일반 ${p.normal || (isStd(p.list) ? "표준가격" : "선택 안 함(표준가격)")}${p.promo ? ` · 프로모션 ${p.promo}` : ""}` : "");
const applySection = (A, R, st, { ro, draft, copyId, histId }) => {
  const d = draft;
  const { msgs } = periodErrors(d.periods);
  const allMsgs = [...(!d.base?.list ? ["기본 상품 리스트를 선택하지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다."] : []), ...msgs];
  const band = `<div data-perr role="alert" class="flex flex-col rounded-[2px] border border-erp-off bg-erp-off-bg px-[16px] py-[12px] text-[14px] leading-[1.6] font-medium text-erp-off"${allMsgs.length ? "" : " hidden"}>${allMsgs.map((m) => `<p>${m}</p>`).join("")}</div>`;
  const dirty = JSON.stringify(d) !== JSON.stringify(st.apply);
  // [연도별 표로 보기] - 보기만 하는 버튼이라 Outline, 가맹 역할도 연다(2026-12-14 사용자 요청)
  const yearBtn = ui.button("연도별 표로 보기", { variant: "outline", "data-c-year": true }) + x.dialogTrigger("일정 변경 이력", histId, "outline");
  const foot = ro
    ? `<div class="flex items-center gap-[6px]">${yearBtn}</div>`
    : `<div class="flex items-center gap-[6px]">${x.dialogTrigger("다른 점포에 복사", copyId, "soft")}${yearBtn}<span class="flex-1"></span><span data-dirty class="mr-[6px] text-[13px] text-erp-label"${dirty ? "" : " hidden"}>저장하지 않은 변경이 있습니다.</span>${ui.button("되돌리기", { variant: "off", "data-sp-reset": true })}${ui.button("저장", { "data-sp-save": true, "data-toast": "" })}</div>`;

  // 달력은 화면 스크립트(spCal)가 그린다 - 고르기 상자가 화면에 붙어 있게(sticky) 상자의 overflow 를 두지 않는다
  return `<section class="flex flex-col gap-[12px]">
    <div data-apply${ro ? "" : " data-editable"} class="flex flex-col gap-[18px]">
      <div data-cal class="flex min-w-0 flex-col gap-[12px]"></div>${band}${foot}
    </div>
  </section>`;
};

// ── 상품 탭 ──
const productsPanel = (A, R, st, role, draft) => {
  const lists = plistsOf(st);
  const keys = pickKeys(st, lists.map((l) => l.key));
  if (!keys.length) {
    const why = !st.apply.base
      ? st.mapped.length
        ? `매핑된 상품 리스트(${st.mapped.join(" · ")})는 있지만 기본 상품 리스트를 선택하지 않았습니다.`
        : "이 점포에 매핑된 상품 리스트가 없습니다."
      : st.apply.base.list === STD
        ? "대상 점포가 전체이거나 이 점포를 선택한 단위 상품이 없습니다."
        : "상품 리스트에 등록된 상품이 없습니다.";
    const go = role === "bp" && !st.apply.base ? `<div class="mt-[12px]">${ui.button("기본 상품 리스트 선택", { "data-go-base": true })}</div>` : "";
    return `<div class="flex min-h-[220px] flex-col items-center justify-center gap-[6px] rounded-[2px] border border-erp-thead-line text-center text-[14px]"><p class="font-medium text-erp-ink">이 점포에 보이는 상품이 없습니다.</p><p class="text-erp-label">${why}</p>${go}</div>`;
  }
  // 줄은 그려 둔 모든 상품 리스트(표준 상품 리스트 포함)의 것을 그려 두고, 선택칸에서 고른 리스트의 줄만 보인다(처음은 첫 리스트 - 기본 상품 리스트)
  const first = keys[0];
  const date0 = firstDateOf(draft, first, TODAY);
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
  // 가격 기준일 — 「적용 가격」 · 「프로모션 가격」 열을 이 날짜에 걸린 줄의 가격으로 보인다. 옆에 어느 줄인지 적는다(2026-12-18 사용자 지정)
  const dateBox = `<div class="flex items-center gap-[10px]"><span class="text-[14px] font-medium whitespace-nowrap text-erp-label">가격 기준일</span><div data-pdate class="w-[150px]">${ui.dateField(A, { label: "가격 기준일", value: date0 })}</div></div>`;
  const pickList = `<div data-plist-wrap class="flex items-center gap-[18px]"><label class="flex items-center gap-[10px]"><span class="text-[14px] font-medium whitespace-nowrap text-erp-label">상품 리스트</span><span class="w-[240px]">${sel("data-plist", keys.map((k) => ({ v: k, t: listLabel(st, k) })), first)}</span></label>${dateBox}<div data-pdate-note role="status" class="min-w-0 flex-1"></div></div>${lists.map((l) => periodBand(l.key)).join("")}`;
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
    <button type="button" data-bulk-act="clear" class="ml-auto text-erp-link hover:underline">선택 해제</button>
  </div>`;

  const cols = [
    { h: ui.checkbox(A, sr("보이는 상품 모두 선택"), false, { "data-sp-pickall": true }).replace('class="flex', 'class="inline-flex'), w: "w-[52px]" },
    { h: "상품" },
    { h: "노출", w: "w-[240px]" },
    { h: "적용 가격", w: "w-[130px]" },
    // 프로모션 가격 - 늘 두고, 그 리스트 줄(표준 상품 리스트 포함)에 고른 프로모션으로 채운다(2026-12-10 회의 · 2026-12-11 사용자 결정). 노출 열을 300 → 240 으로 줄여 폭을 냈다
    { h: "프로모션 가격", w: "w-[130px]" },
    { h: "품절", w: "w-[80px]" },
    { h: "판매 채널", w: "w-[340px]" },
    { h: "옵션", w: "w-[110px]" },
  ];
  const chev = `<svg viewBox="0 0 10 10" aria-hidden="true" class="ml-[4px] size-[10px] fill-none stroke-current transition-transform duration-150 ease-out" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3.5l3 3 3-3"/></svg>`;
  const body = allRows
    .map(({ p, v, list }, i) => {
      const why = p.block.length ? p.block.map(([w, t, u]) => `<p>${w} ${ui.link(t, u)}</p>`).join("") : v.why;
      const main =
        `<tr data-p="${i}" data-list="${list}" data-sync="${list}|${p.code}" data-k="${v.k}" data-block="${p.block.length ? 1 : 0}" data-name="${p.name}" data-code="${p.code}" data-std="${productOf(p.code)?.[3] ?? p.price}"${p.src === "일반" ? ` data-gen="${p.price}"` : ""}${v.k === "ok" ? "" : " data-hide"}${list === first ? "" : " hidden"} class="border-b border-erp-thead-line [&[data-hide]>td:first-child]:shadow-[inset_3px_0_0_var(--color-erp-off)]">` +
        `<td class="h-[46px] text-center">${ui.checkbox(A, sr(`${p.name} 선택`), false, { "data-sp-pick": true }).replace('class="flex', 'class="inline-flex')}</td>` +
        `<td class="px-[10px] py-[8px] text-left"><div class="flex min-w-0 flex-col gap-[2px] leading-[1.3]"><span class="flex items-center gap-[6px]">${ui.link(p.name, productHref(R, p.sample))}<span data-soldtag${p.sold ? "" : " hidden"}>${SOLD}</span></span><span class="truncate text-[12px] text-erp-label">${p.code}${p.cat ? ` · ${p.cat}` : ""}</span></div></td>` +
        `<td class="px-[10px] py-[8px] text-left"><div class="flex flex-col items-start gap-[4px]"><span data-visbadge>${VIS_HTML[v.k]}</span><div data-why class="text-[13px] leading-[1.5] text-erp-label"${why ? "" : " hidden"}>${why}</div></div></td>` +
        `<td data-price-cell class="pr-[18px] text-right">${priceCellHtml(rowAt(draft, list, date0), p.src === "일반" ? p.price : null, productOf(p.code)?.[3] ?? p.price)}</td>` +
        `<td data-promo-cell class="pr-[18px] text-right">${promoCellHtml(promoEntry(list, rowAt(draft, list, date0)?.promo), p.code, nil, date0)}</td>` +
        `<td class="text-center">${sw(sr(`${p.name} 품절`), p.sold, "data-sold")}</td>` +
        `<td class="px-[10px] py-[8px]">${chips(p)}</td>` +
        `<td class="text-center">${p.opts.length ? ui.rowButton(`옵션 ${p.opts.length}${chev}`, { "data-optbtn": true, "aria-expanded": "false" }) : nil}</td></tr>`;
      // 옵션 줄 — 옵션마다 품절 · 판매 채널을 따로 둔다
      const opts = p.opts
        .map(
          (o) =>
            `<tr data-opt-of="${i}" data-sync="${list}|${p.code}|${o.grp}|${o.name}" data-name="${p.name} ${o.name}" hidden class="border-b border-erp-thead-line bg-erp-thead-bg"><td></td>` +
            `<td class="h-[46px] px-[10px] text-left"><span class="flex items-center gap-[6px]"><span class="text-erp-label">└ ${o.grp} ›</span>${o.name}${o.note ? tag(o.note) : ""}<span data-soldtag${o.sold ? "" : " hidden"}>${SOLD}</span></span></td><td class="px-[10px] text-left">${dqCell(o)}</td><td></td><td></td>` +
            `<td class="text-center">${sw(sr(`${o.name} 품절`), o.sold, "data-sold")}</td><td class="px-[10px] py-[8px]">${chips(o)}</td><td></td></tr>`,
        )
        .join("");
      return main + opts;
    })
    .join("");
  const empty = `<tr data-pnone-row hidden><td colspan="${cols.length}" class="h-[92px] text-center text-erp-muted">조건에 맞는 상품이 없습니다.</td></tr>`;
  return `<div class="flex flex-col gap-[12px]">${pickList}${tools}${bar}${scrollBox("max-h-[600px]", `<table class="${TABLE}">${thead(cols)}<tbody class="text-erp-ink">${empty}${body}</tbody></table>`, "data-ptable data-own-filter")}</div>`;
};

// ── 카테고리 분류 탭 — 상품 리스트를 고르고 그 리스트의 분류 · 배정 상품 수 · 이 점포에서 사용(바로 저장) ──
const catsPanel = (st) => {
  const keys = pickKeys(st, st.cats.map((c) => c.key));
  if (!keys.length)
    return `<div class="flex min-h-[220px] items-center justify-center rounded-[2px] border border-erp-thead-line text-[14px] text-erp-muted">이 점포에 적용된 카테고리가 없습니다.</div>`;
  const optLabel = (c) => listLabel(st, c.key);
  // 상품 탭과 같은 선택칸 - 저장된 상품 리스트 일정의 리스트만, 표준 상품 리스트를 골랐으면 표준 카테고리(2026-12-11 사용자 결정)
  const pickRow = `<label data-catlist-wrap class="flex items-center gap-[10px]"><span class="text-[14px] font-medium whitespace-nowrap text-erp-label">상품 리스트</span><span class="w-[360px]">${sel("data-catlist", keys.map((k) => ({ v: k, t: optLabel({ key: k }) })), keys[0])}</span></label>`;
  const cols = [{ h: "분류" }, { h: "배정 상품", w: "w-[160px]" }, { h: "이 점포에서 사용", w: "w-[160px]" }];
  const panel = (c) => {
    // 표준 카테고리는 끌 수 없어 「카테고리 사용」 스위치를 두지 않는다
    const std = c.key === STD;
    const rows = c.tree
      .map((t, ti) => {
        const parent = `<tr class="h-[46px] border-b border-erp-thead-line"><td class="px-[16px] text-left font-semibold">${t.name}</td><td class="text-center">${t.kids.length ? nil : `${t.n}개`}</td><td class="text-center">${sw(sr(`${t.name} 이 점포에서 사용`), t.use, `data-catnode="${ti}"`)}</td></tr>`;
        // 상위 분류가 미사용이면 하위 줄에 회색 바탕만 깐다 — 하위 스위치 값 · 동작은 그대로다
        const kids = t.kids
          .map(
            (k) =>
              `<tr data-kid-of="${ti}" class="h-[46px] border-b border-erp-thead-line${t.use ? "" : " bg-erp-thead-bg"}"><td class="px-[16px] text-left"><span class="flex items-center gap-[6px] pl-[20px]"><span class="text-erp-label">└</span>${k.name}${k.hq ? tag("본사 미사용") : ""}</span></td><td class="text-center">${k.n}개</td><td class="text-center">${sw(sr(`${k.name} 이 점포에서 사용`), k.use, "data-catkid", k.hq, k.hq ? "본사에서 미사용으로 설정한 분류입니다." : "")}</td></tr>`,
          )
          .join("");
        return parent + kids;
      })
      .join("");
    return `<div data-catpanel="${c.key}"${c.key === keys[0] ? "" : " hidden"} class="flex flex-col gap-[12px]">
      <div class="flex min-h-[34px] items-center gap-[10px] text-[14px]"><span class="font-medium text-erp-label">카테고리 리스트</span><b class="font-semibold text-erp-ink">${c.catName}</b>${std ? "" : `<span class="ml-auto">${sw("카테고리 사용", c.use, "data-catuse")}</span>`}</div>
      <div data-catoff${c.use ? " hidden" : ""}>${noticeBand("info", "카테고리 사용이 해제 상태입니다. 이 상품 리스트의 상품은 분류 없이 보입니다.")}</div>
      <div data-cattable class="transition-opacity duration-150${c.use ? "" : " opacity-40"}"><table class="${TABLE}">${thead(cols)}<tbody class="text-erp-ink">${rows}</tbody></table></div>
    </div>`;
  };
  return `<div class="flex flex-col gap-[12px]">${pickRow}${st.cats.map(panel).join("")}</div>`;
};

// 상품 리스트 일정 변경 이력 팝업(2026-12-24 사용자 요청) — 1팀 변경이력 팝업 모양(폭 1000 · 총 N 건 · 줄만 스크롤).
// 위 「상품 리스트」 선택칸으로 그 리스트의 이력만 거른다(처음은 전체). 한 줄은 일정 줄을 등록 · 수정 · 삭제한 뒤 값이고 변경일시가 그 값의 적용 시작이다(2026-12-24 사용자 결정)
const histDialog = (A, st, id) => {
  const rows = st.hist ?? [];
  const lists = [...new Set(rows.map((h) => h.list))];
  const cols = [{ h: "변경일시", w: "w-[140px]" }, { h: "변경자", w: "w-[80px]" }, { h: "구분", w: "w-[60px]" }, { h: "일정", w: "w-[60px]" }, { h: "상품 리스트" }, { h: "기간", w: "w-[210px]" }, { h: "일반 가격", w: "w-[120px]" }, { h: "프로모션", w: "w-[140px]" }];
  const td = (v, c = "text-center") => `<td class="px-[10px] ${c} truncate">${v || nil}</td>`;
  const body = rows.length
    ? rows.map((h) => `<tr data-hist-list="${h.list}" class="h-[46px] border-b border-erp-thead-line">${td(h.at)}${td(h.by)}${td(h.kind)}${td(h.role)}${td(h.list, "text-left")}${td(h.from ? `${h.from} ~ ${h.to}` : "")}${td(h.list === STD ? "표준가격" : h.normal || "표준가")}${td(h.promo || "없음")}</tr>`).join("")
    : "";
  const empty = `<tr data-hist-empty${rows.length ? " hidden" : ""}><td colspan="${cols.length}" class="h-[92px] text-center text-erp-muted">${rows.length ? "이 상품 리스트의 변경 이력이 없습니다." : "등록된 변경 이력이 없습니다."}</td></tr>`;
  const pick = `<label class="text-[14px] text-erp-label" for="${id}-list">상품 리스트</label><div class="w-[240px]">${ui.select(["전체", ...lists], { id: `${id}-list`, "data-hist-pick": true, onchange: `const d=this.closest('dialog');let n=0;d.querySelectorAll('[data-hist-list]').forEach(t=>{const on=this.value==='전체'||t.dataset.histList===this.value;t.hidden=!on;if(on)n++});d.querySelector('[data-hist-empty]').hidden=n>0;d.querySelector('p b').textContent=n` })}</div>`;
  return x.historyDialog(A, id, `<table class="${TABLE}">${thead(cols)}<tbody class="text-erp-ink">${body}${empty}</tbody></table>`, { total: rows.length, toolbar: pick, title: "일정 변경 이력" });
};
// 복사 방식 가이드(2026-12-23 사용자 요청 「덮어쓰기 · 오늘 이후를 선택했을 때 어떻게 적용되는지」) — 예시 일정을 날짜 막대로 그린다
const GUIDE_FROM = "2026-12-01";
const GUIDE_DAYS = 62;
const GUIDE_TODAY = "2026-12-23";
const gDay = (d) => (Date.parse(d + "T00:00:00Z") - Date.parse(GUIDE_FROM + "T00:00:00Z")) / 864e5;
const gTone = { end: "bg-erp-thead-line text-erp-ink", now: "bg-erp-on text-white", soon: "border border-erp-brand bg-white text-erp-ink", cut: "border border-dashed border-erp-off text-erp-off bg-erp-off-bg" };
const gBar = ([name, from, to, tone, note]) =>
  `<span class="absolute top-[3px] flex h-[30px] flex-col justify-center overflow-hidden rounded-[2px] px-[5px] text-[11px] leading-[1.25] whitespace-nowrap ${gTone[tone]}" style="left:${(gDay(from) / GUIDE_DAYS) * 100}%;width:${((gDay(to) - gDay(from) + 1) / GUIDE_DAYS) * 100}%" title="${name} ${from.slice(5)} ~ ${to.slice(5)}${note ? " · " + note : ""}"><b class="font-medium">${name}</b><span>${from.slice(5)} ~ ${to.slice(5)}</span></span>`;
// start 를 주면 그날부터 오른쪽을 옅은 바탕 · 회청 점선으로 칠해 「기준 점포 일정이 적용되는 구간」을 보인다(오늘부터 · 익일부터를 가르게, 2026-12-23 사용자 요청)
const gStart = (start) =>
  start ? `<span class="absolute -top-[4px] -bottom-[4px] right-0 border-l-2 border-dashed border-erp-brand bg-erp-subtle" style="left:${(gDay(start) / GUIDE_DAYS) * 100}%"></span>` : "";
const gLane = (label, bars, start) =>
  `<div class="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-[8px] border-b border-erp-thead-line py-[4px]"><span class="text-[12px] font-medium text-erp-label">${label}</span><div class="relative h-[36px]">${gStart(start)}${bars.map(gBar).join("")}<span class="absolute -top-[4px] -bottom-[4px] w-[2px] bg-erp-off" style="left:${((gDay(GUIDE_TODAY) + 0.5) / GUIDE_DAYS) * 100}%"></span></div></div>`;
const G_SOURCE = [["여름 메뉴", "2026-12-05", "2026-12-20", "end"], ["겨울 메뉴", "2026-12-21", "2027-01-05", "now"], ["여름 메뉴", "2027-01-16", "2027-01-28", "soon"]];
const G_TARGET = [["크리스마스", "2026-12-10", "2026-12-18", "end"], ["연말 메뉴", "2026-12-22", "2026-12-27", "now"], ["신년 메뉴", "2027-01-02", "2027-01-10", "soon"]];
// 안내는 창 안에서 밀어내지 않고 위에 띄운다(네이티브 popover · 바깥을 누르거나 Esc 로 닫힌다, 2026-12-23 사용자 지정)
const copyModeGuide = (id) => {
  const head = `<div class="grid grid-cols-[64px_minmax(0,1fr)] gap-[8px] text-[11px] text-erp-label"><span></span><div class="relative h-[16px]">${["2026-12-01", "2026-12-10", "2027-01-15"].map((d) => `<span class="absolute -translate-x-1/2" style="left:${(gDay(d) / GUIDE_DAYS) * 100}%">${d.slice(5)}</span>`).join("")}<span class="absolute font-semibold text-erp-off" style="left:${((gDay(GUIDE_TODAY) + 0.5) / GUIDE_DAYS) * 100}%">&nbsp;오늘 12-23</span></div></div>`;
  const block = (title, desc, rows) => `<div class="flex flex-col gap-[6px]"><p class="text-[13px] font-semibold text-erp-ink">${title}</p><p class="text-[13px] leading-[1.6] text-erp-label">${desc}</p>${head}${rows}</div>`;
  const option = (n, title, start, desc, rows) =>
    `<div class="flex flex-col gap-[6px] rounded-[4px] border border-erp-brand-soft p-[12px]"><p class="flex items-center gap-[8px] text-[14px] font-semibold text-erp-ink"><span class="rounded-[2px] bg-erp-brand px-[6px] py-[1px] text-[12px] font-medium text-white">선택 ${n}</span>${title}<span class="ml-auto inline-flex items-center gap-[6px] text-[12px] font-medium text-erp-label"><i class="inline-block h-[12px] w-[14px] border-l-2 border-dashed border-erp-brand bg-erp-subtle"></i>강남점 일정 적용 시작 <b class="font-semibold text-erp-ink">${start.slice(5)}</b></span></p><p class="text-[13px] leading-[1.6] text-erp-label">${desc}</p>${head}${rows}</div>`;
  return `<div id="${id}" popover data-copy-guide role="dialog" aria-label="상품 리스트 일정 복사 방식 안내" class="m-auto max-h-[85dvh] w-[600px] flex-col gap-[14px] overflow-y-auto rounded-[6px] border border-erp-brand bg-white p-[16px] shadow-[0_2px_6px_rgba(40,47,55,0.08)] [&:popover-open]:flex">
    <div class="flex items-center justify-between border-b border-erp-thead-line pb-[8px]"><p class="text-[14px] font-semibold text-erp-ink">복사 방식 안내 <span class="text-[12px] font-normal text-erp-label">· 예: 오늘 12-23, 강남점 → 판교점</span></p><button type="button" aria-label="안내 닫기" data-plain-pop popovertarget="${id}" popovertargetaction="hide" class="grid size-[24px] place-items-center rounded-[2px] text-erp-label hover:text-erp-ink">✕</button></div>
    ${block("복사 전", "회색은 종료, 파랑은 진행 중, 흰 막대는 예정 기간입니다.", gLane("강남점", G_SOURCE) + gLane("판교점", G_TARGET))}
    ${option("1", "오늘부터 적용", "2026-12-23", "판교점의 지난 기간은 그대로 유지되고, 진행 중인 기간은 어제 날짜로 종료됩니다. 오늘부터 강남점 일정이 적용됩니다 — 강남점의 진행 중 기간은 오늘부터 남은 날만, 종료된 기간은 복사하지 않습니다.", gLane("판교점", [["크리스마스", "2026-12-10", "2026-12-18", "end"], ["연말 메뉴", "2026-12-22", "2026-12-22", "end", "어제 종료"], ["겨울 메뉴", "2026-12-23", "2027-01-05", "now"], ["여름 메뉴", "2027-01-16", "2027-01-28", "soon"]], "2026-12-23"))}
    ${option("2", "익일부터 적용", "2026-12-24", "판교점의 지난 기간은 그대로 유지되고, 진행 중인 기간은 오늘 종료됩니다. 익일부터 강남점 일정이 적용됩니다 — 오늘은 지금 판매하던 일정 그대로입니다.", gLane("판교점", [["크리스마스", "2026-12-10", "2026-12-18", "end"], ["연말 메뉴", "2026-12-22", "2026-12-23", "now", "오늘 종료"], ["겨울 메뉴", "2026-12-24", "2027-01-05", "soon"], ["여름 메뉴", "2027-01-16", "2027-01-28", "soon"]], "2026-12-24"))}
  </div>`;
};
const COPY_MODE_NOTE = {
  "오늘부터 적용": "선택한 점포의 지난 기간은 유지되고, 진행 중인 기간은 어제 날짜로 종료됩니다. 오늘부터 기준 점포의 일정이 적용됩니다.",
  "익일부터 적용": "선택한 점포의 지난 기간은 유지되고, 진행 중인 기간은 오늘 종료됩니다. 익일부터 기준 점포의 일정이 적용됩니다.",
};

// ── 확인창 ──
// 다른 점포에 복사 — 지금 점포에 「저장된」 설정을 고른 점포들에 넣는다. 상품 리스트 일정은 늘 복사하고 적용 시작(오늘부터 · 익일부터)을 선택한다 — 대상 점포의 지난 기간은 늘 유지한다(2026-12-23 사용자 요청). 분류 사용 · 판매 상태 · 품절은 골라서
const copyDialog = (A, R, st, id) => {
  const a = st.apply;
  const rows = [
    ["기본", a.base ? `${a.base.list} <span class="text-erp-label">· ${priceText(a.base)}</span>` : nil],
    ...a.periods.map((p) => ["기간", `${p.list} <span class="text-erp-label">· ${p.from} ~ ${p.to} · ${priceText(p)}</span>`]),
  ];
  const guideId = ui.uid("copy-guide");
  const pool = STORES.filter((s) => s[0] !== st.code).map(([code, name, type]) => [name, code, type]);
  const picked = pool.filter((s) => ["ST000006", "ST000007"].includes(s[1]));
  const body = `<div class="flex flex-col gap-[18px]">
    <div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">기준 점포 <b class="font-semibold text-erp-ink">${st.name}</b>의 저장된 설정</p>${kv(rows, 72)}</div>
    <div role="group" aria-label="복사할 항목" class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">복사할 항목</p><div class="flex flex-col gap-[8px]"><div class="flex items-center gap-[10px]">${ui.checkbox(A, "상품 리스트 일정", true, { disabled: true })}<div class="w-[160px]">${ui.select(Object.keys(COPY_MODE_NOTE), { "aria-label": "상품 리스트 일정 적용 시작", onchange: "this.closest('[role=group]').querySelector('[data-copy-mode-note]').textContent={" + Object.entries(COPY_MODE_NOTE).map(([k, v]) => `'${k}':'${v}'`).join(",") + "}[this.value]" })}</div><button type="button" aria-label="복사 방식 안내 보기" data-plain-pop popovertarget="${guideId}" class="grid size-[20px] place-items-center rounded-full text-erp-muted transition-colors duration-150 hover:text-erp-brand"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><rect x="7.3" y="7" width="1.4" height="5" rx="0.7" fill="#fff"/><circle cx="8" cy="4.8" r="0.9" fill="#fff"/></svg></button></div><p data-copy-mode-note class="pl-[28px] text-[13px] text-erp-brand">${COPY_MODE_NOTE["오늘부터 적용"]}</p>${copyModeGuide(guideId)}</div>${ui.checkbox(A, "카테고리 분류 사용 여부", true)}${ui.checkbox(A, "상품 판매 상태 · 품절", false)}</div>
    <div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">${req("대상 점포")}</p>${storePicker(A, { picked, label: "복사할 점포 찾기", clearLabel: "전체 제거", bulk: pool })}</div>
    ${warnBand("선택한 점포의 카테고리 분류 사용 · 판매 상태 · 품절은 기준 점포의 설정으로 변경됩니다.\n표준 상품 리스트는 모든 점포에 적용되고, 선택한 점포에 매핑되지 않은 상품 리스트는 적용하지 못해 복사한 뒤에 알려 드립니다.")}
  </div>`;
  return x.dialog(id, "다른 점포에 복사", body, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("복사", { href: href(R, "store-products-copied.html") }), "w-[640px]");
};
// 「상품 리스트 일정」의 옛 이름은 「점포 적용」이다(2026-12-18 사용자 결정 — 무엇을 적용하는지 빠져 있고 상품 리스트 상세의 「적용 점포」와 헷갈렸다).
export const render = ({ A, R }, { sample = "base" } = {}) => {
  const st = storeOf(sample, R);
  const role = sample === "franchise" ? "fr" : "bp";
  const ro = role !== "bp";
  const draft = sample === "error" ? { ...st.apply, periods: ERROR_DRAFT } : st.apply;
  const copyId = ui.uid("dialog");
  const histId = ui.uid("dialog");
  const nextBaseId = ui.uid("dialog");

  const copied =
    sample === "copied"
      ? `<div data-copy-band class="relative">${noticeBand(
          "info",
          "2개 점포에 복사했습니다. 1개 점포는 일부만 적용되었습니다.",
          `<ul class="mt-[4px] list-disc pl-[18px]"><li>모리커피 연남점 — 모두 적용</li><li>모리커피 청담점 — 일부 적용: 기간 상품 리스트 「${BASIC}」는 청담점에 매핑되지 않아 적용하지 못했습니다.</li></ul>`,
        )}<button type="button" aria-label="닫기" data-copy-close class="absolute top-[10px] right-[10px] grid size-[26px] place-items-center rounded-[2px] text-erp-label transition-colors duration-150 hover:text-erp-ink"><svg viewBox="0 0 8 8" class="size-[10px] stroke-current" aria-hidden="true"><path d="M1 1l6 6M7 1L1 7" stroke-width="1.5" stroke-linecap="round" fill="none"></path></svg></button></div>`
      : "";
  const frBand = ro ? noticeBand("info", "맡은 가맹 점포만 확인할 수 있습니다. 판매 상태 · 품절 · 분류 사용만 바꿀 수 있습니다.") : "";
  const top = `<div class="flex items-center gap-[10px]"><span class="text-[14px] font-medium text-erp-label">점포</span>${storePick(A, R, st, role)}${typeTag(st.type)}</div>`;

  const productsTab = { id: "sp-products", label: `상품<span data-ptab-n class="ml-[6px] text-[13px] font-medium text-erp-label">${plistsOf(st).find((l) => l.key === appliedKeys(st.apply, TODAY)[0])?.products.length ?? 0}</span>`, html: productsPanel(A, R, st, role, draft) };
  const catsTab = { id: "sp-cats", label: "카테고리 분류", html: catsPanel(st) };
  const apply = applySection(A, R, st, { ro, draft, copyId, histId });
  // C안 「위쪽 탭」(2026-12-23 사용자 결정 — A안 한 화면 · B안 왼쪽 탭과 비교해 정했다). 상품 리스트 일정을 저장하지 않은 채 다른 탭에 가도 알 수 있게 탭 이름 옆에 표시한다
  const main = `<div class="flex flex-col gap-[12px]">${x.tabs([
    { id: "sp-apply", label: `상품 리스트 일정<span data-dirty-tab hidden class="ml-[8px] text-[12px] font-medium text-erp-off">저장하지 않은 변경 있음</span>`, html: apply },
    productsTab,
    catsTab,
  ])}</div>`;

  const data = {
    today: TODAY,
    ch: CH,
    price: PRICE,
    saved: st.apply,
    pastBases: st.pastBases || [],
    nextBaseId,
    // 처음 그릴 초안(고치는 중 견본은 저장된 것과 다르다) · 고를 수 있는 상품 리스트 · 표준 상품 리스트 이름
    draft,
    choices: listChoices(st.mapped),
    std: STD,
    storeName: st.name,
    plistKeys: plistsOf(st).map((l) => l.key),
    catKeys: st.cats.map((c) => c.key),
    resetHref: sample === "error" ? href(R, "store-products.html") : "",
    visHtml: VIS_HTML,
    nil,
    noBase: "기본 상품 리스트를 선택하지 않으면 기간 상품 리스트의 기간 밖에는 이 점포에 상품이 보이지 않습니다.",
  };

  const content = [copied, frBand, top, main].filter(Boolean).join("");
  const dialogs =
    (ro ? "" : copyDialog(A, R, st, copyId)) + histDialog(A, st, histId) +
    (ro || !st.apply.nextBase ? "" : x.dialog(nextBaseId, "예정된 기본 취소", `<p>${st.apply.nextBase.from.slice(5)}부터 적용 예정인 기본(${st.apply.nextBase.list})이 취소됩니다.</p><p>새 기본은 저장하면 바로 적용됩니다. 저장할까요?</p>`, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("저장", { "data-next-base-ok": true })));
  const script =
    `<style>${SPCAL_CSS}</style>` +
    `<script type="application/json" id="sp-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` +
    `<script>(() => {\n${appliedKeys}\n${sellingOf}\n${listLabelOf}\n${periodErrors}\n${visOf}\n${promoCellHtml}\n${rowAt}\n${firstDateOf}\n${priceCellHtml}\n${spCal}\n(${client})();\n})();</script>`;

  return {
    title: { base: "점포 상품 관리", unit: "점포 상품 관리 · 표준 상품 리스트(서초점)", empty: "점포 상품 관리 · 새 점포(청담점)", periods: "점포 상품 관리 · 기간 상품 리스트 많음", many: "점포 상품 관리 · 상품 많음", franchise: "점포 상품 관리 · 가맹 마스터", copied: "점포 상품 관리 · 복사 결과", error: "점포 상품 관리 · 기간 오류" }[sample],
    html: ui.erpFrame({ header: erpHeader(A, R), title: "점포 상품 관리", body: ui.detailBody(content) + dialogs + script }),
  };
};

export default (ctx) => render(ctx);

// ── 화면 동작(브라우저). 위 periodErrors · visOf · promoCellHtml 과 함께 인라인 스크립트로 실린다 ──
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

  // 상품 목록 「적용 가격」 · 「프로모션 가격」 열 - 상품 리스트 일정 달력에 지금 고른 것(저장 전이어도)을 따르고, 가격 기준일에 그 상품 리스트로 걸린 줄의 가격을 보인다
  // (2026-12-10 회의 · 2026-12-18 사용자 지정 - 같은 리스트를 기간마다 다른 프로모션 · 일반 가격으로 여러 번 걸 수 있어서). 옆에 어느 줄인지 적는다
  let readApply = () => D.saved;
  const dateInput = () => $("[data-pdate] input");
  const sh = (v) => v.slice(5).replace("-", ".");
  const fillPromo = () => {
    const a = readApply();
    const key = ($("[data-plist]") || {}).value || "";
    const date = (dateInput() || {}).value || D.today;
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
    const row = valid ? rowAt(a, key, date) : null;
    $$("[data-ptable] tr[data-p]").forEach((tr) => {
      if (tr.dataset.list !== key) return;
      const pr = row && row.promo ? ((D.price[key] || { promo: [] }).promo.find((p) => p.name === row.promo) || null) : null;
      $("[data-price-cell]", tr).innerHTML = priceCellHtml(row, tr.dataset.gen ? Number(tr.dataset.gen) : null, Number(tr.dataset.std));
      $("[data-promo-cell]", tr).innerHTML = promoCellHtml(pr, tr.dataset.code, D.nil, date);
    });
    const note = $("[data-pdate-note]");
    if (!note) return;
    // 걸려 있으면 「[기간 꼬리표] | 적용 가격 값 | 프로모션 값」, 걸려 있지 않으면 회색 「적용 기간 아님」 꼬리표에 표준가격. 날짜를 잘못 쳤을 때만 빨간 느낌표 안내(앱 GuideNote risk) — 회색 한 문장은 눈에 안 들어왔다(2026-12-18 사용자 지정)
    const risk = (t) =>
      '<span class="flex items-start gap-[6px] text-[13px] leading-[1.6] font-medium text-erp-off"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" class="mt-[3px] shrink-0"><circle cx="8" cy="8" r="8" fill="currentColor"/><rect x="7.3" y="3.6" width="1.4" height="5.6" rx="0.7" fill="#fff"/><circle cx="8" cy="11.6" r="0.95" fill="#fff"/></svg><span>' + t + "</span></span>";
    if (!valid) return (note.innerHTML = risk("가격 기준일을 YYYY-MM-DD 로 입력해 주세요."));
    const bar = '<span aria-hidden="true" class="h-[11px] w-px bg-[#d9d9d9]"></span>';
    const item = (k, v, on) => '<span class="whitespace-nowrap"><span class="text-erp-label">' + k + '</span> <span class="ml-[4px] ' + (on ? "font-semibold text-erp-ink" : "text-erp-label") + '">' + v + "</span></span>";
    note.innerHTML =
      '<span class="flex flex-wrap items-center gap-x-[10px] gap-y-[4px] text-[14px]"><span class="rounded-[2px] border border-erp-thead-line px-[4px] py-px font-medium whitespace-nowrap text-erp-sub ' + (row ? "bg-erp-on-bg" : "bg-erp-thead-bg") + '">' +
      (!row ? "적용 기간 아님" : row.kind === "base" ? "기본" : "기간 " + sh(row.from) + " ~ " + sh(row.to)) +
      "</span>" + item("적용 가격", (row && row.normal) || "표준가격", true) + bar + item("프로모션", (row && row.promo) || "없음", !!(row && row.promo)) + "</span>";
  };
  // 상품 리스트를 바꾸면 기준일을 그 리스트가 걸린 날로 옮긴다
  const moveDate = () => {
    const i = dateInput();
    const key = ($("[data-plist]") || {}).value || "";
    if (i && key) i.value = firstDateOf(readApply(), key, D.today);
    fillPromo();
  };
  const pd = $("[data-pdate]");
  if (pd) {
    // 날짜판은 고를 때 이벤트를 내지 않아(erp.js DateField) 누른 뒤 · 친 뒤에 값을 읽는다
    pd.addEventListener("click", () => setTimeout(fillPromo));
    pd.addEventListener("input", fillPromo);
    pd.addEventListener("keyup", fillPromo);
  }
  fillPromo();
  // 상품 · 카테고리 분류 탭 선택칸 - 저장된 상품 리스트 일정(기본 먼저, 다음 기간)의 리스트로 다시 채운다. 그려 둔 리스트만 넣는다(데모)
  const relist = () => {
    [["[data-plist]", D.plistKeys], ["[data-catlist]", D.catKeys]].forEach(([s, have]) => {
      const el = $(s);
      if (!el) return;
      const ks = appliedKeys(D.saved, D.today).filter((k) => have.includes(k));
      const cur = ks.includes(el.value) ? el.value : ks[0] || "";
      el.innerHTML = ks.map((k) => '<option value="' + k + '"' + (k === cur ? " selected" : "") + ">" + listLabelOf(D.saved, k, D.today) + "</option>").join("");
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };

  // ── 상품 리스트 일정 - 기간 달력(spCal). 오류 띠 · 저장 표시 · 버튼 줄은 여기서, 달력 · 고르기 상자 · 기본 설정 줄은 spCal 이 그린다. 가맹은 보기만 ──
  const ap = $("[data-apply]");
  if (ap) {
    const clone = (a) => JSON.parse(JSON.stringify(a));
    const blank = (a) => ({ base: a.base ? clone(a.base) : null, nextBase: a.nextBase ? clone(a.nextBase) : null, periods: clone(a.periods || []) });
    let draft = blank(D.draft || D.saved);
    const key = (a) => {
      const b = a.base && a.base.list ? a.base : null;
      return JSON.stringify([b ? [b.list, b.normal || "", b.promo || ""] : null, a.periods.map((p) => [p.list, p.from, p.to, p.normal || "", p.promo || ""])]);
    };
    const refresh = () => {
      const msgs = [];
      if (!draft.base || !draft.base.list) msgs.push(D.noBase);
      msgs.push(...periodErrors(draft.periods, cal.lockOf, D.today).msgs);
      const band = $("[data-perr]", ap);
      band.innerHTML = msgs.map((m) => "<p>" + m + "</p>").join("");
      band.hidden = !msgs.length;
      const dirty = $("[data-dirty]", ap);
      if (dirty) dirty.hidden = key(draft) === key(D.saved);
      const dirtyTab = $("[data-dirty-tab]");
      if (dirtyTab) dirtyTab.hidden = key(draft) === key(D.saved);
      fillPromo();
      cal.render();
    };
    const cal = spCal({
      root: () => $("[data-cal]", ap),
      today: D.today,
      std: D.std,
      pastBases: D.pastBases,
      price: D.price,
      choices: () => D.choices,
      draft: () => draft,
      readonly: () => !ap.hasAttribute("data-editable"),
      toast,
      storeName: () => D.storeName,
      dirty: () => key(draft) !== key(D.saved),
      priceHref: "prices.html",
      // 초안을 바꾸면 오류 띠 · 저장 표시와 상품 목록 「프로모션 가격」 열(2026-12-10 회의)을 바로 따른다
      onChange: refresh,
    });
    readApply = () => draft;
    ap.addEventListener("click", (e) => {
      if (e.target.closest("[data-sp-reset]")) {
        if (D.resetHref) return (location.href = D.resetHref);
        draft = blank(D.saved);
        cal.reset();
        refresh();
        return toast("저장한 상태로 되돌렸습니다.");
      }
      if (e.target.closest("[data-sp-save]")) {
        if (draft.periods.some((p) => p.from && p.to && p.to < p.from)) return toast("기간을 확인해 주세요.");
        // 예정된 기본이 있는데 기본을 바꿔 저장하면 예정된 기본이 취소된다 — 먼저 확인창(PL-3, 2026-12-24 결정 A안)
        const bk = (b) => JSON.stringify(b && b.list ? [b.list, b.normal || "", b.promo || ""] : null);
        if (D.saved.nextBase && bk(draft.base) !== bk(D.saved.base)) return document.getElementById(D.nextBaseId).showModal();
        save(D.saved.nextBase);
      }
    });
    const save = (nextBase) => {
      // 기본 상품 리스트를 비우면 없음(null), 상품 리스트 · 기간을 다 고르지 않은 기간은 저장하지 않는다(목업 commit 과 같다)
      D.saved = { base: draft.base && draft.base.list ? clone(draft.base) : null, nextBase: nextBase || null, periods: draft.periods.filter((p) => p.list && p.from && p.to).map(clone) };
      draft = blank(D.saved);
      refresh();
      relist();
      toast("상품 리스트 일정을 저장했습니다.");
    };
    document.addEventListener("click", (e) => {
      if (!e.target.closest("[data-next-base-ok]")) return;
      document.getElementById(D.nextBaseId).close();
      save(null);
    });
    refresh();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-copy-close]")) e.target.closest("[data-copy-band]").remove();
    const goBase = e.target.closest("[data-go-base]") && $('[data-c-ed="list"][data-c-pid="base"]');
    if (goBase) {
      $("#tab-sp-apply")?.click(); // 상품 리스트 일정은 첫 탭에 있다
      goBase.scrollIntoView({ block: "center" });
      goBase.focus();
    }
  });

  // ── 상품 ──
  const pt = $("[data-ptable]");
  if (pt) {
    const prows = $$("tr[data-p]", pt);
    let filter = "all";
    // 상품 리스트 선택칸 - 고른 리스트의 줄만 다룬다(저장해 선택칸이 비면 아무 줄도 보이지 않는다)
    const plist = $("[data-plist]");
    let cur = plist ? plist.value : "";
    const listRows = () => prows.filter((tr) => tr.dataset.list === cur);
    // 품절 · 판매 채널은 상품 리스트마다 따로(2026-12-24) — 같은 리스트 안 같은 상품(옵션) 줄만 맞춘다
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
        let ok = tr.dataset.list === cur && (!q || tr.dataset.name.toLowerCase().includes(q) || tr.dataset.code.toLowerCase().includes(q));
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
    pt.addEventListener("change", (e) => {
      const s = e.target.closest("[data-sold]");
      if (s) {
        const tr = s.closest("tr");
        $("[data-soldtag]", tr).hidden = !s.checked;
        syncFrom(tr);
        counts();
        apply();
        return toast(tr.dataset.name + (s.checked ? " 품절을 설정했습니다." : " 품절을 해제했습니다."));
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
    plist?.addEventListener("change", () => {
      showList(plist.value);
      moveDate();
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
        toast(picked.length + "개 상품의 " + { sold: "품절을 설정했습니다.", unsold: "품절을 해제했습니다.", on: chName + " 판매를 켰습니다.", off: chName + " 판매를 껐습니다." }[act]);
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
  document.addEventListener("change", (e) => {
    const t = e.target;
    const panel = t.closest("[data-catpanel]");
    if (!panel) return;
    if (t.matches("[data-catuse]")) {
      $("[data-catoff]", panel).hidden = t.checked;
      $("[data-cattable]", panel).classList.toggle("opacity-40", !t.checked);
      toast("카테고리 사용을 변경했습니다.");
    } else if (t.matches("[data-catnode]")) {
      $$('[data-kid-of="' + t.dataset.catnode + '"]', panel).forEach((r) => r.classList.toggle("bg-erp-thead-bg", !t.checked));
      toast("분류 사용을 변경했습니다.");
    } else if (t.matches("[data-catkid]")) toast("분류 사용을 변경했습니다.");
  });
}
