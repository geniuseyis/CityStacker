import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WEATHER, createGame, drop, type GameEvent, type GameState } from '@/engine';
import { useT } from '@/i18n';
import { GameCanvas } from '@/render/GameCanvas';
import { sceneFrame } from '@/render/scene';
import { THEMES } from '@/render/themes';
import { dropFeedback, gameFeedback, tapFeedback } from '@/services/feedback';
import { useShop } from '@/services/purchases';
import { dailySeed } from '@/state/daily';
import { useIsPro, useLook, useProgress, useSettings } from '@/state/store';
import { Balance } from '@/ui/Balance';
import { Button, Press, Segmented, T } from '@/ui/components';
import { FocusBar } from '@/ui/FocusBar';
import { useBarSpace } from '@/ui/GlassTabBar';
import { color, font, space } from '@/ui/tokens';
import { useCalm } from '@/ui/useCalm';
import { useToday } from '@/ui/useToday';

type Mode = 'endless' | 'daily' | 'ghost';

const SHEET_R = 28;

export default function Home() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const barSpace = useBarSpace();
  const settings = useSettings();
  const progress = useProgress();
  const pro = useIsPro();
  const shop = useShop();
  const { theme, skin, crane } = useLook();
  const calm = useCalm();
  const today = useToday();
  const [mode, setMode] = useState<Mode>('endless');
  const { width, height, fontScale } = useWindowDimensions();

  // oyun ekranındayken vitrin dursun; Oyna'nın bıraktığı kat inene kadar bekler
  const [focused, setFocused] = useState(true);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useFocusEffect(
    useCallback(() => {
      clearTimeout(rest.current);
      setFocused(true);
      return () => {
        rest.current = setTimeout(() => setFocused(false), 450);
      };
    }, [])
  );

  // Seçilen türün şantiyesi: Günün Kulesi bugünün gerçek kulesi ve havasıdır,
  // hayalette rekor kule saydam olarak yanda yükselir.
  const game = useRef<GameState>(createGame(1, 'normal', { weather: 'clear' }));
  const site = useCallback(
    () =>
      mode === 'daily'
        ? createGame(dailySeed(today), 'normal')
        : createGame((Math.random() * 1e9) | 0, 'normal', { weather: 'clear' }),
    [mode, today]
  );
  const weather = useMemo(() => createGame(dailySeed(today), 'normal').weather, [today]);
  const ghost = progress.ghosts[settings.difficulty] ?? null;

  // sahneye dokununca vinç katı gerçekten bırakır
  const mine = useRef(false);
  const letGo = () => {
    if (!drop(game.current)) return;
    mine.current = true;
    dropFeedback();
  };
  const onEvents = (evs: GameEvent[]) => {
    for (const ev of evs) {
      if (!mine.current || (ev.type !== 'land' && ev.type !== 'miss')) continue;
      mine.current = false;
      gameFeedback(ev);
    }
  };

  // sahne panelin üst kenarına oturur, isim vinç kirişinin üstünde durur
  const [sheet, setSheet] = useState(height * 0.36);
  const [base, setBase] = useState<number | null>(null); // yazının üstünden taban çizgisine
  const fit = (height - sheet + SHEET_R) / height;
  const nameSize = height < 700 ? 32 : width < 430 ? 40 : 44;
  const clear = insets.top + 62 + Math.round(nameSize * 0.705); // harfler köşe düğmelerine değmez
  const { jib } = sceneFrame(width, height * fit, 0, clear);

  const fmt = (n: number) => n.toLocaleString(t.locale);
  const newcomer = progress.games === 0;
  const bonus = WEATHER[weather].score;
  const nextSky = pro ? undefined : THEMES.find((th) => th.unlockFloors > progress.bestFloors);
  const todayBest = progress.daily?.date === today ? progress.daily.best : 0;
  const best = progress.best[settings.difficulty];
  const locked = mode === 'ghost' && !ghost;

  const info: { title: string; sub: string; mark?: string; unit?: string } = {
    endless: {
      title: newcomer ? t('tutorial2') : t('levelNamed', { name: t(settings.difficulty) }),
      sub: newcomer
        ? t('firstHint')
        : nextSky
          ? t('nextSky', { n: nextSky.unlockFloors, sky: t(`theme.${nextSky.key}` as 'theme.dusk') })
          : best
            ? t('bestHere', { n: fmt(best) })
            : t('endlessHint'),
      mark: progress.bestFloors ? t.floors(progress.bestFloors) : undefined,
      unit: t('tallest'),
    },
    daily: {
      title: [t(`today.${weather}` as 'today.clear'), bonus > 1 && t('weatherBonus', { n: fmt(bonus) })]
        .filter(Boolean)
        .join(', '),
      sub: t('dailyHint'),
      mark: todayBest ? fmt(todayBest) : undefined,
      unit: t('todayScore'),
    },
    ghost: ghost
      ? { title: t('ghostRace', { n: fmt(ghost.floors) }), sub: t('ghostHint') }
      : { title: t(newcomer ? 'ghostLocked' : 'ghostLockedLevel'), sub: t('ghostLockedHint') },
  }[mode];
  // zorluk buradan görünür, dokununca ayarlardan değişir
  const adjustable = mode === 'endless' && !newcomer;

  const play = () => {
    drop(game.current);
    router.push({ pathname: '/play', params: { mode: locked ? 'endless' : mode } });
  };

  return (
    <View style={styles.root}>
      <FocusBar style="light" />
      <GameCanvas
        game={game}
        theme={theme}
        skin={skin}
        crane={crane}
        demo
        site={site}
        paused={!focused}
        reducedMotion={calm}
        ghost={mode === 'ghost' ? ghost : null}
        fit={fit}
        clear={clear}
        onEvents={onEvents}
      />
      <Pressable accessible={false} onPressIn={letGo} style={[styles.stage, { bottom: sheet }]} />

      <T
        accessibilityRole="header"
        allowFontScaling={false}
        numberOfLines={1}
        pointerEvents="none"
        onTextLayout={(e) => {
          const line = e.nativeEvent.lines[0];
          if (line) setBase(line.y + line.ascender);
        }}
        style={[
          styles.name,
          {
            top: jib - 1 - (base ?? 0),
            opacity: base === null ? 0 : 1,
            fontSize: nameSize,
            textShadowColor: theme.skyHigh[0],
          },
        ]}
      >
        {Constants.expoConfig?.name ?? 'CityStacker'}
      </T>

      <View style={[styles.top, { top: insets.top + space.md }]} pointerEvents="box-none">
        {pro || shop.plans.length > 0 ? (
          <Press
            label={pro ? t('proActive') : t('pro')}
            hitSlop={6}
            onPress={() => router.push('/pro')}
            style={[styles.pro, pro && { backgroundColor: color.gold }]}
          >
            <Ionicons name="diamond" size={15} color={pro ? color.goldInk : color.goldIcon} />
            <T v="label" style={{ color: pro ? color.goldInk : color.goldText, fontWeight: font.bold }}>
              Pro
            </T>
          </Press>
        ) : (
          <View />
        )}
        <Balance onPress={() => router.push('/shop')} plus={shop.packs.length > 0} />
      </View>

      <View style={[styles.sheet, { paddingBottom: barSpace }]} onLayout={(e) => setSheet(e.nativeEvent.layout.height)}>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { key: 'endless', label: t('endless') },
            { key: 'daily', label: t('daily') },
            { key: 'ghost', label: t('ghost') },
          ]}
        />
        {/* yüksekliği sabit: tür değişince üstteki sahne yeniden ölçeklenmesin */}
        <Animated.View key={mode} entering={FadeIn.duration(180)}>
          <Pressable
            disabled={!adjustable}
            accessible
            accessibilityRole={adjustable ? 'button' : undefined}
            accessibilityLabel={[info.title, info.sub, info.mark && `${info.mark}, ${info.unit}`]
              .filter(Boolean)
              .join('. ')}
            accessibilityHint={adjustable ? t('changeLevel') : undefined}
            onPress={() => {
              tapFeedback();
              router.push('/settings');
            }}
            hitSlop={6}
            style={({ pressed }) => [
              styles.info,
              { height: Math.round(48 * Math.max(1, Math.min(1.3, fontScale))) },
              pressed && { opacity: 0.6 },
            ]}
          >
            <View style={styles.line}>
              <View style={styles.title}>
                <T v="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1 }}>
                  {info.title}
                </T>
                {adjustable && <Ionicons name="chevron-forward" size={14} color={color.textFaint} />}
              </View>
              {info.mark && <T v="number">{info.mark}</T>}
            </View>
            <View style={styles.line}>
              <T v="caption" muted numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flex: 1 }}>
                {info.sub}
              </T>
              {info.mark && (
                <T v="caption" muted numberOfLines={1}>
                  {info.unit}
                </T>
              )}
            </View>
          </Pressable>
        </Animated.View>
        <Button title={t(locked ? 'ghostUnlock' : 'play')} icon="play" onPress={play} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  stage: { position: 'absolute', top: 0, left: 0, right: 0 },
  // harfler katlarla aynı yöne doğru derinleşir
  name: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontWeight: font.black,
    letterSpacing: -0.5,
    lineHeight: undefined,
    color: color.onScene,
    textShadowOffset: { width: 2.5, height: -1.5 },
    textShadowRadius: 1,
  },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
  },
  pro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 19,
    backgroundColor: color.surface,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
    backgroundColor: color.bg,
    borderTopLeftRadius: SHEET_R,
    borderTopRightRadius: SHEET_R,
  },
  info: { justifyContent: 'center', gap: 2, paddingHorizontal: space.sm },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
});
