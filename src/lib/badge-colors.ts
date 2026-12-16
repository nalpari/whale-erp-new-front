// 상품 뱃지 색판 - 기본 16색 · 6단계 색 큐브 216색 · 회색 24단계(xterm 256색과 같은 값). 16칸 × 16줄로 놓는다.
// api(whale-erp-api product-badges/badge-colors.ts)와 같은 값이고, 이 밖의 색은 api 가 400 이다. 같은 값이 겹치는 칸이 있다(검정 · 흰색 등).
const STEPS = [0, 95, 135, 175, 215, 255];
const hex = (n: number) => n.toString(16).padStart(2, "0");
const BASE = ["#000000", "#800000", "#008000", "#808000", "#000080", "#800080", "#008080", "#c0c0c0", "#808080", "#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff"];

export const PALETTE_COLUMNS = 16;
export const BADGE_PALETTE: readonly string[] = [
  ...BASE,
  ...STEPS.flatMap((r) => STEPS.flatMap((g) => STEPS.map((b) => `#${hex(r)}${hex(g)}${hex(b)}`))),
  ...Array.from({ length: 24 }, (_, i) => `#${hex(8 + i * 10).repeat(3)}`),
];

/** 흰 글자가 흐려 보이는 밝은 색인가 - 상대 밝기 0.75 초과 */
export function isLightColor(color: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.75;
}

const KEY_STEP: Partial<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: PALETTE_COLUMNS, ArrowUp: -PALETTE_COLUMNS };

/** 화살표로 옮겨 갈 칸(가로 1칸 · 세로 16칸). 화살표가 아니거나 판 밖이면 null */
export function paletteStep(index: number, key: string): number | null {
  const step = KEY_STEP[key];
  const next = step === undefined ? -1 : index + step;
  return next >= 0 && next < BADGE_PALETTE.length ? next : null;
}
