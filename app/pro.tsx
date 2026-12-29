import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Redirect } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRIVACY_URL, TERMS_URL } from '@/config';
import { useT } from '@/i18n';
import { ThemePreview } from '@/render/ThemePreview';
import { getTheme } from '@/render/themes';
import { adsAvailable } from '@/services/ads';
import { buy, manageSubscription, restorePurchases, useShop } from '@/services/purchases';
import { PRO_GIFT } from '@/state/store';
import { useIsPro, useProgress } from '@/state/store';
import { IconButton, Press, T } from '@/ui/components';
import { leave } from '@/ui/nav';
import { color, font, radius, space } from '@/ui/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];
const GOLD = color.gold;
const HERO = 280;

// mağaza bağlı değilken derin bağlantıyla da açılmasın
export default function Pro() {
  const shop = useShop();
  const pro = useIsPro();
  return shop.plans.length > 0 || pro ? <ProScreen /> : <Redirect href="/" />;
}

function ProScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pro = useIsPro();
  const state = useProgress().pro;
  const shop = useShop();
  const { plans, price } = shop;
  // önce yıllık seçili gelir, yoksa ilk plan
  const [picked, setPicked] = useState<string | null>(null);
  const plan = plans.find((x) => x.id === picked) ?? plans.find((x) => x.plan === 'yearly') ?? plans[0];
  const [busy, setBusy] = useState(false);
  const hero = getTheme('day');

  const purchase = async () => {
    if (busy || !plan) return;
    setBusy(true);
    const r = await buy(plan.id);
    setBusy(false);
    if (r.ok) {
      Alert.alert(t('thanks'), t('proActive'));
    } else if (r.reason !== 'cancelled') {
      Alert.alert(
        t('pro'),
        t(
          r.reason === 'pending'
            ? 'purchasePending'
            : r.reason === 'unavailable'
              ? 'purchaseUnavailable'
              : 'purchaseFailed'
        )
      );
    }
  };

  const restore = async () => {
    const r = await restorePurchases();
    Alert.alert(t('restore'), r.ok ? (r.restored ? t('thanks') : t('restoredNone')) : t('purchaseUnavailable'));
  };

  const perks: { icon: IconName; title: string; sub: string }[] = [
    // oyunda reklam yokken "reklamsız" diye bir şey satılmaz
    ...(adsAvailable() ? [{ icon: 'ban' as const, title: t('perkNoAds'), sub: t('perkNoAdsSub') }] : []),
    { icon: 'heart', title: t('perkFreeLife'), sub: t('perkFreeLifeSub') },
    { icon: 'gift', title: t('perkWeekly', { n: PRO_GIFT }), sub: t('perkWeeklySub') },
    { icon: 'color-palette', title: t('perkSkies'), sub: t('perkSkiesSub') },
    { icon: 'business', title: t('perkGold'), sub: t('perkGoldSub') },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.close, { top: insets.top + space.sm }]}>
        <IconButton icon="close" label={t('back')} size={38} onPress={leave} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingTop: 0,
          paddingHorizontal: space.lg,
          paddingBottom: insets.bottom + space.xl,
          gap: space.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* sahne içerikle birlikte kayar, metin üstüne binmez */}
        <View style={[styles.hero, { width, marginHorizontal: -space.lg }]}>
          <ThemePreview theme={hero} width={width} height={HERO} floors={4} towerAt={0.5} />
          <LinearGradient
            colors={['rgba(242,242,247,0)', 'rgba(242,242,247,0.55)', color.bg]}
            locations={[0.35, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <Animated.View entering={FadeInUp.duration(420)} style={{ marginTop: -70, alignItems: 'center', gap: 6 }}>
          <View style={styles.gem}>
            <Ionicons name="diamond" size={24} color={color.goldInk} />
          </View>
          <T v="display" style={{ fontSize: 34, lineHeight: 40, textAlign: 'center' }}>
            CityStacker{' '}
            <T v="display" style={{ fontSize: 34, lineHeight: 40, color: '#B27700' }}>
              Pro
            </T>
          </T>
          <T v="body" muted style={{ textAlign: 'center' }}>
            {t('proTagline')}
          </T>
        </Animated.View>

        <View style={styles.perks}>
          {perks.map((pk, i) => (
            <Animated.View key={pk.icon} entering={FadeInDown.delay(100 + i * 70)} style={styles.perk}>
              <View style={styles.perkIcon}>
                <Ionicons name={pk.icon} size={18} color="#B27700" />
              </View>
              <View style={{ flex: 1 }}>
                <T v="heading" style={{ fontSize: 15 }}>
                  {pk.title}
                </T>
                <T v="caption" faint>
                  {pk.sub}
                </T>
              </View>
            </Animated.View>
          ))}
        </View>

        {pro && state ? (
          <View style={[styles.plan, styles.planOn]}>
            <Ionicons name="checkmark-circle" size={22} color={GOLD} />
            <View style={{ flex: 1 }}>
              <T v="heading">{t('proActive')}</T>
              <T v="caption" muted>
                {state.until === null
                  ? t('proForever')
                  : t('proUntil', { date: new Date(state.until).toLocaleDateString(t.locale) })}
              </T>
            </View>
            {state.until !== null && (
              <Press label={t('manageSub')} onPress={manageSubscription} hitSlop={10}>
                <T v="caption" style={styles.link}>
                  {t('manageSub')}
                </T>
              </Press>
            )}
          </View>
        ) : (
          <>
            <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
              {plans.map((pr) => {
                const on = pr.id === plan?.id;
                const saving = pr.plan === 'yearly' ? shop.yearlySaving : 0;
                return (
                  <Press
                    key={pr.id}
                    label={`${t(`plan.${pr.plan}` as 'plan.weekly')}, ${price(pr.id)}`}
                    selected={on}
                    onPress={() => setPicked(pr.id)}
                    style={[styles.plan, on && styles.planOn]}
                  >
                    <View style={[styles.radio, on && { borderColor: GOLD }]}>
                      {on && <View style={styles.radioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <T v="heading">{t(`plan.${pr.plan}` as 'plan.weekly')}</T>
                        {saving >= 5 && (
                          <View style={styles.tag}>
                            <T v="caption" style={styles.tagText}>
                              {t('savePct', { n: saving })}
                            </T>
                          </View>
                        )}
                      </View>
                      <T v="caption" faint>
                        {t(`per.${pr.plan}` as 'per.weekly')}
                      </T>
                    </View>
                    <T v="number" style={{ fontSize: 18 }}>
                      {price(pr.id)}
                    </T>
                  </Press>
                );
              })}
            </View>

            <Press label={t('proCta')} onPress={purchase} style={styles.cta}>
              <LinearGradient
                colors={['#FFD465', GOLD]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {busy ? (
                <ActivityIndicator color={color.goldInk} />
              ) : (
                <T v="heading" style={{ color: color.goldInk, fontWeight: font.bold, fontSize: 17 }}>
                  {t('proCta')} · {plan && price(plan.id) + (plan.plan === 'lifetime' ? '' : t(`unit.${plan.plan}`))}
                </T>
              )}
            </Press>
          </>
        )}

        <View style={styles.links}>
          <Press label={t('restore')} onPress={restore} hitSlop={14}>
            <T v="caption" muted style={styles.link}>
              {t('restore')}
            </T>
          </Press>
          <T v="caption" faint>
            ·
          </T>
          <Press label={t('terms')} onPress={() => Linking.openURL(TERMS_URL)} hitSlop={14}>
            <T v="caption" muted style={styles.link}>
              {t('terms')}
            </T>
          </Press>
          <T v="caption" faint>
            ·
          </T>
          <Press label={t('privacyPolicy')} onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={14}>
            <T v="caption" muted style={styles.link}>
              {t('privacyPolicy')}
            </T>
          </Press>
        </View>
        <T v="caption" faint style={{ textAlign: 'center', fontSize: 11, lineHeight: 16 }}>
          {t('subsNote')}
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  hero: { height: HERO },
  close: { position: 'absolute', right: space.lg, zIndex: 2 },
  gem: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD,
    shadowColor: GOLD,
    shadowOpacity: 0.6,
    shadowRadius: 18,
    elevation: 10,
    marginBottom: 6,
  },
  perks: { gap: space.sm, padding: space.lg, borderRadius: radius.xl, backgroundColor: color.surface },
  perk: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  perkIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF3D1',
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1.5,
    borderColor: color.border,
  },
  planOn: { borderColor: GOLD, backgroundColor: '#FFF3D1' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: color.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: GOLD },
  tag: { paddingHorizontal: 8, height: 20, borderRadius: 10, justifyContent: 'center', backgroundColor: GOLD },
  tagText: { color: color.goldInk, fontWeight: font.bold, fontSize: 11 },
  cta: {
    height: 58,
    borderRadius: radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: GOLD,
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  link: { textDecorationLine: 'underline' },
});
