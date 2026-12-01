// 상품 등록 · 입력 오류 — 필수 칸을 다 채우지 않고 [저장]을 누른 견본(목업 products-new-easy.html 의 저장 검사).
// 2단계를 안 고른 카테고리 · 빈 표준가격 · 빈 설명 · 이름 없는 옵션 묶음 바로 아래에 빨간 문구만 보이고 알럿 · 띠는 띄우지 않는다.
import { render } from "./products-new.mjs";

export default (ctx) => {
  const page = render(ctx, { errors: true });
  return { ...page, title: "상품 등록 · 입력 오류" };
};
