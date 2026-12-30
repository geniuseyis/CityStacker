import { Canvas, PaintStyle, Picture, Skia, type SkCanvas } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { BLOCK, nextRandom, type Weather } from '@/engine';
import type { MissionKind } from '@/state/missions';
import { mix } from './color';
import { R, linear, paint, record } from './draw';
import { LITS, drawFloor } from './floors';
import type { SkyTheme } from './themes';

// Görev satırlarının küçük resimleri. Her biri görevi oyunun kendi parçalarıyla
// anlatır: hizalı iki kat, esen rüzgârda sallanan kat, saydam hayalet kule...

const S = 44; // çizim birimi, resim istenen boya ölçeklenir
const GROUND = 38;

type Look = { theme: SkyTheme; skin: string };
type Subject = MissionKind | 'tower'; // tower: Günün Kulesi satırı

function drawMission(c: SkCanvas, kind: Subject, { theme, skin }: Look, weather: Weather) {
  const sky = paint();
  sky.setShader(linear(0, 0, 0, GROUND, theme.skyLow));
  c.drawRect(R(0, 0, S, S), sky);

  const floor = (x: number, y: number, size: number, style: number, base = false) => {
    c.save();
    c.translate(x, y);
    c.scale(size / BLOCK, size / BLOCK);
    drawFloor(c, theme, skin, style, LITS[style % LITS.length], base);
    c.restore();
  };
  // yerden yükselen kule
  const tower = (x: number, size: number, n: number, style = 0) => {
    for (let i = 0; i < n; i++) floor(x, GROUND - (i + 1) * size, size, style + i, i === 0);
  };
  const road = () => {
    c.drawRect(R(0, GROUND, S, S - GROUND), paint(theme.ground));
    c.drawRect(R(0, GROUND, S, 0.8), paint(theme.groundEdge, 0.8));
  };
  const line = (color: string, width: number, alpha = 1) => {
    const p = paint(color, alpha);
    p.setStyle(PaintStyle.Stroke);
    p.setStrokeWidth(width);
    return p;
  };
  const wind = (rows: [number, number, number][]) => {
    for (const [x, y, len] of rows) c.drawLine(x, y, x + len, y, line('#FFFFFF', 1.4, 0.85));
  };

  switch (kind) {
    case 'tower':
      if (weather === 'clear' && theme.sun) c.drawCircle(34, 11, 4.5, paint(theme.sun));
      if (weather === 'storm') c.drawRect(R(0, 0, S, S), paint('#0E161D', 0.45));
      road();
      tower(16, 10, 3);
      if (weather === 'windy') {
        wind([
          [3, 11, 10],
          [30, 16, 11],
          [2, 22, 8],
        ]);
      }
      if (weather === 'storm') {
        for (let i = 0; i < 9; i++) {
          const x = 3 + i * 5;
          const y = 3 + ((i * 13) % 26);
          c.drawLine(x, y, x - 2, y + 7, line('#DCE6FF', 1, 0.8));
        }
      }
      if (weather === 'fog') {
        const haze = paint();
        const white = mix(theme.skyLow[1], '#FFFFFF', 0.6);
        haze.setShader(linear(0, 10, 0, GROUND, [white + '00', white + 'D0']));
        c.drawRect(R(0, 10, S, GROUND - 10), haze);
      }
      break;
    case 'perfectStreak':
      // birbirine tam oturan iki kat ve oyunun mükemmel halkası
      floor(10, 0, 22, 2);
      floor(10, 22, 22, 1);
      c.drawCircle(21, 22, 15, line('#FFFFFF', 1.8, 0.95));
      break;
    case 'floorsRun':
      road();
      for (let i = 0; i < 6; i++) floor(17, GROUND - (i + 1) * 9, 9, i, i === 0);
      break;
    case 'perfects': {
      // nişan yardımının yeşil çerçevesi
      const aim = line('#1F9D45', 1.6);
      aim.setPathEffect(Skia.PathEffect.MakeDash([4, 3], 0));
      c.drawRRect(Skia.RRectXY(R(3, 3, 38, 38), 8, 8), paint('#FFFFFF', 0.55));
      c.drawRRect(Skia.RRectXY(R(7, 7, 30, 30), 2, 2), aim);
      floor(11, 12, 21, 1);
      break;
    }
    case 'games':
      road();
      tower(4, 10, 1, 0);
      tower(17, 10, 2, 1);
      tower(30, 10, 3, 2);
      break;
    case 'scoreRun': {
      floor(10, 17, 23, 2);
      const rng = { rng: 11 };
      const cols = [...theme.blocks.map((b) => b.face), '#FFFFFF', theme.crane];
      for (let i = 0; i < 9; i++) {
        c.save();
        c.translate(5 + nextRandom(rng) * 34, 3 + nextRandom(rng) * 12);
        c.rotate(nextRandom(rng) * 90, 0, 0);
        c.drawRect(R(-1.6, -0.9, 3.2, 1.8), paint(cols[i % cols.length]));
        c.restore();
      }
      break;
    }
    case 'dailyPlay':
      drawMission(c, 'tower', { theme, skin }, weather);
      break;
    case 'weatherFloors':
      // ipin ucunda savrulan kat
      wind([
        [2, 14, 9],
        [1, 24, 11],
        [4, 34, 8],
      ]);
      c.save();
      c.rotate(-14, 21, 0);
      c.drawLine(23, -4, 23, 9, line(theme.cable, 1));
      c.drawLine(23, 9, 16, 14, line(theme.cable, 1));
      c.drawLine(23, 9, 30, 14, line(theme.cable, 1));
      floor(13, 14, 20, 1);
      c.restore();
      break;
    case 'ghostBeat': {
      road();
      tower(7, 12, 2, 1);
      const ghost = Skia.Paint();
      ghost.setAlphaf(0.45);
      c.saveLayer(ghost);
      tower(25, 12, 3, 0);
      c.restore();
      const top = line('#FFFFFF', 1, 0.9);
      top.setPathEffect(Skia.PathEffect.MakeDash([3, 2.5], 0));
      c.drawLine(0, GROUND - 36, S, GROUND - 36, top);
      break;
    }
  }
}

export const MissionArt = memo(function MissionArt({
  kind,
  theme,
  skin,
  weather,
  size = S,
}: Look & { kind: Subject; weather: Weather; size?: number }) {
  const pic = useMemo(
    () =>
      record(size, size, (c) => {
        c.scale(size / S, size / S);
        drawMission(c, kind, { theme, skin }, weather);
      }),
    [kind, theme, skin, weather, size]
  );
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Picture picture={pic} />
    </Canvas>
  );
});
