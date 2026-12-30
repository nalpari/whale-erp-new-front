/* 픽업오더 매장정보 — 점포 등록 · 수정 목업이 같이 쓴다(2026-11-27 · 11-30 · 12-30 사용자 지정, spec-store S-STRINF).
   빌드 데모 docs/demo/src/store-parts.mjs 와 같은 동작이다. 자리 표시에 그린다(층별정보 아래 「픽업오더 매장정보」 묶음 안):
     <div data-store-intro [data-filled]>          점포 소개(500자)
     <div data-store-subimages data-count="3">     추가 이미지(최대 9장)
     <div data-store-sns [data-filled]>            SNS 링크(2026-12-30, 전엔 SNS URL)
     <div data-store-amenities [data-filled]>      편의시설
     <div data-store-operation [data-filled]>      정기휴무 · 영업시간 · 브레이크 타임
   app.js 보다 먼저 불러야 data-icon 이 그려진다. */
(function () {
  var DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  // 편의시설 — api 고정 목록(enum) 17개, 화면 순서(2026-11-30 사용자 결정). 아이콘은 앱이 값마다 갖는다(목업은 이름만)
  var AMENITIES = [
    ["PARKING", "주차"], ["VALET_PARKING", "발렛파킹"], ["WIFI", "무선 인터넷"], ["RESTROOM", "화장실"],
    ["SEPARATE_RESTROOMS", "남녀 화장실 구분"], ["POWER_OUTLET", "콘센트"], ["GROUP_SEATING", "단체석"],
    ["OUTDOOR_SEATING", "야외 좌석"], ["HIGH_CHAIR", "유아의자"], ["PET_FRIENDLY", "반려동물 동반"],
    ["NO_KIDS_ZONE", "노키즈존"], ["WHEELCHAIR_ACCESSIBLE", "휠체어 이용"], ["DELIVERY", "배달"],
    ["DRIVE_THROUGH", "드라이브스루"], ["RESERVATION", "예약"], ["CORKAGE", "콜키지"], ["PRIVATE_ROOM_RENTAL", "대관"],
  ];
  // 수정 견본 — 정의서 12장 예시(월~목 07:30~21:00 · 휴무 일). 24시간 영업은 00:00 ~ 00:00, 끝이 시작보다 이르면 익일마감이다
  // (따로 고르지 않는다, 2026-12-10 사용자 결정). 금 18:00 ~ 익일 02:00 · 토 24시간이 그 예시다
  var SAMPLE = {
    closed: ["일"],
    hours: { 월: ["07:30", "21:00"], 화: ["07:30", "21:00"], 수: ["07:30", "21:00"], 목: ["07:30", "21:00"], 금: ["18:00", "02:00"], 토: ["00:00", "00:00"], 일: ["12:00", "18:30"] },
    // 브레이크 타임은 평일 · 주말 두 묶음(2026-12-01 사용자 결정) — 저장은 그 묶음 요일들의 영업시간 행에 같은 값으로.
    // 평일은 금 18:00 ~ 익일 02:00 과 월~목 07:30 ~ 21:00 이 겹치는 시간이 짧아 비우고, 주말(토 24시간 · 일 12:00 ~ 18:30)에 둔다
    breaks: { weekday: ["", ""], weekend: ["15:00", "16:00"] },
    intro: "신촌역 3번 출구 앞, 아침 7시 반부터 문을 여는 동네 커피집입니다.\n원두는 매주 직접 볶아 씁니다.",
    sns: "https://www.instagram.com/moricoffee.example",
    amenities: ["WIFI", "RESTROOM", "HIGH_CHAIR"],
  };
  var EMPTY = { closed: [], hours: {}, breaks: { weekday: ["", ""], weekend: ["", ""] }, intro: "", amenities: [] };
  // 항목 제목 줄 — 14px 600 제목(+ 개수 · 도움말 i), 오른쪽 끝에 버튼이나 글자 수. 안내 글은 칸 아래 대신 도움말에 모은다(2026-12-30 사용자 지정)
  var head = function (title, o) {
    o = o || {};
    return '<div style="display: flex; align-items: center; gap: 6px; height: 26px"><b style="font-size: 14px; font-weight: 600">' + title + "</b>" +
      (o.count ? '<span class="subtle" style="font-size: 13px">' + o.count + "</span>" : "") +
      (o.help ? '<button type="button" aria-label="' + title + ' 도움말" data-tip="' + o.help.map(function (t) { return "· " + t; }).join("&#10;") + '" style="width: 16px; height: 16px; padding: 0; border: 0; border-radius: 50%; background: #999; color: #fff; font-size: 11px; line-height: 16px">i</button>' : "") +
      (o.action ? '<span style="margin-left: auto; display: flex">' + o.action + "</span>" : "") + "</div>";
  };
  var nameOf = {};
  AMENITIES.forEach(function (a) { nameOf[a[0]] = a[1]; });
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };

  // 24시간 · 익일마감 — 시각으로 가른다(2026-12-10): 00:00 ~ 00:00 은 24시간, 끝 < 시작은 다음 날 마감
  var allDay = function (h) { return h.s === "00:00" && h.e === "00:00"; };
  var nextDay = function (h) { return Boolean(h.s && h.e) && !allDay(h) && h.e < h.s; };
  var hint = function (h) { return allDay(h) ? "24시간 영업" : nextDay(h) ? "익일마감" : ""; };
  var rowValue = function (r) {
    var t = r.querySelectorAll("input[data-time]");
    return { d: r.dataset.hoursRow, s: t[0].value, e: t[1].value };
  };
  // 표 검사 — 줄 끝 회색 안내를 고치고 막는 문구를 띄운다(문구는 front · api 와 같다).
  // 00:00 이 아닌 같은 시각은 오타일 수 있어 막고, 전날 익일마감이 오늘 시작보다 늦으면 막는다(일 → 월도, 오늘이 24시간이면 보지 않는다)
  var checkHours = function (box) {
    var rows = box.querySelectorAll("[data-hours-row]"), v = Array.prototype.map.call(rows, rowValue), m = box.querySelector("[data-hours-msg]"), msg = "";
    Array.prototype.forEach.call(rows, function (r, i) { r.querySelector("[data-hours-hint]").textContent = r.hasAttribute("data-closed") ? "정기휴무" : hint(v[i]); });
    for (var i = 0; i < v.length && !msg; i++) {
      var h = v[i];
      if (h.s && h.e && h.s === h.e && !allDay(h)) msg = h.d + "요일 — 시작과 끝이 같습니다. 24시간 영업이면 00:00 ~ 00:00 으로 입력해 주세요.";
    }
    for (var k = 0; k < v.length && !msg; k++) {
      var p = v[k], c = v[(k + 1) % v.length];
      if (nextDay(p) && c.s && c.e && !allDay(c) && p.e > c.s) msg = p.d + "요일 마감(익일 " + p.e + ")이 " + c.d + "요일 영업 시작보다 늦습니다.";
    }
    m.textContent = msg;
    m.hidden = !msg;
  };

  // SNS 링크 — 선택, 1개. http(s) 로 시작하지 않으면 칸을 떠날 때 아래에 알린다
  document.querySelectorAll("[data-store-sns]").forEach(function (box) {
    box.className = "field";
    box.innerHTML =
      head("SNS 링크") + '<input class="input" type="url" aria-label="SNS 링크" placeholder="예: https://www.instagram.com/계정이름" value="' + (box.hasAttribute("data-filled") ? esc(SAMPLE.sns) : "") + '" />' +
      '<span class="err" hidden><span data-icon="alert" data-icon-size="13"></span>http:// 또는 https://로 시작하는 링크를 입력해 주세요.</span>';
    box.querySelector("input").addEventListener("change", function () {
      var u = this.value.trim();
      box.querySelector(".err").hidden = !u || /^https?:\/\/\S+$/i.test(u);
    });
  });

  // 점포 소개
  document.querySelectorAll("[data-store-intro]").forEach(function (box) {
    var v = box.hasAttribute("data-filled") ? SAMPLE.intro : "";
    box.className = "field";
    box.innerHTML =
      head("점포 소개", { action: '<span class="help" style="margin: 0">' + v.length + " / 500</span>" }) + '<textarea class="textarea" rows="4" maxlength="500" placeholder="500자 이내로 입력해 주세요." aria-label="점포 소개">' + esc(v) + "</textarea>";
    var t = box.querySelector("textarea"), c = box.querySelector(".help");
    t.addEventListener("input", function () { c.textContent = t.value.length + " / 500"; });
  });

  // 서브 이미지 — 끌어서 순서, 장마다 빼기(목업은 모양만)
  document.querySelectorAll("[data-store-subimages]").forEach(function (box) {
    var n = Number(box.dataset.count || 0), thumbs = "";
    for (var i = 1; i <= n; i++)
      thumbs += '<div class="imgup__box" style="position: relative; width: 72px; height: 72px; border-radius: 8px; cursor: grab" aria-label="추가 이미지 ' + i + '"><span data-icon="store" data-icon-size="22"></span><span style="position: absolute; left: 4px; top: 4px; padding: 0 4px; border-radius: 2px; background: rgba(255,255,255,.9); font-size: 11px; font-weight: 600">' + i + '</span><button type="button" aria-label="추가 이미지 ' + i + ' 삭제" style="position: absolute; right: 4px; top: 4px; width: 18px; height: 18px; border: 0; border-radius: 50%; background: rgba(255,255,255,.9); font-size: 12px; line-height: 1; cursor: pointer">×</button></div>';
    box.className = "field";
    box.innerHTML =
      head("추가 이미지", { count: n + " / 9", help: ["추가 이미지는 최대 9장까지 등록할 수 있습니다. (JPG·PNG, 장당 최대 5MB)","앱에서 대표 이미지 다음에 표시되며, 드래그하여 표시 순서를 변경할 수 있습니다."], action: n < 9 ? '<button class="btn btn--secondary btn--sm" type="button"><span data-icon="upload" data-icon-size="14"></span>이미지 올리기</button>' : "" }) +
      (n ? '<div class="inline" style="gap: 6px; flex-wrap: wrap; align-items: center">' + thumbs + "</div>" : '<span class="subtle">등록한 추가 이미지가 없습니다.</span>');
  });

  // 정기휴무 · 영업시간 · 브레이크 타임
  var seq = 0;
  document.querySelectorAll("[data-store-operation]").forEach(function (box) {
    var v = box.hasAttribute("data-filled") ? SAMPLE : EMPTY, id = "pop-amenity-" + ++seq;
    // 고른 요일이 없는 상태가 연중무휴다 — 맨 앞 카드로 보이고, 누르면 고른 요일을 모두 푼다(2026-12-30 사용자 지정, 근로계약서 근무요일과 같은 카드)
    var closed = ["연중무휴"].concat(DAYS).map(function (d, i) {
      return '<button type="button" data-holiday aria-pressed="' + (i ? v.closed.indexOf(d) >= 0 : !v.closed.length) + '">' + d + "</button>";
    }).join("");
    // 일곱 요일을 모두 두고, 정기휴무로 고른 요일은 칸을 비워 막는다(storeHolidaySync, 2026-12-30 사용자 지정)
    var range = function (h, label) {
      var input = function (val, name) { return '<input data-time value="' + val + '" inputmode="numeric" autocomplete="off" placeholder="HH:MM" aria-label="' + label + " " + name + '" style="width: 52px; border: 0; outline: 0; background: none; text-align: center; font: inherit; font-size: 14px" />'; };
      return '<span data-time-range role="group" aria-label="' + label + '" style="display: inline-flex; align-items: center; flex: none; width: 178px; height: 34px; padding-left: 6px; border: 1px solid var(--hairline); border-radius: 2px; background: #fff">' + input(h[0], "시작") + '<span class="subtle" style="padding: 0 4px">~</span>' + input(h[1], "종료") +
        '<button type="button" data-time-open aria-label="' + label + ' 시간 선택" style="margin-left: auto; width: 30px; height: 100%; border: 0; background: none; color: #888; cursor: pointer; display: grid; place-items: center"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.3"/><path d="M8 4.75V8l2.25 1.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>';
    };
    // 요일 줄은 「월 [07:30 ~ 21:00]」 — 24시간 · 익일마감은 시각으로 가르고 줄 끝에 「24시간 영업」 · 「익일마감」을 회색으로 붙인다(2026-12-10)
    var rows = DAYS.map(function (d) {
      var h = v.hours[d] || ["", ""];
      return '<div data-hours-row="' + d + '" style="display: flex; align-items: center; min-height: 46px; border-bottom: 1px solid var(--hairline); white-space: nowrap">' +
        '<b style="align-self: stretch; display: flex; align-items: center; justify-content: center; width: 40px; flex: none; border-right: 1px solid var(--hairline); font-weight: 500">' + d + '</b><span style="flex: 1; display: flex; padding-left: 12px"><span style="position: relative; display: flex">' +
        range(h, d + " 영업") +
        '<span class="subtle" data-hours-hint style="position: absolute; left: calc(100% + 6px); top: 0; bottom: 0; display: flex; align-items: center; font-size: 13px">' + hint({ s: h[0], e: h[1] }) + "</span></span></span></div>";
    });
    // 브레이크 타임 — 요일마다가 아니라 평일(월~금) · 주말(토 · 일) 두 줄(2026-12-01 사용자 결정 — 실제 매장은 대부분 평일 · 주말로 갈린다).
    // 따로 테이블을 두지 않고 저장할 때 그 묶음의 각 요일 영업시간 행에 같은 값을 넣는다
    var b = v.breaks;
    // 영업시간과 한 표 — 브레이크 칸이 월~금 · 토일 줄 옆에 이어진다(2026-12-30 사용자 지정)
    var CELL = "width: 38%; min-width: 202px; flex: none; ";
    var group = function (lines, key, label) {
      return '<div style="display: flex"><div style="flex: 1; min-width: 0">' + lines.join("") + '</div><div data-break-row="' + key + '" style="' + CELL + 'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 6px 12px; border-left: 1px solid var(--hairline); border-bottom: 1px solid var(--hairline)">' +
        '<b style="font-weight: 500">' + label + ' <span class="subtle" data-break-hint style="font-size: 13px; font-weight: 400"></span></b>' + range(b[key], label + " 브레이크") + "</div></div>";
    };
    box.className = "stack--lg";
    box.style.cssText = "display: flex; flex-direction: column";
    box.innerHTML =
      '<div class="field">' + head("정기휴무", { help: ["정기휴무로 선택한 요일은 영업시간을 입력할 수 없습니다.", "저장하면 정기휴무 요일에 등록된 영업시간은 삭제됩니다."] }) + '<div class="inline" style="gap: 6px; flex-wrap: wrap" role="group" aria-label="정기휴무 요일">' + closed + "</div></div>" +
      '<div class="field" data-hours>' + head("영업시간 · 브레이크 타임", { action: '<span data-copy-hours hidden><button class="btn btn--secondary btn--sm" type="button"></button></span>' }) +
      '<div style="border: 1px solid var(--hairline); border-bottom: 0; border-radius: 2px"><div style="display: flex; align-items: center; height: 42px; border-bottom: 1px solid var(--hairline)"><b style="align-self: stretch; display: flex; align-items: center; justify-content: center; width: 40px; flex: none; border-right: 1px solid var(--hairline); font-weight: 600">요일</b><div style="flex: 1; display: flex; justify-content: center">' + head("영업시간", { help: ["영업 시작 및 종료 시간은 10분 단위로 설정할 수 있습니다. (선택사항)","24시간 영업하는 경우 00:00 ~ 00:00으로 설정해 주세요.","다음 날 마감하는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 18:00 ~ 02:00)","영업시간을 등록해야 앱에 정기휴무와 브레이크 타임도 표시됩니다."] }) + '</div><div style="' + CELL + 'display: flex; justify-content: center">' + head("브레이크 타임", { help: ["입력하지 않으면 브레이크 타임이 없는 것으로 표시됩니다.","자정을 넘기는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 23:30 ~ 00:30)","자정을 넘기는 브레이크 타임은 해당 요일의 영업시간이 모두 익일마감 또는 24시간 영업인 경우에만 설정할 수 있습니다.", "24시간 영업인 경우 다음 날도 00:00부터 영업을 시작해야 합니다."] }) + "</div></div>" +
      group(rows.slice(0, 5), "weekday", "평일") + group(rows.slice(5), "weekend", "주말") + "</div>" +
      '<span class="err" data-copy-msg hidden></span>' +
      '<span class="err" data-hours-msg hidden></span></div>' +
      '<div class="field" data-amenity-field>' + head("편의시설 및 서비스", { action: '<button class="btn btn--secondary btn--sm" type="button" data-open="' + id + '" data-amenity-open>편의시설 추가</button>' }) +
      '<div class="inline" style="gap: 6px; flex-wrap: wrap" data-amenity-chips></div>' +
      '<span class="help" data-amenity-none>선택한 편의시설이 없습니다.</span></div>' +
      // 편의시설 추가 팝업 — 검색칸 + 전체 목록(두 줄), 지금 고른 것을 체크한 채 연다. [추가]로 칩을 다시 그린다(2026-11-30 사용자 지정)
      '<div class="modal" id="' + id + '" hidden role="dialog" aria-modal="true" aria-labelledby="' + id + '-t"><div class="modal__box">' +
      '<div class="modal__head"><h2 class="t-h2" id="' + id + '-t">편의시설 추가</h2><button class="iconbtn" type="button" data-close aria-label="닫기" data-icon="x" data-icon-size="16"></button></div>' +
      '<div class="modal__body"><input class="input" type="search" placeholder="편의시설 이름으로 찾기" aria-label="편의시설 검색" data-amenity-q autocomplete="off" />' +
      '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; max-height: 320px; overflow-y: auto" data-amenity-list>' +
      AMENITIES.map(function (a) {
        return '<label class="inline" data-amenity-option="' + a[1] + '" style="gap: 8px; height: 42px; padding: 0 12px; border: 1px solid var(--hairline); border-radius: 2px; cursor: pointer"><input type="checkbox" value="' + a[0] + '" /> ' + a[1] + "</label>";
      }).join("") +
      '</div><p class="subtle" data-amenity-empty hidden style="margin: 0; padding: 24px 0; text-align: center">조건에 맞는 편의시설이 없습니다.</p></div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" type="button" data-close>취소</button><button class="btn btn--primary" type="button" data-close data-amenity-apply>추가</button></div></div></div>';

    var chips = box.querySelector("[data-amenity-chips]"), none = box.querySelector("[data-amenity-none]"), pop = box.querySelector("#" + id);
    var draw = function (codes) {
      chips.innerHTML = codes.map(function (c) {
        return '<span class="chip" data-code="' + c + '">' + nameOf[c] + '<button class="chip__x" type="button" aria-label="' + nameOf[c] + ' 빼기">×</button></span>';
      }).join("");
      none.hidden = codes.length > 0;
    };
    var picked = function () { return Array.prototype.map.call(chips.querySelectorAll("[data-code]"), function (c) { return c.dataset.code; }); };
    draw(v.amenities.slice());

    // 편의시설 칸은 왼쪽 단의 자리 표시로 옮긴다. 누르기는 두 단을 함께 감싼 상자에서 듣는다
    var root = box.closest(".panel__body") || box, slot = root.querySelector("[data-store-amenities]");
    if (slot) slot.appendChild(box.querySelector("[data-amenity-field]"));
    root.addEventListener("click", function (e) {
      var x = e.target.closest(".chip__x");
      if (x) { x.parentElement.remove(); none.hidden = chips.children.length > 0; return; }
      // 열 때 지금 고른 것을 체크하고 검색을 비운다
      if (e.target.closest("[data-amenity-open]")) {
        var has = picked();
        pop.querySelectorAll("[data-amenity-option] input").forEach(function (i) { i.checked = has.indexOf(i.value) >= 0; });
        var q = pop.querySelector("[data-amenity-q]");
        q.value = "";
        filter("");
      }
      if (e.target.closest("[data-amenity-apply]")) {
        draw(Array.prototype.map.call(pop.querySelectorAll("[data-amenity-option] input:checked"), function (i) { return i.value; }));
      }
      // [모든 요일에 적용] — 맨 위 요일의 시작 · 끝을 아래 모든 요일에 복사한다(24시간 · 익일마감도 시각이라 함께 간다). 맨 위 요일 영업 시작 · 끝이 비면 안내만
      if (e.target.closest("[data-copy-hours]")) {
        var r = box.querySelectorAll("[data-hours-row]:not([data-closed])"), m = box.querySelector("[data-copy-msg]");
        if (!r.length) { m.textContent = "모든 요일이 정기휴무로 선택되어 있습니다."; m.hidden = false; return; }
        var f = rowValue(r[0]);
        if (!f.s || !f.e) { m.textContent = f.d + "요일 영업 시작 · 종료 시간을 먼저 입력해 주세요."; m.hidden = false; return; }
        m.hidden = true;
        Array.prototype.slice.call(r, 1).forEach(function (row) { var ti = row.querySelectorAll("input[data-time]"); ti[0].value = f.s; ti[1].value = f.e; });
        checkHours(box);
      }
    });
    var filter = function (q) {
      var n = 0;
      pop.querySelectorAll("[data-amenity-option]").forEach(function (o) {
        var hit = !q || o.dataset.amenityOption.indexOf(q) >= 0;
        o.hidden = !hit;
        if (hit) n++;
      });
      pop.querySelector("[data-amenity-empty]").hidden = n > 0;
    };
    pop.querySelector("[data-amenity-q]").addEventListener("input", function (e) { filter(e.target.value.trim()); });
    // 시각을 바꾸면 표를 다시 본다
    box.querySelector("[data-hours]").addEventListener("change", function (e) {
      if (e.target.closest("[data-hours-row]")) checkHours(box);
    });
  });
})();

/* 시작 ~ 종료를 한 칸에서 고르는 시간 칸(front TimeRangeField, 2026-12-30 사용자 지정) — [data-time-range] 안 input[data-time] 두 개와 [data-time-open] 버튼.
   고르는 대로 값이 바뀌고 [확인] · 바깥 누르기 · Esc 로 닫는다. 분은 10분 단위다. 0930 · 9:30 처럼 쳐도 칸을 벗어날 때 09:30 으로 맞춘다 */
(function () {
  var two = function (n) { return String(n).padStart(2, "0"); };
  var list = function (n, step) { return Array.from({ length: n }, function (_, i) { return two(i * step); }); };
  var HOURS = list(24, 1), MINUTES = list(6, 10);
  var changed = function (input, value) { input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); };
  document.addEventListener("focusout", function (e) {
    if (!e.target.matches || !e.target.matches("input[data-time]")) return;
    var m = e.target.value.trim().match(/^(\d{1,2})[:.](\d{2})$|^(\d{2})(\d{2})$/);
    if (!m) return;
    var h = Number(m[1] || m[3]), min = Number(m[2] || m[4]);
    if (h < 24 && min < 60 && two(h) + ":" + two(min) !== e.target.value) changed(e.target, two(h) + ":" + two(min));
  });
  document.addEventListener("click", function (e) {
    var open = e.target.closest("[data-time-open]");
    if (!open) return;
    var box = open.closest("[data-time-range]"), inputs = box.querySelectorAll("input[data-time]");
    var pop = document.createElement("div");
    pop.setAttribute("popover", "auto");
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", open.getAttribute("aria-label"));
    pop.style.cssText = "position:fixed;margin:0;width:307px;box-sizing:border-box;padding:16px;border:1px solid #ebebeb;border-radius:2px;background:#fff;color:#3c4046;font-size:14px;box-shadow:0 2px 6px rgba(40,47,55,.08)";
    var draw = function (scroll) {
      var tops = Array.prototype.map.call(pop.querySelectorAll("[role=listbox]"), function (l) { return l.scrollTop; });
      pop.innerHTML = '<div style="display:flex">' + ["시작", "종료"].map(function (name, i) {
        var v = /^\d\d:\d\d$/.test(inputs[i].value) ? inputs[i].value.split(":") : [null, null];
        var col = function (kind, items, on) {
          return '<div style="display:flex;flex-direction:column;gap:6px"><span style="text-align:center;font-size:12px;color:#888">' + kind + '</span><div role="listbox" aria-label="' + name + " " + kind + '" style="display:flex;flex-direction:column;gap:2px;width:56px;height:200px;overflow-y:auto;scrollbar-width:thin">' +
            items.map(function (t) { return '<button type="button" role="option" aria-selected="' + (t === on) + '" data-i="' + i + '" data-k="' + kind + '" style="flex:none;height:30px;border:0;border-radius:2px;font:inherit;cursor:pointer;' + (t === on ? "background:#6b7988;color:#fff" : "background:none;color:inherit") + '">' + t + "</button>"; }).join("") + "</div></div>";
        };
        return '<div style="display:flex;flex-direction:column;gap:8px' + (i ? ";margin-left:16px;padding-left:16px;border-left:1px solid #eee" : "") + '"><span style="text-align:center;font-weight:500">' + name + ' <span style="color:#888">' + (v[0] ? v.join(":") : "--:--") + '</span></span><div style="display:flex;gap:8px">' + col("시", HOURS, v[0]) + col("분", MINUTES, v[1]) + "</div></div>";
      }).join("") + '</div><div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px solid #eee;font-size:13px"><button type="button" data-clear style="border:0;background:none;padding:0;font:inherit;color:#888;cursor:pointer">지우기</button><button type="button" data-ok style="border:0;background:none;padding:0;font:inherit;font-weight:500;color:#6b7988;cursor:pointer">확인</button></div>';
      pop.querySelectorAll("[role=listbox]").forEach(function (l, i) {
        var on = l.querySelector('[aria-selected="true"]');
        l.scrollTop = scroll ? (on ? on.offsetTop - l.offsetTop - 85 : 0) : tops[i];
      });
    };
    pop.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-ok")) { pop.hidePopover(); open.focus(); return; }
      if (b.hasAttribute("data-clear")) { inputs.forEach(function (i) { changed(i, ""); }); pop.hidePopover(); open.focus(); return; }
      var input = inputs[b.dataset.i], v = /^\d\d:\d\d$/.test(input.value) ? input.value.split(":") : ["00", "00"];
      v[b.dataset.k === "시" ? 0 : 1] = b.textContent;
      changed(input, v.join(":"));
      draw(false);
    });
    pop.addEventListener("toggle", function (ev) { if (ev.newState === "closed") pop.remove(); });
    box.appendChild(pop);
    pop.showPopover();
    draw(true);
    var r = box.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = Math.max(8, innerHeight - r.bottom > pop.offsetHeight + 16 ? r.bottom + 6 : r.top - pop.offsetHeight - 6) + "px";
  });
})();

/* 정기휴무 카드 — front DayToggle 과 같은 모양 · 동작 */
(function () {
  var css = document.createElement("style");
  css.textContent = '[data-holiday]{position:relative;min-width:34px;height:34px;padding:0 12px;border:1px solid var(--hairline);border-radius:4px;background:#fff;font:inherit;font-size:14px;color:inherit;cursor:pointer}[data-holiday]:not(:first-child){padding:0}[data-holiday]:hover,[data-holiday][aria-pressed=true]{border-color:#6b7988}[data-holiday][aria-pressed=true]{background:#f8f9fb;font-weight:500}' +
    "[data-holiday][aria-pressed=true]::after{content:'';position:absolute;top:-6px;right:-6px;width:12px;height:12px;border-radius:50%;background:#6b7988 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Cpath d='M1.5 4.2 3.3 6 6.5 2.3' fill='none' stroke='white' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") center/8px no-repeat}";
  css.textContent += ".tipbox{white-space:pre-line}[data-time-range]:has(:disabled){background:#f8f9fb!important}[data-time-range] :disabled{opacity:.4;cursor:default}";
  document.head.appendChild(css);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-holiday]");
    if (!b) return;
    var all = Array.prototype.slice.call(b.parentElement.children), days = all.slice(1);
    var on = function (x) { return x.getAttribute("aria-pressed") === "true"; };
    if (b === all[0]) days.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    else b.setAttribute("aria-pressed", String(!on(b)));
    all[0].setAttribute("aria-pressed", String(!days.some(on)));
    window.storeHolidaySync();
  });
})();

/* 정기휴무 요일의 영업시간 칸을 비워 막고 줄 끝에 「정기휴무」를 보인다 — 넣어 둔 시각은 휴무를 풀면 되살린다. 평일 · 주말이 모두 휴무면 그 브레이크도 막는다(2026-12-30 사용자 지정) */
(function () {
  var lock = function (row, attr, closed) {
    if (row.hasAttribute("data-closed") === closed) return;
    row.toggleAttribute("data-closed", closed);
    row.querySelectorAll("input[data-time]").forEach(function (i) {
      if (closed) { i.dataset.kept = i.value; i.value = ""; } else i.value = i.dataset.kept || "";
      i.disabled = closed;
    });
    row.querySelector("[data-time-open]").disabled = closed;
    row.querySelector(attr).textContent = closed ? "정기휴무" : "";
    row.dispatchEvent(new Event("change", { bubbles: true }));
  };
  window.storeHolidaySync = function () {
    var group = document.querySelector('[aria-label="정기휴무 요일"]');
    if (!group) return;
    var off = Array.prototype.filter.call(group.children, function (b) { return b.getAttribute("aria-pressed") === "true"; }).map(function (b) { return b.textContent; });
    var closed = function (d) { return off.indexOf(d) >= 0; };
    document.querySelectorAll("[data-hours-row]").forEach(function (r) { lock(r, "[data-hours-hint]", closed(r.dataset.hoursRow)); });
    // [모든 요일에 적용]은 휴무가 아닌 맨 위 요일 줄에만 둔다
    var first = document.querySelector("[data-hours-row]:not([data-closed])");
    document.querySelectorAll("[data-copy-hours]").forEach(function (b) { b.hidden = !first; if (first) b.firstChild.textContent = first.dataset.hoursRow + "요일 시간을 모든 요일에 적용"; });
    document.querySelectorAll("[data-break-row]").forEach(function (r) { lock(r, "[data-break-hint]", (r.dataset.breakRow === "weekday" ? ["월", "화", "수", "목", "금"] : ["토", "일"]).every(closed)); });
  };
  window.storeHolidaySync();
})();
