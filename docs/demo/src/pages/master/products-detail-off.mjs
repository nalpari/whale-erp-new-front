// 상품 상세 · 비활성으로 돌린 아메리카노(활성화한 적이 있어 [삭제]가 막힘). 목업 products-detail-easy.html?state=off
import { render } from "./products-detail.mjs";

export default (ctx) => render(ctx, { sample: "off" });
