// 점포 상품 관리 · 상품 많음(을지로점 30개). 상품 표는 600px 안에서만 세로로 민다(열 이름 줄 고정).
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "many" });
