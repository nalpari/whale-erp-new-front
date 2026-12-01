// 점포 상품 관리 · 기간 상품 리스트 많음(을지로점 7개). 표는 줄 5개 높이까지 두고 넘치면 표 안에서만 세로로 민다(열 이름 줄 고정).
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "periods" });
