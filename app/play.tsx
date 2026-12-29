import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTypeface } from '@shopify/react-native-skia';
import { getRandomBytes } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  COMBO_MAX,
  COMBO_TIME,
  LIVES_MAX,
  MAX_CONTINUES,
  UNREST_WARN,
  WEATHER,
  canContinue,
  continueCost,
  continueRun,
  createGame,
  drop,
  toRecord,
  type GameEvent,
  type GameState,
  type OverReason,
  type Weather,
} from '@/engine';
import { useT } from '@/i18n';
import { upper } from '@/i18n/upper';
import { GameCanvas } from '@/render/GameCanvas';
import { renderShareCard } from '@/render/shareCard';
import { onGameFinished, rewardedReady, showRewarded } from '@/services/ads';
import { gameFeedback, tapFeedback } from '@/services/feedback';
import { useShop } from '@/services/purchases';
import { shareImage } from '@/services/share';
import { dailySeed, todayKey } from '@/state/daily';
import type { RunResult } from '@/state/schema';
import {
  dropHeldRun,
  holdRun,
  markTutorialDone,
  recordRun,
  spendTokens,
  updateSettings,
  useIsPro,
  useLook,
  useProgress,
  useSettings,
} from '@/state/store';
import { ContinueOffer } from '@/ui/ContinueOffer';
import { Button, Panel, IconButton, T } from '@/ui/components';
import { leave } from '@/ui/nav';
import { color, font, radius, space } from '@/ui/tokens';
import { WEATHER_ICON } from '@/ui/weather';

type Popup = { id: number; text: string; tone: 'perfect' | 'good' };
type Hud = { score: number; floors: number; combo: number };
type Over = { reason: OverReason; stage: 'offer' | 'results'; newBest: boolean };

// üst göstergelerin yüksekliği: duraklat düğmesi + kalpler ve altındaki boşluk
const HUD_H = 76;

function randomSeed() {
  const b = getRandomBytes(4);
  return ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
}

export default function Play() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { mode, auto, weather } = useLocalSearchParams<{ mode?: string; auto?: string; weather?: string }>();
  // ekran görüntüsü modu (sadece geliştirme): vitrin botu oynar, hava seçilebilir
  const shotMode = __DEV__ && auto === '1';
  const shotWeather =
    shotMode && ['clear', 'windy', 'storm', 'fog'].includes(weather ?? '') ? (weather as Weather) : undefined;
  const settings = useSettings();
  const progress = useProgress();
  const { theme, skin, crane } = useLook();
  const pro = useIsPro();
  const sellsTokens = useShop().packs.length > 0;
  // iOS'taki "Hareketi Azalt" açıksa oyun içi ayara bakmadan uyulur
  const systemCalm = useReducedMotion();
  const calm = settings.reducedMotion || systemCalm;
  // hayalet modunda rekor kaydı oyun boyunca sabit kalır (oyun içinde yeni rekor yazılsa da)
  const [ghost] = useState(() => (mode === 'ghost' ? (progress.ghosts[settings.difficulty] ?? null) : null));

  // gün oyun başlarken sabitlenir: gece yarısını geçen koşu başladığı güne yazılır
  const day = useRef<string | undefined>(undefined);
  const newGame = () => {
    day.current = mode === 'daily' ? todayKey() : undefined;
    if (day.current) return createGame(dailySeed(day.current), 'normal');
    // hayalet: aynı seed ve hava, aynı başlangıç koşulları
    if (ghost) return createGame(ghost.seed, ghost.difficulty, { weather: ghost.weather });
    // ilk oyun hep açık havada: rüzgâr ve fırtına öğrenirken karşısına çıkmasın
    const weather = shotWeather ?? (progress.games === 0 ? 'clear' : undefined);
    return createGame(randomSeed(), settings.difficulty, { weather });
  };
  const game = useRef<GameState>(null as unknown as GameState);
  if (!game.current) game.current = newGame();
  const daily = day.current;

  const [hud, setHud] = useState<Hud>({ score: 0, floors: 0, combo: 0 });
  const [popup, setPopup] = useState<Popup | null>(null);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [panelTop, setPanelTop] = useState<number | null>(null); // sonuç panelinin üst kenarı
  const [focused, setFocused] = useState(true);
  const [awake, setAwake] = useState(true); // uygulama önde mi
  const freeUsed = useRef(false); // Pro: oyun başına bir ücretsiz hak
  const adUsed = useRef(false); // reklamla devam: oyun başına bir kez
  const streak = useRef({ now: 0, best: 0 }); // üst üste mükemmel (görevler için)
  const [ghostFloors, setGhostFloors] = useState(0);
  const passed = useRef(false);
  const warned = useRef(false); // sallanma uyarısı oyunda bir kez
  const [intro, setIntro] = useState(true);
  const [sharing, setSharing] = useState(false);
  const bold = useTypeface(require('@expo-google-fonts/sora/800ExtraBold/Sora_800ExtraBold.ttf'));
  const semi = useTypeface(require('@expo-google-fonts/sora/600SemiBold/Sora_600SemiBold.ttf'));
  const [showTutorial, setShowTutorial] = useState(!progress.tutorialDone && !shotMode);
  const recorded = useRef(false);
  const popId = useRef(0);
  const popTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = (text: string, tone: Popup['tone'], ms = 900) => {
    popId.current += 1;
    setPopup({ id: popId.current, text, tone });
    if (popTimer.current) clearTimeout(popTimer.current);
    popTimer.current = setTimeout(() => setPopup(null), ms);
  };

  // devam etmenin bir yolu yoksa boş bir teklif gösterilmez, doğrudan sonuca geçilir
  const canPay = (g: GameState) =>
    progress.tokens >= continueCost(g) ||
    (pro && !freeUsed.current) ||
    (rewardedReady() && !adUsed.current) ||
    sellsTokens;

  // GameCanvas her karede en güncel halini ref üzerinden çağırır
  const onEvents = (evs: GameEvent[]) => {
    const s = game.current;
    for (const ev of evs) {
      gameFeedback(ev);
      if (ev.type === 'land') {
        holdRef.current();
        const sr = streak.current;
        sr.now = ev.grade === 'perfect' ? sr.now + 1 : 0;
        sr.best = Math.max(sr.best, sr.now);
        if (ghost && !passed.current && s.blocks.length > ghost.floors) {
          passed.current = true;
          show(t('ghostBeaten'), 'perfect', 1400);
        } else if (!warned.current && s.unrest > UNREST_WARN) {
          warned.current = true;
          show(t('unrest'), 'good', 2200);
        } else if (ev.grade === 'perfect')
          show(ev.combo > 1 ? `${t('perfect')} ×${ev.combo}` : t('perfect'), 'perfect');
        else if (ev.grade === 'good') show(`${t('good')} ×${ev.combo}`, 'good', 650);
        if (showTutorial && s.blocks.length >= 2) {
          setShowTutorial(false);
          markTutorialDone();
        }
      } else if (ev.type === 'over') {
        // bedava hak yok: kayıpta önce jetonla devam teklifi, olmazsa sonuç
        const offer = !daily && canContinue(s) && canPay(s);
        const newBest = !offer && finalize();
        setTimeout(() => {
          if (!offer) armResults();
          setOver({ reason: ev.reason, stage: offer ? 'offer' : 'results', newBest });
        }, 450);
        if (!offer) onGameFinished();
      }
    }
    setHud({ score: s.score, floors: s.blocks.length, combo: s.combo });
  };

  // sonuç paneli, onu açan dokunuşu (Bitir'e basan parmağı) yakalamasın
  const resultsAt = useRef(0);
  const armResults = () => {
    resultsAt.current = Date.now() + 500;
  };
  const onResults = (fn: () => void) => () => {
    if (Date.now() >= resultsAt.current) fn();
  };

  const summary = (): RunResult => {
    const s = game.current;
    return {
      score: s.score,
      floors: s.blocks.length,
      perfects: s.perfects,
      perfectStreak: streak.current.best,
      weather: s.weather,
      daily: !!daily,
      dailyKey: daily,
      difficulty: s.difficulty,
      ghostBeaten: !!ghost && s.blocks.length > ghost.floors,
      record: toRecord(s),
    };
  };

  // Skoru bir kez kaydeder, rekor kırıldıysa true döner. Sonuç ekranı açılırken çağrılır;
  // yarıda bırakılan oyunun puanı da burada yazılır.
  const finalize = (): boolean => {
    if (recorded.current || !game.current.blocks.length) return false;
    recorded.current = true;
    dropHeldRun();
    return recordRun(summary()).newBest;
  };

  // ekrandan çıkarken kaydedilmemiş skor kalmasın
  const finalizeRef = useRef(finalize);
  finalizeRef.current = finalize;
  useEffect(() => () => void finalizeRef.current(), []);

  useEffect(() => {
    if (!intro) return;
    const id = setTimeout(() => setIntro(false), 2600);
    return () => clearTimeout(id);
  }, [intro]);

  // skor her katta ve arka plana geçerken kenara yazılır: uygulama kapanırsa ya da
  // çökerse kaybolmaz
  const holdRef = useRef(() => {});
  holdRef.current = () => {
    if (!recorded.current && game.current.blocks.length) holdRun(summary());
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      setAwake(st === 'active');
      if (st === 'active') return;
      if (game.current.phase !== 'over') setPaused(true);
      holdRef.current();
    });
    return () => sub.remove();
  }, []);

  // android geri tuşu: çıkmak yerine duraklat
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (game.current.phase !== 'over') setPaused((p) => !p);
        return true;
      });
      return () => {
        setFocused(false);
        sub.remove();
      };
    }, [])
  );

  const onTap = () => {
    if (paused || over) return;
    drop(game.current);
  };

  const restart = () => {
    finalize();
    recorded.current = false;
    game.current = newGame();
    freeUsed.current = false;
    adUsed.current = false;
    streak.current = { now: 0, best: 0 };
    passed.current = false;
    warned.current = false;
    setPanelTop(null);
    setIntro(true);
    setOver(null);
    setPopup(null);
    setHud({ score: 0, floors: 0, combo: 0 });
  };

  const exit = () => {
    finalize();
    leave();
  };

  const s = game.current;

  const doContinue = async (via: 'token' | 'ad' | 'free') => {
    const g = game.current;
    if (recorded.current || !canContinue(g)) return;
    if (via === 'token') {
      if (!spendTokens(continueCost(g))) return;
    } else if (via === 'free') {
      if (!pro || freeUsed.current) return;
      freeUsed.current = true;
    } else {
      // reklam sürerken süre dolup sonuç yazıldıysa oyun yeniden açılmaz
      if (adUsed.current || !(await showRewarded()) || recorded.current) return;
      adUsed.current = true;
    }
    continueRun(g);
    setOver(null);
    setHud({ score: g.score, floors: g.blocks.length, combo: g.combo });
  };

  const toResults = () => {
    armResults();
    const newBest = finalize();
    setOver((o) => (o ? { ...o, stage: 'results', newBest } : o));
    onGameFinished();
  };

  const share = async () => {
    if (sharing || !bold || !semi) return;
    setSharing(true);
    const g = game.current;
    const sub = [
      daily ? t('daily') : t(g.difficulty),
      g.weather !== 'clear' ? t(`weather.${g.weather}` as 'weather.clear') : null,
      new Date().toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    ]
      .filter(Boolean)
      .join(' · ');
    // kart çizimi birkaç yüz ms sürebilir, önce yükleniyor durumu görünsün
    await new Promise((r) => setTimeout(r, 30));
    const bytes = renderShareCard({
      theme,
      skin,
      blocks: g.blocks,
      floors: g.blocks.length,
      score: g.score.toLocaleString(t.locale),
      unit: upper(t('floors'), t.lang),
      scoreLabel: t('score').toLowerCase(),
      subtitle: upper(sub, t.lang),
      footer: t('shareFooter'),
      footer2: t('shareFooter2'),
      bold,
      semi,
    });
    const ok = bytes ? await shareImage(bytes, t('shareTitle')) : false;
    setSharing(false);
    if (!ok) Alert.alert(t('share'), t('shareFailed'));
  };

  const comboRatio = Math.min(hud.combo, COMBO_MAX) / COMBO_MAX;
  const mult = WEATHER[s.weather].score;
  const fmt = (n: number) => n.toLocaleString(t.locale);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={onTap}
        accessibilityLabel={t('tapToDrop')}
        accessibilityRole="button"
      >
        <GameCanvas
          game={game}
          theme={theme}
          paused={paused}
          skin={skin}
          crane={crane}
          reducedMotion={calm}
          guide={!daily && (settings.guide || showTutorial)}
          demo={shotMode}
          loop={false}
          clear={insets.top + space.sm + HUD_H}
          finaleY={over?.stage === 'results' && panelTop !== null ? panelTop - space.lg : null}
          ghost={ghost}
          onGhostFloors={setGhostFloors}
          onEvents={onEvents}
        />
      </Pressable>

      {/* HUD */}
      <View
        pointerEvents={over ? 'none' : 'box-none'}
        // kapanışta yalnızca kule ve sonuç kalsın
        style={[styles.hud, { paddingTop: insets.top + space.sm }, over?.stage === 'results' && { opacity: 0 }]}
      >
        {/* tek sıra: vinç kirişinin üstünde kalır */}
        <View style={styles.hudRow} pointerEvents="box-none">
          <View style={styles.side} pointerEvents="box-none">
            <IconButton icon="pause" floating label={t('paused')} onPress={() => setPaused(true)} />
            <Hearts lives={s.lives} reduced={calm} />
          </View>

          <View style={styles.floorsBox} pointerEvents="none" accessible accessibilityLabel={t.floors(hud.floors)}>
            <T allowFontScaling={false} style={styles.floorsNum}>
              {hud.floors}
            </T>
            <ComboMeter game={game} tint={comboRatio >= 0.8 ? '#34C759' : color.onScene} />
          </View>

          <View style={[styles.side, styles.scoreBox]} pointerEvents="none">
            <T v="number" style={styles.hudText} accessibilityLabel={`${t('score')} ${hud.score}`}>
              {fmt(hud.score)}
            </T>
            {s.weather !== 'clear' && (
              <View style={styles.hudWeather}>
                <MaterialCommunityIcons name={WEATHER_ICON[s.weather]} size={14} color={color.onScene} />
                <T v="caption" style={[styles.hudText, { fontWeight: font.semibold }]}>
                  ×{mult}
                </T>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* hayalet göstergesi altta, zemin üstünde: vinç kirişine binmez */}
      {ghost && (
        <View style={[styles.ghostRow, { bottom: insets.bottom + space.xl }]} pointerEvents="none">
          <View style={[styles.ghostChip, hud.floors > ghostFloors && { borderColor: color.success }]}>
            <MaterialCommunityIcons
              name="ghost"
              size={14}
              color={hud.floors > ghostFloors ? color.success : color.text}
            />
            <T v="caption" style={{ fontWeight: font.semibold, fontVariant: ['tabular-nums'] }}>
              {t('ghostFloors', { n: ghostFloors })}
            </T>
          </View>
        </View>
      )}

      {intro && s.weather !== 'clear' && !over && (
        <Animated.View
          entering={FadeInDown.duration(380)}
          exiting={FadeOut.duration(400)}
          style={styles.weatherBanner}
          pointerEvents="none"
        >
          <MaterialCommunityIcons name={WEATHER_ICON[s.weather]} size={22} color={color.text} />
          <T v="heading" style={{ fontSize: 15 }}>
            {t(`weather.${s.weather}` as 'weather.clear')}
          </T>
          <T v="caption" style={{ color: color.accent, fontWeight: font.bold }}>
            {t('weatherBonus', { n: mult })}
          </T>
        </Animated.View>
      )}

      {popup && (
        <Animated.View
          key={popup.id}
          pointerEvents="none"
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(220)}
          style={[styles.popup, { bottom: insets.bottom + 64 }]}
        >
          <T
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.popupText,
              popup.tone === 'perfect' && { color: '#FFFFFF', textShadowColor: '#0B4F20' },
              popup.tone === 'good' && { color: '#FFFFFF', textShadowColor: 'rgba(0,30,60,0.8)' },
            ]}
          >
            {popup.text}
          </T>
        </Animated.View>
      )}

      {showTutorial && !over && !paused && <TutorialHint text={t('tutorial2')} sub={t('tutorial3')} />}

      {paused && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(140)}
          style={styles.overlay}
          accessibilityViewIsModal
        >
          <Panel style={[styles.sheet, { marginBottom: insets.bottom }]}>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <T v="title">{t('paused')}</T>
              <T v="caption" faint>
                {t.floors(hud.floors)} · {fmt(hud.score)}
              </T>
            </View>
            <View style={styles.quick}>
              <QuickToggle
                icon={settings.sound ? 'volume-high' : 'volume-mute'}
                label={t('sound')}
                on={settings.sound}
                accent={theme.accent}
                onPress={() => updateSettings({ sound: !settings.sound })}
              />
              <QuickToggle
                icon="musical-notes"
                label={t('music')}
                on={settings.music}
                accent={theme.accent}
                onPress={() => updateSettings({ music: !settings.music })}
              />
              <QuickToggle
                icon="pulse"
                label={t('haptics')}
                on={settings.haptics}
                accent={theme.accent}
                onPress={() => updateSettings({ haptics: !settings.haptics })}
              />
            </View>
            <Button
              title={t('resume')}
              icon="play"
              onPress={() => setPaused(false)}
              style={{ backgroundColor: theme.accent }}
            />
            <Button
              title={t('settings')}
              kind="secondary"
              icon="settings-outline"
              onPress={() => router.push('/settings')}
            />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title={t('home')} kind="secondary" icon="home-outline" onPress={exit} style={{ flex: 1 }} />
              <Button
                title={t('restart')}
                kind="secondary"
                icon="reload"
                onPress={() => {
                  restart();
                  setPaused(false);
                }}
                style={{ flex: 1 }}
              />
            </View>
          </Panel>
        </Animated.View>
      )}

      {over?.stage === 'offer' && (
        <Animated.View
          entering={FadeIn.duration(220)}
          accessibilityViewIsModal
          style={[styles.overlay, { paddingBottom: insets.bottom + space.lg }]}
        >
          <ContinueOffer
            reason={over.reason}
            floors={s.blocks.length}
            score={s.score}
            cost={continueCost(s)}
            tokens={progress.tokens}
            livesLeft={MAX_CONTINUES - s.continues}
            free={pro && !freeUsed.current}
            ad={rewardedReady() && !adUsed.current}
            shop={sellsTokens}
            accent={theme.accent}
            active={focused && awake}
            onBuy={() => doContinue('token')}
            onFree={() => doContinue('free')}
            onAd={() => doContinue('ad')}
            onShop={() => router.push('/store')}
            onDecline={toResults}
          />
        </Animated.View>
      )}

      {over?.stage === 'results' && (
        <Animated.View
          entering={FadeIn.duration(220)}
          accessibilityViewIsModal
          style={[styles.overlay, styles.finale, { paddingBottom: insets.bottom + space.lg }]}
        >
          <Animated.View
            entering={FadeInDown.springify().damping(18)}
            onLayout={(e) => setPanelTop(e.nativeEvent.layout.y)}
            style={{ width: '100%' }}
          >
            <Panel style={styles.sheet}>
              <T v="label" style={{ textAlign: 'center', color: theme.accent }}>
                {t(`reason.${over.reason}` as 'reason.miss')}
              </T>
              <View style={{ alignItems: 'center' }}>
                <T style={styles.bigScore}>{fmt(s.score)}</T>
                {over.newBest && (
                  <View style={[styles.badge, { backgroundColor: color.gold }]}>
                    <Ionicons name="trophy" size={13} color={color.goldInk} />
                    <T v="label" style={{ color: color.goldInk }}>
                      {t('newBest')}
                    </T>
                  </View>
                )}
              </View>

              <View style={styles.stats}>
                <Stat label={t('floors')} value={String(s.blocks.length)} />
                <View style={styles.divider} />
                <Stat label={t('perfects')} value={String(s.perfects)} />
                <View style={styles.divider} />
                <Stat label={t('bestCombo')} value={`×${s.bestCombo}`} />
              </View>

              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('home')}
                  onPress={() => {
                    tapFeedback();
                    onResults(exit)();
                  }}
                  style={styles.square}
                >
                  <Ionicons name="home-outline" size={22} color={color.text} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('share')}
                  disabled={sharing || !bold || !semi}
                  onPress={() => {
                    tapFeedback();
                    onResults(share)();
                  }}
                  style={styles.square}
                >
                  {sharing ? (
                    <ActivityIndicator color={color.text} />
                  ) : (
                    <Ionicons
                      name={Platform.OS === 'ios' ? 'share-outline' : 'share-social-outline'}
                      size={22}
                      color={color.text}
                    />
                  )}
                </Pressable>
                <Button
                  title={t('playAgain')}
                  icon="reload"
                  onPress={onResults(restart)}
                  style={{ flex: 1, backgroundColor: theme.accent, paddingHorizontal: space.md }}
                />
              </View>
            </Panel>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function QuickToggle({
  icon,
  label,
  on,
  accent,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  on: boolean;
  accent: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={{ alignItems: 'center', gap: 6, flex: 1 }}
    >
      <View style={[styles.quickBtn, on && { backgroundColor: accent + '26', borderColor: accent }]}>
        <Ionicons name={icon} size={22} color={on ? accent : color.textFaint} />
      </View>
      <T v="caption" faint={!on} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T v="number">{value}</T>
      <T v="caption" faint numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

function TutorialHint({ text, sub }: { text: string; sub: string }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(withSequence(withTiming(-8, { duration: 520 }), withTiming(0, { duration: 520 })), -1);
  }, [y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View entering={FadeIn.delay(400)} exiting={FadeOut} pointerEvents="none" style={styles.tutorial}>
      <Animated.View style={a}>
        <Ionicons name="hand-left-outline" size={34} color={color.text} />
      </Animated.View>
      <T v="heading" style={{ textAlign: 'center' }}>
        {text}
      </T>
      <T v="caption" muted style={{ textAlign: 'center' }}>
        {sub}
      </T>
    </Animated.View>
  );
}

// kalan haklar: kaybedilen kalp büyüyüp söner, yerinde boş kontur kalır
function Hearts({ lives, reduced }: { lives: number; reduced: boolean }) {
  return (
    <View style={styles.hearts} accessible accessibilityLabel={`${lives} / ${LIVES_MAX}`}>
      {Array.from({ length: LIVES_MAX }, (_, i) => (
        <Heart key={i} alive={i < lives} reduced={reduced} />
      ))}
    </View>
  );
}

function Heart({ alive, reduced }: { alive: boolean; reduced: boolean }) {
  const k = useSharedValue(alive ? 1 : 0);
  useEffect(() => {
    if (reduced) k.value = alive ? 1 : 0;
    else if (alive) k.value = withSpring(1, { damping: 11, stiffness: 220 });
    else k.value = withSequence(withTiming(1.55, { duration: 130 }), withTiming(0, { duration: 340 }));
  }, [alive, reduced, k]);
  const a = useAnimatedStyle(() => ({
    opacity: Math.min(1, k.value),
    transform: [{ scale: k.value }],
  }));
  return (
    <View style={styles.heart}>
      <Ionicons name="heart-outline" size={20} color="rgba(255,255,255,0.85)" style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, a]}>
        <Ionicons name="heart" size={20} color={color.heart} />
      </Animated.View>
    </View>
  );
}

// kombonun kalan süresi; oyun durumundan her karede okunur
function ComboMeter({ game, tint }: { game: { current: GameState }; tint: string }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      fill.value = game.current.comboT / COMBO_TIME;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [game, fill]);
  const a = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={styles.comboTrack}>
      <Animated.View style={[styles.comboFill, { backgroundColor: tint }, a]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  hud: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: space.lg },
  hudRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  side: { width: 96 },
  hudText: { color: color.onScene, textShadowColor: 'rgba(0,30,60,0.35)', textShadowRadius: 6 },
  hearts: { flexDirection: 'row', gap: 4, marginTop: 8 },
  heart: { width: 20, height: 20 },
  scoreBox: { alignItems: 'flex-end', paddingTop: 4 },
  floorsBox: { alignItems: 'center' },
  floorsNum: {
    fontWeight: font.black,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1.5,
    color: color.onScene,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,30,60,0.35)',
    textShadowRadius: 8,
  },
  comboTrack: {
    width: 64,
    height: 3,
    borderRadius: 2,
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.4)',
    overflow: 'hidden',
  },
  comboFill: { height: '100%', borderRadius: 2 },
  // kuleyi kapatmasın diye altta ve küçük
  popup: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space.lg },
  popupText: {
    fontWeight: font.black,
    fontSize: 18,
    // body stilinin satır yüksekliği yazıyı kesmesin
    lineHeight: 26,
    paddingHorizontal: space.md,
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.scrim,
    justifyContent: 'flex-end',
    padding: space.lg,
  },
  finale: { backgroundColor: 'rgba(0,0,0,0.08)' }, // kule görünür kalsın
  sheet: { padding: space.xl, gap: space.lg },
  bigScore: {
    fontWeight: font.black,
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -2,
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 24,
    borderRadius: radius.pill,
    marginTop: 4,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.bg,
  },
  divider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: color.borderStrong },
  hudWeather: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  ghostRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  ghostChip: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: color.floating,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  weatherBanner: {
    position: 'absolute',
    top: '30%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: color.floating,
  },
  square: {
    height: 54,
    minWidth: 54,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceStrong,
  },
  quick: { flexDirection: 'row', gap: space.sm },
  quickBtn: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.border,
  },
  tutorial: {
    position: 'absolute',
    alignSelf: 'center',
    top: '52%',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    marginHorizontal: space.xl,
    borderRadius: radius.xl,
    backgroundColor: color.floating,
  },
});
