import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRIVACY_URL, SUPPORT_EMAIL } from '@/config';
import type { Difficulty } from '@/engine';
import { useT } from '@/i18n';
import { DropScene } from '@/render/SettingsArt';
import { ThemePreview } from '@/render/ThemePreview';
import { THEMES, getTheme, isUnlocked, type SkyTheme } from '@/render/themes';
import { tapFeedback } from '@/services/feedback';
import { useShop } from '@/services/purchases';
import { resetProgress, updateSettings, useIsPro, useLook, useProgress, useSettings } from '@/state/store';
import { Button, Capsule, IconButton, Segmented, T, Toggle } from '@/ui/components';
import { leave } from '@/ui/nav';
import { Option, RING } from '@/ui/Option';
import { CARD, Page } from '@/ui/Page';
import { LinkRow, Row } from '@/ui/Rows';
import { color, font, space } from '@/ui/tokens';
import { useRestore } from '@/ui/useRestore';

const SKY_H = 62;
const SKY_R = 14;
const SAVE = 54; // altta duran düğme

export default function SettingsScreen() {
  const t = useT();
  const s = useSettings();
  const p = useProgress();
  const pro = useIsPro();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const look = useLook();
  const shop = useShop();
  const systemCalm = useReducedMotion();
  const calm = s.reducedMotion || systemCalm;
  const midGame = useLocalSearchParams<{ run?: string }>().run === '1'; // duraklatılmış oyundan açıldı

  // Son dokunulan gökyüzü. Açık olan hemen kullanılır, kilitli olan yalnızca sahnede görünür.
  const [picked, setPicked] = useState<string | null>(null);
  const sky = picked ? getTheme(picked) : look.theme;
  const isOpen = (th: SkyTheme) => pro || isUnlocked(th, p.bestFloors);
  const pick = (th: SkyTheme) => {
    setPicked(th.key);
    if (isOpen(th)) updateSettings({ theme: th.key });
  };

  // ayarlar anında uygulanır; X ile çıkarken ekrana girildiği hale dönülebilsin
  const initial = useRef(s);

  const saveAndExit = () => {
    tapFeedback();
    leave();
  };

  const close = () => {
    if (JSON.stringify(s) === JSON.stringify(initial.current)) {
      leave();
      return;
    }
    Alert.alert(t('unsavedTitle'), t('unsavedBody'), [
      { text: t('stay'), style: 'cancel' },
      {
        text: t('discard'),
        style: 'destructive',
        onPress: () => {
          updateSettings(initial.current);
          leave();
        },
      },
      { text: t('saveAndExit'), onPress: () => leave() },
    ]);
  };

  const confirmReset = () =>
    Alert.alert(t('resetStats'), t('resetConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('confirm'), style: 'destructive', onPress: resetProgress },
    ]);

  const restore = useRestore();

  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert(t('linkFailed'), url));

  const cardW = width - space.lg * 2;
  const tileW = Math.floor((cardW - space.lg * 2 + RING * 2) / THEMES.length) - RING * 2;
  const skyName = (th: SkyTheme) => t(`theme.${th.key}` as 'theme.dusk');
  const opens = (th: SkyTheme) =>
    p.bestFloors > 0
      ? t('opensAtBest', { n: th.unlockFloors, best: p.bestFloors })
      : t('opensAt', { n: th.unlockFloors });
  // kilitli gökyüzünün koşulu altında açılır, kapanırken de o yazıyla kapanır
  const shut = !isOpen(sky);
  const told = useRef(sky);
  if (shut) told.current = sky;
  const saveBottom = Math.max(insets.bottom, space.lg);

  return (
    <Page
      title={t('settings')}
      right={<IconButton icon="close" label={t('back')} size={38} onPress={close} />}
      bottom={SAVE + saveBottom + space.md}
      edge={false}
      footer={
        <View style={styles.footer} pointerEvents="box-none">
          <LinearGradient colors={['rgba(242,242,247,0)', color.bg]} style={{ height: 22 }} pointerEvents="none" />
          <View style={[styles.save, { paddingBottom: saveBottom }]}>
            <Button title={t('saveAndExit')} onPress={saveAndExit} />
          </View>
        </View>
      }
    >
      <StatusBar style="dark" />
      {/* resmi değiştiren her ayar resimle aynı kartta */}
      <View style={styles.card}>
        <DropScene
          theme={sky}
          skin={look.skin}
          crane={look.crane}
          difficulty={s.difficulty}
          guide={s.guide}
          width={cardW}
          height={Math.round(Math.max(150, Math.min(190, height * 0.2)))}
          calm={calm}
        />
        <View style={styles.skies}>
          {THEMES.map((th) => {
            const free = isOpen(th);
            return (
              <Option
                key={th.key}
                width={tileW}
                height={SKY_H}
                round={SKY_R}
                on={sky.key === th.key}
                used={look.theme.key === th.key}
                locked={!free}
                label={free ? skyName(th) : `${skyName(th)}, ${opens(th)}`}
                onPress={() => pick(th)}
                art={<ThemePreview theme={th} width={tileW} height={SKY_H} floors={0} />}
              >
                <T
                  v="caption"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={{ fontWeight: font.semibold }}
                >
                  {skyName(th)}
                </T>
                {!free && (
                  <T v="caption" muted numberOfLines={1}>
                    {t.floors(th.unlockFloors)}
                  </T>
                )}
              </Option>
            );
          })}
        </View>
        <Slide open={shut} height={fontScale > 1.1 ? 74 : 56} calm={calm}>
          <T v="caption" muted style={{ flex: 1, lineHeight: 18 }}>
            {opens(told.current)}
          </T>
          {shop.plans.length > 0 && (
            <Capsule title={t('seePlans')} icon="diamond" gold onPress={() => router.push('/pro')} />
          )}
        </Slide>
        <View style={styles.rule} />
        <View style={styles.block}>
          <Segmented<Difficulty>
            label={t('difficulty')}
            value={s.difficulty}
            onChange={(difficulty) => updateSettings({ difficulty })}
            options={[
              { key: 'easy', label: t('easy') },
              { key: 'normal', label: t('normal') },
              { key: 'hard', label: t('hard') },
            ]}
          />
          <T v="caption" muted style={{ lineHeight: 18 }}>
            {t(`${s.difficulty}Desc` as 'easyDesc')} {t(midGame ? 'levelNext' : 'levelNote')}
          </T>
        </View>
        <View style={styles.rule} />
        <Row label={t('aimGuide')} sub={t('aimGuideHint')} last>
          <Toggle label={t('aimGuide')} value={s.guide} onChange={(guide) => updateSettings({ guide })} />
        </Row>
      </View>

      <View style={styles.card}>
        <Row label={t('sound')}>
          <Toggle label={t('sound')} value={s.sound} onChange={(sound) => updateSettings({ sound })} />
        </Row>
        <Row label={t('music')}>
          <Toggle label={t('music')} value={s.music} onChange={(music) => updateSettings({ music })} />
        </Row>
        <Row label={t('haptics')}>
          <Toggle label={t('haptics')} value={s.haptics} onChange={(haptics) => updateSettings({ haptics })} />
        </Row>
        <Row label={t('reducedMotion')} sub={t(systemCalm ? 'systemCalm' : 'reducedMotionHint')} last>
          <Toggle
            label={t('reducedMotion')}
            disabled={systemCalm}
            value={calm}
            onChange={(reducedMotion) => updateSettings({ reducedMotion })}
          />
        </Row>
      </View>

      <View style={[styles.card, styles.lang]}>
        <T v="body">{t('language')}</T>
        <View style={{ flexBasis: 256, flexShrink: 1 }}>
          <Segmented<'sys' | 'tr' | 'en'>
            label={t('language')}
            value={s.lang ?? 'sys'}
            onChange={(k) => updateSettings({ lang: k === 'sys' ? null : k })}
            options={[
              { key: 'sys', label: t('system') },
              { key: 'tr', label: 'Türkçe' },
              { key: 'en', label: 'English' },
            ]}
          />
        </View>
      </View>

      {(shop.open || pro) && (
        <View style={styles.card}>
          {(shop.plans.length > 0 || pro) && (
            <LinkRow
              art={<Ionicons name="diamond" size={20} color={color.goldIcon} />}
              label={t('pro')}
              sub={pro ? t('proActive') : t('proBanner')}
              onPress={() => router.push('/pro')}
              last={!shop.open}
            />
          )}
          {shop.open && <LinkRow label={t('restore')} action onPress={restore} last />}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <View style={styles.card}>
          <LinkRow label={t('privacyPolicy')} onPress={() => open(PRIVACY_URL)} />
          <LinkRow label={t('support')} onPress={() => open(`mailto:${SUPPORT_EMAIL}`)} />
          <LinkRow label={t('resetStats')} action ink={color.danger} onPress={confirmReset} last />
        </View>
        <T v="caption" muted style={{ paddingHorizontal: space.xxl, lineHeight: 18 }}>
          {t('privacyText')}
        </T>
      </View>

      <T v="caption" muted style={{ textAlign: 'center' }}>
        {Constants.expoConfig?.name} {Constants.expoConfig?.version}
      </T>
    </Page>
  );
}

// kartın içinde yumuşakça açılıp kapanan satır
function Slide({
  open,
  height,
  calm,
  children,
}: {
  open: boolean;
  height: number;
  calm: boolean;
  children: ReactNode;
}) {
  const h = useSharedValue(open ? height : 0);
  useEffect(() => {
    const to = open ? height : 0;
    h.value = calm ? to : withTiming(to, { duration: 180 });
  }, [open, height, calm, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <Animated.View
      style={[{ overflow: 'hidden' }, style]}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
    >
      <View style={[styles.slide, { height }]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: CARD,
  rule: { height: StyleSheet.hairlineWidth, marginLeft: space.lg, backgroundColor: color.borderStrong },
  skies: { flexDirection: 'row', paddingTop: 10, paddingBottom: space.md, paddingHorizontal: space.lg - RING },
  block: { padding: space.lg, paddingBottom: space.md, gap: 10 },
  slide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  lang: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    padding: space.sm,
    paddingLeft: space.lg,
  },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  save: { paddingHorizontal: space.lg, backgroundColor: color.bg },
});
