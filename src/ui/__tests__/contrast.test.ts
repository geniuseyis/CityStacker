import { describe, expect, it } from 'vitest';
import { color } from '../tokens';

type RGB = [number, number, number];

function parse(c: string): { rgb: RGB; a: number } {
  if (c.startsWith('#')) {
    return { rgb: [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB, a: 1 };
  }
  const n = c.match(/[\d.]+/g)!.map(Number);
  return { rgb: [n[0], n[1], n[2]], a: n[3] ?? 1 };
}

const over = (fg: string, bg: RGB): RGB => {
  const { rgb, a } = parse(fg);
  return rgb.map((v, i) => v * a + bg[i] * (1 - a)) as RGB;
};

const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// kucuk yazida WCAG AA ve Apple'in onerdigi alt sinir: 4.5
describe('yazi kontrasti', () => {
  const card = over(color.surface, parse(color.bgRaised).rgb);
  const strong = over(color.surfaceStrong, parse(color.bgRaised).rgb);

  it.each(['text', 'textMuted', 'textFaint'] as const)('%s kart ustunde okunur', (k) => {
    for (const bg of [parse(color.bg).rgb, card, strong]) {
      expect(contrast(over(color[k], bg), bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('vurgu renginin ustundeki koyu yazi okunur', () => {
    const ink = parse(color.accentInk).rgb;
    for (const c of [color.accent, color.gold, color.mint]) {
      expect(contrast(ink, parse(c).rgb)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
