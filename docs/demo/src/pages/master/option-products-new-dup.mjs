// 옵션 상품 관리 · 등록 팝업에 이미 있는 이름(샷 추가)을 친 견본 — 칸 아래에 알리고 [열기 ›]로 그 옵션의 수정 팝업을 연다
import { render } from "./option-products.mjs";

export default (ctx) => render(ctx, { open: "dup", addName: "샷 추가" });
