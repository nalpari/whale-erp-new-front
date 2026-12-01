// 가격 리스트 등록 · 필수 누락(모두 비우고 [등록]을 누른 모양 — 칸 바로 아래 빨간 문구).
import { render } from "./prices-new.mjs";

export default (ctx) => render(ctx, { state: "miss" });
