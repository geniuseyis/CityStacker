import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tapFeedback } from '@/services/feedback';
import { color, font, radius, space } from './tokens';
import { useCalm } from './useCalm';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption' | 'number';

const variants: Record<Variant, TextStyle> = {
  display: { fontWeight: font.bold, fontSize: 36, lineHeight: 42 },
  title: { fontWeight: font.bold, fontSize: 28 },
  heading: { fontWeight: font.semibold, fontSize: 17 },
  body: { fontWeight: font.regular, fontSize: 16, lineHeight: 22 },
  label: { fontWeight: font.semibold, fontSize: 14 },
  caption: { fontWeight: font.regular, fontSize: 13 },
  number: { fontWeight: font.bold, fontSize: 22, fontVariant: ['tabular-nums'] },
};

export function T({
  v = 'body',
  muted,
  faint,
  style,
  ...rest
}: TextProps & { v?: Variant; muted?: boolean; faint?: boolean }) {
  return (
    <Text
      allowFontScaling={v !== 'display' && v !== 'number'}
      maxFontSizeMultiplier={v === 'body' || v === 'caption' ? 1.3 : 1.2}
      style={[variants[v], { color: faint ? color.textFaint : muted ? color.textMuted : color.text }, style]}
      {...rest}
    />
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// basınca hafif küçülen yay animasyonlu basılabilir
export function Press({
  onPress,
  style,
  children,
  disabled,
  label,
  hitSlop,
  selected,
  squeeze = 0.95,
}: {
  onPress?: (e: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  disabled?: boolean;
  label?: string;
  hitSlop?: number;
  selected?: boolean;
  squeeze?: number; // basınca küçülme; geniş kartlarda daha az
}) {
  const sc = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => (sc.value = withSpring(squeeze, { damping: 18, stiffness: 420 }))}
      onPressOut={() => (sc.value = withSpring(1, { damping: 14, stiffness: 320 }))}
      onPress={(e) => {
        tapFeedback();
        onPress?.(e);
      }}
      style={[a, disabled && { opacity: 0.4 }, style]}
    >
      {children}
    </AnimatedPressable>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  right,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary';
  icon?: IconName;
  right?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === 'primary';
  const fg = primary ? color.accentInk : color.text;
  return (
    <Press
      label={title}
      onPress={onPress}
      disabled={disabled}
      style={[styles.btn, primary && styles.btnPrimary, kind === 'secondary' && styles.btnSecondary, style]}
    >
      {icon && <Ionicons name={icon} size={20} color={fg} />}
      <T v="heading" style={{ color: fg, fontWeight: primary ? font.bold : font.semibold }}>
        {title}
      </T>
      {right}
    </Press>
  );
}

// Kartların içindeki tek satırlık düğme; tint verilmezse gri zemin üstünde koyu yazı.
export function Capsule({
  title,
  onPress,
  label = title,
  tint,
  gold,
  icon,
  coins,
  big,
  busy,
  disabled,
}: {
  title: string;
  onPress: (e: GestureResponderEvent) => void;
  label?: string;
  tint?: string;
  gold?: boolean;
  icon?: IconName;
  coins?: number; // yazının yanında jeton ve sayısı
  big?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  const ink = gold ? color.goldInk : tint ? color.accentInk : color.text;
  return (
    <Press
      label={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={[
        styles.capsule,
        big && styles.capsuleBig,
        { backgroundColor: gold ? color.gold : (tint ?? color.surfaceStrong) },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} size="small" />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={14} color={ink} />}
          <T v="label" numberOfLines={1} style={{ color: ink, fontSize: 15, fontWeight: font.bold }}>
            {title}
          </T>
          {coins !== undefined && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Coin size={15} />
              <T v="label" style={{ color: ink, fontSize: 15, fontWeight: font.bold }}>
                {coins}
              </T>
            </View>
          )}
        </>
      )}
    </Press>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  size = 44,
  floating,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  size?: number;
  floating?: boolean; // oyun sahnesinin üstünde
}) {
  return (
    <Press
      label={label}
      onPress={onPress}
      hitSlop={6}
      style={[
        styles.icon,
        { width: size, height: size, borderRadius: size / 2 },
        floating && { backgroundColor: color.floating },
      ]}
    >
      <Ionicons name={icon} size={size * 0.46} color={color.text} />
    </Press>
  );
}

// oyunun üstünde açılan beyaz panel
export function Panel({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

// jeton: iç halkalı küçük altın para
export function Coin({ size = 16 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color.gold,
        borderWidth: Math.max(1, size * 0.09),
        borderColor: '#E39A2D',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.42,
          height: size * 0.42,
          borderRadius: size,
          borderWidth: Math.max(1, size * 0.08),
          borderColor: 'rgba(120,64,0,0.45)',
        }}
      />
    </View>
  );
}

// iPhone'un kendi anahtarı
export function Toggle({
  value,
  onChange,
  label,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Switch
      accessibilityLabel={label}
      disabled={disabled}
      value={value}
      onValueChange={(v) => {
        tapFeedback();
        onChange(v);
      }}
      trackColor={{ true: '#34C759', false: color.track }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={color.track}
    />
  );
}

// Yan yana seçenekler. Beyaz kapsül, alttaki bar gibi seçilene kayar.
export function Segmented<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string; // neyin seçildiği, VoiceOver için
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const calm = useCalm();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((o) => o.key === value);
  const pos = useSharedValue(index);
  useEffect(() => {
    pos.value = calm ? index : withSpring(index, { mass: 1, stiffness: 420, damping: 34 });
  }, [index, calm, pos]);
  const item = (width - SEG_PAD * 2) / options.length;
  const thumb = useAnimatedStyle(() => ({ width: item, transform: [{ translateX: pos.value * item }] }));
  return (
    <View style={styles.seg} accessibilityRole="radiogroup" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && index >= 0 && <Animated.View style={[styles.segThumb, thumb]} />}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityLabel={label ? `${label}, ${o.label}` : o.label}
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) {
                tapFeedback();
                onChange(o.key);
              }
            }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={styles.segItem}
          >
            <T
              v="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{ fontWeight: on ? font.semibold : font.medium, color: on ? color.text : color.textMuted }}
            >
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const SEG_PAD = 3;

const styles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  btnPrimary: { backgroundColor: color.accent },
  btnSecondary: { backgroundColor: color.surfaceStrong },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 76,
    height: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
  capsuleBig: { height: 46, paddingHorizontal: 20 },
  icon: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceStrong },
  panel: { backgroundColor: color.surface, borderRadius: radius.xl },
  seg: { flexDirection: 'row', height: 42, padding: SEG_PAD, borderRadius: 21, backgroundColor: '#E3E3E9' },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segThumb: {
    position: 'absolute',
    top: SEG_PAD,
    left: SEG_PAD,
    bottom: SEG_PAD,
    borderRadius: 18,
    backgroundColor: color.surface,
    boxShadow: '0px 1px 4px rgba(0,0,0,0.14)',
  },
});
