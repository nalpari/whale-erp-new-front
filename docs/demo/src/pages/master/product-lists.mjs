// 상품 정보 관리 · 상품 리스트 목록. 목업 docs/mockup/master/products.html(UI 보완안)의 「상품 리스트」 탭을 BP 마스터로 본 것(2차, 앱 화면 없음).
// 상품 리스트는 점포가 쓰는 상품의 묶음이다. 카테고리 리스트 · 가격 리스트 · 적용 점포는 리스트 상세에서 잇는다.
// 「표준 상품 리스트」(2026-12-09 기초정보 회의 7번)는 이 목록에 두지 않는다 — 단위 상품을 등록하면 자동으로 담기고 사람이 고칠 것이 없어서다(2026-12-09 사용자 지정).
// 프로모션 가격 등록의 상품 리스트 선택지와 점포 상품 관리의 기본 · 기간 상품 리스트 선택지 맨 위에만 보인다(2026-12-11 사용자 결정 - 상품 방식을 없앴다).
// [상품 리스트 등록]은 이름만 받는 확인창 — 비활성으로 만들고 상세로 보낸다(상품을 넣은 뒤 상세에서 활성으로 바꾼다).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { req } from "../../biz-form.mjs";
import { erpHeader } from "../../site.mjs";
import { PRODUCTS, PRODUCT_LISTS, activeBadge, hint, href, nil, productListHref, productTabs, tag } from "../../master-parts.mjs";

export default ({ A, R }) => {
  const filter = ui.filterPanel(A, [
    ui.filterSection("리스트명", ui.searchField(A, { placeholder: "리스트명으로 찾기", label: "리스트명" }), { tight: true }),
    ui.filterSection("상태", ["활성", "비활성"].map((s) => ui.checkbox(A, s, true)).join(""), { last: true }),
  ]);

  const cols = [
    { header: "순번", width: "w-[60px]" },
    { header: "리스트명", align: "left" },
    { header: "상태", width: "w-[90px]" },
    { header: "상품 수", width: "w-[90px]" },
    { header: "카테고리 리스트", width: "w-[180px]" },
    { header: "가격 리스트", width: "w-[180px]" },
    { header: "적용 점포 수", width: "w-[110px]" },
    { header: "최종수정", width: "w-[200px]" },
  ];
  const rows = [...PRODUCT_LISTS.map(([key, name, on, count, catList, priceList, stores, mod], i) => [
    PRODUCT_LISTS.length - i,
    ui.link(name, productListHref(R, key)),
    activeBadge(on),
    count,
    catList || nil,
    priceList || nil,
    stores,
    mod,
  ])];
  const table = ui.fillTable(cols, rows, "조건에 맞는 상품 리스트가 없습니다.");

  const newId = x.dialogId();
  const dialog = x.dialog(
    newId,
    "상품 리스트 등록",
    `<div class="flex flex-col gap-[18px]">${ui.field(req("리스트명"), ui.textField({ placeholder: "예: 겨울 메뉴", maxlength: 50 }))}<div class="flex flex-col gap-[8px]"><span class="text-[14px] font-medium text-erp-label">상태</span><span>${activeBadge(false)}</span>${hint("비활성으로 만들어집니다. 상품을 넣은 뒤 상세에서 활성으로 바꿔 주세요.")}</div></div>`,
    ui.button("취소", { variant: "off", "data-close": true }) + ui.button("등록", { href: href(R, "product-lists-detail-nocat.html") }),
  );

  return {
    title: "상품 정보 관리 · 상품 리스트",
    html: ui.erpFrame({
      header: erpHeader(A, R),
      title: "상품 정보 관리",
      // 이 탭의 등록은 상품 리스트 등록(확인창) — 제목 줄 오른쪽
      titleRight: x.dialogTrigger("상품 리스트 등록", newId),
      body:
        ui.listBody(
          filter,
          productTabs(R, "lists") +
            ui.listToolbar(rows.length) +
            `<div class="flex flex-1 flex-col">${table}</div>` +
            `<div class="pt-[14px]">${ui.pagination(A, 1, 1)}</div>`,
        ) + dialog,
    }),
  };
};
