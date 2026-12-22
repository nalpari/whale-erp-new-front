// 가격 리스트 상세 · 역세권가의 [삭제]를 눌러 「쓰는 점포」 팝업이 열린 상태 - 기본 줄로 선택한 을지로점 · 연남점이 있어 확인창 대신 이 팝업으로 막는다(폐점한 해운대점은 제외, 2026-12-22 사용자 지정). 목업 prices-detail.html?state=delete(역세권가)
import { render } from "./prices-detail.mjs";

export default (ctx) => render(ctx, { state: "inuse" });
