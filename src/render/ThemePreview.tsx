import { Canvas, Picture, type SkCanvas } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { BLOCK, nextRandom } from '@/engine';
import { alpha } from './color';
import { R, linear, paint, radial, record } from './draw';
import { LITS, drawFloor } from './floors';
import type { SkyTheme } from './themes';

// Ayarlar, rekorlar ve Pro için küçük sahne: gökyüzü, şehir ve kule.

type Props = {
  theme: SkyTheme;
  width: number;
  height: number;
  floors?: number; // 0: yalnızca gökyüzü ve şehir
  towerAt?: number;
  skin?: string;
};

function skyline(
  c: SkCanvas,
  width: number,
  base: number,
  seed: number,
  minH: number,
  maxH: number,
  color: string,
  window?: string
) {
  const rng = { rng: seed };
  const r = () => nextRandom(rng);
  const p = paint(color);
  // pencereler ayrı sayıdan gelir, silüet pencereli ve penceresiz aynı kalır
  const wr = { rng: seed + 1 };
  const win = window ? paint(window) : null;
  let x = -4;
  while (x < width + 4) {
    const w = 8 + r() * 16;
    const h = minH + r() * (maxH - minH);
    c.drawRect(R(x, base - h, w + 0.5, h + 2), p);
    if (win) {
      for (let y = base - h + 5; y < base - 5; y += 6) {
        for (let wx = x + 3; wx < x + w - 4; wx += 5) {
          if (nextRandom(wr) > 0.22) continue;
          win.setAlphaf(0.3 + nextRandom(wr) * 0.45);
          c.drawRect(R(wx, y, 2, 2.6), win);
        }
      }
    }
    x += w + (r() < 0.25 ? 2 : 0);
  }
}

type Backdrop = {
  ground?: number;
  sunAt?: number;
  windows?: boolean; // yakın silüette ışıklı pencereler
  near?: boolean; // false: yakın silüet çizilmez
};

// gökyüzü, güneş, iki sıra silüet ve zemin; kule çizilmez
export function drawBackdrop(
  c: SkCanvas,
  theme: SkyTheme,
  width: number,
  height: number,
  { ground = height * 0.88, sunAt = 0.74, windows = false, near = true }: Backdrop = {}
) {
  const sky = paint();
  sky.setShader(linear(0, 0, 0, ground, theme.skyLow));
  c.drawRect(R(0, 0, width, height), sky);
  if (theme.sun) {
    const sx = width * sunAt;
    const sy = ground - height * 0.3;
    const glow = paint();
    glow.setShader(radial(sx, sy, width * 0.45, [alpha(theme.sun, 0.55), alpha(theme.sun, 0)]));
    c.drawCircle(sx, sy, width * 0.45, glow);
    c.drawCircle(sx, sy, Math.min(width, height) * 0.07, paint(theme.sun));
  }
  skyline(c, width, ground, 21, height * 0.18, height * 0.45, alpha(theme.far, 0.7));
  if (near) {
    skyline(c, width, ground, 7, height * 0.08, height * 0.26, theme.near, windows ? theme.nearWindow : undefined);
  }
  c.drawRect(R(0, ground, width, height - ground), paint(theme.ground));
  c.drawRect(R(0, ground, width, 1.5), paint(theme.groundEdge, 0.8));
}

function drawPreview(c: SkCanvas, { theme, width, height, floors = 3, towerAt = 0.5, skin = 'classic' }: Props) {
  const ground = height * 0.88;
  drawBackdrop(c, theme, width, height, { ground, windows: floors === 0 });

  const s = Math.min(Math.min(width, height) * 0.26, (ground - height * 0.12) / (floors + 0.4));
  const k = s / BLOCK;
  const tx = width * towerAt - s / 2 - s * 0.06;
  for (let i = 0; i < floors; i++) {
    c.save();
    c.translate(tx, ground - (i + 1) * s);
    c.scale(k, k);
    drawFloor(c, theme, skin, i, LITS[i % LITS.length], i === 0 && floors > 2);
    c.restore();
  }
}

export const ThemePreview = memo(function ThemePreview(props: Props) {
  const { width, height, theme, floors, towerAt, skin } = props;
  const pic = useMemo(
    () => record(width, height, (c) => drawPreview(c, { theme, width, height, floors, towerAt, skin })),
    [theme, width, height, floors, towerAt, skin]
  );
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={pic} />
    </Canvas>
  );
});
