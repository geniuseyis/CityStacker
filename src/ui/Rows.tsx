import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { tapFeedback } from '@/services/feedback';
import { T } from './components';
import { color, space } from './tokens';

// Kartların içindeki satırlar (ayarlar, mağaza), aralarında ince çizgi.

type RowProps = { art?: ReactNode; label: string; sub?: string; ink?: string; last?: boolean };

export function Row({ art, label, sub, ink = color.text, last, children }: RowProps & { children?: ReactNode }) {
  return (
    <View style={[styles.row, !last && styles.line]}>
      {art}
      <View style={{ flex: 1, gap: 1 }}>
        <T v="body" style={{ color: ink }}>
          {label}
        </T>
        {sub && (
          <T v="caption" muted>
            {sub}
          </T>
        )}
      </View>
      {children}
    </View>
  );
}

// action: sayfa açmaz, o an bir şey yapar; ok işareti konmaz
export function LinkRow({ onPress, action, ...row }: RowProps & { onPress: () => void; action?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.sub ? `${row.label}, ${row.sub}` : row.label}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => pressed && { backgroundColor: color.surfaceStrong }}
    >
      <Row ink={action ? color.accent : undefined} {...row}>
        {!action && <Ionicons name="chevron-forward" size={17} color={color.textFaint} />}
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    marginLeft: space.lg,
    paddingVertical: 8,
    paddingRight: space.lg,
  },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.borderStrong },
});
