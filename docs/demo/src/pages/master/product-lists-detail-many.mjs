// 상품 리스트 상세 · 통합 메뉴 — 담은 상품 64개로 보는 영역 고정 · 쪽 이동 · 담은 상품 찾기를 보는 견본(2026-12-22 사용자 지정). 목업 product-lists-detail.html?state=many
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { sample: "many" });
