// 카테고리 정보 관리 · 카테고리 리스트 삭제 확인창이 열린 상태(실제 삭제, PL-27) - 쓰는 점포가 없는 「시즌 한정 카테고리」로 연다(쓰는 점포가 있으면 「쓰는 점포」 팝업, categories-list-inuse.mjs). 목업 categories.html(list: dellist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", open: "del-list" });
