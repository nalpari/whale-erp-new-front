// 상품 정보 관리 · 카테고리 미배정만. 카테고리 정보 관리의 미배정 띠 「외 N개 모두 보기」가 이 목록으로 온다(목업 products-easy.html?state=unassigned).
import { render } from "./products.mjs";

export default (ctx) => render(ctx, { sample: "unassigned" });
