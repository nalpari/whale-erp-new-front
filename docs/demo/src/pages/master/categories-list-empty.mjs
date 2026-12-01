// 카테고리 정보 관리 · 카테고리 리스트가 하나도 없는 상태. 목업 categories-easy.html(list: nolist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", empty: true });
