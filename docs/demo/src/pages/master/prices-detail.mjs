// 가격 리스트 상세. 목업 docs/mockup/master/prices-detail.html(UI 보완안)을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 일반 · 프로모션 상세를 한 화면으로 합쳤다. 생김새는 상세 화면 틀(DESIGN.md) — 이름 줄 + 버튼, 요약 띠, (프로모션) 기간, 가격 표.
// render 의 id: yeok(이 화면) · gibon · sangkwon(일반) · win(대기) · nov(진행 중) · aug(종료) — prices-detail-<id>.mjs.
// state: base · edited(앞 두 상품 적용 가격 +100, prices-detail-edited.mjs) · bulk(앞 세 상품 기준가(표준가) 10% 할인을 적용한 채 일괄 적용 줄을 열어 둠, prices-detail-bulk.mjs)
//        · delete(삭제 확인창 - 쓰는 점포가 없는 상권 일반가, prices-detail-delete.mjs) · inuse(역세권가 [삭제]의 「쓰는 점포」 팝업, prices-detail-inuse.mjs).
// 근거: PL-30 ~ 37. 저장하면 이 리스트를 선택한 점포에 바로 적용되고 바뀐 가격은 가격 변경 이력에 남는다. 종료된 프로모션은 가격 · 기간을 고칠 수 없다(PL-35).
// 삭제하면 선택한 점포의 선택이 풀리고 다음 순위 가격(프로모션 → 일반 → 표준가격)이 적용된다(PL-37).
// 2026-12-22 사용자 지정: 쓰는 점포(DETAIL inUse - 기본 줄이거나 적용 기간이 끝나지 않은 기간 줄로 선택한, 폐점 아닌 점포)가 있으면 [삭제]는 확인창 대신 「쓰는 점포」 팝업으로 막는다.
//   지울 수 있을 때 나머지 선택(지난 기간 · 폐점 점포)은 함께 해제된다.
// 2026-12-10 회의: 프로모션은 등록 · 저장 때 고른 기준가격(DETAIL ref)을 저장하고, 상세는 [기준가격] 선택칸 · 요약 띠에 그 값을 보인다.
// 등록에서 넘어올 때는 주소의 ?ref=(일반 가격 리스트 이름)로 등록 때 고른 기준가격을 이어받는다(데모라 저장소가 없어서).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { erpHeader } from "../../site.mjs";
import { noticeBand } from "../../store-parts.mjs";
import { href, inUseDialog, productHref, productListHref, promoBadge, summaryStrip, tag } from "../../master-parts.mjs";
import { DETAIL, STATUS_HTML, TODAY, VBAR, errSlot, gridItems, gridScript, gridShell, listName, objectParticle, priceListOf, refName, saveControls } from "../../master-price-parts.mjs";

export const render = ({ A, R }, { id = "yeok", state = "base" } = {}) => {
  const [, type, name, listKey, period, status, mod] = priceListOf(id);
  const d = DETAIL[id];
  const promo = type === "promotion";
  const ended = status === "종료";
  const [from, to] = promo ? period.split(" ~ ") : ["", ""];
  const items = gridItems(listKey, d.p);
  const filled = items.filter((it) => it.base != null).length;
  const back = href(R, promo ? "prices-promotion.html" : "prices.html");
  const saveId = ui.uid("dialog");
  const inUse = d.inUse ?? [];
  // 쓰는 점포가 있으면 [삭제]가 「쓰는 점포」 팝업을 연다
  const deleteId = inUse.length ? "price-inuse-del" : ui.uid("dialog");

  // 이름 줄 — 유형 꼬리표 · (프로모션) 상태 · 기간 · 상품 리스트 · 선택한 점포. 버튼은 [삭제] [목록]
  const storeText = d.stores.length
    ? d.stores.map((s) => `<span class="flex items-center gap-[6px]">${s}${s === d.closed ? ui.badge("closed", "폐점") : ""}</span>`).join('<span class="text-erp-label">·</span>')
    : `<span class="text-erp-muted">없음</span>`;
  const meta = [
    tag(promo ? "프로모션" : "일반"),
    ...(promo ? [`<span data-status class="inline-flex">${promoBadge(status)}</span><span data-period-text>${period}</span>`] : []),
    // 표준 상품 리스트는 상품 리스트 상세가 없어 링크를 달지 않는다 — 가격 목록과 같다(리뷰 반영)
    `<span class="text-erp-label">상품 리스트</span>${listKey === "std" ? listName(listKey) : ui.link(listName(listKey), productListHref(R, listKey))}`,
    `<span class="text-erp-label">선택한 점포</span>${storeText}`,
  ];
  const head = `<div class="flex items-center gap-[18px] py-[6px]">
    <div class="flex min-w-0 flex-1 flex-col gap-[8px]">
      <h2 class="truncate text-[20px] font-semibold text-erp-ink">${name}</h2>
      <div class="flex flex-wrap items-center gap-[10px] text-[14px] font-medium text-erp-ink">${meta.map((m) => `<span class="flex items-center gap-[6px]">${m}</span>`).join(VBAR)}</div>
    </div>
    <div class="flex shrink-0 gap-[6px]">${x.dialogTrigger("삭제", deleteId, "soft")}${ui.button("목록", { href: back })}</div>
  </div>`;

  // 요약 띠 — 상품 · 가격 입력한 상품(표를 고치면 따라 바뀐다) · 선택한 점포 · (기간) · 최종수정
  const strip = summaryStrip([
    ["상품", `${items.length}개`],
    ["가격 입력한 상품", `<span data-strip-filled>${filled} / ${items.length}</span>`],
    ["선택한 점포", `${d.stores.length}곳`],
    ...(promo ? [["기간", `<span data-strip-period>${from.slice(5)} ~ ${to.slice(5)}</span>`]] : []),
    // 저장한 기준가격(2026-12-10 회의) — 저장하면 따라 바뀐다
    ...(promo ? [["기준가격", `<span data-strip-ref>${refName(id) ? `일반 가격 · ${refName(id)}` : "표준가격"}</span>`]] : []),
    ["최종수정", `<span data-strip-mod>${mod.split(" · ")[0]}</span>`],
  ]);

  // 기간(프로모션) — 시작 · 종료 필수, 종료일은 시작일 이후. 저장하면 상태를 기간으로 다시 센다. 종료면 고칠 수 없다
  const periodBox = promo
    ? `<section class="flex flex-col gap-[12px]"><div class="flex min-h-[34px] items-center gap-[10px]"><h3 class="text-[15px] font-semibold text-erp-ink">기간</h3></div>` +
      `<div class="flex flex-col gap-[8px]"><div class="flex items-center gap-[10px]">` +
      (ended
        ? `<div class="w-[150px]">${ui.textField({ value: from, readonly: true, "aria-label": "시작일" })}</div><span class="text-erp-label">~</span><div class="w-[150px]">${ui.textField({ value: to, readonly: true, "aria-label": "종료일" })}</div>` +
          ui.blocked(ui.button("기간 저장", { variant: "soft", disabled: true }), "기간이 끝난 프로모션은 고칠 수 없습니다.", { place: "bottom" })
        : `<div data-from class="w-[150px]">${ui.dateField(A, { label: "시작일", value: from })}</div><span class="text-erp-label">~</span><div data-to class="w-[150px]">${ui.dateField(A, { label: "종료일", value: to })}</div>` +
          ui.button("기간 저장", { variant: "soft", "data-period-save": true })) +
      `<span data-days class="text-[14px] text-erp-label"></span></div>${errSlot("period")}</div></section>`
    : "";

  const grid = gridShell(A, { title: "가격", right: ended ? "" : saveControls(saveId), ro: ended });

  const saveDialog = ended
    ? ""
    : x.dialog(
        saveId,
        "가격을 저장하시겠습니까?",
        `<p data-save-msg></p>`,
        ui.button("취소", { variant: "off", "data-close": true }) + ui.button("저장", { "data-close": true, "data-save-yes": true, "data-toast": "" }),
      );
  const deleteDialog = inUse.length
    ? inUseDialog(deleteId, "price", "delete", inUse)
    : x.dialog(
        deleteId,
        `${name}${objectParticle(name)} 삭제하시겠습니까?`,
        d.stores.length
          ? `적용 기간이 끝났거나 폐점한 점포 ${d.stores.length}곳의 이 리스트 선택이 함께 해제됩니다. 삭제하면 복구할 수 없습니다.`
          : "이 리스트를 선택한 점포가 없습니다. 삭제하면 복구할 수 없습니다.",
        ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { href: back }),
      );

  // 화면 동작 — 가격 표를 그리고 요약 띠 · 저장 확인 · 기간 저장을 잇는다. 견본 상태(edited · bulk · delete)는 그린 뒤 얹는다
  const cfg = { promo, ro: ended, showUpd: !promo, productHref: productHref(R, "act"), items, ref: refName(id), storeCount: d.stores.length, today: TODAY, state, deleteId, status: STATUS_HTML };
  const PAGE_SCRIPT = `<script type="application/json" id="price-cfg">${JSON.stringify(cfg)}</script><script>
document.addEventListener("DOMContentLoaded", () => {
  const cfg = JSON.parse(document.getElementById("price-cfg").textContent);
  const $ = (s) => document.querySelector(s);
  const toast = (t) => window.erpToast && window.erpToast(t);
  let grid = null;
  // 등록에서 넘어온 기준가격(?ref=) — 이 리스트의 선택지에 있을 때만 받는다(2026-12-10 회의)
  const qref = new URLSearchParams(location.search).get("ref");
  if (cfg.promo && qref != null) cfg.ref = qref;
  const refText = (n) => (n ? "일반 가격 · " + n : "표준가격");
  // 「으로」 · 「로」 — 받침이 없거나 ㄹ 받침이면 「로」
  const ro = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00, j = c % 28; return c >= 0 && c <= 11171 && j && j !== 8 ? "으로" : "로"; };
  const strip = () => grid && ($("[data-strip-filled]").textContent = grid.filled() + " / " + grid.size());
  grid = PriceGrid.mount($("[data-pg]"), {
    ...cfg,
    onChange: strip,
    onSave: (n, ref) => {
      // 기준가격만 바꿨으면 그 말을, 가격도 바꿨으면 둘 다 말한다(2026-12-10 회의)
      $("[data-save-msg]").innerHTML = (ref != null ? "기준가격을 <b class=\\"font-semibold\\">" + refText(ref) + "</b>" + ro(refText(ref)) + " 바꿉니다. " : "") + (n ? "가격 <b class=\\"font-semibold\\">" + n + "칸</b>을 바꿉니다. " : "") +
        (cfg.storeCount ? "이 리스트를 선택한 점포 " + cfg.storeCount + "곳에 바로 적용됩니다." : "이 리스트를 선택한 점포가 없어 점포에는 아직 적용되지 않습니다.");
    },
  });
  strip();
  if (cfg.promo) $("[data-strip-ref]").textContent = refText(grid.ref());
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-save-yes]")) return;
    const n = grid.count(), stamp = cfg.today + " 10:00 · 정하윤";
    grid.commit(stamp);
    $("[data-strip-mod]").textContent = cfg.today;
    if (cfg.promo) $("[data-strip-ref]").textContent = refText(grid.ref());
    toast(n ? "가격 " + n + "칸을 저장했습니다. 가격 변경 이력에 남았습니다." : "기준가격을 저장했습니다.");
  });

  // 기간(프로모션, 종료 전)
  const fromIn = $("[data-from] input"), toIn = $("[data-to] input");
  if (fromIn && toIn) {
    const err = $('[data-err="period"]');
    const days = () => {
      const a = new Date(fromIn.value), b = new Date(toIn.value), n = Math.round((b - a) / 864e5) + 1;
      $("[data-days]").textContent = isNaN(n) || n < 1 ? "" : n + "일 동안";
    };
    days();
    ["input", "change"].forEach((t) => document.addEventListener(t, (e) => { if (e.target === fromIn || e.target === toIn) { err.hidden = true; days(); } }));
    document.addEventListener("click", (e) => {
      if (!e.target.closest("[data-period-save]")) return;
      const f = fromIn.value.trim(), t = toIn.value.trim();
      const fail = (msg, el) => { err.textContent = msg; err.hidden = false; el.focus(); };
      if (!f || !t) return fail("시작일과 종료일을 모두 입력해 주세요.", f ? toIn : fromIn);
      if (t < f) return fail("종료일은 시작일 이후로 선택해 주세요.", toIn);
      const s = cfg.today < f ? "대기" : cfg.today > t ? "종료" : "진행 중";
      $("[data-status]").innerHTML = cfg.status[s];
      $("[data-period-text]").textContent = f + " ~ " + t;
      $("[data-strip-period]").textContent = f.slice(5) + " ~ " + t.slice(5);
      toast("기간을 저장했습니다. 지금 상태: " + s);
    });
  }

  // 견본 상태
  if (!cfg.ro && cfg.state === "edited") grid.codes().slice(0, 2).forEach((c) => { const v = grid.base(c); grid.set(c, "base", (v.base == null ? v.std : v.base) + 100); });
  if (!cfg.ro && cfg.state === "bulk") grid.bulk(grid.codes().slice(0, 3), "base", "pct", 10);
  if (cfg.state === "delete" || cfg.state === "inuse") document.getElementById(cfg.deleteId).showModal();
});
</script>`;

  const body = ui.detailBody(
    `<div class="flex flex-col gap-[24px]">${head}${ended ? noticeBand("info", "기간이 끝나 어느 점포에도 적용되지 않습니다. 기간이 끝난 프로모션은 가격을 고칠 수 없습니다.") : ""}${strip}${periodBox}${grid}</div>` +
      saveDialog +
      deleteDialog +
      gridScript(A) +
      PAGE_SCRIPT,
  );
  const stateTitle = { edited: " · 고침", bulk: " · 일괄 적용", delete: " · 삭제 확인", inuse: " · 삭제 불가(쓰는 점포)" }[state] ?? "";
  return { title: `가격 리스트 상세 · ${name}${stateTitle}`, html: ui.erpFrame({ header: erpHeader(A, R), title: "가격 정보 관리", body }) };
};

export default (ctx) => render(ctx);
