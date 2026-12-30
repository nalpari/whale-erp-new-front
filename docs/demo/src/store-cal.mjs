// 점포 상품 관리 · 점포 적용 기간 달력(2026-12-11 사용자 요청 「드래그 앤 드롭으로 조합하고, 날짜순으로 눈에 잘 보이게」).
// 목업 docs/mockup/master/store-products.html 에 같은 코드가 실려 있다 - 한쪽을 고치면 다른 쪽도 고친다.
// spCal 은 브라우저에서 도는 함수라 화면 스크립트에 글자로 싣는다(`${spCal}`). 바깥 값을 쓰지 않는다.
// SPCAL_CSS 는 달력 · 고르기 상자 모양이다. 색은 erp 토큰(--color-erp-*)에서 받고, 토큰이 없는 #c9d1de 만 직접 적는다(DESIGN.md 「확인 상자」와 같은 값).

export function spCal(o) {
  /* 점포 적용 - 기간 달력(2026-12-11 사용자 요청 「드래그 앤 드롭으로 조합하고, 날짜순으로 눈에 잘 보이게」). 목업 · 데모가 같은 코드를 쓴다.
     o = { root() 그릴 자리, today, std(표준 상품 리스트 이름), price(상품 리스트 → { std, normal: [이름], promo: [{ name, period: "YYYY.MM.DD ~ YYYY.MM.DD", off }] }),
           choices() 고를 수 있는 상품 리스트(맨 위 표준), draft() 고치는 중인 점포 적용({ base, periods }), readonly() 보기만(가맹 역할),
           storeName() 연도별 표 창 제목 옆 점포 이름, dirty() 저장하지 않은 변경이 있는지(연도별 표 안내), saved() 저장된 일정 · productsOf(리스트) 그 리스트의 상품([상품 보기]),
           onChange() 초안을 바꾼 뒤 - 화면이 오류 띠 · 저장 표시 · 상품 탭을 다시 그리고 render() 를 부른다, toast(글), priceHref(가격 리스트 만들기 링크) }
     왼쪽 「상품 리스트 선택」에서 리스트를 누르면 그 리스트에 붙은 일반 가격 · 프로모션만 펼쳐지고(PL-34), 조합 카드 한 장을 끌어 달력에 놓는다 -
     기간 줄의 날짜 위에 놓으면 그 날부터 7일짜리 기간, 기본 줄에 놓으면 기본이 그 조합으로 바뀐다. 막대 가운데를 끌면 옮기고 양 끝을 끌면 늘리고 줄인다.
     일반 가격은 늘 맨 앞 「표준가」(상품 정보의 표준가격)가 기본이고, 표준 상품 리스트는 표준가격 고정이다. 프로모션은 하나만 고른다. */
  var DAY = 86400000, TODAY = o.today, STD = o.std, STDP = "표준가", DAYW = 16, ROWH = 194;
  var S = { sel: null, q: "", open: null, pick: {}, scroll: null, palTop: 0 };
  var START = null, END = null, NDAYS = 0, ROW = [];
  var STATE_TXT = { now: "진행 중", soon: "예정", end: "종료" };
  var LONG = /\s\u2014\s.*$/; /* 목업 프로모션 이름 뒤 「 - 상태」(긴 줄표)를 떼어 짧은 이름으로 */

  /* ── 도움 함수 ── */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function d2n(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function n2d(n) { return new Date(n).toISOString().slice(0, 10); }
  function add(s, k) { return n2d(d2n(s) + k * DAY); }
  function days(a, b) { return Math.round((d2n(b) - d2n(a)) / DAY) + 1; }
  function md(s) { return s ? s.slice(5) : ""; }
  function dow(s) { return "일월화수목금토"[new Date(d2n(s)).getUTCDay()]; }
  function mdw(s) { return md(s) + " " + dow(s); }
  function mdy(s) { return s.slice(0, 4) === TODAY.slice(0, 4) ? md(s) : s.slice(2).replace(/-/g, "."); }
  function bat(w) { var c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; }
  function ro_(w) { var b = bat(w); return b && b !== 8 ? "으로" : "로"; }
  function maxD(a, b) { return a > b ? a : b; }
  function minD(a, b) { return a < b ? a : b; }
  function monthFirst(s, n) { var y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + String(m + 1).padStart(2, "0") + "-01"; }
  function reduce() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function box() { return o.root(); }
  function draft() { return o.draft(); }
  function readonly() { return !!o.readonly(); }
  /* 지난 날짜는 바꾸지 않는다(2026-12-23 사용자 결정) - 처음 본 값으로 가른다: 종료된 기간은 보기만, 진행 중은 종료일만 오늘 이후로 */
  var ORIG = new WeakMap();
  function lockOf(p) { if (!ORIG.has(p)) ORIG.set(p, { from: p.from, to: p.to }); var x = ORIG.get(p); return !x.from || x.from >= TODAY ? null : x.to < TODAY ? "ended" : "running"; }
  function pastBad(p) { var k = lockOf(p); return k === "running" ? !!p.to && p.to < TODAY : !k && !!p.from && p.from < TODAY; }
  function toast(m) { if (o.toast) o.toast(m); }
  var liveEl = null;
  function live(m) {
    if (!liveEl) { liveEl = document.createElement("div"); liveEl.className = "spd-sr"; liveEl.setAttribute("aria-live", "polite"); document.body.appendChild(liveEl); }
    liveEl.textContent = m;
  }
  function changed() { if (o.onChange) o.onChange(); else render(); }

  /* ── 자료 ── */
  function pr(list) { return (list && o.price[list]) || { normal: [], promo: [] }; }
  function isStd(list) { return list === STD || !!pr(list).std; }
  function normalsOf(list) { return isStd(list) ? [] : pr(list).normal || []; }
  function pd(s) { return String(s || "").trim().replace(/\./g, "-"); }
  function promosOf(list) {
    return (pr(list).promo || []).map(function (p) {
      var a = String(p.period || "").split("~");
      return { name: p.name, short: String(p.name).replace(LONG, ""), from: pd(a[0]), to: pd(a[1] || a[0]), off: !!p.off };
    });
  }
  function promoFind(list, name) { return name ? promosOf(list).filter(function (x) { return x.name === name; })[0] || null : null; }
  function shortOf(list, name) { var p = promoFind(list, name); return p ? p.short : String(name || "").replace(LONG, ""); }
  function lo(p) { return minD(p.from, p.to); }
  function hi(p) { return maxD(p.from, p.to); }
  function state(p) { if (!p.from || !p.to) return "soon"; if (hi(p) < TODAY) return "end"; if (lo(p) > TODAY) return "soon"; return "now"; }
  function priceLabel(row) { return isStd(row.list) ? STDP : row.normal || STDP; }
  /* 프로모션이 그 기간과 하루도 겹치지 않으면 「기간 밖」. 기본은 날짜가 없어 오늘 전에 끝난 프로모션만 「종료」로 막는다 */
  function outOf(pm, row, isBase) { return isBase ? pm.to < TODAY : !!(row.from && row.to && (pm.to < lo(row) || pm.from > hi(row))); }
  function promoOut(row, isBase) { var pm = promoFind(row.list, row.promo); return !!(pm && outOf(pm, row, isBase)); }
  function choices() { return o.choices(); }
  function base() { return draft().base || { list: "", normal: "", promo: "" }; }
  function ensureBase() { var d = draft(); if (!d.base) d.base = { list: "", normal: "", promo: "" }; return d.base; }
  function rowOf(pid) { return pid === "base" ? ensureBase() : draft().periods[+pid]; }
  function full(p) { return !!(p && p.list && p.from && p.to); }
  /* 달력에 그리는 기간 - 종료일이 앞선 것도 시작 · 종료를 바꿔 그리고 빨갛게 칠한다(안 보이면 고칠 수가 없어서) */
  function drawn() {
    return draft().periods.map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return full(x.p); })
      .sort(function (a, b) { return lo(a.p) < lo(b.p) ? -1 : lo(a.p) > lo(b.p) ? 1 : hi(a.p) < hi(b.p) ? -1 : 1; });
  }
  /* 겹침 - 짝마다 겹친 날짜 구간(종료일이 앞선 것은 겹침을 따지지 않는다 - 그것은 종료일 오류로만 알린다) */
  function overlaps() {
    var ps = drawn().filter(function (x) { return x.p.from <= x.p.to; }), out = [];
    ps.forEach(function (a, i) { ps.forEach(function (b, j) { if (i < j && a.p.from <= b.p.to && b.p.from <= a.p.to) out.push({ a: a.p, b: b.p, from: maxD(a.p.from, b.p.from), to: minD(a.p.to, b.p.to) }); }); });
    return out;
  }
  function badSet() {
    var b = [];
    overlaps().forEach(function (x) { b.push(x.a, x.b); });
    draft().periods.forEach(function (p) { if ((p.from && p.to && p.to < p.from) || pastBad(p)) b.push(p); });
    return b;
  }

  /* ── 오늘 판매 한 줄 ── */
  function renderNow() {
    var ps = drawn().filter(function (x) { return x.p.from <= x.p.to; }).map(function (x) { return x.p; });
    var cur = ps.filter(function (p) { return p.from <= TODAY && TODAY <= p.to; })[0];
    var b = draft().base;
    function what(row, isBase) {
      var pm = promoFind(row.list, row.promo), on = pm && pm.from <= TODAY && TODAY <= pm.to;
      var last = on ? pm.short : priceLabel(row);
      return "<b>" + esc(row.list) + "</b>" + (isBase ? "(기본)" : "") + " · " + esc(priceLabel(row)) + (on ? " + " + esc(pm.short) : "") + ro_(last);
    }
    var html = '<span class="spd-now__dot"></span><span>' + (cur || (b && b.list) ? "오늘(" + md(TODAY) + ") " + (cur ? what(cur) : what(b, true)) + " 판매 중" : "오늘(" + md(TODAY) + ") 판매하는 상품 리스트가 없습니다") + "</span>", next;
    if (cur) {
      var after = add(cur.to, 1), nx = ps.filter(function (p) { return p.from <= after && after <= p.to && p !== cur; })[0];
      var nb = (o.draft() || {}).nextBase, bb = nb && nb.list && after >= nb.from ? nb : b; /* 예정된 기본이 그날부터면 그 기본(PL-3) */
      next = md(after) + "부터 <b>" + esc(nx ? nx.list : bb && bb.list ? bb.list : "기본 없음") + "</b>" + (nx || !(bb && bb.list) ? "" : bb === nb ? "(예정된 기본)" : "(기본)");
    } else {
      var up = ps.filter(function (p) { return p.from > TODAY; })[0];
      next = up ? md(up.from) + "부터 <b>" + esc(up.list) + "</b> (" + days(up.from, up.to) + "일)" : "설정된 기간이 없어 늘 기본으로 판매";
    }
    $("[data-c-now]", box()).innerHTML = html + '<span class="spd-now__sep"></span><span class="spd-now__next">' + next + "</span>";
  }

  /* ── 선택칸 - 고르기 상자 · 기본 설정 줄 · 막대 정보 줄이 같이 쓴다 ── */
  function opt(value, label, on, off) { return '<option value="' + esc(value) + '"' + (on ? " selected" : "") + (off ? " disabled" : "") + ">" + esc(label) + "</option>"; }
  function selBox(attrs, lbl, opts, off) { return '<select class="spd-sel"' + attrs + ' aria-label="' + lbl + '"' + (off ? " disabled" : "") + ">" + opts + "</select>"; }
  function fld(mod, lbl, ctl, warn) {
    return '<div class="spd-fld spd-fld--' + mod + '"><span class="spd-fld__lbl" aria-hidden="true">' + lbl + "</span>" + ctl + (warn ? '<span class="spd-fld__warn" role="alert">' + warn + "</span>" : "") + "</div>";
  }
  /* 일반 가격 - 맨 앞 표준가(값 "")가 늘 있고 그 뒤에 붙은 가격 리스트. 표준 상품 리스트는 표준가격 고정 칸 */
  function normalField(list, attrs, cur) {
    if (isStd(list)) return fld("normal", "일반 가격", '<span class="spd-fixed" role="note" aria-label="일반 가격 표준가격 고정">표준가격 고정</span>');
    return fld("normal", "일반 가격", selBox(attrs, "일반 가격", opt("", STDP, !cur) + normalsOf(list).map(function (n) { return opt(n, n, cur === n); }).join(""), !list));
  }
  /* 프로모션 - 「없음」 + 하나. row 를 주면 기간 밖 · 종료를 막는다(이미 고른 것은 그대로 두고 아래에 경고). 붙은 것이 없으면 칸을 막는다 */
  function promoField(list, attrs, cur, row, isBase) {
    var rs = promosOf(list);
    var opts = opt("", "없음", !cur) + rs.map(function (r) {
      var out = !!row && outOf(r, row, isBase);
      return opt(r.name, r.short + " (" + mdy(r.from) + " ~ " + mdy(r.to) + ")" + (out ? " · " + (isBase ? "종료" : "기간 밖") : ""), cur === r.name, (out || r.off) && cur !== r.name);
    }).join("");
    return fld("promo", "프로모션", selBox(attrs, "프로모션", opts, !rs.length), row && promoOut(row, isBase) ? (isBase ? "종료된 프로모션입니다" : "프로모션 기간 밖") : "");
  }
  /* 보기만(가맹 역할) - 같은 자리에 글자로 */
  function textField(mod, lbl, v) { return fld(mod, lbl, '<span class="spd-fixed spd-fixed--text">' + (v ? esc(v) : '<span style="color:var(--e-empty)">-</span>') + "</span>"); }
  function edFields(row, pid) {
    var isBase = pid === "base";
    if (readonly() || (!isBase && lockOf(row))) {
      var pm = promoFind(row.list, row.promo);
      return '<div class="spd-ed">' + textField("list", "상품 리스트", row.list) + textField("normal", "일반 가격", row.list ? (isStd(row.list) ? "표준가격 고정" : row.normal || STDP) : "") +
        textField("promo", "프로모션", row.promo ? shortOf(row.list, row.promo) + (pm ? " (" + mdy(pm.from) + " ~ " + mdy(pm.to) + ")" : "") : row.list ? "없음" : "") + "</div>";
    }
    var at = ' data-c-pid="' + pid + '"', cs = choices().slice();
    if (row.list && cs.indexOf(row.list) < 0) cs.push(row.list);
    var list = selBox(' data-c-ed="list"' + at, isBase ? "기본 상품 리스트" : "상품 리스트", (row.list ? "" : opt("", "선택", true, true)) + cs.map(function (n) { return opt(n, n, n === row.list); }).join(""));
    return '<div class="spd-ed">' + fld("list", "상품 리스트", list, isBase && !row.list ? "기본 상품 리스트를 선택해 주세요." : "") +
      normalField(row.list, ' data-c-ed="normal"' + at, row.normal) + promoField(row.list, ' data-c-ed="promo"' + at, row.promo, row, isBase) + "</div>";
  }

  /* ── 상품 리스트 선택 상자 ── */
  function pickOf(list) { if (!S.pick[list]) S.pick[list] = { normal: "", promo: "" }; return S.pick[list]; }
  function comboOf(list) { var k = pickOf(list); return { list: list, normal: isStd(list) ? "" : k.normal, promo: k.promo }; }
  function comboText(c) { return c.list + " · " + (isStd(c.list) ? STDP : c.normal || STDP) + (c.promo ? " · " + shortOf(c.list, c.promo) : ""); }
  function comboCard(list) {
    var txt = esc(comboText(comboOf(list)));
    return '<button type="button" class="spd-card" data-c-item data-c-list="' + esc(list) + '" title="' + txt + ' - 끌어 놓기 · 키보드는 Enter 로 집고 놓을 자리에서 Enter (Esc 취소)" aria-label="' + txt + ' 조합 카드, Enter 로 집어 놓을 자리로 옮기기">' +
      '<span class="spd-card__grip" aria-hidden="true"></span><span class="spd-card__txt"><span class="spd-card__name">' + txt + '</span><span class="spd-card__sub">달력에 끌어 놓으세요</span></span></button>';
  }
  function renderPal() {
    var body = $("[data-c-pal]", box()); if (!body) return;
    var q = S.q.trim(), cs = choices(), ls = cs.filter(function (n) { return !q || n.indexOf(q) >= 0; });
    if (S.open && ls.indexOf(S.open) < 0) S.open = null;
    body.innerHTML = ls.map(function (n) {
      var open = S.open === n, ns = normalsOf(n), rs = promosOf(n), std = isStd(n), k = pickOf(n), id = "spc-pk" + cs.indexOf(n);
      /* 끝 글자 - 표준가는 늘 있어 빼고, 붙은 가격 · 프로모션 개수만 */
      var cnt = (std ? "표준가격" : ns.length ? "가격 " + ns.length : "가격 없음") + (rs.length ? " · 프로모션 " + rs.length : "");
      var at = ' data-c-list="' + esc(n) + '"';
      var inner = normalField(n, ' data-c-pk="normal"' + at, k.normal) + (std || ns.length || !o.priceHref ? "" : '<a class="spd-pick__link" href="' + o.priceHref + '">가격 리스트 만들기 ›</a>') +
        promoField(n, ' data-c-pk="promo"' + at, k.promo);
      return '<div class="spd-pick' + (open ? " is-open" : "") + '" data-c-pick="' + esc(n) + '">' +
        '<button type="button" class="spd-pick__head" data-c-open="' + esc(n) + '" aria-expanded="' + open + '" aria-controls="' + id + '">' +
        '<span class="spd-pick__arrow" aria-hidden="true">▸</span><span class="spd-pick__name">' + esc(n) + '</span><span class="spd-pick__cnt">' + cnt + "</span></button>" +
        '<div class="spd-pick__body" id="' + id + '"' + (open ? "" : " inert") + '><div class="spd-pick__inner"><div class="spd-pick__pad">' + inner +
        '<div data-c-combo="' + esc(n) + '">' + comboCard(n) + "</div></div></div></div></div>";
    }).join("") || '<div class="spd-pal__none">찾는 상품 리스트가 없습니다.</div>';
  }
  /* 펼치기 - 다시 그리지 않고 칸만 바꿔 200ms 로 펼치고 접는다(하나만 열림) */
  function setOpen(name) {
    S.open = S.open === name ? null : name;
    $$("[data-c-pick]", box()).forEach(function (el) {
      var on = el.getAttribute("data-c-pick") === S.open;
      el.classList.toggle("is-open", on);
      $(".spd-pick__head", el).setAttribute("aria-expanded", String(on));
      $(".spd-pick__body", el).toggleAttribute("inert", !on);
    });
  }

  /* ── 놓기 ── */
  function drop(el, item, date) {
    var t = el.getAttribute("data-c-drop"), row, isBase = false;
    if (t === "new") {
      var from = date ? maxD(date, TODAY) : nextFree(), to = add(from, 6);
      row = { list: item.list, from: from, to: to, normal: item.normal, promo: item.promo };
      draft().periods.push(row); S.sel = row;
      live(comboText(item) + " 기간을 " + md(from) + " ~ " + md(to) + "로 만들었습니다.");
    } else {
      var pid = el.getAttribute("data-c-pid");
      isBase = pid === "base";
      row = rowOf(pid);
      /* 종료 · 진행 중 기간 막대에는 카드를 놓지 않는다(2026-12-28 PR 리뷰 반영, 화면과 같은 문구) */
      var lk = !isBase && lockOf(row);
      if (lk) { var msg = lk === "ended" ? "종료된 기간은 변경하거나 삭제할 수 없습니다." : "진행 중인 기간은 시작일 · 상품 리스트 · 가격을 변경하거나 삭제할 수 없습니다."; toast(msg); live(msg); return; }
      row.list = item.list; row.normal = item.normal; row.promo = item.promo;
      if (isBase) toast("기본을 " + comboText(item) + ro_(comboText(item)) + " 바꿨습니다."); else S.sel = row;
      live((isBase ? "기본" : "이 기간") + "을 " + comboText(item) + ro_(comboText(item)) + " 바꿨습니다.");
    }
    changed();
    if (isBase) hlBase();
    if (promoOut(row, isBase)) {
      var pm = promoFind(row.list, row.promo);
      toast(pm.short + "(" + md(pm.from) + " ~ " + md(pm.to) + ")" + (isBase ? "은 종료된 프로모션입니다." : "은 이 기간과 겹치지 않습니다 - 프로모션 기간 밖"));
    }
  }
  function targets() { var a = $("[data-c-a]", box()); return a ? $$("[data-c-drop]", a) : []; }
  function mark() { targets().forEach(function (el) { el.classList.add("is-ok"); }); }
  function unmark() { $$("[data-c-drop]").forEach(function (el) { el.classList.remove("is-ok", "is-over"); if (el.getAttribute("data-c-kb")) { el.removeAttribute("tabindex"); el.removeAttribute("data-c-kb"); } }); }
  function dropHint(t, x) {
    if (t.getAttribute("data-c-drop") === "new") { var f = laneDate(x); return mdw(f) + "부터 7일 · " + md(f) + " ~ " + md(add(f, 6)); }
    return t.getAttribute("data-c-pid") === "base" ? "기본을 이 조합으로 바꾸기" : "이 기간을 이 조합으로 바꾸기";
  }
  /* 키보드로 기간 줄에 놓을 때 - 마지막 기간 다음 날(없으면 내일)부터 */
  function nextFree() { var last = TODAY; draft().periods.forEach(function (p) { if (full(p) && hi(p) > last) last = hi(p); }); return add(last, 1); }
  var G = null, ghost = null, bubble = null;
  function bubbleAt(x, y, txt) {
    if (!bubble) { bubble = document.createElement("div"); bubble.className = "spd-bubble"; document.body.appendChild(bubble); }
    bubble.hidden = !txt; bubble.textContent = txt || "";
    bubble.style.transform = "translate(" + (x + 16) + "px," + (y + 18) + "px)";
  }
  function hideBubble() { if (bubble) bubble.hidden = true; }
  function laneDate(x) {
    var c = $(".ga__canvas", box()), r = c.getBoundingClientRect();
    return add(START, Math.max(0, Math.min(NDAYS - 1, Math.floor((x - r.left) / DAYW))));
  }

  /* ── 키보드 집기 - 조합 카드에서 Enter, 놓을 자리로 Tab · 화살표, Enter 로 놓기, Esc 취소 ── */
  var K = null;
  function startPick(card) {
    K = { el: card, item: comboOf(card.getAttribute("data-c-list")) };
    card.classList.add("is-held"); document.body.classList.add("is-picking"); mark();
    targets().forEach(function (el) { if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "0"); el.setAttribute("data-c-kb", "1"); } });
    var first = targets()[0];
    if (!first) { endPick(true); toast("놓을 수 있는 자리가 지금 화면에 없습니다."); return; }
    live(comboText(K.item) + " 조합을 집었습니다. 놓을 자리로 옮겨 Enter, 취소는 Esc.");
    first.focus();
  }
  function endPick(refocus) {
    if (!K) return;
    var c = K.el; K = null;
    c.classList.remove("is-held"); document.body.classList.remove("is-picking"); unmark();
    if (refocus) { var again = $('[data-c-item][data-c-list="' + c.getAttribute("data-c-list") + '"]', box()); if (again) again.focus(); }
  }

  /* ══ 기본 설정 줄 ══ */
  function renderBase() {
    $("[data-c-base-box]", box()).innerHTML =
      '<div class="spd-base__head"><div style="display:flex;align-items:center;gap:10px"><h3 id="spd-base-h">기본</h3>' + viewBtn("base") + '</div><p>기간 상품 리스트가 없는 날에 판매합니다.</p></div>' + edFields(base(), "base");
  }
  /* 달력 기본 줄을 누르거나 기본 줄에 놓으면 - 설정 줄로 옮겨 테두리를 잠깐 밝힌다 */
  function hlBase(focus) {
    var b = $("[data-c-base-box]", box()); if (!b) return;
    b.classList.remove("is-hl"); void b.offsetWidth; b.classList.add("is-hl");
    if (focus) {
      b.scrollIntoView({ block: "nearest", behavior: reduce() ? "auto" : "smooth" });
      var s = $('[data-c-ed="list"]', b); if (s) s.focus({ preventScroll: true });
    }
  }

  /* ══ 가로 달력 ══ */
  /* 달력 범위 - 오늘 앞 한 달 반 ~ 뒤 다섯 달, 걸어 둔 기간이 밖에 있으면 그 달까지. 넓히기만 한다(‹ › 로 붙인 달은 그대로) */
  function range() {
    var a = add(TODAY, -45), z = add(TODAY, 150);
    draft().periods.forEach(function (p) { if (full(p)) { a = minD(a, lo(p)); z = maxD(z, hi(p)); } });
    var s = monthFirst(a, 0), e = add(monthFirst(z, 1), -1), shift = 0;
    if (START && s < START) shift = (days(s, START) - 1) * DAYW;
    if (!START || s < START) START = s;
    if (!END || e > END) END = e;
    NDAYS = days(START, END);
    if (shift && S.scroll != null) S.scroll += shift;
  }
  function X(s) { return Math.round((d2n(s) - d2n(START)) / DAY) * DAYW; }
  function clip(from, to) { var f = maxD(from, START), t = minD(to, END); return f > t ? null : { from: f, to: t }; }
  function promoBand(row, from, to, offsetX) {
    var pm = promoFind(row.list, row.promo); if (!pm) return "";
    var f = maxD(pm.from, from), t = minD(pm.to, to); if (f > t) return "";
    return '<span class="ga__promo" style="left:' + (X(f) - offsetX) + "px;width:" + (X(add(t, 1)) - X(f)) + 'px" title="프로모션 ' + esc(pm.short) + " " + md(f) + " ~ " + md(t) + '"></span>';
  }
  /* 줄 나누기 - 겹치는 막대는 다른 줄로 */
  function pack(xs) {
    var rows = []; ROW = [];
    xs.forEach(function (x) {
      var r = -1; for (var k = 0; k < rows.length; k++) if (rows[k] < lo(x.p)) { r = k; break; }
      if (r < 0) { rows.push(hi(x.p)); ROW[x.i] = rows.length - 1; } else { rows[r] = hi(x.p); ROW[x.i] = r; }
    });
    return rows.length;
  }
  function barTags(p, isBase) {
    var t = '<span class="gb__tag"><b>가격</b><span>' + esc(priceLabel(p)) + "</span></span>";
    if (p.promo) {
      var pm = promoFind(p.list, p.promo), when = pm ? "<em>" + md(pm.from) + " ~ " + md(pm.to) + "</em>" : "", nm = esc(shortOf(p.list, p.promo));
      t += promoOut(p, isBase)
        ? '<span class="gb__tag gb__tag--warn" title="' + nm + " " + (pm ? md(pm.from) + " ~ " + md(pm.to) : "") + (isBase ? ' - 종료된 프로모션입니다' : ' - 이 기간과 겹치지 않습니다') + '"><b>프로모션</b><span>' + nm + "</span>" + when + "</span>"
        : '<span class="gb__tag gb__tag--promo"><b>프로모션</b><span>' + nm + "</span>" + when + "</span>";
    } else t += '<span class="gb__none">프로모션 없음</span>';
    return t;
  }
  /* ── 전체 흐름 띠(미니맵, 2026-12-11 사용자 요청 「한번에 볼 수 있게」) - 달력 위 얇은 띠 하나에 늘 12달을 넣고(달 칸 폭 고정, 아래 달력이 밖으로 가면 띠가 따라 옮겨진다 - 2026-12-14),
     걸어 둔 기간을 작은 막대로, 아래 달력이 보여 주는 구간을 회청 상자로 그린다. 띠를 누르거나 상자를 끌면 아래 달력이 그 자리로 가고,
     작은 막대를 누르면 그 기간으로 가서 고른다. 띠에 포커스를 두고 ← → 로 한 주씩 옮긴다 ── */
  var MS = null, ME = null, MM = null, MWIN = null, MX = [], MB = []; /* MWIN 띠가 보이는 12달의 첫 달 */
  function miniSpan() {
    /* 띠는 늘 12달 - 달 칸 폭이 그대로다. 아래 달력이 띠 밖으로 가면 slideMini 가 띠를 옮긴다(2026-12-14 사용자 지정) */
    if (!MWIN) MWIN = monthFirst(TODAY, -3); MS = MWIN; ME = add(monthFirst(MS, 12), -1);
    
  }
  function pct(s) { return ((d2n(s) - d2n(MS)) / (d2n(ME) - d2n(MS) + DAY)) * 100; }
  function miniHtml(xs, bad) {
    miniSpan(); MX = xs; MB = bad;
    var mons = "";
    for (var d = MS; d <= ME; d = monthFirst(d, 1)) {
      var nx = minD(monthFirst(d, 1), add(ME, 1));
      mons += '<span' + (d.slice(5, 7) === "01" ? "" : ' class="gm__mon"') + ' style="left:' + pct(d) + "%;width:" + (pct(nx) - pct(d)) + '%"' + (d.slice(5, 7) === "01" ? ' class="gm__mon gm__mon--y"' : "") + ">" + (d.slice(5, 7) === "01" ? d.slice(0, 4) : +d.slice(5, 7) + "월") + "</span>"; /* 좁은 창에서 잘리지 않게 1월 눈금은 연도만 */
    }
    var rows = [], rowAt = [];
    xs.forEach(function (x, k) { var r = rows.findIndex(function (end) { return end < lo(x.p); }); if (r < 0) { rows.push(hi(x.p)); r = rows.length - 1; } else rows[r] = hi(x.p); rowAt[k] = r; });
    var names = [];
    var bars = xs.map(function (x, k) {
      var p = x.p, st = state(p), isBad = bad.indexOf(p) >= 0, rev = p.to < p.from;
      var a = maxD(lo(p), MS), z = minD(hi(p), ME); if (a > z) return "";
      var txt = p.list + " " + md(p.from) + " ~ " + md(p.to) + " · " + (rev ? "날짜 확인" : isBad ? "겹침" : STATE_TXT[st]);
      names.push(p.list + " " + md(p.from) + " ~ " + md(p.to));
      return '<button type="button" tabindex="-1" class="gm__bar gm__bar--' + (isBad ? "bad" : st) + (S.sel === p ? " is-sel" : "") + '" data-c-mbar="' + x.i + '"' +
        ' style="left:' + pct(a) + "%;width:max(4px, " + (pct(add(z, 1)) - pct(a)) + "%);top:" + rowAt[k] * 12 + 'px" title="' + esc(txt) + ' - 누르면 그 기간으로" aria-label="' + esc(txt) + '"></button>';
    }).join("");
    var b = draft().base, nrow = Math.max(1, rows.length);
    /* 띠 밖(앞 · 뒤)에 있는 기간 수 - 누르면 가장 가까운 기간으로 */
    var nb = xs.filter(function (x) { return hi(x.p) < MS; }).length, na = xs.filter(function (x) { return lo(x.p) > ME; }).length;
    var more = nb || na ? '<span class="gm__more">' + (nb ? '<button type="button" data-c-mmore="-1" title="앞에 기간 ' + nb + '개 - 누르면 가장 가까운 기간으로" aria-label="앞에 기간 ' + nb + '개">‹ ' + nb + "</button>" : "") + (na ? '<button type="button" data-c-mmore="1" title="뒤에 기간 ' + na + '개 - 누르면 가장 가까운 기간으로" aria-label="뒤에 기간 ' + na + '개">' + na + " ›</button>" : "") + "</span>" : "";
    return '<div class="gm"><div class="gm__lbl">전체<small>' + MS.slice(2, 7).replace("-", ".") + " ~ " + ME.slice(2, 7).replace("-", ".") + "</small>" + more + "</div>" +
      '<div class="gm__track" data-c-mini tabindex="0" role="group" aria-label="전체 흐름 ' + MS.slice(0, 7) + " ~ " + ME.slice(0, 7) + " - 기간 상품 리스트 " + names.length + "개" + (names.length ? ": " + esc(names.join(", ")) : "") + ". 왼쪽 오른쪽 화살표로 한 주씩 옮깁니다" + '">' +
      '<div class="gm__in"><div class="gm__mons">' + mons + "</div>" +
      '<div class="gm__lane' + (b && b.list ? " has-base" : "") + '" style="height:' + (nrow * 12 - 2) + 'px" title="' + (b && b.list ? "바탕 - 기본 " + esc(b.list) : "기본 상품 리스트 없음") + '">' + bars + "</div>" +
      '<div class="gm__now" style="left:' + pct(TODAY) + '%" title="오늘 ' + md(TODAY) + '"></div>' +
      '<div class="gm__view" data-c-mview></div></div></div></div>';
  }
  function firstShown(sc) { return add(START, Math.floor(sc.scrollLeft / DAYW)); }
  /* 아래 달력의 왼쪽 끝을 first 날로 - 그린 범위 밖이면 기존 ‹ › 처럼 그 달까지 붙여 다시 그린다 */
  function goTo(first, smooth) {
    var sc = $("[data-c-scroll]", box()); if (!sc) return;
    var vd = Math.max(1, Math.floor(sc.clientWidth / DAYW)), last = add(first, vd - 1), re = false;
    if (first < START) { var ns = monthFirst(first, 0); S.scroll = sc.scrollLeft + (days(ns, START) - 1) * DAYW; START = ns; re = true; }
    if (last > END) { END = add(monthFirst(last, 1), -1); if (!re) S.scroll = sc.scrollLeft; re = true; }
    if (re) { NDAYS = days(START, END); renderA(); sc = $("[data-c-scroll]", box()); }
    var left = Math.max(0, Math.min(X(first), NDAYS * DAYW - sc.clientWidth));
    if (smooth) sc.scrollTo({ left: left, behavior: reduce() ? "auto" : "smooth" }); else sc.scrollLeft = left;
  }
  function miniDate(x) {
    var el = $("[data-c-mini] .gm__in", box()), r = el.getBoundingClientRect(), f = Math.max(0, Math.min(1, (x - r.left) / r.width));
    return add(MS, Math.floor(f * days(MS, ME)));
  }
  /* 아래 달력이 보이는 구간(a0 ~ z0)이 띠 12달 밖이면 띠를 그쪽으로 옮겨 다시 그린다 */
  function slideMini(a0, z0) {
    if (a0 < MS) MWIN = monthFirst(a0, 0); else if (z0 > ME) MWIN = monthFirst(z0, -11); else return false;
    var g = $(".gm", box()); if (!g) return false;
    var foc = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-c-mini]");
    g.outerHTML = miniHtml(MX, MB); viewMini();
    if (foc) { var t = $("[data-c-mini]", box()); if (t) t.focus({ preventScroll: true }); }
    return true;
  }
  function viewMini() {
    var sc = $("[data-c-scroll]", box()), v = $("[data-c-mview]", box()); if (!sc || !v || !MS) return;
    var a0 = firstShown(sc), z0 = add(START, Math.min(NDAYS - 1, Math.floor((sc.scrollLeft + sc.clientWidth) / DAYW) - 1));
    if (!MM && slideMini(a0, z0)) return; /* 끄는 동안은 띠를 옮기지 않는다 - 놓으면 옮긴다 */
    var a = maxD(a0, MS), z = minD(z0, ME);
    v.style.left = pct(a) + "%"; v.style.width = Math.max(0, pct(add(z, 1)) - pct(a)) + "%";
  }
  function renderA() {
    var root = $("[data-c-a]", box()), W = NDAYS * DAYW, b = draft().base, bad = badSet(), ro = readonly();
    var head = "", grid = "";
    for (var dd = START; dd <= END; dd = add(dd, 1)) {
      if (dd.slice(8) === "01") { head += '<div class="ga__month" style="left:' + X(dd) + 'px">' + (dd.slice(5, 7) === "01" || dd === START ? dd.slice(0, 4) + "년 " : "") + +dd.slice(5, 7) + "월</div>"; grid += '<div class="ga__grid ga__grid--m" style="left:' + X(dd) + 'px"></div>'; }
      if (new Date(d2n(dd)).getUTCDay() === 1) { head += '<div class="ga__wk" style="left:' + X(dd) + 'px">' + +dd.slice(8) + "</div>"; if (dd.slice(8) !== "01") grid += '<div class="ga__grid" style="left:' + X(dd) + 'px"></div>'; }
    }
    /* 기본 줄 - 기간이 있는 날은 빗금(기간 리스트로 판매) */
    var xs = drawn(), cover = [];
    xs.forEach(function (x) { var c = clip(lo(x.p), hi(x.p)); if (!c) return; var l = cover[cover.length - 1]; if (l && c.from <= add(l.to, 1)) { if (c.to > l.to) l.to = c.to; } else cover.push({ from: c.from, to: c.to }); });
    var segs = [], cur = START;
    cover.forEach(function (c) { if (c.from > cur) segs.push({ from: cur, to: add(c.from, -1), on: true }); segs.push({ from: c.from, to: c.to, on: false }); cur = add(c.to, 1); });
    if (cur <= END) segs.push({ from: cur, to: END, on: true });
    /* 지난 기본(이력) - 기본을 바꾸기 전 날들은 그때의 기본으로 흐리게, 누르지 않는다(PL-3) */
    (o.pastBases || []).forEach(function (pb) {
      segs = segs.flatMap(function (s) {
        if (!s.on || s.past) return [s];
        var f = pb.from && pb.from > s.from ? pb.from : s.from, t = pb.to < s.to ? pb.to : s.to;
        if (f > t) return [s];
        var out = [];
        if (f > s.from) out.push({ from: s.from, to: add(f, -1), on: true });
        out.push({ from: f, to: t, on: true, past: pb });
        if (t < s.to) out.push({ from: add(t, 1), to: s.to, on: true });
        return out;
      });
    });
    /* 예정된 기본(익일부터 복사로 받은 기본) - 시작일부터는 그 기본으로, 「MM-DD부터」. 오늘 기본을 바꿔 저장하면 취소된다(PL-3, 2026-12-24 결정) */
    var nb = (o.draft() || {}).nextBase;
    if (nb && nb.list) segs = segs.flatMap(function (s) {
      if (!s.on || s.past || s.to < nb.from) return [s];
      if (s.from >= nb.from) return [Object.assign({}, s, { next: nb })];
      return [{ from: s.from, to: add(nb.from, -1), on: true }, { from: nb.from, to: s.to, on: true, next: nb }];
    });
    var baseLbl = b && b.list ? '<span class="ga__seg__in"><span class="gb__name">' + esc(b.list) + '</span><span class="gb__tags">' + barTags(b, true) + "</span></span>" : "기본 상품 리스트가 없습니다";
    var baseHtml = segs.map(function (s) {
      var w = X(add(s.to, 1)) - X(s.from);
      if (s.next) return '<div class="ga__seg ga__seg--on" style="left:' + X(s.from) + "px;width:" + (w - 2) + 'px" title="예정된 기본 ' + esc(s.next.list) + " " + md(s.next.from) + '부터 - 오늘 기본을 바꿔 저장하면 취소됩니다"><span>' + (w > 60 ? '<span class="ga__seg__in"><span class="gb__name">' + esc(s.next.list) + '</span><span class="ga__seg__sub">' + md(s.next.from) + "부터 · 예정된 기본</span></span>" : "") + "</span></div>";
      if (s.past) return '<div class="ga__seg ga__seg--past" style="left:' + X(s.from) + "px;width:" + (w - 2) + 'px" title="지난 기본 ' + esc(s.past.list) + " " + md(s.from) + " ~ " + md(s.to) + ' - 기본을 바꾸기 전 값이라 변경할 수 없습니다"><span>' + (w > 60 ? '<span class="ga__seg__in"><span class="gb__name">' + esc(s.past.list) + '</span><span class="ga__seg__sub">지난 기본 · ' + esc(s.past.normal || STDP) + (s.past.promo ? " · " + esc(s.past.promo) : "") + "</span></span>" : "") + "</span></div>";
      return s.on
        ? '<div class="ga__seg ga__seg--on' + (b && b.list ? "" : " ga__seg--none") + '" data-c-base style="left:' + X(s.from) + "px;width:" + (w - 2) + 'px" title="기본 ' + md(s.from) + " ~ " + md(s.to) + ' - 누르면 위 기본 칸으로"><span>' + (w > 60 ? baseLbl : "") + "</span>" + (b ? promoBand(b, s.from, s.to, X(s.from)) : "") + "</div>" +
          (b && b.list && w >= 96 ? '<div class="ga__seg__view" style="left:' + X(s.from) + "px;width:" + (w - 2) + 'px"><span>' + viewBtn("base") + "</span></div>" : "")
        : '<div class="ga__seg ga__seg--off" style="left:' + X(s.from) + "px;width:" + (w - 2) + 'px" title="이 기간엔 기간 상품 리스트로 판매"><span>' + (w > 110 ? "기간 리스트로 판매" : "") + "</span></div>";
    }).join("");
    /* 기간 줄 */
    var nrow = pack(xs), laneH = nrow ? nrow * ROWH + 24 : ROWH + 8; /* 막대 아래는 24px 만. 끄는 동안에도 늘리지 않는다 - 차 있는 날짜에 새 기간을 놓으면 겹침 오류라 빈 줄이 필요 없다(2026-12-14) */
    var bars = xs.map(function (x) {
      var p = x.p, c = clip(lo(p), hi(p)); if (!c) return "";
      var st = state(p), w = X(add(c.to, 1)) - X(c.from), isBad = bad.indexOf(p) >= 0, rev = p.to < p.from || pastBad(p), lk = lockOf(p);
      var badge = w < 130 ? "" : '<span class="spd-badge spd-badge--' + (isBad ? "bad" : st) + '">' + (rev ? "날짜 확인" : isBad ? "겹침" : STATE_TXT[st]) + "</span>";
      return '<div class="gb' + (st === "now" ? " is-now" : st === "soon" ? " is-soon" : st === "end" ? " is-end" : "") + (isBad ? " is-bad" : "") + (S.sel === p ? " is-sel" : "") + (ro || lk === "ended" ? " is-ro" : "") + '" tabindex="0" role="button"' +
        ' title="' + (rev ? "종료일이 시작일보다 앞섭니다" : isBad ? "다른 기간과 겹칩니다" : STATE_TXT[st]) + '" aria-label="' + esc(p.list) + " " + STATE_TXT[st] + " " + md(p.from) + " ~ " + md(p.to) + (ro ? ", Enter 로 보기" : ", Enter 로 선택, 화살표로 옮기기, Shift+화살표로 끝 날 바꾸기") + '"' +
        ' data-c-bar="' + x.i + '"' + (ro ? "" : ' data-c-drop="any" data-c-pid="' + x.i + '"') + ' style="left:' + X(c.from) + "px;width:" + (w + 1) + "px;top:" + (10 + ROW[x.i] * ROWH) + 'px">' +
        promoBand(p, c.from, c.to, X(c.from)) +
        (ro || lk ? "" : '<span class="gb__h gb__h--l" data-c-h="l" aria-hidden="true"></span>') + (ro || lk === "ended" ? "" : '<span class="gb__h gb__h--r" data-c-h="r" aria-hidden="true"></span>') +
        '<span class="gb__top"><span class="gb__name">' + esc(p.list) + "</span>" + badge + '</span><span class="gb__date">' + md(p.from) + " ~ " + md(p.to) + " · " + (rev ? "날짜 확인" : days(p.from, p.to) + "일") + '</span><span class="gb__tags">' + barTags(p) + "</span></div>" +
        /* 막대(role=button) 안에 버튼을 넣지 않고 위에 겹친다. 6일보다 짧은 막대는 눌러 여는 정보 줄의 버튼을 쓴다 */
        (w >= 96 ? '<div class="gb__view" style="left:' + (X(c.from) + 11) + "px;top:" + (10 + ROW[x.i] * ROWH) + 'px">' + viewBtn(String(x.i)) + "</div>" : "");
    }).join("");
    var hatch = overlaps().map(function (v) { var c = clip(v.from, v.to); return c ? '<div class="ga__hatch" style="left:' + X(c.from) + "px;width:" + (X(add(c.to, 1)) - X(c.from)) + 'px" title="' + md(v.from) + " ~ " + md(v.to) + ' 기간이 겹칩니다"></div>' : ""; }).join("");
    root.innerHTML =
      '<div class="ga">' +
      '<div class="ga__tools"><button type="button" class="ga__nav" data-c-nav="-1" aria-label="앞으로">‹</button><button type="button" class="ga__nav" data-c-nav="1" aria-label="뒤로">›</button><button type="button" class="ga__today" data-c-today>오늘</button><span class="ga__range" data-c-range></span>' +
      '<span class="ga__legend"><span><i class="ga__lg ga__lg--base"></i>기본</span><span><i class="ga__lg ga__lg--now"></i>진행 중</span><span><i class="ga__lg ga__lg--soon"></i>예정</span><span><i class="ga__lg ga__lg--end"></i>종료</span><span><i class="ga__lg ga__lg--promo"></i>프로모션 날</span><span><i class="ga__lg ga__lg--bad"></i>겹침</span></span></div>' +
      miniHtml(xs, bad) +
      '<div class="ga__wrap"><div class="ga__labels"><div style="height:53px">날짜</div><div class="ga__labels__base" style="height:169px">기본</div><div class="ga__labels__per" style="height:' + (laneH + 1) + 'px">기간' + (ro ? "" : "<small>날짜 위에 놓기</small>") + "</div></div>" +
      '<div class="ga__scroll" data-c-scroll><div class="ga__canvas" style="width:' + W + 'px">' +
      '<div class="ga__head">' + head + "</div>" + grid +
      '<div class="ga__lane ga__lane--base"' + (ro ? "" : ' data-c-drop="any" data-c-pid="base"') + ">" + baseHtml + "</div>" +
      '<div class="ga__lane ga__lane--per"' + (ro ? "" : ' data-c-drop="new"') + ' style="height:' + laneH + 'px">' + bars + hatch +
      (xs.length ? "" : '<div class="ga__empty"><span>' + (ro ? "설정된 기간 상품 리스트가 없습니다." : "카드를 날짜에 끌어 놓으면 그 날부터 7일 동안 판매합니다.") + "</span></div>") + "</div>" +
      '<div class="ga__now" style="left:' + (X(TODAY) + DAYW / 2) + 'px"><span>오늘 ' + md(TODAY) + "</span></div>" +
      "</div></div></div>" +
      '<div class="ga__info">' + infoA() + "</div></div>";
    var sc = $("[data-c-scroll]", root);
    if (S.scroll == null) todayScroll(sc, false); else sc.scrollLeft = S.scroll;
    S.scroll = sc.scrollLeft;
    sc.addEventListener("scroll", function () { S.scroll = sc.scrollLeft; rangeA(); }, { passive: true });
    RO.disconnect(); RO.observe(sc);
    rangeA();
  }
  /* 오늘을 보이는 폭의 1/5 자리에 - 좁은 창에서도 오늘 뒤 기간이 더 보이게 */
  var RO = new ResizeObserver(function () { rangeA(); });
  function todayScroll(sc, smooth) {
    var left = X(TODAY) - Math.min(35 * DAYW, Math.round((sc.clientWidth || 800) * 0.2));
    if (smooth) sc.scrollTo({ left: left, behavior: reduce() ? "auto" : "smooth" }); else sc.scrollLeft = left;
  }
  /* 화살표 - 누를 때마다 4주씩 옮기고, 달력 끝에 닿으면 앞 · 뒤로 한 달을 붙여 그린다(끝없이 넘길 수 있다) */
  function navA(dir) {
    var sc = $("[data-c-scroll]", box()), step = 28 * DAYW, target = sc.scrollLeft + dir * step;
    if (dir < 0 && target < 0) {
      var ns = monthFirst(START, -1), shift = (days(ns, START) - 1) * DAYW;
      START = ns; NDAYS = days(START, END); S.scroll = sc.scrollLeft + shift; target += shift; renderA();
      sc = $("[data-c-scroll]", box());
    } else if (dir > 0 && target + sc.clientWidth > NDAYS * DAYW) {
      END = add(monthFirst(add(END, 1), 1), -1); NDAYS = days(START, END); S.scroll = sc.scrollLeft; renderA();
      sc = $("[data-c-scroll]", box());
    }
    sc.scrollTo({ left: Math.max(0, target), behavior: reduce() ? "auto" : "smooth" });
  }
  function rangeA() {
    var sc = $("[data-c-scroll]", box()), r = $("[data-c-range]", box()); if (!sc || !r) return;
    var a = add(START, Math.floor(sc.scrollLeft / DAYW)), z = add(START, Math.min(NDAYS - 1, Math.floor((sc.scrollLeft + sc.clientWidth) / DAYW) - 1));
    r.textContent = a + " ~ " + z;
    viewMini();
  }
  /* 막대를 누르면 뜨는 정보 줄 - 윗줄 상태 · 기간 · 버튼, 아랫줄 상품 리스트 · 일반 가격 · 프로모션(2026-12-11 사용자 지정 - 기간을 위로) */
  function infoA() {
    var ro = readonly();
    if (!S.sel) return '<span class="ga__info__hint">' + (ro ? "막대를 누르면 그 기간의 상품 리스트 · 가격을 여기서 볼 수 있습니다." : "막대를 누르면 여기서 상품 리스트 · 가격 · 기간을 수정합니다. 막대 가운데를 끌면 옮기고, 양 끝을 끌면 늘리고 줄입니다.") + "</span>";
    var r = S.sel, i = draft().periods.indexOf(r), isBad = badSet().indexOf(r) >= 0, rev = r.to < r.from;
    var badge = '<span class="spd-badge spd-badge--' + (isBad ? "bad" : state(r)) + '">' + (rev ? "날짜 확인" : isBad ? "겹침" : STATE_TXT[state(r)]) + "</span>";
    var len = '<span class="lbl">' + (rev ? "종료일이 시작일보다 앞섭니다" : days(r.from, r.to) + "일") + "</span>";
    var lk = lockOf(r);
    var dates = ro || lk === "ended"
      ? '<span class="lbl">기간</span><b>' + r.from + " ~ " + r.to + "</b> " + len
      : '<span class="lbl">기간</span>' + (lk === "running" ? "<b>" + r.from + "</b>" : '<input type="date" class="spd-date" min="2000-01-01" max="2099-12-31" data-c-date="from" data-c-pid="' + i + '" value="' + r.from + '" aria-label="시작일" />') + ' ~ <input type="date" class="spd-date" min="2000-01-01" max="2099-12-31" data-c-date="to" data-c-pid="' + i + '" value="' + r.to + '" aria-label="종료일" /> ' + len;
    return '<div class="ga__info__row">' + badge + dates +
      '<span class="ga__info__end">' + (lk && !ro ? '<span class="lbl">' + (lk === "ended" ? "종료된 기간은 변경할 수 없습니다." : "진행 중인 기간은 종료일만 변경할 수 있습니다.") + "</span> " : "") + viewBtn(String(i)) + " " + (ro || lk ? "" : '<button type="button" class="spd-btn-sm" data-c-remove="' + i + '">기간 삭제</button> ') + '<button type="button" class="spd-btn-sm" data-c-close>닫기</button></span></div>' +
      '<div class="ga__info__row ga__info__row--ed">' + edFields(r, String(i)) + "</div>";
  }
  // 마우스로 누른 뒤에는 키보드 포커스 테두리를 그리지 않는다(mouse=true)
  function focusBar(p, mouse) { var b = $('[data-c-bar="' + draft().periods.indexOf(p) + '"]', box()); if (b) b.focus({ focusVisible: !mouse }); }

  /* ── 사건 - 문서에 한 번만 건다(그릴 자리는 그때마다 o.root() 로 찾는다) ── */
  function inBox(t) { var b = box(); return !!(b && t && b.contains(t)); }
  /* 전체 흐름 띠 - 상자 안을 누르면 끌기, 바깥을 누르면 그 날을 가운데로 옮긴 뒤 이어서 끌 수 있다. 작은 막대는 click 에서 */
  document.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || !inBox(e.target)) return;
    var tr = e.target.closest("[data-c-mini]"); if (!tr || e.target.closest("[data-c-mbar]")) return;
    e.preventDefault(); tr.focus({ preventScroll: true });
    var sc = $("[data-c-scroll]", box()), v = $("[data-c-mview]", box()), vr = v.getBoundingClientRect();
    if (e.clientX < vr.left || e.clientX > vr.right) {
      var vd = Math.max(1, Math.floor(sc.clientWidth / DAYW));
      goTo(add(miniDate(e.clientX), -Math.floor(vd / 2)), false);
      sc = $("[data-c-scroll]", box());
    }
    MM = { x0: e.clientX, first0: firstShown(sc), w: $("[data-c-mini] .gm__in", box()).getBoundingClientRect().width, n: days(MS, ME) };
    $(".gm", box()).classList.add("is-drag");
  });
  document.addEventListener("pointermove", function (e) {
    if (!MM) return;
    goTo(add(MM.first0, Math.round(((e.clientX - MM.x0) / MM.w) * MM.n)), false);
  });
  document.addEventListener("pointerup", function () {
    if (!MM) return;
    MM = null; var g = $(".gm", box()); if (g) g.classList.remove("is-drag");
    viewMini();
    eatNextClick();
  });
  document.addEventListener("keydown", function (e) {
    var tr = e.target.closest && e.target.closest("[data-c-mini]");
    if (!tr || !inBox(tr) || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    goTo(add(firstShown($("[data-c-scroll]", box())), e.key === "ArrowRight" ? 7 : -7), false);
    live("달력 " + $("[data-c-range]", box()).textContent);
  });
  /* 전체 띠 왼쪽 「‹ N」 · 「N ›」 - 띠 밖에서 가장 가까운 기간으로 옮긴다(띠는 따라 옮겨진다) */
  document.addEventListener("click", function (e) {
    var m = e.target.closest && e.target.closest("[data-c-mmore]"); if (!m || !inBox(m)) return;
    var dir = +m.getAttribute("data-c-mmore"), hit = null;
    MX.forEach(function (x) { var p = x.p; if (dir < 0 ? hi(p) < MS && (!hit || hi(p) > hi(hit)) : lo(p) > ME && (!hit || lo(p) < lo(hit))) hit = p; });
    if (hit) goTo(add(lo(hit), -7), false);
  });
  /* 조합 카드 끌기 · 막대 끌기(가운데 옮기기 · 양 끝 늘리고 줄이기, 날 단위) */
  var M = null;
  document.addEventListener("pointerdown", function (e) {
    if (e.button !== 0 || !inBox(e.target)) return;
    var c = e.target.closest("[data-c-item]");
    if (c) {
      e.preventDefault(); c.focus({ preventScroll: true });
      if (K) endPick();
      G = { el: c, item: comboOf(c.getAttribute("data-c-list")), x0: e.clientX, y0: e.clientY, on: false };
      return;
    }
    var bar = e.target.closest(".gb");
    if (!bar || e.target.closest("button")) return;
    var p = draft().periods[+bar.getAttribute("data-c-bar")];
    var lk = lockOf(p), mode = e.target.getAttribute("data-c-h") || "m";
    if (readonly() || lk === "ended" || (lk === "running" && mode !== "r")) { S.sel = S.sel === p ? null : p; render(); focusBar(p, true); return; }
    e.preventDefault(); bar.setPointerCapture(e.pointerId);
    M = { bar: bar, p: p, mode: e.target.getAttribute("data-c-h") || "m", x0: e.clientX, from: p.from, to: p.to, moved: false };
  });
  document.addEventListener("pointermove", function (e) {
    if (G) {
      if (!G.on) {
        if (Math.abs(e.clientX - G.x0) + Math.abs(e.clientY - G.y0) < 5) return;
        G.on = true;
        ghost = G.el.cloneNode(true); ghost.classList.add("spd-ghost"); ghost.removeAttribute("data-c-item"); document.body.appendChild(ghost);
        G.el.classList.add("is-src"); document.body.classList.add("is-drag"); mark();
      }
      ghost.style.transform = "translate(" + (e.clientX - 20) + "px," + (e.clientY - 16) + "px) rotate(-1.5deg)";
      var under = document.elementFromPoint(e.clientX, e.clientY), t = under && under.closest("[data-c-drop]");
      if (t && !inBox(t)) t = null;
      $$("[data-c-drop].is-over").forEach(function (x) { if (x !== t) x.classList.remove("is-over"); });
      if (t) t.classList.add("is-over");
      G.t = t;
      if (t) bubbleAt(e.clientX, e.clientY, dropHint(t, e.clientX)); else hideBubble();
      return;
    }
    if (!M) return;
    var dd = Math.round((e.clientX - M.x0) / DAYW);
    if (!M.moved && Math.abs(e.clientX - M.x0) < 4) return;
    M.moved = true; M.bar.classList.add("is-moving");
    var f = M.from, t2 = M.to;
    if (M.mode === "m") { f = add(M.from, dd); t2 = add(M.to, dd); }
    else if (M.mode === "l") { f = minD(add(M.from, dd), M.to); }
    else { t2 = maxD(add(M.to, dd), M.from); }
    /* 지난 날짜에 닿지 않게 - 옮기기는 길이를 지키고, 진행 중은 종료일만 오늘까지 */
    if (lockOf(M.p) === "running") t2 = maxD(t2, TODAY);
    else if (f < TODAY) { if (M.mode === "m") t2 = add(t2, days(f, TODAY) - 1); f = TODAY; if (t2 < f) t2 = f; }
    M.p.from = f; M.p.to = t2;
    var c2 = clip(lo(M.p), hi(M.p)) || { from: f, to: f };
    M.bar.style.left = X(c2.from) + "px"; M.bar.style.width = (X(add(c2.to, 1)) - X(c2.from) + 1) + "px";
    bubbleAt(e.clientX, e.clientY, md(f) + " ~ " + md(t2) + " · " + days(lo(M.p), hi(M.p)) + "일");
  });
  document.addEventListener("pointerup", function (e) {
    if (G) {
      var g = G; G = null;
      if (!g.on) return;
      eatNextClick();
      ghost.remove(); ghost = null; hideBubble();
      g.el.classList.remove("is-src"); document.body.classList.remove("is-drag");
      var t = g.t; unmark();
      if (t) drop(t, g.item, t.getAttribute("data-c-drop") === "new" ? laneDate(e.clientX) : null);
      return;
    }
    if (!M) return;
    var m = M; M = null; hideBubble(); eatNextClick();
    // 고른 막대를 다시 누르면 선택 해제(옮긴 막대는 늘 선택)
    S.sel = !m.moved && S.sel === m.p ? null : m.p;
    if (m.moved) { live(m.p.list + " " + md(m.p.from) + " ~ " + md(m.p.to)); changed(); } else render();
    focusBar(m.p, true);
  });
  document.addEventListener("keydown", function (e) {
    if (!inBox(e.target)) return;
    var card = e.target.closest("[data-c-item]");
    if (!K && card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); startPick(card); return; }
    if (K) {
      if (e.key === "Escape") { e.preventDefault(); endPick(true); live("놓기를 취소했습니다."); return; }
      var t = e.target.closest("[data-c-drop]");
      if (!t) return;
      var list = targets();
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        var i = list.indexOf(t), step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
        list[(i + step + list.length) % list.length].focus();
      }
      if (e.key === "Enter" && e.target === t) { e.preventDefault(); var item = K.item; endPick(false); drop(t, item, null); }
      return;
    }
    var bar = e.target.closest(".gb");
    if (!bar) return;
    var p = draft().periods[+bar.getAttribute("data-c-bar")];
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); S.sel = S.sel === p ? null : p; render(); focusBar(p); return; }
    if (readonly() || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    var k = e.key === "ArrowRight" ? 1 : -1, lk = lockOf(p);
    if (lk === "ended" || (lk === "running" && !e.shiftKey) || (!lk && !e.shiftKey && add(p.from, k) < TODAY)) return;
    if (e.shiftKey) p.to = maxD(add(p.to, k), lk === "running" ? maxD(p.from, TODAY) : p.from); else { p.from = add(p.from, k); p.to = add(p.to, k); }
    S.sel = p; changed(); focusBar(p);
    live(p.list + " " + md(p.from) + " ~ " + md(p.to));
  });
  document.addEventListener("focusin", function (e) {
    if (!K) return;
    if (!e.target.closest("[data-c-drop]") && !e.target.closest("[data-c-item]")) { endPick(false); return; }
    $$("[data-c-drop].is-over").forEach(function (x) { x.classList.remove("is-over"); });
    var t = e.target.closest("[data-c-drop]"); if (t) t.classList.add("is-over");
  });
  /* 누르기 - 끌기를 마친 뒤 따라오는 click 은 먹는다. 판 안 빈 곳 click 은 공통 스크립트로 가지 않게 여기서 멈춘다 */
  var eat = false;
  function eatNextClick() { eat = true; setTimeout(function () { eat = false; }, 0); }
  window.addEventListener("click", function (e) {
    if (eat) { eat = false; e.stopPropagation(); e.preventDefault(); return; }
    var t = e.target;
    if (!inBox(t)) return;
    var op = t.closest("[data-c-open]"); if (op) { setOpen(op.getAttribute("data-c-open")); return; }
    var mb = t.closest("[data-c-mbar]");
    if (mb) {
      var mp = draft().periods[+mb.getAttribute("data-c-mbar")];
      S.sel = mp; render(); goTo(add(lo(mp), -7), false); focusBar(mp);
      return;
    }
    var rm = t.closest("[data-c-remove]");
    if (rm) {
      var p = draft().periods[+rm.getAttribute("data-c-remove")];
      draft().periods.splice(+rm.getAttribute("data-c-remove"), 1); S.sel = null;
      toast(p.list + " 기간(" + md(p.from) + " ~ " + md(p.to) + ")을 삭제했습니다."); changed(); return;
    }
    if (t.closest("[data-c-close]")) { S.sel = null; render(); return; }
    if (t.closest("[data-c-base]")) { hlBase(!readonly()); return; }
    var nav = t.closest("[data-c-nav]"); if (nav) { navA(+nav.getAttribute("data-c-nav")); return; }
    if (t.closest("[data-c-today]")) { todayScroll($("[data-c-scroll]", box()), true); return; }
    if (t.closest(".spd-board") && !t.closest("button, a, input, label, select")) e.stopPropagation();
  }, true);
  document.addEventListener("change", function (e) {
    if (!inBox(e.target)) return;
    /* 상자 선택칸 - 조합 카드 글만 바꾼다 */
    var pk = e.target.closest("[data-c-pk]");
    if (pk) { var ln = pk.getAttribute("data-c-list"); pickOf(ln)[pk.getAttribute("data-c-pk")] = pk.value; $('[data-c-combo="' + ln + '"]', box()).innerHTML = comboCard(ln); return; }
    /* 고치기 - 기본 설정 줄 · 막대 정보 줄. 상품 리스트를 바꾸면 가격은 새 리스트 기준으로 다시 고른다(일반 가격은 표준가부터) */
    var ed = e.target.closest("[data-c-ed]");
    if (ed) {
      var pid = ed.getAttribute("data-c-pid"), k = ed.getAttribute("data-c-ed"), row = rowOf(pid);
      if (k === "list") { row.list = ed.value; row.normal = ""; row.promo = ""; } else row[k] = ed.value;
      changed();
      var again = $('[data-c-ed="' + k + '"][data-c-pid="' + pid + '"]', box()); if (again) again.focus({ preventScroll: true });
      if (k === "list") live(ed.value + ro_(ed.value) + " 바꿨습니다. 일반 가격은 표준가로 돌아갑니다.");
      return;
    }
    var dt = e.target.closest("[data-c-date]"); if (!dt || !dt.value) return;
    /* 연도를 치는 중 값(0002-12-20)이나 범위 밖은 무시한다 — 달력 셈이 깨지지 않게 */
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dt.value) || dt.value < dt.min || dt.value > dt.max) return;
    var p = draft().periods[+dt.getAttribute("data-c-pid")], which = dt.getAttribute("data-c-date");
    p[which] = dt.value; S.sel = p;
    changed();
    var back = $('[data-c-date="' + which + '"]', box()); if (back) back.focus({ preventScroll: true });
  });
  document.addEventListener("input", function (e) {
    if (!inBox(e.target) || !e.target.matches("[data-c-q]")) return;
    S.q = e.target.value; renderPal();
  });
  document.addEventListener("scroll", function (e) {
    if (e.target && e.target.matches && e.target.matches("[data-c-pal]")) S.palTop = e.target.scrollTop;
  }, true);

  /* ── 연도별 표 - 버튼 줄 [연도별 표로 보기]를 누르면 뜨는 창(2026-12-14 사용자 요청). 고른 해 1/1 ~ 12/31 을 빈틈없이 기간 · 기본 줄로 나눈다.
     고치는 중인 초안 기준이고(저장 전 변경이 있으면 안내), 줄을 누르면 창을 닫고 달력의 그 자리로 간다. 겹친 날은 두 기간 줄에 모두 들어간다 ── */
  var Y = { year: +TODAY.slice(0, 4), opener: null, rows: [], back: true };
  function dot(s) { return s.replace(/-/g, "."); }
  function yearsOf() {
    var t = +TODAY.slice(0, 4), ys = [t, t + 1];
    drawn().forEach(function (x) { for (var y = +lo(x.p).slice(0, 4); y <= +hi(x.p).slice(0, 4); y++) ys.push(y); });
    return ys.filter(function (y, i) { return ys.indexOf(y) === i; }).sort(function (a, b) { return a - b; });
  }
  function yearRows(y) {
    var ys = y + "-01-01", ye = y + "-12-31", n = days(ys, ye), cov = [], rows = [], bad = badSet(), b = base();
    drawn().forEach(function (x) {
      var p = x.p, a = maxD(lo(p), ys), z = minD(hi(p), ye);
      if (a > z) return;
      for (var k = days(ys, a) - 1; k < days(ys, z); k++) cov[k] = true;
      rows.push({ kind: "period", p: p, from: a, to: z, cut: a !== lo(p) || z !== hi(p), bad: p.to < p.from ? "날짜 확인" : bad.indexOf(p) >= 0 ? "겹침" : "" });
    });
    for (var k = 0, s = -1; k <= n; k++) {
      if (k < n && !cov[k]) { if (s < 0) s = k; continue; }
      if (s >= 0) {
        var f = add(ys, s), t = add(ys, k - 1), nb = (o.draft() || {}).nextBase;
        if (nb && nb.list && t >= nb.from) {
          if (f < nb.from) rows.push({ kind: "base", p: b, from: f, to: add(nb.from, -1) });
          rows.push({ kind: "base", p: nb, from: maxD(f, nb.from), to: t });
        } else rows.push({ kind: "base", p: b, from: f, to: t });
        s = -1;
      }
    }
    rows.sort(function (a, c) { return a.from < c.from ? -1 : a.from > c.from ? 1 : a.kind === "base" ? -1 : 1; });
    return rows;
  }
  function yearRow(r, i) {
    var isBase = r.kind === "base", p = r.p, has = !!(p && p.list);
    var st = r.bad ? "bad" : isBase ? (r.to < TODAY ? "end" : r.from > TODAY ? "soon" : "now") : state(p);
    var pm = has ? promoFind(p.list, p.promo) : null, out = has && p.promo ? promoOut(p, isBase) : false;
    var promo = has && p.promo ? '<span class="spy__chip' + (out ? " spy__chip--off" : "") + '"' + (out ? ' title="프로모션 기간이 이 기간과 맞지 않습니다"' : "") + ">" + esc(pm ? pm.short : shortOf(p.list, p.promo)) + "</span>" : '<span class="spy__nil">-</span>';
    var when = dot(r.from) + " ~ " + dot(r.to) + (r.cut ? '<small>원래 ' + dot(lo(p)) + " ~ " + dot(hi(p)) + "</small>" : "");
    var name = has ? '<button type="button" class="spy__go" data-y-go="' + i + '">' + esc(p.list) + "</button>" + (isBase ? '<span class="spy__sub">기본</span>' : "") : '<span class="spy__nil">상품 리스트 없음</span>';
    return '<tr data-y-row="' + i + '"' + (r.bad ? ' class="is-bad"' : "") + "><td>" + (i + 1) + '</td><td><span class="spy__kind' + (isBase ? "" : " spy__kind--per") + '">' + (isBase ? "기본" : "기간") + "</span></td>" +
      '<td class="spy__when">' + when + '</td><td class="spy__num">' + days(r.from, r.to) + " 일</td><td>" + name + "</td>" +
      "<td>" + (has ? esc(priceLabel(p)) : '<span class="spy__nil">-</span>') + "</td><td>" + promo + "</td>" +
      '<td><span class="spy__st spy__st--' + st + '">' + (r.bad || STATE_TXT[st]) + "</span></td></tr>";
  }
  function yearDlg() {
    var d = document.getElementById("spy-dlg");
    if (d) return d;
    d = document.createElement("dialog"); d.id = "spy-dlg"; d.className = "spy"; d.setAttribute("aria-labelledby", "spy-h");
    document.body.appendChild(d);
    d.addEventListener("close", function () { if (Y.back && Y.opener && Y.opener.isConnected) Y.opener.focus(); });
    d.addEventListener("click", function (e) {
      var t = e.target;
      if (t === d || t.closest("[data-y-close]")) { Y.back = true; d.close(); return; }
      var r = t.closest("[data-y-row]"); if (r) yearGo(Y.rows[+r.getAttribute("data-y-row")]);
    });
    d.addEventListener("change", function (e) { if (e.target.matches("[data-y-year]")) { Y.year = +e.target.value; renderYear(); $("[data-y-year]", d).focus(); } });
    return d;
  }
  function renderYear() {
    var d = yearDlg(), b = base();
    Y.rows = yearRows(Y.year);
    var empty = !Y.rows.some(function (r) { return r.kind === "period"; }) && !(b && b.list);
    var opts = yearsOf().map(function (y) { return '<option value="' + y + '"' + (y === Y.year ? " selected" : "") + ">" + y + "년</option>"; }).join("");
    var nm = o.storeName ? o.storeName() : "";
    d.innerHTML = '<div class="spy__in"><div class="spy__head"><h2 id="spy-h">연도별 상품 리스트 일정</h2>' + (nm ? '<span class="spy__tag">' + esc(nm) + "</span>" : "") + "</div>" +
      '<div class="spy__bar"><select class="spy__sel" data-y-year aria-label="연도">' + opts + '</select><span class="spy__n">총 <b>' + (empty ? 0 : Y.rows.length) + "</b> 건</span>" +
      (o.dirty && o.dirty() ? '<span class="spy__dirty"><i aria-hidden="true">!</i>저장하지 않은 변경이 포함되어 있습니다.</span>' : "") + "</div>" +
      '<div class="spy__wrap"><table class="spy__t"><colgroup><col style="width:56px"><col style="width:72px"><col style="width:190px"><col style="width:76px"><col><col style="width:130px"><col style="width:180px"><col style="width:96px"></colgroup>' +
      "<thead><tr><th>순번</th><th>구분</th><th>기간</th><th>일수</th><th>상품 리스트</th><th>일반 가격</th><th>프로모션</th><th>상태</th></tr></thead><tbody>" +
      (empty ? '<tr><td colspan="8" class="spy__empty">이 해에 설정된 상품 리스트가 없습니다.</td></tr>' : Y.rows.map(yearRow).join("")) + "</tbody></table></div>" +
      '<p class="spy__help">줄을 누르면 창을 닫고 달력의 그 날짜로 갑니다. 기간이 겹친 날은 두 기간 줄에 모두 들어갑니다. 해를 넘는 기간은 이 해 안의 날짜만 보이고 아래에 원래 기간을 적습니다.</p>' +
      '<div class="spy__foot"><button type="button" class="spy__btn" data-y-close>닫기</button></div></div>';
  }
  function openYear(btn) {
    Y.opener = btn; Y.year = +TODAY.slice(0, 4); Y.back = true;
    renderYear();
    var d = yearDlg(); if (!d.open) d.showModal();
    $("[data-y-year]", d).focus();
  }
  function yearGo(r) {
    if (!r) return;
    var d = yearDlg(); Y.back = false; d.close();
    var sc0 = $("[data-c-scroll]", box()); if (sc0) sc0.scrollIntoView({ block: "nearest", behavior: "auto" });
    if (r.kind === "period") {
      S.sel = r.p; render(); goTo(add(r.from, -7), false);
      var bar = $('[data-c-bar="' + draft().periods.indexOf(r.p) + '"]', box()); if (bar) bar.focus({ preventScroll: true });
    } else {
      S.sel = null; render(); goTo(add(r.from, -3), false);
      var sc = $("[data-c-scroll]", box()); if (sc) { sc.tabIndex = -1; sc.focus({ preventScroll: true }); }
      live(dot(r.from) + " ~ " + dot(r.to) + "는 " + (r.p && r.p.list ? "기본 " + r.p.list + ro_(r.p.list) + " 판매합니다." : "상품 리스트가 없습니다."));
    }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-c-year]");
    if (t) { e.preventDefault(); openYear(t); }
  });

  /* ══ [상품 보기] 팝업(2026-12-29 사용자 결정) - 저장된 일정 줄 하나의 상품 · 적용 가격 · 프로모션 가격. 보기 전용이라 가맹 역할도 연다 ══ */
  function savedRow(row, isBase) {
    var a = o.saved(), k = function (r) { return JSON.stringify(r ? [r.list, isBase ? "" : r.from, isBase ? "" : r.to, r.normal || "", r.promo || ""] : null); };
    return (isBase ? [a.base] : a.periods).some(function (r) { return k(r) === k(row); });
  }
  function viewBtn(pid) {
    var isBase = pid === "base", row = isBase ? base() : draft().periods[+pid], off = !savedRow(row, isBase);
    return '<button type="button" class="spd-btn-sm spd-btn-sm--fill" data-c-view="' + pid + '"' + (off ? ' disabled title="저장하지 않은 일정입니다. 저장한 뒤 확인해 주세요."' : "") + ' aria-label="' + (isBase ? "기본 " : "") + esc(row.list) + ' 상품 보기">상품 보기</button>';
  }
  /* 상품은 한 번에 모두 받고 화면에서 쪽을 나눈다 - 한 쪽 20 · 50, 검색어나 건수를 바꾸면 첫 쪽부터(2026-12-29 사용자 요청) */
  function viewPage(d, page) {
    var q = $("input", d).value.trim().toLowerCase(), size = +$("[data-v-size]", d).value, n = 0, pages, h = "";
    $$("[data-v-row]", d).forEach(function (r) { var hit = r.getAttribute("data-v-row").indexOf(q) >= 0; if (hit) n++; r.hidden = !hit || Math.ceil(n / size) !== page; });
    pages = Math.max(1, Math.ceil(n / size));
    $("[data-v-n]", d).textContent = n; $("[data-v-none]", d).hidden = n > 0; $(".spy__wrap", d).scrollTop = 0;
    for (var i = 1; i <= pages; i++) h += '<button type="button" data-v-page="' + i + '"' + (i === page ? ' aria-current="page"' : "") + ">" + i + "</button>";
    $("[data-v-pages]", d).innerHTML = '<button type="button" class="spv__arrow" data-v-page="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ">‹ Prev</button>" + h +
      '<button type="button" class="spv__arrow" data-v-page="' + (page + 1) + '"' + (page >= pages ? " disabled" : "") + ">Next ›</button>";
  }
  function openView(pid) {
    var isBase = pid === "base", row = isBase ? base() : draft().periods[+pid], pm = promoFind(row.list, row.promo);
    var raw = (pr(row.list).promo || []).filter(function (x) { return x.name === row.promo; })[0], amounts = (raw && (raw.prices || raw.p)) || {};
    var from = isBase ? TODAY : row.from, to = isBase ? "9999-12-31" : row.to;
    var a = pm && maxD(from, pm.from), z = pm && minD(to, pm.to), on = !!pm && a <= z, items = o.productsOf(row.list);
    var won = function (v) { return v === 0 ? "무료" : v.toLocaleString("ko-KR") + "원"; };
    var note = function (t) { return '<span class="spy__dirty" style="margin-left:0"><i aria-hidden="true">!</i>' + t + "</span>"; };
    var d = document.getElementById("spv-dlg");
    if (!d) {
      d = document.createElement("dialog"); d.id = "spv-dlg"; d.className = "spy"; d.setAttribute("aria-labelledby", "spv-h"); document.body.appendChild(d);
      d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-v-close]")) d.close(); });
      d.addEventListener("click", function (e) { var t = e.target.closest("[data-v-page]"); if (t) viewPage(d, +t.getAttribute("data-v-page")); });
      d.addEventListener("input", function () { viewPage(d, 1); });
    }
    var cell = function (k, v) { return '<div class="spv__c"><span>' + k + "</span><b>" + v + "</b></div>"; };
    d.innerHTML = '<div class="spy__in"><div class="spy__head"><h2 id="spv-h">상품 보기</h2></div><div class="spv__sum">' +
      cell("상품 리스트", esc(row.list)) + cell(isBase ? "기본" : "기간", isBase ? "기간 일정이 없는 날" : row.from + " ~ " + row.to) + cell("일반 가격", esc(isStd(row.list) || !row.normal ? "표준가격" : row.normal)) +
      cell("프로모션", pm ? esc(pm.short) + " (" + pm.from + " ~ " + pm.to + ")" : "없음") + "</div>" +
      (pm && !on ? note("프로모션 기간이 이 일정과 겹치지 않아 프로모션 가격이 적용되지 않습니다.") : "") +
      (!isBase && row.to < TODAY ? note("종료된 일정입니다. 금액은 가격 리스트의 현재 금액이라 판매 당시 금액과 다를 수 있습니다.") : "") +
      '<div class="spy__bar"><input type="text" class="spd-date" style="width:260px" placeholder="상품명 · 상품 코드" aria-label="상품 찾기" autocomplete="off"><span class="spy__n" style="margin-left:auto">총 <b data-v-n>' + items.length + '</b> 건</span><select class="spy__sel" data-v-size aria-label="페이지당 건수"><option>20</option><option>50</option></select></div>' +
      '<div class="spy__wrap"><table class="spy__t"><colgroup><col><col style="width:240px"><col style="width:200px"><col style="width:200px"></colgroup><thead><tr><th>상품</th><th>분류</th><th>적용 가격</th><th>프로모션 가격</th></tr></thead><tbody>' +
      items.map(function (p) {
        var gen = row.normal && p.gen != null, v = on ? amounts[p.code] : null;
        return '<tr data-v-row="' + esc((p.name + " " + p.code).toLowerCase()) + '"><td class="spy__when" style="text-align:left">' + esc(p.name) + "<small>" + p.code + '</small></td><td style="text-align:left">' + (esc(p.cat) || '<span class="spy__nil">-</span>') +
          '</td><td class="spy__num spy__when">' + won(gen ? p.gen : p.std) + "<small>" + (gen ? "일반 가격 · " + esc(row.normal) : "표준가격") + '</small></td><td class="spy__num">' + (v == null ? '<span class="spy__nil">-</span>' : won(v)) + "</td></tr>";
      }).join("") + '<tr data-v-none' + (items.length ? " hidden" : "") + '><td colspan="4" class="spy__empty">' + (items.length ? "조건에 맞는 상품이 없습니다." : "등록된 상품이 없습니다.") + "</td></tr></tbody></table></div>" +
      '<div class="spv__pages" data-v-pages></div>' + '<div class="spy__foot"><button type="button" class="spy__btn" data-v-close>닫기</button></div></div>';
    viewPage(d, 1); d.showModal();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-c-view]");
    if (t && inBox(t)) openView(t.getAttribute("data-c-view"));
  });

  /* ── 그리기 ── */
  function render() {
    var el = box(); if (!el) return;
    if (S.sel && draft().periods.indexOf(S.sel) < 0) S.sel = null;
    draft().periods.forEach(lockOf); /* 처음 본 값을 기억한다 */
    range();
    var ro = readonly();
    el.innerHTML = '<div class="spd-now" data-c-now></div>' +
      '<div class="spd-board' + (ro ? " spd-board--ro" : "") + '">' +
      (ro ? "" : '<aside class="spd-pal" aria-labelledby="spd-pal-h"><div class="spd-pal__head"><h3 id="spd-pal-h">상품 리스트 선택</h3>' +
        '<input class="spd-pal__q" type="search" placeholder="상품 리스트 이름 찾기" aria-label="상품 리스트 찾기" autocomplete="off" data-c-q value="' + esc(S.q) + '" />' +
        "<p>① 아래 상품 리스트를 선택하세요.<br>② 일반 가격 및 프로모션을 선택하세요.</p></div><div class=\"spd-pal__body\" data-c-pal></div></aside>") +
      '<div class="spd-work"><section class="spd-base" data-c-base-box aria-labelledby="spd-base-h" tabindex="-1"></section><div data-c-a></div></div></div>';
    renderNow(); renderPal(); renderBase(); renderA();
    var pal = $("[data-c-pal]", el); if (pal) pal.scrollTop = S.palTop;
  }
  /* 점포 · 권한을 바꾸면 고른 막대 · 펼친 리스트 · 달력 자리를 처음으로 */
  function reset() { S.sel = null; S.q = ""; S.open = null; S.pick = {}; S.scroll = null; S.palTop = 0; START = null; END = null; }
  return { render: render, reset: reset, lockOf: lockOf };
}

export const SPCAL_CSS = `:root {
  --e-brand: var(--color-erp-brand); --e-soft: var(--color-erp-brand-soft); --e-ink: var(--color-erp-ink); --e-label: var(--color-erp-label); --e-empty: var(--color-erp-muted);
  --e-thead: var(--color-erp-thead-bg); --e-line: var(--color-erp-thead-line); --e-panel: var(--color-erp-panel-line); --e-subtle: var(--color-erp-subtle); --e-strong: #c9d1de;
  --e-off: var(--color-erp-off); --e-off-bg: var(--color-erp-off-bg); --e-on: var(--color-erp-on); --e-on-bg: var(--color-erp-on-bg); --e-field: var(--color-erp-field-line); --e-button: var(--color-erp-button-line); --e-link: var(--color-erp-link);
  --e-ease: cubic-bezier(0.23, 1, 0.32, 1);
  --spc-sticky: 12px; --spc-maxh: min(calc(100dvh - 220px), 640px);
}
.spd-now { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 14px; border: 1px solid var(--e-strong); border-radius: 4px; background: #fff; font-size: 14px; }
.spd-now__dot { width: 8px; height: 8px; border-radius: 50%; background: var(--e-brand); flex: none; }
.spd-now b { font-weight: 600; }
.spd-now__sep { width: 1px; height: 14px; background: #d9d9d9; }
.spd-now__next { color: var(--e-label); }
.spd-now__next b { color: var(--e-ink); }

/* 판 - 왼쪽 상품 리스트 선택 · 오른쪽 조합 */
.spd-board { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: 18px; align-items: start; }

/* 상품 리스트 선택 상자 */
.spd-pal { position: sticky; top: var(--spc-sticky); border: 1px solid var(--e-panel); border-radius: 4px; background: #fff; display: flex; flex-direction: column; max-height: var(--spc-maxh); }
.spd-pal__head { padding: 12px 14px 10px; border-bottom: 1px solid var(--e-panel); display: flex; flex-direction: column; gap: 8px; }
.spd-pal__head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.spd-pal__head p { margin: 0; font-size: 12px; color: var(--e-label); line-height: 1.5; }
.spd-pal__q { height: 34px; width: 100%; border: 1px solid var(--e-field); border-radius: 2px; padding: 0 10px; font: inherit; font-size: 14px; outline: 0; transition: border-color 0.15s var(--e-ease); }
.spd-pal__q:focus { border-color: var(--e-brand); }
.spd-pal__body { overflow-y: auto; padding: 4px 10px 12px; scrollbar-width: thin; }
.spd-pal__none { font-size: 12px; color: var(--e-empty); padding: 12px 4px; }

/* 상품 리스트 한 줄 - 누르면 아래로 붙은 가격이 펼쳐진다(하나만 열림) */
.spd-pick { border-bottom: 1px solid var(--e-line); }
.spd-pick__head { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 40px; padding: 6px 4px; border: 0; border-radius: 2px; background: none; font: inherit; color: var(--e-ink); text-align: left; cursor: pointer; transition: background-color 0.15s var(--e-ease); }
.spd-pick__head:hover { background: var(--e-thead); }
.spd-pick__head:focus-visible { outline: 2px solid var(--e-brand); outline-offset: -2px; }
.spd-pick__arrow { flex: none; width: 12px; font-size: 11px; color: var(--e-label); transition: transform 0.2s var(--e-ease); }
.spd-pick.is-open .spd-pick__arrow { transform: rotate(90deg); color: var(--e-brand); }
/* 이름이 먼저 - 이름은 줄이지 않고, 좁으면 끝 글자(가격 · 프로모션 개수)가 줄어든다 */
.spd-pick__name { flex: none; max-width: calc(100% - 18px); font-size: 13.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spd-pick.is-open .spd-pick__name { font-weight: 600; }
.spd-pick__cnt { margin-left: auto; padding-left: 6px; min-width: 0; font-size: 11.5px; color: var(--e-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spd-pick__body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.2s var(--e-ease); }
.spd-pick.is-open .spd-pick__body { grid-template-rows: 1fr; }
.spd-pick__inner { min-height: 0; overflow: hidden; }
.spd-pick__pad { display: flex; flex-direction: column; gap: 10px; padding: 2px 4px 12px 22px; }
.spd-pick .spd-fld { grid-template-columns: 56px minmax(0, 1fr); }
.spd-pick__link { margin: -4px 0 0 64px; font-size: 12.5px; color: var(--e-link); text-decoration: none; }
.spd-pick__link:hover { text-decoration: underline; }

/* 칸 - 앞에 작은 이름 + 선택칸(34px). 고르기 상자 · 기본 설정 줄 · 막대 정보 줄이 같이 쓴다. 경고는 선택칸 아래 8px */
.spd-fld { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; min-width: 0; }
.spd-fld__lbl { font-size: 13px; color: var(--e-label); white-space: nowrap; }
.spd-fld__warn { grid-column: 2; font-size: 13px; color: var(--e-off); }
.spd-sel { width: 100%; min-width: 0; height: 34px; border: 1px solid var(--e-field); border-radius: 2px; padding: 0 30px 0 10px; font: inherit; font-size: 14px; color: var(--e-ink); outline: 0; cursor: pointer; text-overflow: ellipsis; appearance: none; transition: border-color 0.15s var(--e-ease);
  background: #fff url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236f747c' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'><path d='m6.2 9.2 5.8 5.8 5.8-5.8'/></svg>") no-repeat right 9px center; }
.spd-sel:focus { border-color: var(--e-brand); }
.spd-sel:disabled { background-color: var(--e-thead); color: var(--e-empty); cursor: not-allowed; }
/* 표준 상품 리스트의 일반 가격 - 고를 수 없어 읽기 전용 바탕 칸 */
.spd-fixed { height: 34px; display: flex; align-items: center; padding: 0 10px; border: 1px solid var(--e-field); border-radius: 2px; background: var(--e-thead); font-size: 14px; color: var(--e-ink); white-space: nowrap; }

/* 조합 카드 - 펼친 묶음 맨 아래 한 장. 이것만 끈다. 앞 손잡이 점 6개 */
.spd-card { position: relative; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 10px 6px 8px; border: 1px solid var(--e-brand); border-radius: 4px; background: #fff; cursor: grab; user-select: none; touch-action: none; text-align: left; font: inherit; color: var(--e-ink); width: 100%; transition: border-color 0.15s var(--e-ease), background-color 0.15s var(--e-ease), opacity 0.15s var(--e-ease); }
.spd-card:hover { background: var(--e-thead); }
.spd-card:focus-visible { outline: 2px solid var(--e-brand); outline-offset: 1px; }
.spd-card__grip { flex: none; width: 8px; height: 14px; background-image: radial-gradient(circle, #8f9eaf 1.2px, transparent 1.3px); background-size: 4px 4.7px; }
.spd-card__txt { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.spd-card__name { font-size: 13px; font-weight: 600; line-height: 1.4; word-break: keep-all; overflow-wrap: anywhere; }
.spd-card__sub { font-size: 11.5px; color: var(--e-label); }
.spd-card.is-src { opacity: 0.4; }
.spd-card.is-held { background: var(--e-subtle); box-shadow: inset 0 0 0 1px var(--e-brand); }

/* 끌고 있는 카드 - 떠 있으니 그림자 */
.spd-ghost { position: fixed; z-index: 200; pointer-events: none; left: 0; top: 0; width: 230px; box-shadow: 0 6px 16px rgba(40, 47, 55, 0.16); border-color: var(--e-brand); cursor: grabbing; transform: rotate(-1.5deg); }
body.is-drag, body.is-drag * { cursor: grabbing !important; }
.spd-bubble { position: fixed; z-index: 210; pointer-events: none; left: 0; top: 0; padding: 4px 8px; border: 1px solid var(--e-brand); border-radius: 6px; background: #fff; color: var(--e-ink); font-size: 12.5px; font-weight: 500; white-space: nowrap; }

/* 놓을 자리 - 끄는 동안 놓을 수 있는 칸만 밝히고 못 놓는 칸은 흐리게 */
[data-c-drop] { transition: opacity 0.15s var(--e-ease), background-color 0.15s var(--e-ease), border-color 0.15s var(--e-ease), box-shadow 0.15s var(--e-ease); }
.is-picking [data-c-drop].is-ok, .is-drag [data-c-drop].is-ok { box-shadow: inset 0 0 0 2px rgba(107, 121, 136, 0.55); }
[data-c-drop].is-over.is-ok { box-shadow: inset 0 0 0 2px var(--e-brand) !important; background-color: #f5f8ff !important; }
[data-c-drop]:focus-visible { outline: 2px solid var(--e-brand); outline-offset: 2px; }
.is-flash { animation: spd-flash 0.7s var(--e-ease); }
@keyframes spd-flash { 0% { box-shadow: inset 0 0 0 2px var(--e-brand); background-color: #f5f8ff; } 100% { box-shadow: inset 0 0 0 0 transparent; } }

/* 조합 영역 */
.spd-work { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
/* 고치기 - 상품 리스트 · 일반 가격 · 프로모션 선택칸을 한 줄에. 넘치면 다음 줄. 기본 설정 줄 · 막대 정보 줄이 같이 쓴다 */
.spd-ed { display: flex; align-items: flex-start; gap: 10px 24px; flex-wrap: wrap; min-width: 0; }
.spd-ed .spd-fld { grid-template-columns: auto auto; }
.spd-ed .spd-fld--list .spd-sel { width: 160px; }
.spd-ed .spd-fld--normal .spd-sel, .spd-ed .spd-fld--normal .spd-fixed { width: 140px; }
.spd-ed .spd-fld--promo .spd-sel { width: 260px; }
/* 기본 설정 줄 - 설명을 한 줄로 두고도 세 칸이 1720 에서 한 줄에 들게 조금 좁힌다 */
.spd-base .spd-ed { column-gap: 16px; }
.spd-base .spd-fld--promo .spd-sel { width: 220px; }
.spd-date { height: 34px; border: 1px solid var(--e-field); border-radius: 2px; padding: 0 6px; font: inherit; font-size: 13px; color: var(--e-ink); background: #fff; outline: 0; }
.spd-date:focus { border-color: var(--e-brand); }
.spd-badge { display: inline-flex; align-items: center; height: 20px; padding: 0 5px; border-radius: 2px; font-size: 12px; font-weight: 500; white-space: nowrap; border: 1px solid transparent; }
.spd-badge--now { background: var(--e-on-bg); color: var(--e-on); border-color: rgba(94, 140, 233, 0.4); }
.spd-badge--soon { background: #fff6e5; color: #956013; border-color: rgba(149, 96, 19, 0.3); }
.spd-badge--end { background: #fff; color: var(--e-empty); border-color: var(--e-line); }
.spd-badge--bad { background: var(--e-off-bg); color: var(--e-off); border-color: rgba(239, 99, 99, 0.4); }

/* 기본 설정 줄 - 달력 위에 늘 보인다. 기간 상품 리스트가 없는 날에 판매하는 조합 */
.spd-base { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 10px 18px; align-items: start; padding: 12px 14px; border: 1px solid var(--e-strong); border-radius: 4px; background: #fff; transition: border-color 0.15s var(--e-ease), box-shadow 0.15s var(--e-ease); }
.spd-base__head { display: flex; flex-direction: column; gap: 2px; padding-top: 4px; }
.spd-base__head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.spd-base__head p { margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--e-label); white-space: nowrap; }
/* 위 기본 칸과 달력의 기본 줄이 같은 설정임을 왼쪽 선(기본 줄 이름 칸)으로 보인다. 한쪽에 마우스를 올리거나 키보드로 옮기면 둘 다 테두리 색이 바뀐다 */
.spd-base { border-left: 3px solid var(--e-brand); background: var(--e-thead); }
.spd-work:has(.spd-base:hover, .spd-base:focus-within, [data-c-base]:hover, .ga__seg__view:is(:hover, :focus-within)) :is(.spd-base, [data-c-base]) { border-color: var(--e-brand); }
.spd-base.is-hl { animation: spd-hl 1.2s var(--e-ease); }
@keyframes spd-hl { 0%, 40% { border-color: var(--e-brand); box-shadow: inset 0 0 0 1px var(--e-brand); } 100% { border-color: var(--e-strong); box-shadow: inset 0 0 0 0 transparent; } }

/* ── 가로 달력 ── */
.ga { border: 1px solid var(--e-panel); border-radius: 4px; background: #fff; display: flex; flex-direction: column; min-width: 0; }
.ga__tools { display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-bottom: 1px solid var(--e-panel); flex-wrap: wrap; }
.ga__nav { width: 34px; height: 34px; border: 1px solid var(--e-button); border-radius: 2px; background: #fff; font: inherit; font-size: 16px; color: var(--e-ink); cursor: pointer; }
.ga__nav:hover, .ga__today:hover { border-color: var(--e-brand); }
.ga__today { height: 34px; padding: 0 14px; border: 1px solid var(--e-brand); border-radius: 2px; background: #fff; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
.ga__range { margin-left: 6px; font-size: 14px; font-weight: 600; }
.ga__legend { margin-left: auto; display: flex; align-items: center; gap: 12px; font-size: 12px; color: var(--e-label); }
.ga__legend i { display: inline-block; width: 14px; height: 10px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
.ga__wrap { display: grid; grid-template-columns: 92px minmax(0, 1fr); }
.ga__labels { border-right: 1px solid var(--e-line); background: #fff; }
.ga__labels > div { display: flex; flex-direction: column; justify-content: center; padding: 0 10px; font-size: 13px; font-weight: 600; border-bottom: 1px solid var(--e-line); }
.ga__labels > :is(.ga__labels__base, .ga__labels__per) { padding-left: 7px; border-left: 3px solid var(--e-brand); }
.ga__labels > .ga__labels__per { border-left-color: var(--e-strong); }
.ga__labels > div small { font-size: 11px; font-weight: 400; color: var(--e-label); line-height: 1.4; }
.ga__labels > div:first-child { background: var(--e-thead); font-weight: 400; color: #858b94; font-size: 12px; }
/* 전체 흐름 띠(미니맵) - 1년을 한 줄에. 막대 색은 아래 카드와 같은 상태 바탕 · 테두리(진행 중 연한 파랑 · 예정 연한 노랑 · 종료 회색 · 겹침 빨강, 2026-12-15 사용자 지정), 회청 상자는 아래 달력이 보이는 구간 */
.gm { display: grid; grid-template-columns: 92px minmax(0, 1fr); border-bottom: 1px solid var(--e-panel); }
.gm__lbl { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 0 10px; font-size: 13px; color: #858b94; background: var(--e-thead); border-right: 1px solid var(--e-line); }
.gm__track { padding: 24px 14px 10px; cursor: pointer; outline: 0; user-select: none; touch-action: none; min-width: 0; }
.gm__in { position: relative; }
.gm__mons { position: absolute; left: 0; right: 0; top: -21px; height: 16px; }
.gm__mon { position: absolute; top: 0; padding-left: 3px; border-left: 1px solid var(--e-strong); font-size: 12px; line-height: 16px; color: var(--e-label); white-space: nowrap; overflow: hidden; }
.gm__lbl small { font-size: 11px; color: var(--e-label); line-height: 1.4; }
.gm__mon--y { font-weight: 600; color: var(--e-ink); border-left-color: var(--e-brand); }
.gm__lane { position: relative; border-radius: 2px; background: var(--e-thead); min-height: 10px; }
.gm__lane.has-base { background: var(--e-subtle); }
.gm__bar { position: absolute; height: 10px; padding: 0; border: 0; border-radius: 2px; cursor: pointer; z-index: 2; }
.gm__bar--now { background: var(--e-on-bg); box-sizing: border-box; border: 1px solid rgba(94, 140, 233, 0.55); }
.gm__bar--soon { background: #fff6e5; box-sizing: border-box; border: 1px solid rgba(149, 96, 19, 0.3); }
.gm__bar--end { background: var(--e-thead); box-sizing: border-box; border: 1px solid #b4bac4; } /* 띠 바탕(회색)에서 보이게 카드보다 진한 회색 테두리 */
.gm__bar--bad { background: var(--e-off); }
.gm__bar:hover, .gm__bar.is-sel { outline: 2px solid var(--e-brand); outline-offset: 1px; }
.gm__now { position: absolute; top: -5px; bottom: -5px; width: 2px; margin-left: -1px; background: var(--e-brand); pointer-events: none; z-index: 1; }
.gm__view { position: absolute; top: -23px; bottom: -7px; border: 1px solid var(--e-brand); border-radius: 2px; background: rgba(107, 121, 136, 0.08); pointer-events: none; z-index: 3; transition: border-color 0.15s var(--e-ease); }
.gm__track:hover .gm__view { background: rgba(107, 121, 136, 0.12); }
.gm__track:focus-visible .gm__view { outline: 2px solid var(--e-brand); outline-offset: 1px; }
.gm.is-drag .gm__track { cursor: grabbing; }
.gm__more { display: flex; gap: 4px; margin-top: 3px; }
.gm__more button { height: 18px; padding: 0 5px; border: 1px solid var(--e-strong); border-radius: 2px; background: #fff; font: inherit; font-size: 11px; font-weight: 500; color: var(--e-ink); cursor: pointer; transition: border-color 0.15s var(--e-ease); }
.gm__more button:hover { border-color: var(--e-brand); }
.ga__scroll { overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
.ga__canvas { position: relative; }
.ga__head { position: relative; height: 52px; background: var(--e-thead); border-bottom: 1px solid var(--e-line); }
.ga__month { position: absolute; top: 0; height: 26px; padding-left: 6px; font-size: 13px; font-weight: 600; color: var(--e-ink); line-height: 26px; border-left: 1px solid var(--e-strong); white-space: nowrap; }
.ga__wk { position: absolute; top: 26px; height: 26px; padding-left: 3px; font-size: 12px; color: #858b94; line-height: 26px; border-left: 1px solid var(--e-line); }
.ga__grid { position: absolute; top: 52px; bottom: 0; width: 1px; background: var(--e-line); pointer-events: none; }
.ga__grid--m { background: var(--e-strong); }
.ga__lane { position: relative; border-bottom: 1px solid var(--e-line); }
.ga__lane--base { height: 168px; }
.ga__seg { position: absolute; z-index: 1; top: 10px; height: 148px; border-radius: 2px; display: flex; align-items: center; padding: 0 10px; font-size: 12.5px; overflow: clip; white-space: nowrap; }
/* 기본 막대 안 - 위 리스트 이름, 아래 가격 · 프로모션 칸(기간 막대와 같은 모양) */
.ga__seg__in { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ga__seg__in .gb__name { font-size: 15px; }
.ga__seg--on { background: var(--e-subtle); border: 1px solid #dfe3ea; transition: border-color 0.15s var(--e-ease); color: var(--e-ink); font-weight: 500; cursor: pointer; }
.ga__seg--on:hover { border-color: var(--e-brand); }
/* 아래쪽 [상품 보기] 자리만큼 이름 · 가격을 올린다 */
.ga__seg--on, .ga__seg--past { padding-bottom: 38px; }
.ga__seg__view { position: absolute; z-index: 1; top: 10px; height: 148px; padding: 104px 11px 0; pointer-events: none; }
.ga__seg__view > span { position: sticky; left: 14px; display: inline-block; pointer-events: auto; }
.ga__seg--off { background: repeating-linear-gradient(135deg, #fff 0 5px, var(--e-thead) 5px 10px); border: 1px dashed #d9dee6; color: #b5bcc6; }
.ga__seg > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; position: sticky; left: 14px; }
/* 프로모션 날 띠 - 막대 바닥에서 4px 띄운 둥근 파란 막대(프로모션 칸과 같은 파랑) */
.ga__promo { position: absolute; bottom: 4px; height: 6px; border-radius: 3px; background: linear-gradient(90deg, #7ea6f2, #5e8ce9); box-shadow: 0 0 0 2px #fff; pointer-events: none; }
.ga__seg .ga__promo { box-shadow: none; }
.ga__lane--per { min-height: 72px; }
.gb__date { font-size: 13px; color: var(--e-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; position: relative; z-index: 1; }
.gb.is-end .gb__date { color: var(--e-empty); }
.ga__empty { position: absolute; inset: 0; display: flex; align-items: center; font-size: 13px; color: var(--e-empty); pointer-events: none; }
.ga__empty > span { position: sticky; left: calc(50% - 140px); }
.ga__now { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--e-brand); pointer-events: none; z-index: 0; }
.ga__now span { position: absolute; top: 2px; left: 4px; font-size: 11px; font-weight: 600; color: #fff; background: var(--e-brand); padding: 0 4px; border-radius: 2px; white-space: nowrap; }
.ga__hatch { position: absolute; top: 0; bottom: 0; background: repeating-linear-gradient(135deg, rgba(239, 99, 99, 0.22) 0 4px, transparent 4px 8px); border-left: 1px solid var(--e-off); border-right: 1px solid var(--e-off); pointer-events: none; z-index: 2; }
/* 연도별 표 창 - 변경이력 팝업(WideDialog)과 같은 폭 1000 · 표 줄만 스크롤(머리 고정) */
.spy { width: 1000px; max-width: calc(100vw - 32px); max-height: calc(100dvh - 48px); padding: 0; margin: auto; border: 1px solid #ebebeb; border-radius: 2px; background: #fff; color: var(--e-ink); font-family: var(--font-erp, inherit); letter-spacing: -0.025em; box-shadow: 0 2px 6px rgba(40, 47, 55, 0.08); }
.spy[open] { display: flex; }
.spy::backdrop { background: rgba(40, 47, 55, 0.4); }
.spy__in { display: flex; flex-direction: column; gap: 12px; padding: 23px; min-height: 0; width: 100%; }
.spy__head { display: flex; align-items: center; gap: 10px; }
.spy__head h2 { margin: 0; font-size: 18px; font-weight: 600; }
.spy__tag { display: inline-flex; align-items: center; height: 24px; padding: 0 6px; border: 1px solid var(--e-line); border-radius: 2px; background: var(--e-thead); font-size: 14px; font-weight: 500; color: var(--e-label); }
.spy__bar { display: flex; align-items: center; gap: 12px; }
.spy__sel { height: 34px; min-width: 120px; padding: 0 30px 0 10px; border: 1px solid var(--e-field); border-radius: 2px; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%236b7988' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 12px center; font: inherit; font-size: 14px; color: var(--e-ink); appearance: none; outline: 0; cursor: pointer; transition: border-color 0.15s var(--e-ease); }
.spy__sel:focus { border-color: var(--e-brand); }
.spy__n { font-size: 14px; color: var(--e-label); }
.spy__n b { font-weight: 600; color: var(--e-ink); }
.spy__dirty { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 500; }
.spy__dirty i { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border-radius: 50%; background: var(--e-brand); color: #fff; font-style: normal; font-size: 10px; font-weight: 600; }
.spy__wrap { flex: 1 1 auto; min-height: 0; overflow: auto; border: 1px solid var(--e-line); border-radius: 2px; scrollbar-width: thin; }
.spy__t { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 14px; }
.spy__t th { position: sticky; top: 0; z-index: 1; height: 42px; padding: 0 10px; background: var(--e-thead); color: #858b94; font-weight: 500; text-align: center; border-bottom: 1px solid var(--e-line); }
.spy__t td { height: 46px; padding: 4px 10px; border-bottom: 1px solid var(--e-line); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spy__t tbody tr:last-child td { border-bottom: 0; }
.spy__t tbody tr[data-y-row] { cursor: pointer; transition: background-color 0.15s var(--e-ease); }
.spy__t tbody tr[data-y-row]:hover { background: var(--e-thead); }
.spy__t tbody tr.is-bad { background: var(--e-off-bg); }
.spy__when { line-height: 1.35; }
.spy__when small { display: block; font-size: 12px; color: var(--e-label); }
.spy__num { text-align: right !important; padding-right: 18px !important; }
.spy__kind { display: inline-flex; align-items: center; height: 22px; padding: 0 6px; border: 1px solid var(--e-line); border-radius: 2px; background: var(--e-thead); font-size: 13px; font-weight: 500; color: var(--e-label); }
.spy__kind--per { background: #fff; border-color: var(--e-strong); color: var(--e-ink); }
.spy__go { max-width: 100%; padding: 0; border: 0; background: none; font: inherit; font-weight: 600; color: var(--e-ink); cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
.spy__go:hover { color: var(--e-link); text-decoration: underline; }
.spy__go:focus-visible { outline: 2px solid var(--e-brand); outline-offset: 1px; }
.spy__sub { margin-left: 6px; font-size: 12px; color: var(--e-label); }
.spy__nil { color: var(--e-empty); }
.spy__chip { display: inline-flex; align-items: center; max-width: 100%; height: 22px; padding: 0 6px; border: 1px solid rgba(94, 140, 233, 0.5); border-radius: 2px; background: #f4f9ff; color: var(--e-link); font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
.spy__chip--off { border-color: rgba(239, 99, 99, 0.5); background: var(--e-off-bg); color: var(--e-off); }
.spy__st { display: inline-flex; align-items: center; height: 22px; padding: 0 5px; border-radius: 2px; font-size: 13px; font-weight: 500; border: 1px solid transparent; }
.spy__st--now { background: var(--e-on-bg); color: var(--e-on); }
.spy__st--soon { background: var(--e-thead); border-color: var(--e-line); color: var(--e-label); }
.spy__st--end { color: var(--e-empty); }
.spy__st--bad { background: var(--e-off-bg); color: var(--e-off); border-color: rgba(239, 99, 99, 0.5); }
.spy__empty { height: 92px !important; color: #999 !important; cursor: default; }
.spy__help { margin: 0; font-size: 13px; color: var(--e-label); line-height: 1.6; }
.spy__foot { display: flex; justify-content: center; }
.spy__btn { height: 34px; padding: 0 24px; border: 1px solid var(--e-brand); border-radius: 2px; background: var(--e-brand); color: #fff; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; transition: background-color 0.15s var(--e-ease), color 0.15s var(--e-ease); }
.spy__btn:hover { background: #fff; color: var(--e-ink); }
@media (prefers-reduced-motion: reduce) { .spy *, .spy__btn { transition: none !important; } }

/* 기간 막대 */
.gb { position: absolute; height: 184px; border: 1px solid #dfe3ea; border-radius: 2px; background: #fff; display: flex; flex-direction: column; justify-content: flex-start; gap: 8px; padding: 14px 12px 20px 12px; cursor: grab; user-select: none; touch-action: none; overflow: hidden; z-index: 1; transition: border-color 0.15s var(--e-ease), background-color 0.15s var(--e-ease); }
.gb:hover { border-color: var(--e-brand); }
.gb:focus-visible { outline: 2px solid var(--e-brand); outline-offset: 1px; }
.gb.is-now { background: var(--e-on-bg); border-color: rgba(94, 140, 233, 0.55); }
/* 예정 - 이용약관 「시행 예정」과 같은 연한 노랑(2026-12-15 사용자 지정) */
.gb.is-soon { background: #fff6e5; border-color: rgba(149, 96, 19, 0.3); }
/* 진행 중 · 예정 막대 안 칸은 흰 바탕으로 띄운다 - 막대 바탕과 섞이지 않게 */
.gb.is-now .gb__tag:not(.gb__tag--promo):not(.gb__tag--warn), .gb.is-soon .gb__tag:not(.gb__tag--promo):not(.gb__tag--warn) { background: #fff; }
.gb.is-now .gb__tag--promo { background: #fff; }
.gb.is-end { background: var(--e-thead); color: var(--e-empty); border-color: var(--e-line); }
.gb.is-bad { border-color: var(--e-off); background: var(--e-off-bg); }
/* 고른 막대는 연회청 바탕 · 흰 글자로 표시한다 - 바깥 테두리는 조절 선과 겹쳐 보였고, 옅은 회청 바탕은 진행 중(연한 파랑)과 갈리지 않았다(2026-12-23 사용자 지정). 상태는 꼬리표 글자로 보이고, 겹친 막대는 빨간 바탕을 유지한다 */
.gb.is-sel:not(.is-bad) { background: var(--e-soft); border-color: var(--e-brand); }
.gb.is-sel:not(.is-bad) :is(.gb__name, .gb__date, .gb__none) { color: #fff; }
.gb.is-moving { cursor: grabbing; z-index: 4; box-shadow: 0 6px 16px rgba(40, 47, 55, 0.16); transition: none; }
/* 막대 머리 줄 - 왼쪽 리스트 이름, 오른쪽 위 상태(예정 · 진행 중 · 종료) */
.gb__top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; position: relative; z-index: 1; }
.gb__top .spd-badge { flex: none; height: 22px; font-size: 13px; }
.gb__name { min-width: 0; font-size: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; position: relative; z-index: 1; }
.gb__tags { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; white-space: nowrap; overflow: hidden; position: relative; z-index: 1; min-width: 0; max-width: 100%; }
/* 가격 · 프로모션 칸 - 앞 이름표(회색) + 값(굵게). 프로모션은 회청 테두리 · 옅은 바탕으로 눈에 띄게 */
.gb__tag { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; height: 24px; padding: 0 7px; border: 1px solid var(--e-strong); border-radius: 2px; background: var(--e-thead); font-size: 13px; color: var(--e-ink); overflow: hidden; }
.gb__tag > b { flex: none; font-weight: 500; color: var(--e-label); }
.gb__tag > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.gb__tag > em { flex: none; font-style: normal; font-size: 13px; color: var(--e-label); }
/* 프로모션 칸은 파랑 - 아래 프로모션 날 띠와 같은 색이라 어느 날에 걸렸는지 이어 보인다 */
.gb__tag--promo { border-color: rgba(94, 140, 233, 0.5); background: #f4f9ff; color: var(--e-link); }
.gb__tag--promo > b { color: #5e8ce9; font-weight: 600; }
.gb__tag--promo > em { color: #5e8ce9; }
.gb.is-end .gb__tag { background: #fff; color: var(--e-empty); border-color: var(--e-line); }
.gb__tag--warn { border: 1px solid rgba(239, 99, 99, 0.5); background: var(--e-off-bg); color: var(--e-off); }
.gb__tag--warn > b, .gb__tag--warn > em { color: var(--e-off); }
.gb__none { font-size: 13px; color: var(--e-empty); }
.gb__h { position: absolute; top: 0; bottom: 0; width: 8px; cursor: ew-resize; z-index: 2; }
.gb__h::after { content: ""; position: absolute; top: 12px; bottom: 12px; left: 3px; width: 2px; border-radius: 1px; background: var(--e-soft); opacity: 0; transition: opacity 0.15s var(--e-ease); }
.gb:hover .gb__h::after { opacity: 1; }
.gb__h--l { left: 0; } .gb__h--r { right: 0; }
.gb .ga__promo { z-index: 0; }
/* 막대를 누르면 뜨는 정보 줄 */
.ga__info__row { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; flex-basis: 100%; min-width: 0; }
.ga__info__row--ed { flex-wrap: nowrap; align-items: flex-start; }
.ga__info__row--ed > .spd-badge { margin-top: 7px; }
.ga__info__row--ed .spd-ed { flex: 1 1 0; }
.ga__info__row + .ga__info__row { padding-top: 10px; border-top: 1px solid var(--e-line); }
.ga__info { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; padding: 10px 14px 10px 11px; border-top: 1px solid var(--e-panel); border-left: 3px solid var(--e-strong); background: var(--e-thead); font-size: 13.5px; min-height: 52px; }
.ga__info b { font-weight: 600; }
.ga__info .lbl { color: var(--e-label); font-size: 12.5px; }
.ga__info__sep { width: 1px; height: 14px; background: #d9d9d9; }
.ga__info__hint { color: var(--e-label); font-size: 13px; }
.ga__info__end { margin-left: auto; }
.spd-btn-sm { height: 26px; padding: 0 10px; border: 1px solid var(--e-brand); border-radius: 2px; background: #fff; font: inherit; font-size: 13px; font-weight: 500; color: var(--e-ink); cursor: pointer; }
.spd-btn-sm:hover { background: var(--e-subtle); }
.spd-btn-sm--fill { border-color: var(--color-erp-point); background: var(--color-erp-point); color: #fff; }
.spd-btn-sm--fill:hover { background: #fff; color: var(--color-erp-point); }
/* [상품 보기] - 막대 아래쪽(프로모션 날 띠 위) 버튼과 팝업 요약 띠 */
.gb__view { position: absolute; z-index: 1; height: 184px; padding-top: 140px; pointer-events: none; }
.gb__view > * { pointer-events: auto; }
body.is-drag .gb__view > *, body.is-drag .ga__seg__view > * { pointer-events: none; }
.gb.is-moving + .gb__view { display: none; }
.spd-btn-sm:disabled { opacity: 0.4; cursor: not-allowed; }
.spv__sum { display: flex; border: 1px solid #c9d1de; border-radius: 8px; padding: 12px 8px; }
.spv__c { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 4px; padding: 0 12px; }
.spv__c + .spv__c { border-left: 1px solid var(--e-line); }
.spv__c span { font-size: 13px; font-weight: 500; color: var(--e-label); }
.spv__c b { font-size: 15px; font-weight: 600; }
.spv__pages { display: flex; justify-content: center; gap: 9px; font-size: 14px; font-weight: 500; }
.spv__pages button { min-width: 38px; height: 38px; border: 1px solid var(--e-subtle); border-radius: 2px; background: #fff; color: var(--e-empty); cursor: pointer; }
.spv__pages button[aria-current] { background: var(--e-subtle); color: var(--e-ink); font-weight: 600; }
.spv__pages .spv__arrow { border: 0; color: var(--e-ink); }
.spv__pages .spv__arrow:disabled { color: var(--e-label); cursor: default; }

/* 덧붙임 - 보기만(가맹 역할)은 고르기 상자 없이 달력만, 칸은 글자로 */
.spd-board--ro { grid-template-columns: minmax(0, 1fr); }
.spd-fixed--text { background: #fff; min-width: 140px; }
.spd-ed .spd-fld--list .spd-fixed--text { min-width: 160px; }
.gb.is-ro { cursor: pointer; }
.ga__seg--none { color: var(--e-empty); font-weight: 400; }
/* 지난 기본 - 기본을 바꾸기 전 값(PL-3). 지금 기본과 같은 칸에 흐린 글자, 누르지 않는다 */
.ga__seg--past { background: var(--e-thead); border: 1px solid #dfe3ea; color: var(--e-label); font-weight: 500; cursor: default; }
.ga__seg__sub { font-size: 12px; font-weight: 400; color: var(--e-label); overflow: hidden; text-overflow: ellipsis; }
.ga__lg { display: inline-block; width: 14px; height: 10px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
.ga__lg--base { background: var(--e-subtle); border: 1px solid #dfe3ea; }
/* 기간 카드 상태 - 카드 바탕 · 테두리와 같은 색(2026-12-15 사용자 지정) */
.ga__lg--now { background: var(--e-on-bg); border: 1px solid rgba(94, 140, 233, 0.55); }
.ga__lg--soon { background: #fff6e5; border: 1px solid rgba(149, 96, 19, 0.3); }
.ga__lg--end { background: var(--e-thead); border: 1px solid var(--e-line); }
.ga__lg--promo { height: 6px; border-radius: 3px; background: linear-gradient(90deg, #7ea6f2, #5e8ce9); vertical-align: 1px; }
.ga__lg--bad { background: repeating-linear-gradient(135deg, rgba(239, 99, 99, 0.35) 0 3px, #fff 3px 6px); border: 1px solid var(--e-off); }
.spd-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 1400px) {
  .spd-board { grid-template-columns: 220px minmax(0, 1fr); }
  .spd-board--ro { grid-template-columns: minmax(0, 1fr); }
  /* 좁은 창 - 제목 · 설명을 한 줄로 올려 고르기 칸이 두 줄 안에 들게 */
  .spd-base { grid-template-columns: minmax(0, 1fr); }
  .spd-base__head { flex-direction: row; align-items: baseline; gap: 10px; padding-top: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .spd-pick__body, .spd-pick__arrow, .spd-card, .gb, [data-c-drop], .spd-base { transition: none !important; animation: none !important; }
}
`;
