// 카테고리 정보 관리 · 카테고리 리스트 삭제 확인창이 열린 상태(실제 삭제, PL-27). 목업 categories-easy.html(list: dellist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", open: "del-list" });
