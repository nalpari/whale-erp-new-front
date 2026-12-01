/* 점포 운영정보 — 점포 등록 · 수정 목업이 같이 쓴다(2026-11-27 · 11-30 사용자 지정, spec-store S-STRINF · 1팀 확인 필요).
   빌드 데모 docs/demo/src/store-parts.mjs 와 같은 동작이다. 자리 표시에 그린다:
     <div data-store-intro [data-filled]>          점포 소개(500자) — 대표 이미지 위
     <div data-store-subimages data-count="3">     서브 이미지(최대 9장) — 대표 이미지 아래
     <div data-store-operation [data-filled]>      점포 운영정보 묶음(정기 휴무 · 영업시간 · 편의시설) — 사업자정보 아래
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
  // 수정 견본 — 정의서 12장 예시(월~목 07:30~21:00 · 토 12:00~18:30 · 휴무 금, 일)
  var SAMPLE = {
    closed: ["금", "일"],
    hours: { 월: ["07:30", "21:00"], 화: ["07:30", "21:00"], 수: ["07:30", "21:00"], 목: ["07:30", "21:00"], 토: ["12:00", "18:30"] },
    // 브레이크 타임은 평일 · 주말 두 묶음(2026-12-01 사용자 결정) — 저장은 그 묶음 요일들의 영업시간 행에 같은 값으로
    breaks: { weekday: ["15:00", "16:00"], weekend: ["", ""] },
    intro: "신촌역 3번 출구 앞, 아침 7시 반부터 문을 여는 동네 커피집입니다.\n원두는 매주 직접 볶아 씁니다.",
    amenities: ["WIFI", "RESTROOM", "HIGH_CHAIR"],
  };
  var EMPTY = { closed: [], hours: {}, breaks: { weekday: ["", ""], weekend: ["", ""] }, intro: "", amenities: [] };
  var nameOf = {};
  AMENITIES.forEach(function (a) { nameOf[a[0]] = a[1]; });
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };

  // 점포 소개
  document.querySelectorAll("[data-store-intro]").forEach(function (box) {
    var v = box.hasAttribute("data-filled") ? SAMPLE.intro : "";
    box.className = "field";
    box.innerHTML =
      '<label>점포 소개</label><textarea class="textarea" rows="4" maxlength="500" placeholder="500자 이내로 입력해 주세요." aria-label="점포 소개">' + esc(v) + "</textarea>" +
      '<span class="help" style="align-self: flex-end">' + v.length + " / 500</span>";
    var t = box.querySelector("textarea"), c = box.querySelector(".help");
    t.addEventListener("input", function () { c.textContent = t.value.length + " / 500"; });
  });

  // 서브 이미지 — 끌어서 순서, 장마다 빼기(목업은 모양만)
  document.querySelectorAll("[data-store-subimages]").forEach(function (box) {
    var n = Number(box.dataset.count || 0), thumbs = "";
    for (var i = 1; i <= n; i++)
      thumbs += '<div class="imgup__box" style="position: relative; width: 72px; height: 72px; border-radius: 8px; cursor: grab" aria-label="서브 이미지 ' + i + '"><span data-icon="store" data-icon-size="22"></span><span style="position: absolute; left: 4px; top: 4px; padding: 0 4px; border-radius: 2px; background: rgba(255,255,255,.9); font-size: 11px; font-weight: 600">' + i + '</span><button type="button" aria-label="서브 이미지 ' + i + ' 삭제" style="position: absolute; right: 4px; top: 4px; width: 18px; height: 18px; border: 0; border-radius: 50%; background: rgba(255,255,255,.9); font-size: 12px; line-height: 1; cursor: pointer">×</button></div>';
    box.className = "field";
    box.innerHTML =
      '<label>서브 이미지 <span class="subtle" style="font-weight: 400">' + n + " / 9</span></label>" +
      '<div class="inline" style="gap: 6px; flex-wrap: wrap; align-items: center">' + thumbs + (n < 9 ? '<button class="btn btn--secondary btn--sm" type="button"><span data-icon="upload" data-icon-size="14"></span>이미지 올리기</button>' : "") + "</div>" +
      '<span class="help">대표 이미지 다음에 이 순서로 픽업오더 앱에 보입니다. 끌어서 순서를 바꿀 수 있습니다. (JPG · PNG, 5MB까지, 최대 9장)</span>';
  });

  // 점포 운영정보 묶음
  var seq = 0;
  document.querySelectorAll("[data-store-operation]").forEach(function (box) {
    var v = box.hasAttribute("data-filled") ? SAMPLE : EMPTY, id = "pop-amenity-" + ++seq;
    var closed = DAYS.map(function (d) {
      return '<label class="inline" style="gap: 6px"><input type="checkbox"' + (v.closed.indexOf(d) >= 0 ? " checked" : "") + " /> " + d + "</label>";
    }).join("");
    // 정기 휴무로 고른 요일은 영업시간 줄을 두지 않는다(2026-11-30 사용자 지정)
    var t = function (val, label) { return '<input class="input mono" type="time" step="600" value="' + val + '" aria-label="' + label + '" style="width: 150px" />'; };
    var rows = DAYS.filter(function (d) { return v.closed.indexOf(d) < 0; }).map(function (d) {
      var h = v.hours[d] || ["", ""];
      return '<div data-hours-row="' + d + '" style="display: flex; align-items: center; gap: 12px; padding: 6px 12px; border-bottom: 1px solid var(--hairline)">' +
        '<b style="width: 24px; font-weight: 500; flex: none">' + d + "</b>" +
        '<span class="inline" style="gap: 6px">' + t(h[0], d + " 영업 시작") + '<span class="subtle">~</span>' + t(h[1], d + " 영업 끝") + "</span></div>";
    }).join("");
    // 브레이크 타임 — 요일마다가 아니라 평일(월~금) · 주말(토 · 일) 두 줄(2026-12-01 사용자 결정 — 실제 매장은 대부분 평일 · 주말로 갈린다).
    // 따로 테이블을 두지 않고 저장할 때 그 묶음의 각 요일 영업시간 행에 같은 값을 넣는다. 정기 휴무 요일에는 넣지 않는다
    var b = v.breaks;
    var breakRow = function (key, label, days) {
      return '<div style="display: flex; align-items: center; gap: 12px; padding: 6px 12px; border-bottom: 1px solid var(--hairline)">' +
        '<b style="width: 96px; font-weight: 500; flex: none">' + label + ' <span class="subtle" style="font-size: 13px; font-weight: 400">' + days + "</span></b>" +
        '<span class="inline" style="gap: 6px">' + t(b[key][0], label + " 브레이크 시작") + '<span class="subtle">~</span>' + t(b[key][1], label + " 브레이크 끝") + "</span></div>";
    };
    box.className = "stack--lg";
    box.style.cssText = "display: flex; flex-direction: column";
    box.innerHTML =
      '<h3 class="t-h3" style="margin: 0">점포 운영정보</h3>' +
      '<div class="field"><label>정기 휴무</label><div class="inline" style="gap: 18px; flex-wrap: wrap" role="group" aria-label="정기 휴무 요일">' + closed + "</div></div>" +
      '<div class="field" data-hours><label class="inline" style="justify-content: space-between">영업시간<button class="btn btn--secondary btn--sm" type="button" data-copy-hours title="맨 위 요일의 영업시간을 아래 모든 요일에 똑같이 채웁니다.">모든 요일에 같게</button></label>' +
      '<div style="border: 1px solid var(--hairline); border-radius: 2px">' + rows + "</div>" +
      '<span class="err" data-copy-msg hidden></span>' +
      '<span class="help">정기 휴무가 아닌 요일마다 영업 시작 · 끝을 입력합니다.<br />정기 휴무를 하나도 고르지 않으면 픽업오더 앱에 「연중무휴」로 보입니다.</span></div>' +
      '<div class="field"><label>브레이크 타임</label>' +
      '<div style="border: 1px solid var(--hairline); border-radius: 2px">' + breakRow("weekday", "평일", "월~금") + breakRow("weekend", "주말", "토 · 일") + "</div>" +
      '<span class="help">선택입니다. 비워 두면 그 묶음에는 브레이크 타임이 없습니다. 정기 휴무 요일에는 적용하지 않습니다.</span></div>' +
      '<div class="field"><label class="inline" style="justify-content: space-between">편의시설<button class="btn btn--secondary btn--sm" type="button" data-open="' + id + '" data-amenity-open>편의시설 추가</button></label>' +
      '<div class="inline" style="gap: 6px; flex-wrap: wrap" data-amenity-chips></div>' +
      '<span class="help" data-amenity-none>고른 편의시설이 없습니다. [편의시설 추가]로 고르세요.</span></div>' +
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

    box.addEventListener("click", function (e) {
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
      // [모든 요일에 같게] — 맨 위 요일의 네 칸을 아래 모든 요일에 복사한다. 맨 위 요일 영업 시작 · 끝이 비면 안내만
      if (e.target.closest("[data-copy-hours]")) {
        var r = box.querySelectorAll("[data-hours-row]"), m = box.querySelector("[data-copy-msg]");
        if (!r.length) return;
        var f = Array.prototype.map.call(r[0].querySelectorAll("input"), function (i) { return i.value; });
        if (!f[0] || !f[1]) { m.textContent = r[0].dataset.hoursRow + "요일 영업 시작 · 끝을 먼저 입력해 주세요."; m.hidden = false; return; }
        m.hidden = true;
        Array.prototype.slice.call(r, 1).forEach(function (row) { row.querySelectorAll("input").forEach(function (i, k) { i.value = f[k]; }); });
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
  });
})();
