// 점포 상품 관리 · 삭제된 상품 리스트(을지로점). 11-01 ~ 11-07 끝난 기간에 건 「가을 메뉴」가 그 뒤 삭제됐다 -
// 상품 · 카테고리 분류 탭 선택칸에 「가을 메뉴(삭제)」로 들어가고, 선택하면 그때의 상품 · 분류를 조회만 한다(노출 칸 「삭제됨」, 품절 · 판매 채널 · 분류 사용 막힘).
// 달력의 끝난 기간 막대 [상품 보기]도 열린다(2026-12-30 api). 목업 store-products.html(점포 상태: 삭제된 리스트).
import { render } from "./store-products.mjs";

export default (ctx) => render(ctx, { sample: "deleted" });
