// 카테고리 정보 관리 · 표준 카테고리, 2단계 「라떼」를 고른 상태 — 배정 상품 칸이 보인다. 목업 categories-easy.html(std: sub).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std", sel: "c1_0" });
