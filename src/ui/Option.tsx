import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { tapFeedback } from '@/services/feedback';
import { color } from './tokens';

export const RING = 5; // seçim halkası ve içindeki boşluk
const DIM = 'rgba(255,255,255,0.3)';

// Resimli bir seçenek: kat stili, vinç rengi ya da gökyüzü. Halka sahnede görüneni,
// mavi işaret kullanılanı, kilit henüz açılmamışı gösterir. Resim art ile verilir;
// raflarda ise arkadaki ortak tuvaldedir ve burası saydam kalır.
export function Option({
  width,
  height,
  round,
  on,
  used,
  locked,
  label,
  onPress,
  art,
  children,
}: {
  width: number;
  height: number;
  round: number;
  on: boolean;
  used: boolean;
  locked?: boolean;
  label: string;
  onPress: () => void;
  art?: ReactNode;
  children?: ReactNode; // altındaki ad ve koşul
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: used }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={{ width: width + RING * 2, alignItems: 'center', gap: 3 }}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.ring, { borderRadius: round + RING }, on && { borderColor: color.accent }]}>
            <View style={{ width, height, borderRadius: round, overflow: 'hidden' }}>
              {art}
              {pressed && <View style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />}
            </View>
            {(used || locked) && (
              <View style={[styles.badge, used && { backgroundColor: color.accent }]}>
                <Ionicons
                  name={used ? 'checkmark' : 'lock-closed'}
                  size={used ? 13 : 11}
                  color={used ? color.accentInk : color.text}
                />
              </View>
            )}
          </View>
          {children}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: { padding: RING / 2, borderWidth: RING / 2, borderColor: 'transparent' },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceStrong,
  },
});
