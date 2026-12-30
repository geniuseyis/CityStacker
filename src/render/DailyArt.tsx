import { Canvas, Circle, Group, PaintStyle, Picture, Skia, vec, type SkCanvas } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef } from 'react';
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
import { R, paint, poly, record } from './draw';
import { DEPTH, LITS, drawFloor } from './floors';
import { drawBackdrop } from './ThemePreview';
import type { SkyTheme } from './themes';

// Günlük ekranının sokağı: serinin 1. günü tek katlı, 7. günü yedi katlı bir bina.
// Geçen günler dolu, gelecek günler saydam. Bugünün son katı vinçte bekler, ödül
// toplanınca yerine iner; vinç de yarının arsasına kayar.

const DAYS = [1, 2, 3, 4, 5, 6, 7];
const ROAD = 22;
const HANG_MIN = TROLLEY_Y + 16; // asılı kat vince bundan fazla yaklaşmaz
export const STREET_PAD = 10; // resmin altındaki ödül sütunları da bu boşlukla başlar

type Plot = { theme: SkyTheme; skin: string; width: number; height: number; day: number };

function layout({ width, height, day }: Plot) {
  const pitch = (width - STREET_PAD * 2) / DAYS.length;
  const ground = height - ROAD;
  // yedi kat, üstünde inecek katın yeri ve vinçte asılı duran kat sığsın
  const size = Math.min(pitch * 0.62, (ground - HANG_MIN) / 8.2);
  const k = size / BLOCK;
  const left = (d: number) => STREET_PAD + pitch * (d - 1) + (pitch - size - DEPTH * k) / 2;
  const land = ground - day * size; // bugünün son katının yeri
  return { size, k, ground, left, land, hang: Math.max(HANG_MIN, land - size * 1.6) };
}

// bugünün çatısının ortası; jetonlar buradan kalkar
export function streetRoof(plot: Plot) {
  const { left, land, size } = layout(plot);
  return { x: left(plot.day) + size / 2, y: land };
}

export const STREET_LAND_MS = 420; // düğmeye basıldıktan sonra katın yerine oturması

// bir günün binasından tek kat
const storey = (c: SkCanvas, { theme, skin }: Plot, d: number, level: number) =>
  drawFloor(c, theme, skin, d + level + 3, LITS[(d + level) % LITS.length], level === 0);

function drawStreet(c: SkCanvas, plot: Plot) {
  const { theme, width, height, day } = plot;
  const { size, k, ground, left } = layout(plot);
  drawBackdrop(c, theme, width, height, { ground, sunAt: 0.2, near: false });
  const plan = Skia.Paint();
  plan.setAlphaf(0.4);
  for (const d of DAYS) {
    if (d > day) c.saveLayer(plan);
    // bugünün son katı burada çizilmez, vinçte ayrı duruyor
    for (let level = 0; level < (d === day ? d - 1 : d); level++) {
      c.save();
      c.translate(left(d), ground - (level + 1) * size);
      c.scale(k, k);
      storey(c, plot, d, level);
      c.restore();
    }
    if (d > day) c.restore();
  }
}

type Props = Plot & { crane: { color: string | null; dark: string | null }; done: boolean; calm: boolean };

export const StreakStreet = memo(function StreakStreet({ crane, done, calm, ...plot }: Props) {
  const { theme, skin, width, height, day } = plot;
  const { size, k, left, land, hang } = layout(plot);
  const x = left(day);
  const mid = x + size / 2;
  const main = crane.color ?? theme.crane;
  const dark = crane.dark ?? theme.craneDark;

  const back = useMemo(
    () =>
      record(width, height, (c) => {
        drawStreet(c, { theme, skin, width, height, day });
        drawBeam(c, width, main);
      }),
    [theme, skin, width, height, day, main]
  );
  const trolley = useMemo(() => record(width, height, (c) => drawTrolley(c, mid, dark)), [width, height, mid, dark]);
  const rope = useMemo(
    () => record(width, height, (c) => drawRope(c, mid, hang, main, theme.cable)),
    [width, height, mid, hang, main, theme]
  );
  const slings = useMemo(
    () => record(width, height, (c) => drawSlings(c, mid, hang, size, theme.cable)),
    [width, height, mid, hang, size, theme]
  );
  // katın ineceği yer, oyundaki nişan yardımı gibi kesik çizgili
  const mark = useMemo(
    () =>
      record(width, height, (c) => {
        const p = paint(theme.stars ? '#FFFFFF' : '#1C3A57', theme.stars ? 0.75 : 0.55);
        p.setStyle(PaintStyle.Stroke);
        p.setStrokeWidth(1.2);
        p.setPathEffect(Skia.PathEffect.MakeDash([4, 3], 0));
        c.drawRRect(Skia.RRectXY(R(x + 0.6, land + 0.6, size - 1.2, size - 1.2), 1.5, 1.5), p);
      }),
    [theme, width, height, x, land, size]
  );
  // haftanın son binasının çatısına dikilen bayrak
  const flag = useMemo(
    () =>
      record(width, height, (c) => {
        c.drawRect(R(mid - 0.6, land - 15, 1.2, 14), paint(theme.stars ? '#E8ECF2' : theme.cable));
        c.drawPath(poly([mid + 0.6, land - 15], [mid + 11, land - 11.5], [mid + 0.6, land - 8]), paint(main));
      }),
    [theme, width, height, mid, land, main]
  );
  const floor = useMemo(
    () =>
      record(width, height, (c) => {
        c.translate(x, hang);
        c.scale(k, k);
        storey(c, { theme, skin, width, height, day }, day, day - 1);
      }),
    [theme, skin, width, height, day, x, hang, k]
  );

  const fall = useSharedValue(done ? 1 : 0); // 0 vinçte, 1 yerinde
  const reel = useSharedValue(done ? 1 : 0); // boşalan kanca toplandı mı
  const ring = useSharedValue(done ? 1 : 0);
  const raise = useSharedValue(done ? 1 : 0); // bayrak
  const roll = useSharedValue(done ? 1 : 0); // vinç yarının arsasına kaydı mı
  const swing = useSharedValue(0);
  const was = useRef(done);

  useEffect(() => {
    if (done || calm) return;
    swing.value = withSequence(
      withTiming(0.1, { duration: 200 }),
      withSpring(0, { mass: 1, damping: 2.4, stiffness: 24 })
    );
  }, [done, calm, swing]);

  useEffect(() => {
    const now = done && !was.current && !calm;
    was.current = done;
    if (!now) {
      fall.value = reel.value = ring.value = raise.value = roll.value = done ? 1 : 0;
      return;
    }
    swing.value = withTiming(0, { duration: 120 });
    reel.value = withDelay(140, withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }));
    roll.value = withDelay(800, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) }));
    fall.value = withDelay(
      STREET_LAND_MS - 300,
      withSequence(
        withTiming(1, { duration: 300, easing: Easing.in(Easing.quad) }, () => {
          ring.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
          raise.value = withDelay(200, withSpring(1, { damping: 11, stiffness: 180 }));
        }),
        withTiming(0.92, { duration: 80 }),
        withTiming(1, { duration: 100, easing: Easing.in(Easing.quad) })
      )
    );
  }, [done, calm, fall, raise, reel, ring, roll, swing]);

  const sway = useDerivedValue(() => [{ rotate: swing.value }]);
  const drop = useDerivedValue(() => [{ translateY: fall.value * (land - hang) }]);
  const pull = useDerivedValue(() => [{ translateY: reel.value * (TROLLEY_Y + 26 - hang) }]);
  const next = left((day % DAYS.length) + 1) - x;
  const move = useDerivedValue(() => [{ translateX: roll.value * next }]);
  const hoist = useDerivedValue(() => [{ scaleY: raise.value }]);
  const radius = useDerivedValue(() => size * (0.5 + ring.value * 1.1));
  const fade = useDerivedValue(() => (ring.value === 0 ? 0 : (1 - ring.value) * 0.9));

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={back} />
      {!done && <Picture picture={mark} />}
      {done && day === DAYS.length && (
        <Group origin={vec(mid, land)} transform={hoist}>
          <Picture picture={flag} />
        </Group>
      )}
      <Group transform={move}>
        <Picture picture={trolley} />
      </Group>
      <Group origin={vec(mid, TROLLEY_Y)} transform={sway}>
        <Group clip={R(0, TROLLEY_Y, width, height)}>
          <Group transform={move}>
            <Group transform={pull}>
              <Picture picture={rope} />
            </Group>
          </Group>
        </Group>
        {!done && <Picture picture={slings} />}
        <Group transform={drop}>
          <Picture picture={floor} />
        </Group>
      </Group>
      <Circle cx={mid} cy={land + size / 2} r={radius} color="#FFFFFF" style="stroke" strokeWidth={2} opacity={fade} />
    </Canvas>
  );
});
