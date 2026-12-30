// 다른 점포에 복사 결과 띠 글자(데모 copied 띠). node --test 가 직접 읽는다.

type Skipped = { productListName: string; listRole: "DEFAULT" | "PERIOD"; startDate: string | null; endDate: string | null };
type Result = { storeId: number; storeName: string; result: "ALL" | "PARTIAL"; skipped: Skipped[] };

const skippedText = (s: Skipped, store: string) =>
  s.listRole === "DEFAULT"
    ? `기본 상품 리스트 「${s.productListName}」는 ${store}에 매핑되지 않아 표준 상품 리스트로 적용했습니다.`
    : `기간 상품 리스트 「${s.productListName}」는 ${store}에 매핑되지 않아 적용하지 못했습니다.`;

/** 모두 적용이면 줄 없이 제목만(화면은 토스트로), 일부 적용이 있으면 점포마다 한 줄. 같은 리스트의 기간이 여럿이어도 문장은 한 번 */
export function copyBandText(results: Result[]): { title: string; lines: string[] } {
  const partial = results.filter((r) => r.result === "PARTIAL").length;
  const title = `${results.length}개 점포에 복사했습니다.${partial ? ` ${partial}개 점포는 일부만 적용되었습니다.` : ""}`;
  if (!partial) return { title, lines: [] };
  return { title, lines: results.map((r) => (r.result === "ALL" ? `${r.storeName} — 모두 적용` : `${r.storeName} — 일부 적용: ${[...new Set(r.skipped.map((s) => skippedText(s, r.storeName)))].join(" ")}`)) };
}
