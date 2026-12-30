import {
  Canvas,
  Circle,
  ClipOp,
  Group,
  Picture,
  Skia,
  vec,
  type SkCanvas,
  type SkPicture,
} from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BLOCK } from '@/engine';
import { TROLLEY_Y, drawBeam, drawRope, drawSlings, drawTrolley } from './crane';
import { R, linear, paint, poly, radial, record } from './draw';
import { DEPTH, LITS, TOP, drawFloor } from './floors';
import { drawBackdrop } from './ThemePreview';
import { THEMES, type SkyTheme } from './themes';

// Mağaza ekranının çizimleri. Katlar oyundakiyle aynı fonksiyondan gelir,
// yani burada görünen stil oyunda da aynen görünür.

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
const LOAD_Y = TROLLEY_Y + 37; // asılı katın üst kenarı
export const PLACE_MS = 320; // alınan katın yere inmesi

type SceneProps = {
  theme: SkyTheme;
  skin: string;
  crane: { color: string | null; dark: string | null };
  width: number;
  height: number;
  calm: boolean;
  placed?: boolean; // denenen parça az önce alındı
};

// Kule solda, vincin taşıdığı kat sağda. Stil değişince kule alttan üste yeniden
// dizilir, vinç değişince asılı kat bir kez sallanıp durur. Parça satın alınınca
// vinç katı boş arsaya bırakır: yeni kulenin ilk katı olur, ardından yenisi iner.
export const StyleScene = memo(function StyleScene({
  theme,
  skin,
  crane,
  width,
  height,
  calm,
  placed = false,
}: SceneProps) {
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
        drawBackdrop(c, theme, width, height, { ground, sunAt: 0.9, windows: true });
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

  const cargo = useMemo(() => floorPic(theme, skin, 3), [theme, skin]);
  const beam = useMemo(
    () =>
      record(width, height, (c) => {
        drawBeam(c, width, main);
        drawTrolley(c, hookX, dark);
      }),
    [width, height, hookX, main, dark]
  );
  const rope = useMemo(
    () => record(width, height, (c) => drawRope(c, hookX, LOAD_Y, main, theme.cable)),
    [width, height, hookX, main, theme]
  );
  const load = useMemo(
    () =>
      record(width, height, (c) => {
        drawSlings(c, hookX, LOAD_Y, size, theme.cable);
        c.translate(hookX - size / 2, LOAD_Y);
        c.scale(k, k);
        c.drawPicture(cargo);
      }),
    [theme, cargo, width, height, hookX, size, k]
  );

  const swing = useSharedValue(0);
  const fall = useSharedValue(0); // 0 vinçte, 1 yerde
  const ring = useSharedValue(1);
  const lift = useSharedValue(0); // 0 aşağıda, 1 arabaya kadar toplanmış
  const [holding, setHolding] = useState(true); // kancada kat var mı

  useEffect(() => {
    swing.value = calm
      ? 0
      : withSequence(withTiming(0.12, { duration: 170 }), withSpring(0, { mass: 1, damping: 2.6, stiffness: 28 }));
  }, [load, rope, calm, swing]);

  useEffect(() => {
    if (!placed || calm) {
      fall.value = placed ? 1 : 0;
      lift.value = 0;
      setHolding(true);
      return;
    }
    swing.value = withTiming(0, { duration: 100 });
    setHolding(false);
    fall.value = 0;
    fall.value = withSequence(
      withTiming(1, { duration: PLACE_MS, easing: Easing.in(Easing.quad) }, () => {
        ring.value = 0;
        ring.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
      }),
      withTiming(0.94, { duration: 80 }),
      withTiming(1, { duration: 90, easing: Easing.in(Easing.quad) })
    );
    lift.value = withDelay(PLACE_MS, withTiming(1, { duration: 260, easing: Easing.inOut(Easing.quad) }));
    const next = setTimeout(() => {
      setHolding(true);
      lift.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) });
    }, PLACE_MS + 420);
    return () => clearTimeout(next);
  }, [placed, calm, fall, lift, ring, swing]);

  const hang = useDerivedValue(() => [{ rotate: swing.value }]);
  const reel = useDerivedValue(() => [{ translateY: lift.value * (TROLLEY_Y - LOAD_Y) }]);
  const drop = useDerivedValue(() => [{ translateY: fall.value * (ground - size - LOAD_Y) }]);
  const radius = useDerivedValue(() => size * (0.5 + ring.value * 1.1));
  const fade = useDerivedValue(() => (1 - ring.value) * 0.9);

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={back} />
      {floors.map((pic, i) => (
        <Floor key={i} picture={pic} x={towerX} y={ground - (i + 1) * size} k={k} order={i} calm={calm} />
      ))}
      {placed && (
        <Group transform={drop}>
          <Group transform={[{ translateX: hookX - size / 2 }, { translateY: LOAD_Y }, { scale: k }]}>
            <Picture picture={cargo} />
          </Group>
        </Group>
      )}
      <Picture picture={beam} />
      <Group clip={R(0, TROLLEY_Y, width, height)}>
        <Group origin={vec(hookX, TROLLEY_Y)} transform={hang}>
          <Group transform={reel}>
            <Picture picture={rope} />
            {holding && <Picture picture={load} />}
          </Group>
        </Group>
      </Group>
      <Circle
        cx={hookX}
        cy={ground - size / 2}
        r={radius}
        color="#FFFFFF"
        style="stroke"
        strokeWidth={2}
        opacity={fade}
      />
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

// vinç rengi kareleri: göğün önünde o renkte bir vinç, kancası boş
function drawCrane(c: SkCanvas, theme: SkyTheme, crane: SceneProps['crane'], width: number, height: number) {
  const sky = paint();
  sky.setShader(linear(0, 0, 0, height, theme.skyLow));
  c.drawRect(R(0, 0, width, height), sky);
  const k = width / 58;
  const main = crane.color ?? theme.crane;
  c.scale(k, k);
  c.translate(0, -3);
  drawBeam(c, 60, main);
  c.save();
  c.clipRect(R(0, TROLLEY_Y, 60, 60), ClipOp.Intersect, true);
  drawRope(c, 29, 53, main, theme.cable);
  c.restore();
  drawTrolley(c, 29, crane.dark ?? theme.craneDark);
}

export function CraneShelf({
  theme,
  cranes,
  width,
  height,
  gap,
  round,
}: {
  theme: SkyTheme;
  cranes: SceneProps['crane'][];
  width: number;
  height: number;
  gap: number;
  round: number;
}) {
  const full = cranes.length * (width + gap) - gap;
  const pic = useMemo(
    () =>
      record(full, height, (c) => {
        cranes.forEach((crane, i) => {
          c.save();
          c.translate(i * (width + gap), 0);
          c.clipRRect(Skia.RRectXY(R(0, 0, width, height), round, round), ClipOp.Intersect, true);
          drawCrane(c, theme, crane, width, height);
          c.restore();
        });
      }),
    [theme, cranes, full, width, height, gap, round]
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
          drawBackdrop(c, th, width, height, { ground, sunAt: (i + 0.72) / THEMES.length, windows: true });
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
