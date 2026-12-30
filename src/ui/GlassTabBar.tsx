import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useT } from '@/i18n';
import { notchFeedback, tapFeedback } from '@/services/feedback';
import { hasClaimable, useProgress } from '@/state/store';
import { Press, T } from './components';
import { color, font } from './tokens';
import { useToday } from './useToday';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Item = { label: string; icon: IconName | 'house'; active: IconName; dot?: boolean };

// Yüzen cam bar. Seçim kapsülü sekmeler arasında yayla kayar, hızlandıkça uzar,
// barın ucunda sıkışır. Parmakla sürüklenince büyüyüp merceğe döner, parmağı
// geriden ağır ağır izler, her sekmede bir çentiğe oturur gibi tutunup titreşir.
// İkonlar, kapsülün örttüğü yerde beyaza boyanır.
const BAR = 62;
const ACTION = 60;
const GAP = 14;
const SIDE = 16;
const PAD = 8; // ilk sekmeden önceki boşluk
const INSET = 3.5; // kapsül ile bar kenarı arası
const OUTSET = 6; // kapsülün sekmeden genişliği
const SPRING = { mass: 1, stiffness: 210, damping: 26 };
const FOLLOW = { mass: 1, stiffness: 190, damping: 28 }; // sürüklerken parmağın ardından
const GRIP = 1.7; // sekmenin kapsülü tutma gücü, 1 hiç tutmaz
const STRETCH = 0.02; // hız başına uzama
const MAX_STRETCH = 15;
const LENS_SCALE = 1.32;
const LENS_MS = 150;
const FILL = ['#0058B8', '#0A76EA'] as const;

const barBottom = (inset: number) => Math.max(inset, 16);

// Parmağın yerini sekmelere doğru büker: ortada yavaşlar, iki sekme arasında hızlanır.
function notch(x: number) {
  'worklet';
  const n = Math.round(x);
  const off = x - n;
  return n + Math.sign(off) * 0.5 * Math.pow(Math.abs(off) * 2, GRIP);
}

// kaydırılan içeriğin barın altında kalmaması için bırakılacak boşluk
export function useBarSpace() {
  return barBottom(useSafeAreaInsets().bottom) + BAR + 16;
}

export function GlassTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  useToday(); // gece yarısı geçince kırmızı nokta da yeni güne baksın
  const claimable = hasClaimable(useProgress());
  const items: Item[] = [
    { label: t('home'), icon: 'house', active: 'home' },
    { label: t('dockDaily'), icon: 'gift-outline', active: 'gift', dot: claimable },
    { label: t('dockShop'), icon: 'bag-handle-outline', active: 'bag-handle' },
    { label: t('dockRecords'), icon: 'trophy-outline', active: 'trophy' },
  ];
  const last = items.length - 1;
  const index = state.index;

  const [width, setWidth] = useState(0);
  const tab = (width - PAD * 2) / items.length;

  const pos = useSharedValue(index); // kapsülün merkezi, sekme biriminde
  const speed = useSharedValue(0);
  const seen = useSharedValue(0);
  const lens = useSharedValue(0); // 0 dolu kapsül, 1 mercek
  const dragging = useSharedValue(false);
  const finger = useSharedValue(index);
  const near = useSharedValue(index); // kapsülün üstünde durduğu sekme
  const felt = useSharedValue(false); // sekme geçişleri titreşsin mi, yalnızca sürüklemede

  const goTo = (i: number) => {
    'worklet';
    if (calm) {
      pos.value = i;
      felt.value = false;
      return;
    }
    pos.value = withSpring(i, SPRING, (done) => {
      speed.value = 0;
      if (done) felt.value = false;
    });
  };

  const drag = (x: number) => {
    'worklet';
    finger.value = Math.min(last, Math.max(0, (x - PAD) / tab - 0.5));
    const to = notch(finger.value);
    pos.value = calm ? to : withSpring(to, FOLLOW);
  };

  useEffect(() => {
    if (!dragging.value) goTo(index);
  }, [index]); // yalnızca sekme değişince

  useAnimatedReaction(
    () => pos.value,
    (now, before) => {
      const at = performance.now();
      const dt = Math.max(1, at - seen.value);
      speed.value = before === null || dragging.value ? 0 : (Math.abs(now - before) * 1000) / dt;
      seen.value = at;
      // yarıyı biraz geçince değişir ki sınırda duran parmak art arda titretmesin
      if (felt.value && Math.abs(now - near.value) > 0.55) {
        near.value = Math.round(now);
        scheduleOnRN(notchFeedback);
      }
    }
  );

  const open = (i: number) => {
    if (i !== index) navigateToTab(state.routes[i].key);
  };

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    onActivate: (e) => {
      'worklet';
      dragging.value = true;
      near.value = Math.round(pos.value);
      felt.value = true;
      lens.value = withTiming(1, { duration: calm ? 0 : LENS_MS });
      drag(e.x);
    },
    onUpdate: (e) => {
      'worklet';
      drag(e.x);
    },
    onFinalize: () => {
      'worklet';
      if (!dragging.value) return;
      dragging.value = false;
      lens.value = withTiming(0, { duration: calm ? 0 : LENS_MS });
      const n = Math.round(finger.value);
      goTo(n);
      scheduleOnRN(open, n);
    },
  });

  const rect = useDerivedValue(() => {
    const centre = PAD + tab * (pos.value + 0.5);
    const stretch = dragging.value ? 0 : Math.min(MAX_STRETCH, speed.value * tab * STRETCH);
    const eased = 1 - (1 - lens.value) * (1 - lens.value);
    const scale = 1 + (LENS_SCALE - 1) * eased;
    const w = (tab + OUTSET + stretch) * scale;
    const h = (BAR - INSET * 2) * scale;
    let left = centre - w / 2;
    let right = centre + w / 2;
    if (lens.value === 0) {
      // barın ucunu aşmak yerine orada sıkışır
      left = Math.max(left, INSET);
      right = Math.min(right, width - INSET);
    }
    return { left, width: Math.max(h, right - left), height: h, top: (BAR - h) / 2 };
  });

  const capsule = useAnimatedStyle(() => ({ ...rect.value, borderRadius: rect.value.height / 2 }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: 1 - lens.value }));
  const lensStyle = useAnimatedStyle(() => ({ opacity: lens.value }));
  // kapsülün içindeki kopya, barın üstündeki yerinde sabit durur
  const copy = useAnimatedStyle(() => ({
    left: -rect.value.left,
    top: -rect.value.top,
    transform: [{ scale: 1 + 0.03 * lens.value }],
  }));
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.03 * lens.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: barBottom(insets.bottom) }]}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.bar, swell]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <Glass />
          <Row
            items={items}
            index={index}
            onSelect={(i) => {
              tapFeedback();
              goTo(i);
              open(i);
            }}
          />
          {width > 0 && (
            <>
              <Animated.View pointerEvents="none" style={[styles.capsule, capsule]}>
                <Animated.View style={[StyleSheet.absoluteFill, styles.round, styles.fillShadow, fillStyle]}>
                  <LinearGradient
                    colors={FILL}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={[StyleSheet.absoluteFill, styles.round]}
                  />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, styles.round, styles.lens, lensStyle]} />
              </Animated.View>
              <Animated.View pointerEvents="none" style={[styles.capsule, styles.clip, capsule]}>
                <Animated.View style={[styles.copy, { width }, copy]}>
                  <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
                    <Row items={items} index={index} tint="#FFFFFF" />
                  </Animated.View>
                  <Animated.View style={[StyleSheet.absoluteFill, lensStyle]}>
                    <Row items={items} index={index} tint={color.accent} />
                  </Animated.View>
                </Animated.View>
              </Animated.View>
            </>
          )}
        </Animated.View>
      </GestureDetector>

      <Press label={t('settings')} onPress={() => router.push('/settings')} style={styles.action}>
        <LinearGradient
          colors={FILL}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[StyleSheet.absoluteFill, styles.round]}
        />
        <Ionicons name="settings-outline" size={25} color="#FFFFFF" />
      </Press>
    </View>
  );
}

// iOS 26'da sistemin gerçek camı, öncesinde bulanık zemin üstünde beyaz geçiş
function Glass() {
  if (isLiquidGlassAvailable()) {
    return <GlassView glassEffectStyle="regular" colorScheme="light" style={[StyleSheet.absoluteFill, styles.round]} />;
  }
  const ios = Platform.OS === 'ios';
  return (
    <View style={[StyleSheet.absoluteFill, styles.round, styles.clip, styles.rim]}>
      {ios && <BlurView intensity={50} tint="light" style={StyleSheet.absoluteFill} />}
      <LinearGradient
        colors={
          ios
            ? ['rgba(255,255,255,0.92)', 'rgba(250,250,252,0.8)', 'rgba(232,234,240,0.66)']
            : ['rgba(255,255,255,0.98)', 'rgba(250,250,252,0.96)', 'rgba(232,234,240,0.94)']
        }
        locations={[0, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

// tint verilirse seçili görünüm: dolu ikon, tek renk, dokunma yok
function Row({
  items,
  index,
  tint,
  onSelect,
}: {
  items: Item[];
  index: number;
  tint?: string;
  onSelect?: (i: number) => void;
}) {
  return (
    <View style={styles.row}>
      {items.map((it, i) => (
        <Pressable
          key={it.icon}
          disabled={!onSelect}
          accessible={!!onSelect}
          accessibilityRole="tab"
          accessibilityLabel={it.label}
          accessibilityState={{ selected: i === index }}
          onPress={() => onSelect?.(i)}
          style={styles.tab}
        >
          <View>
            {it.icon === 'house' ? (
              <MaterialCommunityIcons
                name={tint ? 'home-variant' : 'home-variant-outline'}
                size={25}
                color={tint ?? '#3A3A3C'}
              />
            ) : (
              <Ionicons name={tint ? it.active : it.icon} size={24} color={tint ?? '#3A3A3C'} />
            )}
            {it.dot && <View style={styles.dot} />}
          </View>
          <T
            numberOfLines={1}
            allowFontScaling={false}
            style={[styles.label, { color: tint ?? '#5A5A60', fontWeight: tint ? font.semibold : font.medium }]}
          >
            {it.label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BAR,
    paddingHorizontal: SIDE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
  },
  bar: {
    flex: 1,
    height: BAR,
    borderRadius: BAR / 2,
    boxShadow: '0px 12px 28px rgba(16,24,40,0.15), 0px 2px 6px rgba(16,24,40,0.07)',
  },
  round: { borderRadius: BAR / 2 },
  rim: { borderWidth: 1.4, borderColor: 'rgba(255,255,255,0.9)' },
  clip: { overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row', paddingHorizontal: PAD },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 13 },
  dot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: color.heart,
  },
  capsule: { position: 'absolute' },
  copy: { position: 'absolute', height: BAR },
  fillShadow: { boxShadow: '0px 4px 10px rgba(0,60,130,0.22)' },
  lens: {
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 6px 18px rgba(16,24,40,0.18), 0px 1px 3px rgba(16,24,40,0.08)',
  },
  action: {
    width: ACTION,
    height: ACTION,
    borderRadius: ACTION / 2,
    borderWidth: 2,
    borderColor: '#F8F9FC',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 12px 28px rgba(16,24,40,0.15), 0px 2px 6px rgba(16,24,40,0.07)',
  },
});
