// 가격 정보 관리 · 프로모션 가격 리스트 탭. 목록 틀은 prices.mjs 와 같다(상태 · 기간 열, 상태 필터).
import { render } from "./prices.mjs";

export default (ctx) => render(ctx, { tab: "promotion" });
