// 상품 리스트 상세 · 여름 메뉴의 [삭제]를 눌러 「쓰는 점포」 팝업이 열린 상태 - 쓰는 점포(을지로점 · 연남점 · 청담점)가 있어 확인창 대신 이 팝업으로 막는다(2026-12-22 사용자 지정). 목업 product-lists-detail.html?state=inuse
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { open: "inuse-del" });
