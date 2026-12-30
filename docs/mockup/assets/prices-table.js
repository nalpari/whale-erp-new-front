/* 목업 전용 — 가격 정보 관리(2026-11-27) 공용 가격 표. prices-new · prices-detail 가 쓴다.
   기능은 원래 가격 표와 같다(PL-31 ~ 35): 상품마다 적용 가격, 프로모션만 부가서비스 다섯 칸(POS · KIOSK · 테이블오더 · 픽업오더 · QR오더)을 더 둔다.
   일반 가격 리스트는 부가서비스별 가격을 입력할 수 없다 — 부가서비스 열 · [부가서비스별 가격 펼치기] · 일괄 적용의 부가서비스 칸이 없다(2026-12-01 사용자 지정).
   빈 칸 규칙 — 부가서비스 칸을 비우면 적용 가격, 적용 가격을 비우면 일반은 표준가격 · 프로모션은 일반 가격(없으면 표준가격).
   0원은 모든 가격(표준 · 일반 · 프로모션 · 부가서비스별)에 넣을 수 있고 「0원 무료」로 보인다 — 빈 칸(다음 순위 가격)과 다르다.
   일괄 적용 — 체크한 상품 × 고른 칸에 정액(기준가 − 값) · 정률(기준가 × (1 − 값%)) · 지정가, 원 미만은 버린다. 일반 가격 리스트의 기준가는 표준가격이다.
   바꾼 것: 부가서비스 칸은 접어 두고(따로 정한 칸은 칩으로) 펼쳐서 고친다 · 「판매 가격」 열에 실제 가격과 표준가(기준가) 대비 비율 · 늘 보이는 일괄 적용 줄(적용 전 미리보기, 체크한 상품이 없으면 [적용]에 토스트 - 2026-12-30) ·
   바꾼 칸은 파란 테두리로만 알린다(「이전 값」 글자는 두지 않는다, 2026-12-01 사용자 지정) · 상품 찾기 · 바뀐 항목 · 입력 항목.
   2026-12-09 기초정보 회의 반영: 입력 칸 「기본 가격」 → 「적용 가격」, 그 결과 칸 「적용 가격」 → 「판매 가격」, 「바뀐 칸만 보기」 → 「바뀐 항목만 보기」(저장값에서 바꾼 상품) + 옆에 「입력 항목만 보기」(값이 있는 상품). 2026-12-21 사용자 지정: 이름을 「바뀐 항목」 · 「입력 항목」으로 줄이고, 둘 다 체크하면 하나라도 맞는 상품을 보인다(OR).
   프로모션은 「표준가격」 열을 「기준가격」으로 부르고 도구 줄 [기준가격] 선택칸에서 표준가격 · 같은 상품 리스트의 일반 가격 리스트 중 하나를 고른다 —
   일괄 적용 · 미리보기 · 「기준가 대비 %」가 고른 기준가격으로 셈한다. 고른 일반 가격 리스트에 값이 없는 상품은 표준가격이 기준가격이다.
   items[].gen — { 일반 가격 리스트 이름: 그 리스트의 적용 가격(비면 null) }. 프로모션만 쓴다(첫 상품의 키 순서가 선택지 순서).
   2026-12-10 회의 반영: 적용 가격 · 부가서비스별 가격 칸의 회색 플레이스홀더(「표준가 적용」 · 「일반가 적용」 · 「적용 가격과 같음」)를 없애고 표 위 안내 한 줄(.note)로 알린다.
   「판매 가격」 열은 「비고」로 바꾸고 금액은 빼 설명(「표준가 대비 +10%」 · 무료)만 둔다. 적용 가격이 빈 줄은 비고도 비운다(2026-12-11).
   프로모션의 기준가격은 저장한다 — opt.ref(저장한 일반 가격 리스트 이름, "" 는 표준가격)로 열고, 바꾸면 가격 칸처럼 [저장] · [되돌리기]가 열린다. onSave(n, 바꾼 기준가격 이름 또는 null). */
(function () {
  var SVC = ["POS", "KIOSK", "테이블오더", "픽업오더", "QR오더"];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var won = function (n) { return Number(n).toLocaleString("ko-KR"); };
  var num = function (v) { var d = String(v == null ? "" : v).replace(/\D/g, ""); return d === "" ? null : +d; };
  var ic = function (n, s) { return '<svg width="' + (s || 13) + '" height="' + (s || 13) + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  var CSS = '.pg-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 20px;border-bottom:1px solid var(--hairline)}' +
    '.pg-tools .inputwrap{width:240px}.pg-tools label{display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer}.pg-count{margin-left:auto;font-size:13px;color:#777}' +
    '.pg-sel{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 20px;background:#eef1f4;border-bottom:1px solid var(--hairline);font-size:13.5px}' +
    '.pg-sel b{font-weight:600}.pg-sel .select{width:auto;height:32px}.pg-sel .input{width:96px;height:32px;text-align:right}.pg-prev{color:#555;font-size:12.5px}' +
    '.pg-note{margin:0;padding:10px 20px;border-bottom:1px solid var(--hairline)}.pg-ref .select.chg{border-color:#7aa2ee!important;background:#f4f8ff}' +
    '.pg-ref{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:#777}.pg-ref .select{width:200px;height:32px}.pg-src{display:block;font-size:11.5px}' +
    '.pg-in{width:124px;text-align:right}.pg-in.pg-svc{width:92px}.pg-in.chg{border-color:#7aa2ee!important;background:#f4f8ff}' +
    '.pg-was{display:block;font-size:11.5px;color:#5e8ce9;margin-top:2px;text-align:right}.pg-eff b{font-weight:600}.pg-eff small{display:block;font-size:11.5px;color:#888}' +
    '.pg-eff .down{color:#c2410c}.pg-eff .up{color:#5e8ce9}.pg-chips{display:flex;flex-wrap:wrap;gap:6px}.pg-chip{font-size:14px;font-weight:500;border:1px solid var(--hairline-strong);border-radius:100px;padding:2px 10px;white-space:nowrap}' +
    '.pg-bar{position:sticky;bottom:0;z-index:4;display:flex;align-items:center;gap:8px;padding:10px 20px;background:#fff;border-top:1px solid var(--hairline-strong);box-shadow:0 -2px 6px rgba(40,47,55,.06)}' +
    '.pg-bar b{font-weight:600}.pg-bar .pg-end{margin-left:auto;display:flex;gap:6px}.pg-x{color:#999}.pg-empty{padding:28px;text-align:center;color:#999;font-size:13.5px}' +
    'tr.pg-row.is-chg > td:first-child{box-shadow:inset 3px 0 0 #7aa2ee}';

  function mount(el, opt) {
    /* 다시 그릴 때(유형 · 상품 리스트를 바꿀 때) 앞서 붙인 이벤트가 겹치지 않게 빈 칸으로 갈아 끼운다 */
    if (el._pg) { var fresh = el.cloneNode(false); el.parentNode.replaceChild(fresh, el); el = fresh; }
    el._pg = true;
    if (!document.getElementById("pg-css")) { var st = document.createElement("style"); st.id = "pg-css"; st.textContent = CSS; document.head.appendChild(st); }
    var promo = !!opt.promo, ro = !!opt.readonly;
    var rows = opt.items.map(function (it) {
      var svc = {}; SVC.forEach(function (s) { svc[s] = it.svc && it.svc[s] != null ? it.svc[s] : null; });
      return { code: it.code, name: it.name, std: it.std, gen: it.gen || {}, upd: it.upd || "", base: it.base == null ? null : it.base, svc: svc, o: { base: it.base == null ? null : it.base, svc: Object.assign({}, svc) }, on: false };
    });
    var ui = { q: "", onlyChg: false, onlyFilled: false, open: !!opt.open, ref: "", ref0: "" };
    /* 기준가격 — 프로모션만. "" 는 표준가격, 그 밖은 일반 가격 리스트 이름. 고른 리스트에 값이 없는 상품은 표준가격 */
    var refNames = promo && opt.items.length ? Object.keys(opt.items[0].gen || {}) : [];
    /* 저장한 기준가격으로 연다(2026-12-10 회의) — 같은 상품 리스트에 없는 이름이면 표준가격 */
    ui.ref = ui.ref0 = opt.ref && refNames.indexOf(opt.ref) > -1 ? opt.ref : "";
    /* 기준가격을 저장값에서 바꿨는지 — 등록 화면은 [등록]이 함께 저장하므로 세지 않는다 */
    function refDirty() { return !opt.isNew && !ro && ui.ref !== ui.ref0; }
    function paintRef() { var rs = el.querySelector("[data-pg-ref]"); if (rs) { rs.value = ui.ref; rs.classList.toggle("chg", refDirty()); } }
    function refOf(r) { return ui.ref && r.gen[ui.ref] != null ? r.gen[ui.ref] : r.std; }
    function refSrc(r) { return ui.ref && r.gen[ui.ref] != null ? "일반 · " + ui.ref : "표준가"; }
    var refWord = promo ? "기준가" : "표준가";

    el.innerHTML =
      '<div class="pg-tools">' +
      '<div class="inputwrap"><span data-icon="search" data-icon-done="1">' + ic("search", 15) + '</span><input class="input" data-pg-q placeholder="상품명 · 상품 코드" autocomplete="off" aria-label="상품 찾기" /></div>' +
      (promo ? '<span class="pg-ref">기준가격<select class="select" data-pg-ref aria-label="기준가격"' + (ro ? " disabled" : "") + '><option value="">표준가격</option>' +
        refNames.map(function (n) { return '<option value="' + esc(n) + '"' + (n === ui.ref ? " selected" : "") + '>일반 가격 · ' + esc(n) + "</option>"; }).join("") + "</select></span>" : "") +
      /* 바뀐 항목 — 저장된 값에서 바꾼 상품. 입력 항목 — 적용 가격 · 부가서비스별 가격 중 값이 있는 상품은 모두(2026-12-09 사용자 지정). 둘 다 체크하면 하나라도 맞는 상품(2026-12-21 사용자 지정) */
      (opt.isNew ? "" : '<label><span class="check" role="checkbox" aria-checked="false" tabindex="0" data-pg-only>' + ic("check", 11) + "</span>바뀐 항목</label>" +
        '<label><span class="check" role="checkbox" aria-checked="false" tabindex="0" data-pg-filled>' + ic("check", 11) + "</span>입력 항목</label>") +
      (promo ? '<button class="btn btn--secondary btn--sm" type="button" data-pg-open></button>' : "") +
      '<span class="pg-count" data-pg-count></span></div>' +
      /* 빈 칸 규칙 안내 — 칸 안 플레이스홀더 대신 표 위 한 줄(PL-34, 2026-12-10 회의) */
      '<p class="note pg-note">' + ic("info", 14) + "<span>" + (!promo ? "적용 가격을 비우면 표준가격으로 팝니다." : "적용 가격을 비우면 " + (refNames.length ? "일반 가격(없으면 표준가격)" : "표준가격") + "으로 팝니다. 부가서비스별 가격을 비우면 적용 가격과 같습니다.") + "</span></p>" +
      '<div class="pg-sel" data-pg-sel hidden></div>' +
      '<div class="tblwrap"><table class="tbl" data-pg-table><thead data-pg-head></thead><tbody data-pg-body></tbody></table></div>' +
      '<div class="pg-empty" data-pg-empty hidden>조건에 맞는 상품이 없습니다.</div>' +
      (opt.bar === false ? "" : '<div class="pg-bar" data-pg-bar></div>');
    var $ = function (s) { return el.querySelector(s); };
    var $$ = function (s) { return [].slice.call(el.querySelectorAll(s)); };

    function hasInput(r) { return r.base != null || SVC.some(function (s) { return r.svc[s] != null; }); }
    function changed(r) { var c = []; if (r.base !== r.o.base) c.push("base"); SVC.forEach(function (s) { if (r.svc[s] !== r.o.svc[s]) c.push(s); }); return c; }
    function count() { return rows.reduce(function (n, r) { return n + changed(r).length; }, 0); }
    /* 비고 — 표준가(기준가) 대비 비율이나 어떤 가격이 쓰이는지. 금액은 두지 않는다(2026-12-10 회의 — 전엔 「판매 가격」 열에 금액 + 설명) */
    function eff(r) {
      /* 적용 가격을 비우면 비고도 비운다 - 어떤 가격으로 파는지는 표 위 안내 한 줄이 알린다(2026-12-11 사용자 지정, 전엔 「일반가 적용」 · 「표준가 적용」) */
      if (r.base == null) return "";
      if (r.base === 0) return '<span class="tag">무료</span>';
      var ref = refOf(r), d = ref ? Math.round((r.base - ref) / ref * 100) : 0;
      return "<small" + (d < 0 ? ' class="down"' : d > 0 ? ' class="up"' : "") + ">" + refWord + " 대비 " + (d > 0 ? "+" : "") + d + "%</small>";
    }
    function input(r, key) {
      var v = key === "base" ? r.base : r.svc[key], o = key === "base" ? r.o.base : r.o.svc[key], chg = !opt.isNew && v !== o;
      /* 플레이스홀더는 두지 않는다 — 빈 칸 규칙은 표 위 안내 한 줄(2026-12-10 회의) */
      return '<input class="input mono pg-in' + (key === "base" ? "" : " pg-svc") + (chg ? " chg" : "") + '" data-k="' + key + '" inputmode="numeric" aria-label="' + esc(r.name) + " " + (key === "base" ? "적용 가격" : key) + '" value="' + (v == null ? "" : won(v)) + '"' + (ro ? " disabled" : "") + " />" +
        "";
    }
    function head() {
      $("[data-pg-head]").innerHTML = "<tr>" + (ro ? "" : '<th scope="col" style="width: 40px"><span class="check" role="checkbox" tabindex="0" aria-label="보이는 상품 모두 선택" data-pg-all>' + ic("check", 11) + "</span></th>") +
        '<th scope="col">상품</th><th scope="col" class="num">' + (promo ? "기준가격" : "표준가격") + '</th><th scope="col" class="num">적용 가격</th><th scope="col">비고</th>' +
        (!promo ? "" : ui.open ? SVC.map(function (s) { return '<th scope="col" class="num">' + s + "</th>"; }).join("") : '<th scope="col">부가서비스별 가격</th>') +
        (opt.showUpd ? '<th scope="col">최종수정</th>' : "") + "</tr>";
    }
    function visible() {
      var q = ui.q.trim().toLowerCase();
      return rows.filter(function (r) { return (!q || r.name.toLowerCase().indexOf(q) > -1 || r.code.toLowerCase().indexOf(q) > -1) && ((!ui.onlyChg && !ui.onlyFilled) || (ui.onlyChg && changed(r).length) || (ui.onlyFilled && hasInput(r))); });
    }
    function body() {
      var vs = visible();
      $("[data-pg-body]").innerHTML = vs.map(function (r) {
        var c = changed(r).length;
        var set = SVC.filter(function (s) { return r.svc[s] != null; });
        return '<tr class="pg-row' + (c && !opt.isNew ? " is-chg" : "") + '" data-code="' + r.code + '">' +
          (ro ? "" : '<td><span class="check" role="checkbox" aria-checked="' + r.on + '" tabindex="0" aria-label="' + esc(r.name) + ' 선택" data-pg-pick>' + ic("check", 11) + "</span></td>") +
          '<td class="k"><a class="tlink" href="' + (opt.productHref || "#") + '">' + esc(r.name) + '</a><div class="subtle mono" style="font-size: 11.5px">' + r.code + "</div></td>" +
          '<td class="num mono subtle">' + won(refOf(r)) + "원" + (promo ? '<span class="pg-src">' + esc(refSrc(r)) + "</span>" : "") + "</td>" +
          '<td class="num">' + input(r, "base") + "</td>" +
          '<td class="pg-eff" data-eff>' + eff(r) + "</td>" +
          (!promo ? "" : ui.open ? SVC.map(function (s) { return '<td class="num">' + input(r, s) + "</td>"; }).join("")
            : '<td>' + (set.length ? '<div class="pg-chips">' + set.map(function (s) { return '<span class="pg-chip">' + s + " " + (r.svc[s] === 0 ? "무료" : won(r.svc[s])) + "</span>"; }).join("") + "</div>" : "") + "</td>") + /* 비면 빈 칸(2026-12-10 회의 — 전엔 「적용 가격과 같음」) */
          (opt.showUpd ? '<td class="mono subtle" style="font-size: 12.5px">' + (r.upd || "-") + "</td>" : "") + "</tr>";
      }).join("");
      $("[data-pg-empty]").hidden = vs.length > 0;
      $("[data-pg-table]").closest(".tblwrap").hidden = vs.length === 0;
      $("[data-pg-table]").style.minWidth = promo && ui.open ? "1100px" : "";
      var all = $("[data-pg-all]");
      if (all) { var on = vs.filter(function (r) { return r.on; }).length; all.setAttribute("aria-checked", on === 0 ? "false" : on === vs.length ? "true" : "mixed"); }
    }
    function tools() {
      var set = rows.filter(function (r) { return SVC.some(function (s) { return r.svc[s] != null; }); }).length;
      if ($("[data-pg-open]")) $("[data-pg-open]").innerHTML = (ui.open ? "부가서비스별 가격 접기" : "부가서비스별 가격 펼치기") + (set && !ui.open ? " · " + set + "개 상품" : "");
      $("[data-pg-count]").textContent = "상품 " + rows.length + "개" + (ui.q || ui.onlyChg || ui.onlyFilled ? " 중 " + visible().length + "개" : "");
      var oc = $("[data-pg-only]"); if (oc) oc.setAttribute("aria-checked", String(ui.onlyChg));
      var of = $("[data-pg-filled]"); if (of) of.setAttribute("aria-checked", String(ui.onlyFilled));
    }
    /* 일괄 적용 줄 — 늘 보인다. 체크한 상품이 없이 [적용]을 누르면 토스트로 알린다(2026-12-30 사용자 지정). 적용 전에 첫 상품으로 결과를 미리 보인다 */
    var bk = { col: "base", how: "amt", val: "" };
    function calc(std, how, v) { return how === "amt" ? Math.max(0, std - v) : how === "pct" ? Math.max(0, Math.floor(std * (1 - v / 100))) : v; }
    function preview(r, v) { return "예) " + esc(r.name) + " " + refWord + " " + won(refOf(r)) + "원 → <b>" + won(calc(refOf(r), bk.how, v)) + "원</b>"; }
    function sel() {
      var picked = rows.filter(function (r) { return r.on; }), box = $("[data-pg-sel]");
      box.hidden = ro;
      if (box.hidden) return;
      var v = num(bk.val), first = picked[0];
      var prev = v == null || !first ? "" : preview(first, v);
      box.innerHTML = (picked.length ? "<b>" + picked.length + "개 상품 선택</b>" : '<span class="subtle">선택한 상품 없음</span>') +
        '<select class="select" data-bk="col" aria-label="적용할 칸"><option value="base"' + (bk.col === "base" ? " selected" : "") + ">적용 가격</option>" + (promo ? SVC.map(function (s) { return '<option value="' + s + '"' + (bk.col === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + '<option value="allsvc"' + (bk.col === "allsvc" ? " selected" : "") + ">부가서비스 모두</option>" : "") + "</select>에" +
        '<select class="select" data-bk="how" aria-label="적용 방식"><option value="amt"' + (bk.how === "amt" ? " selected" : "") + '>정액 할인</option><option value="pct"' + (bk.how === "pct" ? " selected" : "") + '>정률 할인</option><option value="fix"' + (bk.how === "fix" ? " selected" : "") + ">지정가</option></select>" +
        '<input class="input mono" data-bk="val" inputmode="numeric" placeholder="' + (bk.how === "pct" ? "%" : "원") + '" aria-label="값" value="' + esc(bk.val) + '" />' +
        '<button class="btn btn--primary btn--sm" type="button" data-bk-go>적용</button>' +
        '<span class="pg-prev" data-bk-prev>' + prev + "</span>" +
        (picked.length ? '<button class="tbtn" type="button" data-bk-clear style="margin-left: auto">선택 해제</button>' : "");
    }
    function bar() {
      var b = $("[data-pg-bar]"); if (!b) return;
      if (opt.barHtml) { b.innerHTML = opt.barHtml(count()); return; }
      var n = count() + (refDirty() ? 1 : 0);
      b.innerHTML = ro ? '<span class="subtle">' + (opt.roText || "고칠 수 없는 가격 리스트입니다.") + "</span>"
        : /* 바뀐 칸 수 글자는 두지 않는다 — 바뀐 칸은 파란 테두리로 보인다(2026-12-09 사용자 지정) */
          '<span class="pg-end"><button class="btn btn--ghost btn--sm" type="button" data-pg-revert' + (n ? "" : " disabled") + '>되돌리기</button><button class="btn btn--primary btn--sm" type="button" data-pg-save' + (n ? "" : ' disabled title="바뀐 가격이 없습니다."') + ">저장</button></span>";
    }
    function all() { head(); body(); tools(); sel(); bar(); if (opt.onChange) opt.onChange(count()); }
    function rowOf(t) { var tr = t.closest("tr.pg-row"); return tr && rows.filter(function (r) { return r.code === tr.dataset.code; })[0]; }

    el.addEventListener("input", function (e) {
      var t = e.target;
      if (t.matches("[data-pg-q]")) { ui.q = t.value; body(); tools(); return; }
      if (t.matches('[data-bk="val"]')) { bk.val = t.value.replace(/\D/g, ""); t.value = bk.val; var first = rows.filter(function (r) { return r.on; })[0]; $("[data-bk-prev]").innerHTML = bk.val === "" || !first ? "" : preview(first, +bk.val); return; }
      if (t.matches(".pg-in")) {
        var r = rowOf(t), v = num(t.value), k = t.dataset.k;
        t.value = v == null ? "" : won(v);
        if (k === "base") r.base = v; else r.svc[k] = v;
        var o = k === "base" ? r.o.base : r.o.svc[k], chg = !opt.isNew && v !== o;
        t.classList.toggle("chg", chg);
        var was = t.parentNode.querySelector(".pg-was");
        if (was) was.remove();
        t.closest("tr").classList.toggle("is-chg", !opt.isNew && changed(r).length > 0);
        t.closest("tr").querySelector("[data-eff]").innerHTML = eff(r);
        tools(); bar(); if (opt.onChange) opt.onChange(count());
      }
    });
    el.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches('[data-bk="col"], [data-bk="how"]')) { bk[t.dataset.bk] = t.value; sel(); return; }
      if (t.matches("[data-pg-ref]")) {
        ui.ref = t.value; body(); sel(); paintRef(); bar();
        if (opt.toast) opt.toast("기준가격을 " + (ui.ref ? "일반 가격 「" + ui.ref + "」" : "표준가격") + "으로 바꿨습니다. 일괄 적용과 대비 %가 이 값으로 셈합니다." + (refDirty() ? " 저장해야 반영됩니다." : ""));
      }
    });
    el.addEventListener("click", function (e) {
      var t = e.target, x;
      /* 체크 상자는 app.js 가 이 처리 뒤에 바꾼다 — 그래서 지금 값의 반대로 셈한다 */
      if ((x = t.closest("[data-pg-pick]"))) { var r = rowOf(x); r.on = x.getAttribute("aria-checked") !== "true"; setTimeout(function () { body(); sel(); }, 0); return; }
      if ((x = t.closest("[data-pg-all]"))) { var vs = visible(), on = !vs.every(function (r) { return r.on; }); vs.forEach(function (r) { r.on = on; }); setTimeout(function () { body(); sel(); }, 0); return; }
      if ((x = t.closest("[data-pg-only]"))) { ui.onlyChg = x.getAttribute("aria-checked") !== "true"; setTimeout(function () { body(); tools(); }, 0); return; }
      if ((x = t.closest("[data-pg-filled]"))) { ui.onlyFilled = x.getAttribute("aria-checked") !== "true"; setTimeout(function () { body(); tools(); }, 0); return; }
      if ((x = t.closest("[data-pg-open]"))) { ui.open = !ui.open; head(); body(); tools(); return; }
      if ((x = t.closest("[data-bk-clear]"))) { rows.forEach(function (r) { r.on = false; }); body(); sel(); return; }
      if ((x = t.closest("[data-bk-go]"))) {
        var v = num(bk.val), picked = rows.filter(function (r) { return r.on; }), cols = bk.col === "allsvc" ? SVC : [bk.col], n = 0;
        if (!picked.length) { if (opt.toast) opt.toast("일괄 적용할 상품을 선택해 주세요."); return; }
        if (v == null) { if (opt.toast) opt.toast(bk.how === "pct" ? "할인율을 입력해 주세요." : "금액을 입력해 주세요."); return; }
        /* 잘못 친 값이 0원(무료)으로 바뀌지 않게 막는다 — 할인율 100% 초과 · 기준 가격보다 큰 할인 금액 */
        if (bk.how === "pct" && v > 100) { if (opt.toast) opt.toast("할인율은 100% 이하로 입력해 주세요."); return; }
        var over = bk.how === "amt" ? picked.filter(function (r) { return refOf(r) < v; }).length : 0;
        if (over) { if (opt.toast) opt.toast("할인 금액이 기준 가격보다 큰 상품이 " + over + "개 있습니다. 금액을 줄이거나 그 상품의 체크를 풀어 주세요."); return; }
        picked.forEach(function (r) { var p = calc(refOf(r), bk.how, v); cols.forEach(function (c) { if (c === "base") r.base = p; else r.svc[c] = p; n++; }); });
        if (bk.col !== "base" && !ui.open) ui.open = true;
        all();
        if (opt.toast) opt.toast(picked.length + "개 상품 " + n + "칸에 적용했습니다. 원 미만은 버렸습니다. 저장해야 반영됩니다.");
        return;
      }
      if ((x = t.closest("[data-pg-revert]"))) { rows.forEach(function (r) { r.base = r.o.base; r.svc = Object.assign({}, r.o.svc); }); ui.ref = ui.ref0; paintRef(); all(); if (opt.toast) opt.toast("바꾼 가격을 모두 되돌렸습니다."); return; }
      if ((x = t.closest("[data-pg-save]"))) { if (opt.onSave) opt.onSave(count(), refDirty() ? ui.ref : null); return; }
    });
    all();
    return {
      count: count,
      commit: function (stamp) { rows.forEach(function (r) { if (changed(r).length) r.upd = stamp || r.upd; r.o = { base: r.base, svc: Object.assign({}, r.svc) }; }); ui.ref0 = ui.ref; paintRef(); all(); },
      /* 고른 기준가격 이름("" 는 표준가격) — 등록 · 상세가 저장할 때 함께 넘긴다(2026-12-10 회의) */
      ref: function () { return ui.ref; },
      filled: function () { return rows.filter(function (r) { return r.base != null; }).length; },
      size: function () { return rows.length; },
      redraw: all,
      /* 목업 상태용 — 값을 넣거나(바뀐 칸으로 보인다) · 상품을 골라 일괄 적용 줄을 연 채로 둔다 */
      codes: function () { return rows.map(function (r) { return r.code; }); },
      base: function (code) { var r = rows.filter(function (x) { return x.code === code; })[0]; return r && { base: r.base, std: r.std }; },
      set: function (code, key, v) { var r = rows.filter(function (x) { return x.code === code; })[0]; if (!r) return; if (key === "base") r.base = v; else r.svc[key] = v; all(); },
      bulk: function (codes, col, how, v, apply) {
        rows.forEach(function (r) { r.on = codes.indexOf(r.code) > -1; });
        bk = { col: col, how: how, val: String(v) };
        if (apply) {
          var cols = col === "allsvc" ? SVC : [col];
          rows.filter(function (r) { return r.on; }).forEach(function (r) { var p = calc(refOf(r), how, v); cols.forEach(function (c) { if (c === "base") r.base = p; else r.svc[c] = p; }); });
        }
        all();
      }
    };
  }
  window.PriceGrid = { mount: mount, SVC: SVC };
})();
