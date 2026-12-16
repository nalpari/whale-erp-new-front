import assert from "node:assert/strict";
import { test } from "node:test";
import { BADGE_PALETTE, isLightColor, paletteStep } from "./badge-colors.ts";

test("색판은 256칸이고 기본 뱃지 다섯 색이 모두 들어 있다", () => {
  assert.equal(BADGE_PALETTE.length, 256);
  assert.ok(BADGE_PALETTE.every((c) => /^#[0-9a-f]{6}$/.test(c)));
  for (const c of ["#00875f", "#d78700", "#af5fd7", "#d70000", "#0087d7"]) assert.ok(BADGE_PALETTE.includes(c), c);
  assert.deepEqual([BADGE_PALETTE[16], BADGE_PALETTE[231], BADGE_PALETTE[232], BADGE_PALETTE[255]], ["#000000", "#ffffff", "#080808", "#eeeeee"]);
});

test("밝은 색만 흰 글자 안내를 띄운다", () => {
  assert.equal(isLightColor("#ffff00"), true);
  assert.equal(isLightColor("#d70000"), false);
});

test("화살표는 가로 1칸 · 세로 16칸, 판 밖으로는 가지 않는다", () => {
  assert.equal(paletteStep(0, "ArrowDown"), 16);
  assert.equal(paletteStep(0, "ArrowLeft"), null);
  assert.equal(paletteStep(255, "ArrowRight"), null);
  assert.equal(paletteStep(5, "Enter"), null);
});
