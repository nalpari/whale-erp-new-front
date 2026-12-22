// 카테고리 정보 관리 · 여름 카테고리의 [리스트 삭제]를 눌러 「쓰는 점포」 팝업이 열린 상태 - 연결된 상품 리스트 「여름 메뉴」를 쓰는 점포가 있어 확인창 대신 이 팝업으로 막는다(2026-12-22 사용자 지정). 목업 categories.html(list: inuselist).
import { render } from "../../master-categories-parts.mjs";

export default (ctx) => render(ctx, { tab: "list", open: "inuse-del" });
