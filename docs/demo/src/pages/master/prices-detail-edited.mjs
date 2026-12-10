// 가격 리스트 상세 · 역세권가를 고친 견본(앞 두 상품 적용 가격 +100, 바뀐 칸 2).
import { render } from "./prices-detail.mjs";

export default (ctx) => render(ctx, { state: "edited" });
