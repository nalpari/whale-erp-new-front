// 상품 리스트 상세 · 여름 메뉴를 미배정만 보기로 연 것. 카테고리 화면의 「모두 보기」가 여기로 온다(목업 product-lists-detail.html?only=none)
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { sample: "none" });
