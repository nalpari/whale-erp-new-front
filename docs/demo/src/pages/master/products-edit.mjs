// 상품 수정 · 단일 상품(아메리카노 PD000001, 활성). 목업 products-new-easy.html?edit=act — 등록 화면과 같은 칸에 그 상품을 채운다.
// 취소 · 저장은 상품 상세(products-detail.html)로 돌아간다.
import { render } from "./products-new.mjs";

export default (ctx) => render(ctx, { mode: "edit", sample: "act" });
