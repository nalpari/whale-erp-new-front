// 상품 리스트 상세 · 여름 메뉴에서 을지로점을 빼고 적용 점포 [저장]을 눌러 「적용 점포 빼기 불가」 팝업이 열린 상태 - 을지로점이 이 리스트로 판매 중이라 저장하지 않고 다시 체크한다(2026-12-24). 목업 product-lists-detail.html?state=remove
import { render } from "./product-lists-detail.mjs";

export default (ctx) => render(ctx, { open: "inuse-remove" });
