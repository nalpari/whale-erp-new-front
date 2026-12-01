// 가격 정보 관리 · 가격 변경 이력 탭(PL-37 — 이력은 지우지 않는다). 목록 틀은 prices.mjs 와 같다.
import { render } from "./prices.mjs";

export default (ctx) => render(ctx, { tab: "history" });
