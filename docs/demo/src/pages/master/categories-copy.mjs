// 카테고리 정보 관리 · 표준 카테고리 복사 팝업이 열린 상태 — 새 리스트명(기본 「표준 카테고리 복사본」) · 복사할 카테고리(체크 트리, 처음엔 모두 체크) · 붙일 상품 리스트를 정한다(2026-12-30 api 요청).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std", open: "copy-list" });
