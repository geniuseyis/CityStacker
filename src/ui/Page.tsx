import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './components';
import { color, radius, space } from './tokens';

const CLEAR = 'rgba(242,242,247,0)';

// sayfadaki beyaz kartlar
export const CARD: ViewStyle = {
  marginHorizontal: space.lg,
  borderRadius: radius.card,
  overflow: 'hidden',
  backgroundColor: color.surface,
};

// Başlığı yerinde duran, içeriği altından kayan sayfa: günlük, mağaza ve ayarlar.
export function Page({
  title,
  right,
  bottom,
  edge = true,
  scroll,
  footer,
  children,
}: {
  title: string;
  right?: ReactNode;
  bottom: number; // içeriğin altında bırakılacak boşluk
  edge?: boolean; // içerik alttaki barın arkasında silinsin
  scroll?: Ref<ScrollViewInstance>;
  footer?: ReactNode; // kaymayan, en üstte duran parçalar
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Header title={title}>{right}</Header>
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={[styles.content, { paddingBottom: bottom + space.lg }]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {/* kayan içerik başlığın altında keskin kesilmesin */}
        <LinearGradient colors={[color.bg, CLEAR]} style={styles.fade} pointerEvents="none" />
        {edge && <BarEdge height={bottom} />}
      </View>
      {footer}
    </View>
  );
}

// alttaki barın arkasına kayan içerik burada silinir
export function BarEdge({ height }: { height: number }) {
  return (
    <LinearGradient
      colors={[CLEAR, 'rgba(242,242,247,0.88)', color.bg]}
      locations={[0, 0.45, 1]}
      style={[styles.edge, { height }]}
      pointerEvents="none"
    />
  );
}

export function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.header}>
      <T
        v="title"
        accessibilityRole="header"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={{ flex: 1 }}
      >
        {title}
      </T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 38 + space.md + space.xs,
    paddingTop: space.md,
    paddingBottom: space.xs,
    paddingHorizontal: space.lg,
  },
  content: { paddingTop: space.sm, gap: space.xl },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: space.sm },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
