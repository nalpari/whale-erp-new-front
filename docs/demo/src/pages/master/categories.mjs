// 카테고리 정보 관리 · 표준 카테고리 탭 기본(1단계 「커피」를 고른 상태 — 2단계가 있어 배정 상품 칸이 숨는다). 목업 categories-easy.html(std: base).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std" });
