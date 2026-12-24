// 가격 리스트 상세 · 삭제 확인창을 연 견본 - 쓰는 점포가 없는 상권 일반가(쓰는 점포가 있으면 확인창 대신 「쓰는 점포」 팝업, prices-detail-inuse.mjs). 목업 prices-detail.html?id=sangkwon&state=delete
import { render } from "./prices-detail.mjs";

export default (ctx) => render(ctx, { id: "sangkwon", state: "delete" });
