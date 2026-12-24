import assert from "node:assert/strict";
import { test } from "node:test";
import { copyBandText } from "./copy-model.ts";

const skip = (productListName: string, listRole: "DEFAULT" | "PERIOD") => ({ productListName, listRole, startDate: null, endDate: null });

test("모두 적용 - 제목만", () => {
  assert.deepEqual(copyBandText([{ storeId: 1, storeName: "연남점", result: "ALL", skipped: [] }, { storeId: 2, storeName: "청담점", result: "ALL", skipped: [] }]), { title: "2개 점포에 복사했습니다.", lines: [] });
});

test("일부 적용 - 점포마다 한 줄, 기간 · 기본 문구", () => {
  const r = copyBandText([
    { storeId: 1, storeName: "모리커피 연남점", result: "ALL", skipped: [] },
    { storeId: 2, storeName: "모리커피 청담점", result: "PARTIAL", skipped: [skip("기본 메뉴", "PERIOD")] },
    { storeId: 3, storeName: "모리커피 서초점", result: "PARTIAL", skipped: [skip("여름 메뉴", "DEFAULT"), skip("기본 메뉴", "PERIOD")] },
  ]);
  assert.equal(r.title, "3개 점포에 복사했습니다. 2개 점포는 일부만 적용되었습니다.");
  assert.deepEqual(r.lines, [
    "모리커피 연남점 — 모두 적용",
    "모리커피 청담점 — 일부 적용: 기간 상품 리스트 「기본 메뉴」는 모리커피 청담점에 매핑되지 않아 적용하지 못했습니다.",
    "모리커피 서초점 — 일부 적용: 기본 상품 리스트 「여름 메뉴」는 모리커피 서초점에 매핑되지 않아 표준 상품 리스트로 적용했습니다. 기간 상품 리스트 「기본 메뉴」는 모리커피 서초점에 매핑되지 않아 적용하지 못했습니다.",
  ]);
});

test("같은 리스트의 기간이 여럿이어도 문장은 한 번", () => {
  const r = copyBandText([{ storeId: 1, storeName: "판교점", result: "PARTIAL", skipped: [skip("여름 메뉴", "PERIOD"), skip("여름 메뉴", "PERIOD")] }]);
  assert.deepEqual(r.lines, ["판교점 — 일부 적용: 기간 상품 리스트 「여름 메뉴」는 판교점에 매핑되지 않아 적용하지 못했습니다."]);
});
