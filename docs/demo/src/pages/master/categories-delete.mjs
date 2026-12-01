// 카테고리 정보 관리 · 표준 카테고리, 분류 삭제 확인창이 열린 상태(「라떼」 — 배정만 풀리고 상품은 남는다). 목업 categories-easy.html(std: delcat).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std", sel: "c1_0", open: "del-node" });
