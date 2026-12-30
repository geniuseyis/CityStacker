import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ViewInstance,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useT } from '@/i18n';
import { useProgress } from '@/state/store';
import { Coin, Press, T } from './components';
import { color, radius } from './tokens';
import { useCalm } from './useCalm';

const MOST = 6; // aynı anda uçan en çok jeton
const FLIGHT = 520; // ms, tek jetonun yolu
const GAP = 40; // jetonlar arasındaki gecikme

type Point = { x: number; y: number };
type Trip = { id: number; count: number; delay: number; from: Point; to: Point };
// jetonların ineceği bakiye ve saymaya başlamadan önce beklenecek süre
type Dock = { view: RefObject<ViewInstance | null>; wait: RefObject<number> };

// Jeton bakiyesi, sağ üstte. Artan sayı, jetonlar yerine varınca saymaya başlar.
export function Balance({ dock, onPress, plus }: { dock?: Dock; onPress?: () => void; plus?: boolean }) {
  const t = useT();
  const calm = useCalm();
  const { tokens } = useProgress();
  const [shown, setShown] = useState(tokens);
  const now = useRef(tokens); // ekranda yazan sayı
  const pop = useSharedValue(1);

  useEffect(() => {
    const start = now.current;
    if (tokens === start) return;
    if (calm) {
      now.current = tokens;
      setShown(tokens);
      return;
    }
    const wait = tokens > start ? (dock?.wait.current ?? 0) : 0;
    pop.value = withDelay(wait, withSequence(withTiming(1.25, { duration: 110 }), withSpring(1, { damping: 12 })));
    const begin = performance.now() + wait;
    let raf = requestAnimationFrame(function count() {
      const k = Math.min(1, Math.max(0, (performance.now() - begin) / 420));
      now.current = Math.round(start + (tokens - start) * k);
      setShown(now.current);
      if (k < 1) raf = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(raf);
  }, [tokens, calm, pop, dock]);

  const coin = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const said = `${t('balance')}: ${tokens.toLocaleString(t.locale)} ${t('tokens')}`;
  const body = (
    <View ref={dock?.view} collapsable={false} style={styles.pill} accessible={!onPress} accessibilityLabel={said}>
      <Animated.View style={coin}>
        <Coin size={18} />
      </Animated.View>
      <T v="heading" style={{ fontVariant: ['tabular-nums'] }}>
        {shown.toLocaleString(t.locale)}
      </T>
      {plus && <Ionicons name="add" size={16} color={color.textMuted} style={{ marginRight: -4 }} />}
    </View>
  );
  return onPress ? (
    <Press label={said} onPress={onPress} hitSlop={6}>
      {body}
    </Press>
  ) : (
    body
  );
}

// Kazanılan jetonları bakiyeye uçurur. dock bakiyeye verilir, layer ekranın en
// üstüne konur.
export function useCoinFlight() {
  const t = useT();
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const [dock] = useState<Dock>(() => ({ view: { current: null }, wait: { current: 0 } }));
  const [trip, setTrip] = useState<Trip | null>(null);

  // from: kalkış noktası, verilmezse ekranın ortası (VoiceOver ile basılınca dokunma yeri yoktur)
  const fly = (n: number, from?: Point, delay = 0) => {
    AccessibilityInfo.announceForAccessibility(t('tokensAdded', { n }));
    dock.wait.current = calm ? 0 : delay + FLIGHT;
    if (calm) return;
    dock.view.current?.measureInWindow((x, y, _w, h) =>
      setTrip({
        id: performance.now(),
        count: Math.min(n, MOST),
        delay,
        from: from ?? { x: width / 2, y: height * 0.55 },
        to: { x: x + 19, y: y + h / 2 },
      })
    );
  };

  const layer = trip && (
    <View key={trip.id} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: trip.count }, (_, i) => (
        <FlyingCoin key={i} trip={trip} order={i} onEnd={i === trip.count - 1 ? () => setTrip(null) : undefined} />
      ))}
    </View>
  );
  return { dock, fly, layer };
}

// düğmeye dokunulan yer
export const touchPoint = (e: GestureResponderEvent): Point | undefined =>
  e.nativeEvent.pageX ? { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY } : undefined;

function FlyingCoin({ trip, order, onEnd }: { trip: Trip; order: number; onEnd?: () => void }) {
  const p = useSharedValue(0);
  const { from, to, count, delay } = trip;
  // jetonlar kalkış noktasının çevresine saçılıp aynı yayı çizer
  const angle = (order / count) * Math.PI * 2;
  const x0 = from.x + Math.cos(angle) * 20;
  const y0 = from.y + Math.sin(angle) * 14;
  const bend = { x: x0 + (to.x - x0) * 0.15, y: y0 + (to.y - y0) * 0.75 };

  useEffect(() => {
    p.value = withDelay(
      delay + order * GAP,
      withTiming(1, { duration: FLIGHT, easing: Easing.in(Easing.quad) }, (done) => {
        if (done && onEnd) scheduleOnRN(onEnd);
      })
    );
  }, []); // yolculuk bir kez başlar

  const style = useAnimatedStyle(() => {
    const k = p.value;
    const a = (1 - k) * (1 - k);
    const b = 2 * (1 - k) * k;
    return {
      opacity: k === 0 || k === 1 ? 0 : 1,
      transform: [
        { translateX: a * x0 + b * bend.x + k * k * to.x - 10 },
        { translateY: a * y0 + b * bend.y + k * k * to.y - 10 },
        { scale: 1.1 - k * 0.2 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.coin, style]}>
      <Coin size={20} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
  },
  coin: { position: 'absolute', left: 0, top: 0 },
});
