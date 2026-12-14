// 카테고리 정보 관리 · 카테고리 리스트 복사 확인창이 열린 상태 — 새 리스트명(기본 「여름 카테고리 복사본」) · 붙일 상품 리스트(카테고리 리스트가 아직 없는 것만)를 정한다(2026-12-10 회의). 목업 categories.html(list: copylist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", open: "copy-list" });
