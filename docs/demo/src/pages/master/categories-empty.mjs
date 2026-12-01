// 카테고리 정보 관리 · 표준 카테고리에 분류가 하나도 없는 상태. 목업 categories-easy.html(std: empty).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "std", empty: true });
