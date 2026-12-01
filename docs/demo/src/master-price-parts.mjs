// 가격 정보 관리 데모(목록 · 상세 · 등록)가 같이 쓰는 값과 부품.
// 기준은 목업 docs/mockup/master/prices-easy.html · prices-detail-easy.html · prices-new-easy.html 과 공용 가격 표 docs/mockup/assets/prices-easy.js(「· UI 보완」안).
// 근거 정책: 「기초정보(상품 · 카테고리 · 가격) 정책서」 PL-30 ~ 37. 앱 화면은 아직 없다(2차).
// 가격 리스트 · 상품 리스트 · 상품 값은 master-parts.mjs 의 것을 쓰고, 여기엔 상세에만 있는 값(고른 점포 · 상품별 가격)만 둔다.
import * as ui from "./ui.mjs";
import { PRICE_LISTS, PRODUCT_LISTS, href, linkTabs, productOf, promoBadge, tag } from "./master-parts.mjs";

// 데모의 오늘 — 프로모션 상태(대기 · 진행 중 · 종료)를 기간으로 셀 때 쓴다
export const TODAY = "2026-11-30";
// 부가서비스 다섯 칸(PL-32). 비우면 기본 가격이 적용된다
export const SVC = ["POS", "KIOSK", "테이블오더", "픽업오더", "QR오더"];

// 상품 리스트마다 담긴 단위 상품(상품 수는 master-parts PRODUCT_LISTS 와 같다)
export const LIST_ITEMS = {
  basic: ["PD000001", "PD000002", "PD000003", "PD000004", "PD000006"],
  summer: ["PD000001", "PD000002", "PD000004", "PD000005", "PD000003"],
  fall: ["PD000001", "PD000002", "PD000010"],
};
export const listName = (key) => PRODUCT_LISTS.find((l) => l[0] === key)?.[1] ?? key;

// 가격 리스트 상세 값. stores: 이 리스트를 고른 점포, closed: 그중 폐점 점포. p: 상품 코드 → [기본 가격, 부가서비스별 가격, 최종수정]
export const DETAIL = {
  yeok: {
    stores: ["모리커피 을지로점", "모리커피 연남점", "모리커피 해운대점"],
    closed: "모리커피 해운대점",
    p: {
      PD000001: [3300, { KIOSK: 3500 }, "2026-11-17 14:20 · 정하윤"],
      PD000002: [3800, {}, "2026-10-20 16:05 · 이도윤"],
      PD000004: [4500, {}, "2026-10-20 16:05 · 이도윤"],
    },
  },
  gibon: { stores: ["모리커피 서초점", "모리커피 성수점"], p: { PD000001: [3000, {}, "2026-11-10 09:00 · 정하윤"] } },
  sangkwon: { stores: [], p: {} },
  win: { stores: [], p: {} },
  nov: { stores: ["모리커피 성수점"], p: { PD000001: [2500, {}, ""], PD000002: [null, { KIOSK: 3000 }, ""] } },
  aug: { stores: [], p: { PD000001: [2800, {}, ""] } },
};
export const priceListOf = (id) => PRICE_LISTS.find((l) => l[0] === id);
// 가격 표에 넣을 상품 줄(상품 리스트의 상품 + 이 가격 리스트의 값)
export const gridItems = (listKey, prices = {}) =>
  LIST_ITEMS[listKey].map((code) => {
    const [, name, , std] = productOf(code);
    const [base = null, svc = {}, upd = ""] = prices[code] ?? [];
    return { code, name, std, base, svc, upd };
  });

// 목록 위 탭 — 탭마다 필터가 달라 화면을 나누고, 탭은 그 화면으로 가는 링크다
export const priceTabs = (R, active) =>
  linkTabs(
    [
      ["general", "일반 가격 리스트", href(R, "prices.html"), PRICE_LISTS.filter((l) => l[1] === "general").length],
      ["promotion", "프로모션 가격 리스트", href(R, "prices-promotion.html"), PRICE_LISTS.filter((l) => l[1] === "promotion").length],
      ["history", "가격 변경 이력", href(R, "prices-history.html")],
    ],
    active,
  );

// 프로모션 상태 꼬리표 — 브라우저 쪽에서 기간을 바꿔 상태가 바뀔 때도 같은 모양을 쓰려고 셋을 다 넘긴다
export const STATUS_HTML = { 대기: promoBadge("대기"), "진행 중": promoBadge("진행 중"), 종료: promoBadge("종료") };

// 받침이 있으면 「을」, 없으면 「를」(확인창 제목 「역세권가를 삭제하시겠습니까?」)
export const objectParticle = (word) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? "을" : "를";
};

// 칸 아래 오류 문구 자리 — 처음엔 숨기고 [등록] · [기간 저장]을 눌러 걸리면 스크립트가 채운다
export const errSlot = (key) => `<p role="alert" data-err="${key}" hidden class="text-[13px] leading-[1.5] text-erp-off"></p>`;
// 값 사이 세로선(DetailTable 값 구분선과 같은 #d9d9d9)
export const VBAR = '<span class="h-[11px] w-px shrink-0 bg-[#d9d9d9]"></span>';

// ── 가격 표(목업 PriceGrid) ──
// 상품마다 표준가격 · 기본 가격 · 적용 가격 · 부가서비스별 가격(접으면 따로 정한 칸만 꼬리표, 펼치면 다섯 칸). 상세는 최종수정 열도 둔다.
// 부가서비스별 가격은 프로모션만 — 일반 가격 리스트는 부가서비스 열 · [부가서비스별 가격 펼치기] · 일괄 적용의 부가서비스 칸이 없다(2026-12-01 사용자 지정).
// 빈 기본 가격은 일반이면 표준가, 프로모션이면 일반 가격이 적용된다(PL-34) — 칸 안 회색 글자 「표준가 적용」 · 「일반가 적용」.
// 상품을 체크하면 일괄 적용 줄(정액 할인 · 정률 할인 · 지정가, 원 미만 버림)이 열리고, 바꾼 칸은 파란 테두리로 알린다(「이전 값」 글자는 두지 않는다, 2026-12-01 사용자 지정).
// 겉 틀은 여기서 그리고 줄 · 머리는 GRID_SCRIPT 가 그린다. 표는 erp.js 의 목록 거르기가 잡지 않게 DOMContentLoaded 뒤에 그린다.
// head: { title, right } — 표 위 제목 줄. ro 는 고칠 수 없는 표(종료된 프로모션), isNew 는 등록 화면(바뀐 칸 표시 · 바뀐 칸만 보기 없음)
export const gridShell = (A, { title, right = "", ro = false, isNew = false }) => {
  const sel = ro
    ? ""
    : `<div data-pg-sel hidden class="flex flex-wrap items-center gap-[10px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[8px] text-[14px] text-erp-ink">` +
      `<b data-pg-picked class="font-semibold"></b>` +
      `<label class="w-[150px]"><span class="sr-only">적용할 칸</span>${ui.select(["기본 가격", ...SVC, "부가서비스 모두"], { "data-bk": "col" })}</label><span>에</span>` +
      `<label class="w-[120px]"><span class="sr-only">적용 방식</span>${ui.select(["정액 할인", "정률 할인", "지정가"], { "data-bk": "how" })}</label>` +
      `<label class="w-[110px]"><span class="sr-only">값</span><input data-bk="val" inputmode="numeric" placeholder="원" autocomplete="off" class="${ui.FIELD} pr-[10px] text-right"></label>` +
      ui.button("적용", { "data-bk-go": true, disabled: true }) +
      `<span data-bk-prev class="text-[13px] text-erp-label"></span>` +
      `<button type="button" data-bk-clear class="ml-auto text-[13px] font-medium text-erp-label underline-offset-2 hover:text-erp-ink hover:underline">선택 해제</button></div>`;
  return (
    `<section data-pg class="flex flex-col gap-[12px]">` +
    `<div class="flex min-h-[34px] items-center gap-[6px]"><h3 class="flex-1 text-[15px] font-semibold text-erp-ink">${title}</h3>${right}</div>` +
    `<div data-pg-tools class="flex items-center gap-[12px]">` +
    `<label class="w-[240px] shrink-0"><span class="sr-only">상품 찾기</span><input type="text" data-pg-q placeholder="상품명 · 상품 코드로 찾기" autocomplete="off" class="${ui.FIELD}"></label>` +
    (isNew || ro ? "" : ui.checkbox(A, "바뀐 칸만 보기", false, { "data-pg-only": true })) +
    ui.button("부가서비스별 가격 펼치기", { variant: "outline", "data-pg-open": true }) +
    `<span data-pg-count class="ml-auto text-[14px] text-erp-label"></span></div>` +
    sel +
    `<div data-pg-wrap class="overflow-x-auto"><table data-pg-table class="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]"><colgroup data-pg-cols></colgroup><thead data-pg-head></thead><tbody data-pg-body class="text-erp-ink"></tbody></table></div>` +
    `<p data-pg-empty hidden class="flex h-[92px] items-center justify-center border border-erp-thead-line text-[14px] text-erp-muted">조건에 맞는 상품이 없습니다.</p>` +
    `</section>`
  );
};

// 상세 · 등록 화면이 저장 · 되돌리기 버튼을 표 제목 줄 오른쪽에 둔다(바뀐 칸 수와 함께)
export const saveControls = (saveId) =>
  `<span data-pg-changed class="mr-[6px] text-[14px] text-erp-ink"></span>` +
  ui.button("되돌리기", { variant: "off", "data-pg-revert": true, disabled: true }) +
  ui.button("저장", { "data-pg-save": true, "data-dialog": saveId, disabled: true });

// 브라우저 쪽 가격 표. window.PriceGrid.mount(section, opt) → { count, commit, filled, size, codes, base, set, bulk }
// opt: { promo, ro, isNew, showUpd, productHref, items, check(체크 상자 견본 HTML), onChange(n), onSave(n) }
export const gridScript = (A) => `<script>
window.PriceGrid = (() => {
  const SVC = ${JSON.stringify(SVC)};
  const FIELD = ${JSON.stringify(ui.FIELD)};
  const CHECK = ${JSON.stringify(ui.checkbox(A, "", false, { "data-slot": true }))};
  const TAG = ${JSON.stringify(tag("@"))};
  const won = (n) => Number(n).toLocaleString("ko-KR");
  const num = (v) => { const d = String(v == null ? "" : v).replace(/\\D/g, ""); return d === "" ? null : +d; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const check = (attrs, on) => CHECK.replace("data-slot", attrs + (on ? " checked" : ""));
  const toast = (t) => window.erpToast && window.erpToast(t);
  // 일괄 적용 계산 — 정액은 표준가 − 값, 정률은 표준가 × (1 − 값%) 원 미만 버림, 지정가는 값 그대로
  const calc = (std, how, v) => (how === "amt" ? Math.max(0, std - v) : how === "pct" ? Math.max(0, Math.floor(std * (1 - v / 100))) : v);
  const COLS = ["base", ...SVC, "allsvc"], HOWS = ["amt", "pct", "fix"];

  function mount(el, opt) {
    // 다시 그릴 때(등록 화면에서 유형 · 상품 리스트를 바꿀 때) 앞서 붙인 이벤트를 걷어 낸다
    if (el._pgOff) el._pgOff.abort();
    const off = new AbortController();
    el._pgOff = off;
    const promo = !!opt.promo, ro = !!opt.ro, isNew = !!opt.isNew;
    { const ob = el.querySelector("[data-pg-open]"); if (ob) ob.hidden = !promo; }
    { const cs = el.querySelector('[data-bk="col"]'); if (cs) [...cs.options].slice(1).forEach((o) => { o.hidden = !promo; o.disabled = !promo; }); }
    const $ = (s) => el.querySelector(s);
    const rows = opt.items.map((it) => {
      const svc = {};
      SVC.forEach((s) => (svc[s] = it.svc && it.svc[s] != null ? it.svc[s] : null));
      return { code: it.code, name: it.name, std: it.std, upd: it.upd || "", base: it.base == null ? null : it.base, svc, o: { base: it.base == null ? null : it.base, svc: { ...svc } }, on: false };
    });
    const st = { q: "", only: false, open: false };
    const bk = { col: "base", how: "amt", val: "" };

    const changed = (r) => [r.base !== r.o.base ? "base" : null, ...SVC.map((s) => (r.svc[s] !== r.o.svc[s] ? s : null))].filter(Boolean);
    const count = () => rows.reduce((n, r) => n + changed(r).length, 0);
    const rowOf = (t) => { const tr = t.closest("tr[data-code]"); return tr && rows.find((r) => r.code === tr.dataset.code); };
    const visible = () => {
      const q = st.q.trim().toLowerCase();
      return rows.filter((r) => (!q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)) && (!st.only || changed(r).length));
    };
    // 적용 가격 — 실제로 점포에 나가는 값과 표준가 대비 비율
    const eff = (r) => {
      if (r.base == null) return promo ? '<span class="text-erp-label">일반가 적용</span>' : '<b class="font-semibold">' + won(r.std) + '원</b><span class="block text-[12px] text-erp-label">표준가 적용</span>';
      if (r.base === 0) return '<span class="flex items-center gap-[6px]"><b class="font-semibold">0원</b>' + TAG.replace("@", "무료") + "</span>";
      const d = Math.round(((r.base - r.std) / r.std) * 100);
      return '<b class="font-semibold">' + won(r.base) + '원</b><span class="block text-[12px] text-erp-label">표준가 대비 ' + (d > 0 ? "+" : "") + d + "%</span>";
    };
    // 바꾼 칸은 파란 테두리로만 알린다 — 「이전 값」 글자는 두지 않는다(2026-12-01 사용자 지정)
    const was = () => "";
    const input = (r, key) => {
      const v = key === "base" ? r.base : r.svc[key], o = key === "base" ? r.o.base : r.o.svc[key], chg = !isNew && v !== o;
      const ph = key === "base" ? (promo ? "일반가 적용" : "표준가 적용") : "기본 가격";
      return '<div class="flex flex-col items-end gap-[2px] py-[6px]"><input data-k="' + key + '" inputmode="numeric" autocomplete="off" placeholder="' + ph + '" aria-label="' + esc(r.name) + " " + (key === "base" ? "기본 가격" : key) + '" value="' + (v == null ? "" : won(v)) + '"' + (ro ? " readonly" : "") +
        ' class="' + FIELD + " pr-[10px] text-right " + (chg ? "border-erp-on! bg-erp-on-bg! " : "") + '">' + (chg ? was(o) : "") + "</div>";
    };
    function head() {
      // 열 폭 — 상품 열이 남는 폭을 갖는다(체크 · 상품 · 표준가격 · 기본 가격 · 적용 가격 · 부가서비스 · 최종수정)
      const cols = [...(ro ? [] : ["w-[52px]"]), "", "w-[110px]", "w-[150px]", "w-[150px]", ...(!promo ? [] : st.open ? SVC.map(() => "w-[124px]") : ["w-[260px]"]), ...(opt.showUpd ? ["w-[200px]"] : [])];
      $("[data-pg-cols]").innerHTML = cols.map((c) => (c ? '<col class="' + c + '">' : "<col>")).join("");
      const th = (t, right) => '<th scope="col" class="px-[10px] font-medium text-erp-thead-text' + (right ? " pr-[18px] text-right" : "") + '">' + t + "</th>";
      $("[data-pg-head]").innerHTML = '<tr class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg">' +
        (ro ? "" : '<th scope="col" class="px-[10px]"><span class="inline-flex">' + check('data-pg-all aria-label="보이는 상품 모두 선택"', false) + "</span></th>") +
        th("상품") + th("표준가격", true) + th("기본 가격", true) + th("적용 가격") +
        (!promo ? "" : st.open ? SVC.map((s) => th(s, true)).join("") : th("부가서비스별 가격")) + (opt.showUpd ? th("최종수정") : "") + "</tr>";
      $("[data-pg-table]").classList.toggle("min-w-[1240px]", promo && st.open);
    }
    function body() {
      const vs = visible();
      $("[data-pg-body]").innerHTML = vs.map((r) => {
        const chg = !isNew && changed(r).length > 0;
        const set = SVC.filter((s) => r.svc[s] != null);
        return '<tr data-code="' + r.code + '" class="h-[46px] border-b border-erp-thead-line">' +
          (ro ? "" : '<td class="px-[10px] text-center' + (chg ? " shadow-[inset_3px_0_0_var(--color-erp-on)]" : "") + '"><span class="inline-flex">' + check('data-pg-pick aria-label="' + esc(r.name) + ' 선택"', r.on) + "</span></td>") +
          '<td class="truncate px-[10px] text-left"><span class="flex min-w-0 flex-col gap-[2px] leading-[1.3]"><a class="truncate text-erp-link hover:underline" href="' + (opt.productHref || "#") + '">' + esc(r.name) + '</a><span class="truncate text-[12px] text-erp-label">' + r.code + "</span></span></td>" +
          '<td class="px-[10px] pr-[18px] text-right text-erp-label">' + won(r.std) + "원</td>" +
          '<td class="px-[10px]">' + input(r, "base") + "</td>" +
          '<td data-eff class="px-[10px] leading-[1.4]">' + eff(r) + "</td>" +
          (!promo ? "" : st.open ? SVC.map((s) => '<td class="px-[10px]">' + input(r, s) + "</td>").join("")
            : '<td class="px-[10px]">' + (set.length ? '<span class="flex flex-wrap gap-[4px]">' + set.map((s) => TAG.replace("@", s + " " + (r.svc[s] === 0 ? "무료" : won(r.svc[s])))).join("") + "</span>" : '<span class="text-erp-muted">기본 가격과 같음</span>') + "</td>") +
          (opt.showUpd ? '<td class="truncate px-[10px] text-center text-erp-label">' + (r.upd || '<span class="text-erp-muted">-</span>') + "</td>" : "") + "</tr>";
      }).join("");
      $("[data-pg-empty]").hidden = vs.length > 0;
      $("[data-pg-wrap]").hidden = vs.length === 0;
      const all = $("[data-pg-all]");
      if (all) {
        const on = vs.filter((r) => r.on).length;
        all.checked = on > 0 && on === vs.length;
        all.indeterminate = on > 0 && on < vs.length;
      }
    }
    function tools() {
      const set = rows.filter((r) => SVC.some((s) => r.svc[s] != null)).length;
      if (promo) $("[data-pg-open]").textContent = st.open ? "부가서비스별 가격 접기" : "부가서비스별 가격 펼치기" + (set ? " · " + set + "개 상품" : "");
      $("[data-pg-count]").textContent = "상품 " + rows.length + "개" + (st.q || st.only ? " 중 " + visible().length + "개" : "");
    }
    const preview = () => {
      const v = num(bk.val), first = rows.find((r) => r.on);
      return v == null || !first ? "" : "예) " + esc(first.name) + " 표준가 " + won(first.std) + '원 → <b class="font-semibold text-erp-ink">' + won(calc(first.std, bk.how, v)) + "원</b>";
    };
    // 일괄 적용 줄 — 체크한 상품이 있을 때만 열린다. 적용 전에 첫 상품으로 결과를 미리 보인다
    function sel() {
      const box = $("[data-pg-sel]");
      if (!box) return;
      const picked = rows.filter((r) => r.on).length;
      box.hidden = !picked;
      if (!picked) return;
      $("[data-pg-picked]").textContent = picked + "개 상품 선택";
      box.querySelector('[data-bk="col"]').selectedIndex = COLS.indexOf(bk.col);
      box.querySelector('[data-bk="how"]').selectedIndex = HOWS.indexOf(bk.how);
      const val = box.querySelector('[data-bk="val"]');
      val.value = bk.val;
      val.placeholder = bk.how === "pct" ? "%" : "원";
      $("[data-bk-go]").disabled = num(bk.val) == null;
      $("[data-bk-prev]").innerHTML = preview();
    }
    // 저장 · 되돌리기 버튼은 표 겉(제목 줄)에 있어 화면 전체에서 찾는다
    const $page = (s) => el.querySelector(s) || document.querySelector(s);
    function all() { head(); body(); tools(); sel(); barAll(); if (opt.onChange) opt.onChange(count()); }
    function barAll() {
      const n = count(), c = $page("[data-pg-changed]");
      if (c) c.innerHTML = n ? '바뀐 가격 <b class="font-semibold">' + n + "칸</b>" : '<span class="text-erp-label">바뀐 가격 없음</span>';
      [$page("[data-pg-revert]"), $page("[data-pg-save]")].forEach((b) => b && (b.disabled = !n));
    }
    const sig = { signal: off.signal };
    el.addEventListener("input", (e) => {
      const t = e.target;
      if (t.matches("[data-pg-q]")) { st.q = t.value; body(); tools(); return; }
      if (t.matches('[data-bk="val"]')) { bk.val = t.value.replace(/\\D/g, ""); t.value = bk.val; $("[data-bk-go]").disabled = bk.val === ""; $("[data-bk-prev]").innerHTML = preview(); return; }
      if (t.matches("input[data-k]")) {
        const r = rowOf(t), v = num(t.value), k = t.dataset.k;
        t.value = v == null ? "" : won(v);
        if (k === "base") r.base = v; else r.svc[k] = v;
        const o = k === "base" ? r.o.base : r.o.svc[k], chg = !isNew && v !== o;
        t.classList.toggle("border-erp-on!", chg);
        t.classList.toggle("bg-erp-on-bg!", chg);
        const w = t.parentNode.querySelector("[data-was]");
        if (chg && !w) t.insertAdjacentHTML("afterend", was(o));
        if (!chg && w) w.remove();
        const first = t.closest("tr").firstElementChild;
        if (!ro) first.classList.toggle("shadow-[inset_3px_0_0_var(--color-erp-on)]", !isNew && changed(r).length > 0);
        t.closest("tr").querySelector("[data-eff]").innerHTML = eff(r);
        tools(); barAll(); if (opt.onChange) opt.onChange(count());
      }
    }, sig);
    el.addEventListener("change", (e) => {
      const t = e.target;
      if (t.matches('[data-bk="col"]')) { bk.col = COLS[t.selectedIndex]; sel(); return; }
      if (t.matches('[data-bk="how"]')) { bk.how = HOWS[t.selectedIndex]; sel(); return; }
      if (t.matches("[data-pg-pick]")) { rowOf(t).on = t.checked; body(); sel(); return; }
      if (t.matches("[data-pg-all]")) { const on = t.checked; visible().forEach((r) => (r.on = on)); body(); sel(); return; }
      if (t.matches("[data-pg-only]")) { st.only = t.checked; body(); tools(); }
    }, sig);
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-pg-open]")) { st.open = !st.open; head(); body(); tools(); return; }
      if (t.closest("[data-bk-clear]")) { rows.forEach((r) => (r.on = false)); body(); sel(); return; }
      if (t.closest("[data-bk-go]")) {
        const v = num(bk.val), picked = rows.filter((r) => r.on), cols = bk.col === "allsvc" ? SVC : [bk.col];
        let n = 0;
        picked.forEach((r) => { const p = calc(r.std, bk.how, v); cols.forEach((c) => { if (c === "base") r.base = p; else r.svc[c] = p; n++; }); });
        if (bk.col !== "base") st.open = true;
        all();
        toast(picked.length + "개 상품 " + n + "칸에 적용했습니다. 원 미만은 버렸습니다. 저장해야 반영됩니다.");
      }
    }, sig);
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-pg-revert]")) { rows.forEach((r) => { r.base = r.o.base; r.svc = { ...r.o.svc }; }); all(); toast("바꾼 가격을 모두 되돌렸습니다."); return; }
      if (e.target.closest("[data-pg-save]") && opt.onSave) opt.onSave(count());
    }, sig);
    all();
    const find = (code) => rows.find((r) => r.code === code);
    return {
      count,
      commit: (stamp) => { rows.forEach((r) => { if (changed(r).length) r.upd = stamp || r.upd; r.o = { base: r.base, svc: { ...r.svc } }; }); all(); },
      filled: () => rows.filter((r) => r.base != null).length,
      size: () => rows.length,
      codes: () => rows.map((r) => r.code),
      base: (code) => { const r = find(code); return r && { base: r.base, std: r.std }; },
      set: (code, key, v) => { const r = find(code); if (!r) return; if (key === "base") r.base = v; else r.svc[key] = v; all(); },
      // 견본 화면용 — 상품을 골라 일괄 적용을 한 번 적용한 채 줄을 열어 둔다
      bulk: (codes, col, how, v) => {
        rows.forEach((r) => (r.on = codes.includes(r.code)));
        Object.assign(bk, { col, how, val: String(v) });
        const cols = col === "allsvc" ? SVC : [col];
        rows.filter((r) => r.on).forEach((r) => { const p = calc(r.std, how, v); cols.forEach((c) => { if (c === "base") r.base = p; else r.svc[c] = p; }); });
        all();
      },
    };
  }
  return { mount, SVC };
})();
</script>`;
