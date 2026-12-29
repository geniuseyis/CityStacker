import {
  Canvas,
  ClipOp,
  Group,
  PaintStyle,
  Picture,
  Skia,
  vec,
  type SkCanvas,
  type SkPicture,
} from '@shopify/react-native-skia';
import { memo, useEffect, useMemo } from 'react';
import {
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BLOCK } from '@/engine';
import { R, linear, paint, poly, radial, record } from './draw';
import { DEPTH, TOP, drawFloor } from './floors';
import { drawBackdrop } from './ThemePreview';
import { THEMES, type SkyTheme } from './themes';

// Mağaza ekranının çizimleri. Katlar oyundakiyle aynı fonksiyondan gelir,
// yani burada görünen stil oyunda da aynen görünür.

const LITS = [0b101101, 0b011110, 0b110011, 0b100111];

const floorPic = (theme: SkyTheme, skin: string, style: number, base = false) =>
  record(
    BLOCK + DEPTH + 4,
    BLOCK + TOP + 4,
    (c) => drawFloor(c, theme, skin, style, LITS[style % LITS.length], base),
    -2,
    -TOP - 2
  );

/* --------------------------- önizleme sahnesi --------------------------- */

const FLOORS = 3;
const BEAM_Y = 13;
const BEAM_H = 11;
const TROLLEY_Y = BEAM_Y + BEAM_H + 6; // ipin asıldığı nokta
const ROPE = 24;

type SceneProps = {
  theme: SkyTheme;
  skin: string;
  crane: { color: string | null; dark: string | null };
  width: number;
  height: number;
  calm: boolean;
};

// Kule solda, vincin taşıdığı kat sağda. Stil değişince kule alttan üste yeniden
// dizilir, vinç değişince asılı kat bir kez sallanıp durur.
export const StyleScene = memo(function StyleScene({ theme, skin, crane, width, height, calm }: SceneProps) {
  const ground = height - 24;
  const size = (ground - 42) / FLOORS;
  const k = size / BLOCK;
  const towerX = width * 0.34 - size / 2;
  const hookX = width * 0.68;
  const main = crane.color ?? theme.crane;
  const dark = crane.dark ?? theme.craneDark;

  const back = useMemo(
    () =>
      record(width, height, (c) => {
        drawBackdrop(c, theme, width, height, ground, 0.9, true);
        // kulenin yere düşen yumuşak gölgesi
        const shade = paint();
        const cx = towerX + size / 2 + 4;
        shade.setShader(radial(cx, 0, size, ['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']));
        c.save();
        c.translate(0, ground + 2);
        c.scale(1, 0.14);
        c.drawCircle(cx, 0, size, shade);
        c.restore();
      }),
    [theme, width, height, ground, towerX, size]
  );

  const floors = useMemo(
    () => Array.from({ length: FLOORS }, (_, i) => floorPic(theme, skin, i, i === 0)),
    [theme, skin]
  );

  const beam = useMemo(
    () =>
      record(width, height, (c) => {
        const st = paint(main);
        st.setStyle(PaintStyle.Stroke);
        st.setStrokeWidth(2.2);
        c.drawLine(0, BEAM_Y, width, BEAM_Y, st);
        c.drawLine(0, BEAM_Y + BEAM_H, width, BEAM_Y + BEAM_H, st);
        st.setStrokeWidth(1.2);
        for (let x = 0; x < width; x += 12) {
          c.drawLine(x, BEAM_Y + BEAM_H, x + 6, BEAM_Y, st);
          c.drawLine(x + 6, BEAM_Y, x + 12, BEAM_Y + BEAM_H, st);
        }
        c.drawRRect(Skia.RRectXY(R(hookX - 12, BEAM_Y + BEAM_H - 2, 24, 9), 2.5, 2.5), paint(dark));
      }),
    [width, height, hookX, main, dark]
  );

  const load = useMemo(
    () =>
      record(width, height, (c) => {
        const hook = TROLLEY_Y + ROPE;
        const top = hook + 13;
        const st = paint(theme.cable);
        st.setStyle(PaintStyle.Stroke);
        st.setStrokeWidth(1.3);
        c.drawLine(hookX, TROLLEY_Y, hookX, hook, st);
        c.drawLine(hookX, hook + 4, hookX - size / 2 + 6, top, st);
        c.drawLine(hookX, hook + 4, hookX + size / 2 - 6, top, st);
        c.drawRRect(Skia.RRectXY(R(hookX - 5, hook - 3, 10, 8), 2, 2), paint(main));
        c.translate(hookX - size / 2, top);
        c.scale(k, k);
        c.drawPicture(floorPic(theme, skin, 3));
      }),
    [theme, skin, main, width, height, hookX, size, k]
  );

  const swing = useSharedValue(0);
  useEffect(() => {
    swing.value = calm
      ? 0
      : withSequence(withTiming(0.12, { duration: 170 }), withSpring(0, { mass: 1, damping: 2.6, stiffness: 28 }));
  }, [load, calm, swing]);
  const hang = useDerivedValue(() => [{ rotate: swing.value }]);

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={back} />
      {floors.map((pic, i) => (
        <Floor key={i} picture={pic} x={towerX} y={ground - (i + 1) * size} k={k} order={i} calm={calm} />
      ))}
      <Picture picture={beam} />
      <Group origin={vec(hookX, TROLLEY_Y)} transform={hang}>
        <Picture picture={load} />
      </Group>
    </Canvas>
  );
});

function Floor({
  picture,
  x,
  y,
  k,
  order,
  calm,
}: {
  picture: SkPicture;
  x: number;
  y: number;
  k: number;
  order: number;
  calm: boolean;
}) {
  const p = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = withDelay(order * 70, withSpring(1, { mass: 1, damping: 17, stiffness: 260 }));
  }, [picture, calm, order, p]);
  const transform = useDerivedValue(() => [{ translateX: x }, { translateY: y - (1 - p.value) * 20 }, { scale: k }]);
  const opacity = useDerivedValue(() => Math.min(1, p.value * 2.5));
  return (
    <Group transform={transform} opacity={opacity}>
      <Picture picture={picture} />
    </Group>
  );
}

/* ------------------------------ küçük resimler ------------------------------ */

function Still({ picture, width, height }: { picture: SkPicture; width: number; height: number }) {
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

// stil karesi: kulenin tepesi yakından, alttaki kat çerçeveden taşar
function drawTile(c: SkCanvas, theme: SkyTheme, skin: string, width: number, height: number) {
  const sky = paint();
  sky.setShader(linear(0, 0, 0, height, theme.skyLow));
  c.drawRect(R(0, 0, width, height), sky);
  const size = width * 0.62;
  const k = size / BLOCK;
  c.translate((width - size - DEPTH * k) / 2, height * 0.2);
  c.scale(k, k);
  c.save();
  c.translate(0, BLOCK);
  c.drawPicture(floorPic(theme, skin, 1));
  c.restore();
  c.drawPicture(floorPic(theme, skin, 2));
}

export const StyleTile = memo(function StyleTile({
  theme,
  skin,
  size,
}: {
  theme: SkyTheme;
  skin: string;
  size: number;
}) {
  const pic = useMemo(() => record(size, size, (c) => drawTile(c, theme, skin, size, size)), [theme, skin, size]);
  return <Still picture={pic} width={size} height={size} />;
});

// Raftaki bütün kareler tek tuvalde durur. Kare başına ayrı tuval açılınca ekran
// dışında başlayan sonuncusu çizilmeden kalabiliyordu.
export function StyleShelf({
  theme,
  skins,
  width,
  height,
  gap,
  round,
}: {
  theme: SkyTheme;
  skins: string[];
  width: number;
  height: number;
  gap: number;
  round: number;
}) {
  const full = skins.length * (width + gap) - gap;
  const keys = skins.join();
  const pic = useMemo(
    () =>
      record(full, height, (c) => {
        keys.split(',').forEach((skin, i) => {
          c.save();
          c.translate(i * (width + gap), 0);
          c.clipRRect(Skia.RRectXY(R(0, 0, width, height), round, round), ClipOp.Intersect, true);
          drawTile(c, theme, skin, width, height);
          c.restore();
        });
      }),
    [theme, keys, full, width, height, gap, round]
  );
  return <Still picture={pic} width={full} height={height} />;
}

// Pro kartı: aynı şehir günün dört saatinde, önünde altın kule
export const ProArt = memo(function ProArt({ width, height }: { width: number; height: number }) {
  const pic = useMemo(
    () =>
      record(width, height, (c) => {
        const ground = height * 0.88;
        const slant = 26;
        const step = (width + slant) / THEMES.length;
        THEMES.forEach((th, i) => {
          // her dilim sağ kenara kadar çizilir, sonraki üstüne biner: arada dikiş kalmaz
          const a = i * step;
          const end = width + slant;
          c.save();
          if (i > 0) c.clipPath(poly([a, 0], [end, 0], [end, height], [a - slant, height]), ClipOp.Intersect, true);
          drawBackdrop(c, th, width, height, ground, (i + 0.72) / THEMES.length, true);
          c.restore();
        });
        const size = (ground - 14) / 3;
        c.translate(width / 2 - size / 2 - 3, ground);
        c.scale(size / BLOCK, size / BLOCK);
        for (let i = 0; i < 3; i++) {
          c.translate(0, -BLOCK);
          c.drawPicture(floorPic(THEMES[0], 'gold', i, i === 0));
        }
      }),
    [width, height]
  );
  return <Still picture={pic} width={width} height={height} />;
});
