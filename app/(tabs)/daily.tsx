import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ViewInstance,
} from 'react-native';
import { WEATHER, createGame } from '@/engine';
import { useT } from '@/i18n';
import { STREET_LAND_MS, STREET_PAD, StreakStreet, streetRoof } from '@/render/DailyArt';
import { MissionArt } from '@/render/MissionArt';
import { adsAvailable, rewardedReady, showRewarded } from '@/services/ads';
import { dropFeedback, rewardFeedback, tapFeedback } from '@/services/feedback';
import { dailySeed } from '@/state/daily';
import { modeFor, type MissionKind } from '@/state/missions';
import {
  AD_TOKENS,
  DAILY_REWARDS,
  PRO_GIFT,
  adTokensLeft,
  claimDaily,
  claimMission,
  claimProGift,
  dailyStatus,
  grantAdTokens,
  missionView,
  proGiftReady,
  useIsPro,
  useLook,
  useProgress,
  useSettings,
  type DailyStatus,
  type MissionView,
} from '@/state/store';
import { Balance, touchPoint, useCoinFlight } from '@/ui/Balance';
import { Capsule, Coin, T } from '@/ui/components';
import { FocusBar } from '@/ui/FocusBar';
import { useBarSpace } from '@/ui/GlassTabBar';
import { CARD, Page } from '@/ui/Page';
import { color, font, radius, space } from '@/ui/tokens';
import { useCalm } from '@/ui/useCalm';
import { useToday } from '@/ui/useToday';

const ART = 44;

const HINT: Partial<Record<MissionKind, 'hint.perfectStreak' | 'hint.perfects' | 'hint.scoreRun'>> = {
  perfectStreak: 'hint.perfectStreak',
  perfects: 'hint.perfects',
  scoreRun: 'hint.scoreRun',
};

export default function Daily() {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const barSpace = useBarSpace();
  const p = useProgress();
  const pro = useIsPro();
  const ghost = !!p.ghosts[useSettings().difficulty];
  const { theme, skin, crane } = useLook();
  const calm = useCalm();
  const { dock, fly, layer } = useCoinFlight();
  const scene = useRef<ViewInstance>(null);
  const [busy, setBusy] = useState(false);
  // Ödül basıldığı an kaydedilir; yazılar ise kat yerine oturunca değişir.
  const [falling, setFalling] = useState<DailyStatus | null>(null);

  const today = useToday();
  const real = dailyStatus(p);
  const st = falling ?? real;
  const missions = missionView(p);
  const adsLeft = adTokensLeft(p);
  const weather = useMemo(() => createGame(dailySeed(today), 'normal').weather, [today]);
  const todayBest = p.daily?.date === today ? p.daily.best : 0;
  const fmt = (n: number) => n.toLocaleString(t.locale);

  const street = {
    theme,
    skin,
    width: width - space.lg * 2,
    height: Math.round(Math.max(208, Math.min(268, height * 0.28))),
    day: st.day,
  };

  const won = (n: number, e?: GestureResponderEvent) => {
    if (n <= 0) return;
    rewardFeedback();
    fly(n, e && touchPoint(e));
  };

  // vinç günün katını bırakır, jetonlar oturan katın çatısından kalkar
  const collect = (times: number) => {
    const n = claimDaily(times);
    if (n <= 0) return;
    if (calm) {
      won(n);
      return;
    }
    setFalling(st);
    dropFeedback();
    setTimeout(() => {
      setFalling(null);
      rewardFeedback();
    }, STREET_LAND_MS);
    const roof = streetRoof(street);
    scene.current?.measureInWindow((x, y) => fly(n, { x: x + roof.x, y: y + roof.y }, STREET_LAND_MS));
  };

  const withAd = async (fn: () => void) => {
    if (busy) return;
    if (!rewardedReady()) {
      Alert.alert(t('freeTokens'), t('adNotReady'));
      return;
    }
    setBusy(true);
    const ok = await showRewarded();
    setBusy(false);
    if (ok) fn();
  };

  // görevin nasıl yapılacağı; ilerleme başlayınca yerini sayaca bırakır
  const hintFor = (kind: MissionKind) => {
    if (kind === 'ghostBeat') return ghost ? undefined : t('ghostLocked');
    if (kind === 'weatherFloors')
      return t(modeFor(kind, weather, ghost) === 'daily' ? 'hint.weatherToday' : 'hint.weather');
    return HINT[kind] && t(HINT[kind]);
  };

  const play = (kind: MissionKind) =>
    router.push({ pathname: '/play', params: { mode: modeFor(kind, weather, ghost) } });

  const week = DAILY_REWARDS.length;
  const full = st.claimedToday && st.day === week;
  const nextGift = new Date(p.proGiftAt + 7 * 864e5).toLocaleDateString(t.locale, { day: 'numeric', month: 'long' });
  const sky = t(`today.${weather}` as 'today.clear');

  return (
    <>
      <FocusBar style="dark" />
      <Page
        title={t('dailyTitle')}
        right={<Balance dock={dock} onPress={() => router.push('/shop')} />}
        bottom={barSpace}
        footer={layer}
      >
        {/* haftanın sokağı */}
        <View style={styles.card}>
          <View ref={scene} collapsable={false}>
            <StreakStreet {...street} crane={crane} done={real.claimedToday} calm={calm} />
          </View>
          <View
            style={styles.days}
            accessible
            accessibilityLabel={t('streakSaid', { n: st.day, r: st.reward, last: DAILY_REWARDS[week - 1] })}
          >
            {DAILY_REWARDS.map((n, i) => (
              <Day
                key={i}
                reward={n}
                today={i + 1 === st.day}
                done={i + 1 < st.day || (i + 1 === st.day && st.claimedToday)}
              />
            ))}
          </View>
          <View style={styles.action}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading">
                {full ? t('streetFull') : st.claimedToday ? t('streakDone') : t('streakDay', { n: st.day })}
              </T>
              <T v="caption" muted>
                {full
                  ? t('streetNew')
                  : st.claimedToday
                    ? t('streakNext', { n: DAILY_REWARDS[st.day] })
                    : t(
                        !st.claimable
                          ? 'comeBackTomorrow'
                          : st.day > 1
                            ? 'streakHint'
                            : p.streak.last
                              ? 'streakAgain'
                              : 'streakFirst'
                      )}
              </T>
            </View>
            {st.claimable ? (
              <Capsule
                title={t('collect')}
                label={t('collectN', { n: st.reward })}
                coins={st.reward}
                tint={color.accent}
                big
                onPress={() => collect(1)}
              />
            ) : (
              st.claimedToday && <Tick />
            )}
          </View>
          {st.claimable && rewardedReady() && (
            <View style={styles.double}>
              <Capsule title={t('claimDouble')} icon="play-circle-outline" onPress={() => withAd(() => collect(2))} />
            </View>
          )}
          {pro && (
            <View style={styles.gift}>
              <Ionicons name="diamond" size={20} color={color.goldIcon} />
              <T v="body" style={{ flex: 1 }}>
                {t('proGiftTitle')}
              </T>
              {proGiftReady(p) ? (
                <Capsule
                  title={t('collect')}
                  label={`${t('proGiftTitle')}, ${t('collectN', { n: PRO_GIFT })}`}
                  coins={PRO_GIFT}
                  tint={color.accent}
                  onPress={(e) => won(claimProGift() ? PRO_GIFT : 0, e)}
                />
              ) : (
                <T v="caption" muted accessibilityLabel={t('proGiftNext', { date: nextGift })}>
                  {nextGift}
                </T>
              )}
            </View>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <View style={styles.head}>
            <T v="heading" accessibilityRole="header">
              {t('today')}
            </T>
            <T v="caption" muted>
              {t(missions.every((m) => m.claimed) ? 'missionsDone' : 'missionsHint')}
            </T>
          </View>
          <View style={styles.card}>
            <Task
              art={<MissionArt kind="tower" theme={theme} skin={skin} weather={weather} size={ART} />}
              title={t('daily')}
              said={todayBest ? t('todayBest', { n: fmt(todayBest) }) : sky}
              onPlay={() => play('dailyPlay')}
            >
              <T v="caption" muted>
                {todayBest
                  ? t('todayBest', { n: fmt(todayBest) })
                  : WEATHER[weather].score > 1
                    ? `${sky}, ${t('weatherBonus', { n: fmt(WEATHER[weather].score) })}`
                    : sky}
              </T>
            </Task>
            {missions.map((m, i) => (
              <MissionRow
                key={m.id}
                mission={m}
                art={<MissionArt kind={m.kind} theme={theme} skin={skin} weather={weather} size={ART} />}
                hint={hintFor(m.kind)}
                last={i === missions.length - 1}
                onPlay={() => play(m.kind)}
                onClaim={(e) => won(claimMission(m.id), e)}
              />
            ))}
          </View>
        </View>

        {adsAvailable() && (
          <View style={[styles.card, styles.row]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading">{t('watchForTokens', { n: AD_TOKENS })}</T>
              <T v="caption" muted>
                {adsLeft > 0 ? t('adsLeftToday', { n: adsLeft }) : t('comeBackTomorrow')}
              </T>
            </View>
            <Capsule
              title={t('collect')}
              coins={AD_TOKENS}
              tint={color.accent}
              disabled={adsLeft <= 0}
              busy={busy}
              onPress={() => withAd(() => won(grantAdTokens()))}
            />
          </View>
        )}
      </Page>
    </>
  );
}

// toplanmış ödülün işareti, satırlardaki oynat düğmesiyle aynı hizada
const Tick = () => (
  <View style={[styles.go, { backgroundColor: 'transparent' }]}>
    <Ionicons name="checkmark" size={24} color={color.textFaint} />
  </View>
);

// binanın altındaki ödül: toplananlar işaretli, bugünkü gri kapsülde
function Day({ reward, today, done }: { reward: number; today: boolean; done: boolean }) {
  return (
    <View style={styles.day}>
      <View style={[styles.reward, { backgroundColor: today && !done ? color.surfaceStrong : color.surface }]}>
        {done ? <Ionicons name="checkmark" size={14} color={color.textFaint} /> : <Coin size={14} />}
        <T v="caption" maxFontSizeMultiplier={1.1} style={[styles.rewardText, done && { color: color.textFaint }]}>
          {reward}
        </T>
      </View>
    </View>
  );
}

function MissionRow({
  mission: m,
  hint,
  onClaim,
  ...rest
}: {
  mission: MissionView;
  art: ReactNode;
  hint?: string;
  last: boolean;
  onPlay: () => void;
  onClaim: (e: GestureResponderEvent) => void;
}) {
  const t = useT();
  const fmt = (n: number) => n.toLocaleString(t.locale);
  const now = fmt(Math.min(m.progress, m.target));
  const title = t(`mission.${m.kind}` as 'mission.games', { n: fmt(m.target) });
  return (
    <Task
      {...rest}
      title={title}
      said={[m.progress > 0 ? t('countSaid', { n: now, of: fmt(m.target) }) : hint, t('nTokens', { n: m.reward })]
        .filter(Boolean)
        .join(', ')}
      state={m.claimed ? 'claimed' : m.done ? 'done' : 'open'}
      reward={m.reward}
      onClaim={onClaim}
    >
      {!m.done && (
        <View style={styles.meta}>
          <Coin size={14} />
          <T v="caption" style={{ fontWeight: font.semibold }}>
            {m.reward}
          </T>
          {m.progress > 0 ? (
            <>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(m.progress / m.target) * 100}%` }]} />
              </View>
              <T v="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {now}/{fmt(m.target)}
              </T>
            </>
          ) : (
            hint && (
              <T v="caption" muted style={{ flex: 1 }}>
                {hint}
              </T>
            )
          )}
        </View>
      )}
    </Task>
  );
}

// Bugün yapılacak bir şey. Satıra dokununca ona uygun oyun açılır, bitince yerine
// ödülü toplama düğmesi gelir.
function Task({
  art,
  title,
  said,
  state = 'open',
  reward = 0,
  last,
  onPlay,
  onClaim,
  children,
}: {
  art: ReactNode;
  title: string;
  said: string;
  state?: 'open' | 'done' | 'claimed';
  reward?: number;
  last?: boolean;
  onPlay: () => void;
  onClaim?: (e: GestureResponderEvent) => void;
  children?: ReactNode;
}) {
  const t = useT();
  const open = state === 'open';
  return (
    <Pressable
      disabled={!open}
      accessible={state !== 'done'}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={state === 'claimed' ? `${title}, ${t('collected')}` : `${title}, ${said}`}
      accessibilityHint={open ? t('play') : undefined}
      onPress={() => {
        tapFeedback();
        onPlay();
      }}
      style={({ pressed }) => [styles.task, pressed && { backgroundColor: color.bg }]}
    >
      <View style={styles.art}>{art}</View>
      <View style={[styles.taskBody, !last && styles.line]}>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="body" style={[{ lineHeight: 20 }, state === 'claimed' && { color: color.textFaint }]}>
            {title}
          </T>
          {children}
        </View>
        {open ? (
          <View style={styles.go}>
            <Ionicons name="play" size={15} color={color.text} style={{ marginLeft: 2 }} />
          </View>
        ) : state === 'claimed' ? (
          <Tick />
        ) : (
          <Capsule
            title={t('collect')}
            label={`${title}, ${t('collectN', { n: reward })}`}
            coins={reward}
            tint={color.accent}
            onPress={onClaim!}
          />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: CARD,
  days: { flexDirection: 'row', paddingHorizontal: STREET_PAD, paddingTop: 10 },
  day: { flex: 1, alignItems: 'center' },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 40,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
  },
  rewardText: { fontSize: 14, fontWeight: font.semibold, fontVariant: ['tabular-nums'] },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72, // düğme işarete dönünce kart kısalmasın
    paddingTop: 10,
    paddingBottom: space.lg,
    paddingHorizontal: space.lg,
  },
  double: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  gift: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 58,
    marginLeft: space.lg,
    paddingVertical: 8,
    paddingRight: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.borderStrong,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: space.xxl,
  },
  task: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
  taskBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 68,
    paddingVertical: 10,
    paddingRight: space.lg,
  },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.borderStrong },
  art: { borderRadius: radius.md, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  track: { width: 64, height: 5, marginLeft: 6, borderRadius: 3, backgroundColor: color.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: color.accent },
  go: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceStrong,
  },
});
