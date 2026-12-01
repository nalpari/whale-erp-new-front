// 카테고리 정보 관리 · 카테고리 리스트 등록 확인창이 열린 상태 — 상품 리스트는 찾기 칸으로 고른다(카테고리 리스트가 없는 것만, PL-25). 목업 categories-easy.html(list: newlist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", open: "new-list" });
