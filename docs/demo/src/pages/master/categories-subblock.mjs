// 카테고리 정보 관리 · 상품이 배정된 1단계 「베이커리」에 2단계를 더하려 해 알림창이 열린 상태 — [상품 모두 빼고 2단계 추가]로 이어 간다. 목업 categories-easy.html(std: subblock).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std", sel: "c2", open: "subblock" });
