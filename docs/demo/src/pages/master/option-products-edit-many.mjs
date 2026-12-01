// 옵션 상품 관리 · 쓰는 단위 상품이 많은 수정 팝업 견본(샷 추가 — 24개). 표는 5줄 높이 안에서만 스크롤하고, 10개를 넘어 위에 찾기 칸이 있다(2026-11-30 사용자 지정)
import { render } from "./option-products.mjs";

export default (ctx) => render(ctx, { sample: "many", open: "OP000001" });
