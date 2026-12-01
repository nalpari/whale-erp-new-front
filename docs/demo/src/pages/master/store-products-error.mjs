// 점포 상품 관리 · 기간 오류. 기간이 겹치거나 종료일이 시작일보다 앞선 줄을 칠하고 아래 빨간 띠로 알린다. 저장하지 않은 변경이 있다.
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "error" });
