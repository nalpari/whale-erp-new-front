// 가격 리스트 상세 · 일괄 적용 견본(앞 세 상품을 골라 표준가 10% 할인을 적용한 채 일괄 적용 줄을 열어 둠).
import { render } from "./prices-detail.mjs";

export default (ctx) => render(ctx, { state: "bulk" });
