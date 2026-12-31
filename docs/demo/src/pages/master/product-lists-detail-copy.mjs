// 상품 리스트 상세 · 여름 메뉴의 [복사]를 눌러 복사 창이 열린 상태 - 리스트명(기본 「여름 메뉴 복사본」) · 적용 점포도 함께 복사(처음엔 해제, 폐점 점포는 복사되지 않음)(2026-12-31 api 요청). 목업 product-lists-detail.html?state=copy
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { open: "copy" });
