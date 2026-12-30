import {
  Canvas,
  DashPathEffect,
  Group,
  Line,
  Picture,
  RoundedRect,
  Skia,
  vec,
  type SkCanvas,
} from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef } from 'react';
import {
  Easing,
  cancelAnimation,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BLOCK, DIFFICULTY, GRAVITY, HOOK_GAP, PERFECT_TOL, type Difficulty } from '@/engine';
import { drawHook, drawSlings } from './crane';
import { record } from './draw';
import { drawFloor } from './floors';
import { drawBackdrop } from './ThemePreview';
import type { SkyTheme } from './themes';

// Ayarlardaki deneme vinci: bir katın bırakılma anına yakından bakış. Zorluk salınımı
// genişletir, nişan yardımı oyundaki kesik çerçeveyi gösterir, gökyüzü ışığı değiştirir.
// Oranlar motorun kendi sabitlerinden gelir, burada görünen oyundakiyle aynıdır.

const TOP = 34; // asılı katın üst kenarı
const GAP = HOOK_GAP / BLOCK; // asılı katla kule arası, kat boyu cinsinden
const ROPE = 400; // oyunun ortalarındaki ip boyu, motor birimi
const PERIOD = 2 * Math.PI * Math.sqrt(ROPE / GRAVITY); // sn
const LEAD = ((2 * Math.PI) / PERIOD) * Math.sqrt((2 * HOOK_GAP) / GRAVITY); // kat düşerken aldığı yol, genlik başına
const REACH = 0.8; // normal zorlukta genlik, kat boyu cinsinden
const TILT = 0.45; // asılı kat ip açısının bu kadarıyla eğilir (scene.ts ile aynı)

type Props = {
  theme: SkyTheme;
  skin: string;
  crane: { color: string | null };
  difficulty: Difficulty;
  guide: boolean;
  width: number;
  height: number;
  calm: boolean;
};

export const DropScene = memo(function DropScene({
  theme,
  skin,
  crane,
  difficulty,
  guide,
  width,
  height,
  calm,
}: Props) {
  // alttaki kulenin tepesi görünür, ikinci katı çerçeveden taşar
  const size = (height - TOP) / (2.15 + GAP);
  const k = size / BLOCK;
  const mid = width / 2;
  const roof = TOP + size * (1 + GAP);
  const rope = ROPE * k;
  const main = crane.color ?? theme.crane;
  const { swing, tol } = DIFFICULTY[difficulty];
  const reach = REACH * size * swing;

  const pics = useMemo(() => {
    const floor = (c: SkCanvas, y: number, style: number, lit: number) => {
      c.save();
      c.translate(mid - size / 2, y);
      c.scale(k, k);
      drawFloor(c, theme, skin, style, lit, false);
      c.restore();
    };
    return {
      back: record(width, height, (c) => {
        drawBackdrop(c, theme, width, height, { ground: height, sunAt: 0.84, windows: true });
        floor(c, roof + size, 0, 0b110011);
        floor(c, roof, 1, 0b101101);
      }),
      // kanca, sapanlar ve kat
      load: record(width, height, (c) => {
        drawSlings(c, mid, TOP, size, theme.cable);
        drawHook(c, mid, TOP, main);
        floor(c, TOP, 2, 0b011110);
      }),
      // salınımın iki ucunda silik duran kat
      end: record(width, height, (c) => {
        const faint = Skia.Paint();
        faint.setAlphaf(0.24);
        c.saveLayer(faint);
        floor(c, TOP, 2, 0b011110);
        c.restore();
      }),
    };
  }, [theme, skin, main, width, height, mid, size, k, roof]);

  const phase = useSharedValue(0);
  const life = useSharedValue(0); // 0 duruyor, 1 tam salınım
  const amp = useSharedValue(reach);
  const busy = useRef(false);

  useEffect(() => {
    amp.value = calm ? reach : withTiming(reach, { duration: 400, easing: Easing.inOut(Easing.quad) });
  }, [reach, calm, amp]);

  // açılışta ve sahneyi değiştiren her ayarda iki kez sallanıp durur
  useEffect(() => {
    if (calm) {
      cancelAnimation(phase);
      life.value = 0;
      busy.current = false;
      return;
    }
    if (!busy.current) {
      busy.current = true;
      phase.value = 0;
      phase.value = withRepeat(withTiming(2 * Math.PI, { duration: PERIOD * 1000, easing: Easing.linear }), -1);
    }
    life.value = withSequence(
      withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) }),
      withDelay(PERIOD * 1000 * 1.3, withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.quad) }))
    );
    const rest = setTimeout(
      () => {
        busy.current = false;
        cancelAnimation(phase);
      },
      PERIOD * 1300 + 2600
    );
    return () => clearTimeout(rest);
  }, [theme, difficulty, guide, calm, phase, life]);
  useEffect(() => () => cancelAnimation(phase), [phase]);

  const x = useDerivedValue(() => amp.value * life.value * Math.sin(phase.value));
  const hang = useDerivedValue(() => [{ translateX: x.value }, { rotate: (-x.value / rope) * TILT }]);
  const hook = useDerivedValue(() => vec(mid + x.value, TOP - 12));
  const left = useDerivedValue(() => [{ translateX: -amp.value }, { rotate: (amp.value / rope) * TILT }]);
  const right = useDerivedValue(() => [{ translateX: amp.value }, { rotate: (-amp.value / rope) * TILT }]);
  // şimdi bırakılsa katın ineceği yer ve oyundaki renkleri
  const aim = useDerivedValue(() => x.value + amp.value * life.value * LEAD * Math.cos(phase.value));
  const frameX = useDerivedValue(() => mid - size / 2 + aim.value);
  const frameColor = useDerivedValue(() => {
    const off = Math.abs(aim.value) / k;
    return off <= PERFECT_TOL * tol ? '#1F9D45' : off <= BLOCK / 2 ? '#FFFFFF' : '#FF3B30';
  });
  const pivot = vec(mid, TOP - rope);
  const origin = vec(mid, TOP);

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={pics.back} />
      <Group origin={origin} transform={left}>
        <Picture picture={pics.end} />
      </Group>
      <Group origin={origin} transform={right}>
        <Picture picture={pics.end} />
      </Group>
      {guide && (
        <RoundedRect
          x={frameX}
          y={roof - size}
          width={size}
          height={size}
          r={3 * k}
          color={frameColor}
          style="stroke"
          strokeWidth={1.8}
        >
          <DashPathEffect intervals={[6, 5]} />
        </RoundedRect>
      )}
      <Line p1={pivot} p2={hook} color={theme.cable} strokeWidth={1.4} />
      <Group origin={origin} transform={hang}>
        <Picture picture={pics.load} />
      </Group>
    </Canvas>
  );
});
