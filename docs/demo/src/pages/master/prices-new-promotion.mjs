// 가격 리스트 등록 · 프로모션(유형 프로모션 — 오른쪽 위 기간 칸이 보인다). 목록의 프로모션 탭 [등록]이 여기로 온다.
import { render } from "./prices-new.mjs";

export default (ctx) => render(ctx, { state: "promo" });
