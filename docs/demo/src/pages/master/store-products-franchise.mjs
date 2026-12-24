// 점포 상품 관리 · 가맹 마스터. 맡은 가맹 점포만 고르고, 상품 리스트 일정은 보기만 한다(판매 상태 · 품절 · 분류 사용만 바꾼다).
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "franchise" });
