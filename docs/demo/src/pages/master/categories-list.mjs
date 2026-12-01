// 카테고리 정보 관리 · 카테고리 리스트 탭 기본(「여름 카테고리」의 1단계 「아이스 커피」를 고른 상태). 목업 categories-easy.html(list: base).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list" });
