// 상품 리스트 상세 · 가을 메뉴(준비) — 카테고리 리스트 · 가격 리스트 · 적용 점포가 없어 [삭제]를 누를 수 있고, 카테고리 리스트 상자 머리에 [카테고리 리스트 등록]이 선다. 목업 product-lists-detail.html?state=nocat
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { sample: "nocat" });
