// 가격 리스트 상세 · 연말 단위 상품 할인(프로모션 · 대기, 표준 상품 리스트). 점포 상품 관리에서 표준 상품 리스트를 건 점포 줄의 프로모션 가격 리스트로 고른다(2026-12-10, 2026-12-11 사용자 결정).
import { render } from "./prices-detail.mjs";
export default (ctx) => render(ctx, { id: "unitend" });
