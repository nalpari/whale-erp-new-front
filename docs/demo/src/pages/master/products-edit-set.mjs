// 상품 수정 · 세트 상품(아메리카노 2잔 + 치즈케익 세트 PD000012). 목업 products-new-easy.html?edit=set —
// 세트 구성(아메리카노 2 · 치즈케익)과 연결 상품마다 가져온 옵션 묶음을 버튼 줄로 골라 고친다. 취소 · 저장은 세트 상품 상세로 돌아간다.
// 이 상품은 카테고리 미배정이라(master-parts) 카테고리 칸이 비어 있고, 저장하려면 골라야 한다.
import { render } from "./products-new.mjs";

export default (ctx) => render(ctx, { mode: "edit", sample: "set" });
