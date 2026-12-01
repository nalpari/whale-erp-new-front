// 점포 상품 관리 · 서초점(단위 상품 방식). 점포 적용은 표준 카테고리 · 표준가격, 비활성 · 분류 미사용 상품이 안 보이는 견본.
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "unit" });
