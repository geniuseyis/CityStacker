import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tapFeedback } from '@/services/feedback';
import { color, font, radius, space } from './tokens';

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
  silent,
  hitSlop,
  selected,
}: {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  disabled?: boolean;
  label?: string;
  silent?: boolean;
  hitSlop?: number;
  selected?: boolean;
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
      onPressIn={() => (sc.value = withSpring(0.95, { damping: 18, stiffness: 420 }))}
      onPressOut={() => (sc.value = withSpring(1, { damping: 14, stiffness: 320 }))}
      onPress={() => {
        if (!silent) tapFeedback();
        onPress?.();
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
  kind?: 'primary' | 'secondary' | 'ghost';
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
      style={[
        styles.btn,
        primary && styles.btnPrimary,
        kind === 'secondary' && styles.btnSecondary,
        kind === 'ghost' && styles.btnGhost,
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={20} color={fg} />}
      <T v="heading" style={{ color: fg, fontWeight: primary ? font.bold : font.semibold }}>
        {title}
      </T>
      {right}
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

export function Pill({
  icon,
  coin,
  text,
  tint,
  label,
  plus,
}: {
  icon?: IconName;
  plus?: boolean;
  coin?: boolean;
  text: string;
  tint?: string;
  label?: string;
}) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={label ?? text}>
      {coin && <Coin size={16} />}
      {icon && <Ionicons name={icon} size={14} color={tint ?? color.accent} />}
      <T v="caption" style={{ fontWeight: font.semibold, fontVariant: ['tabular-nums'] }}>
        {text}
      </T>
      {plus && (
        <View style={styles.pillPlus}>
          <Ionicons name="add" size={12} color={color.goldInk} />
        </View>
      )}
    </View>
  );
}

// iPhone'un kendi anahtarı
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch
      accessibilityLabel={label}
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

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) {
                tapFeedback();
                onChange(o.key);
              }
            }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.segItem, on && styles.segOn]}
          >
            <T
              v="caption"
              style={{ fontWeight: on ? font.bold : font.medium, color: on ? color.text : color.textMuted }}
            >
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 54,
    borderRadius: radius.lg,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  btnPrimary: { backgroundColor: color.accent },
  btnSecondary: { backgroundColor: color.surfaceStrong },
  btnGhost: { backgroundColor: 'transparent' },
  icon: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceStrong },
  panel: { backgroundColor: color.surface, borderRadius: radius.xl },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: color.floating,
  },
  pillPlus: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: -4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.gold,
  },
  seg: { flexDirection: 'row', backgroundColor: '#E3E3E9', borderRadius: radius.sm, padding: 2 },
  segItem: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  segOn: {
    backgroundColor: color.surface,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
