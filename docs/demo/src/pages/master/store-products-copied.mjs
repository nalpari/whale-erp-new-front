// 점포 상품 관리 · 다른 점포에 복사한 뒤. 일부만 적용된 점포가 있어 결과 띠를 다음 저장 · 복사까지 남긴다(여러 건 저장의 일부 실패 요약).
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "copied" });
