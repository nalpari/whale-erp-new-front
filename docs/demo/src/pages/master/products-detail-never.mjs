// 상품 상세 · 한 번도 활성화하지 않은 딸기라떼 PD000009 — [삭제]를 누를 수 있다(PL-14). 목업 products-detail-easy.html?state=never
import { render } from "./products-detail.mjs";

export default (ctx) => render(ctx, { sample: "never" });
