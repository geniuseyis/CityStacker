import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { ProArt, StyleScene, StyleShelf, StyleTile } from '@/render/ShopArt';
import { adsAvailable, rewardedReady, showRewarded } from '@/services/ads';
import { rewardFeedback, tapFeedback } from '@/services/feedback';
import { buy, restorePurchases, useShop } from '@/services/purchases';
import { CRANES, SKINS, offerFor, skinByKey, type CraneColor, type Skin } from '@/state/cosmetics';
import { STARTER_ID, STARTER_TOKENS } from '@/state/receipts';
import {
  AD_TOKENS,
  PRO_GIFT,
  adTokensLeft,
  buyCosmetic,
  grantAdTokens,
  owns,
  updateSettings,
  useIsPro,
  useLook,
  useProgress,
  useSettings,
} from '@/state/store';
import { Coin, IconButton, Press, T } from '@/ui/components';
import { FocusBar } from '@/ui/FocusBar';
import { useBarSpace } from '@/ui/GlassTabBar';
import { leave } from '@/ui/nav';
import { color, font, radius, space } from '@/ui/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Item = Skin | CraneColor;

const isCrane = (x: Item): x is CraneColor => 'color' in x;
const wear = (x: Item) => updateSettings(isCrane(x) ? { crane: x.key } : { skin: x.key });

const TILE_W = 88;
const TILE_H = 96;
const TILE_R = 16;
const TILE_GAP = 6;
const RING = 5; // seçim halkası ve içindeki boşluk
const PRO_ART = 132;

export default function Shop() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const modal = usePathname() === '/store'; // oyun içinden açılan pencere
  const barSpace = useBarSpace();
  const bottom = modal ? insets.bottom + space.xl : barSpace;
  const p = useProgress();
  const pro = useIsPro();
  const look = useLook();
  const { theme } = look;
  const systemCalm = useReducedMotion();
  const calm = useSettings().reducedMotion || systemCalm;
  const shop = useShop();
  const scroll = useRef<ScrollViewInstance>(null);
  const packsY = useRef(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const adsLeft = adTokensLeft(p);
  const cardW = width - space.lg * 2;

  // satılmayan ürünün stili rafa konmaz
  const skins = SKINS.filter(
    (sk) =>
      owns(p, sk) ||
      'tokens' in sk.unlock ||
      ('pro' in sk.unlock && shop.plans.length > 0) ||
      ('starter' in sk.unlock && shop.starter)
  );

  // Son dokunulan ürün. Sahip olunan hemen giyilir, olunmayan yalnızca sahnede denenir.
  const [pickedId, setPickedId] = useState<string | null>(null);
  const item: Item = [...skins, ...CRANES].find((x) => x.id === pickedId) ?? skinByKey(look.skin);
  const inUse = isCrane(item) ? look.crane.key === item.key : look.skin === item.key;
  const offer = offerFor(item, owns(p, item), inUse, p.tokens);
  const skin = isCrane(item) ? look.skin : item.key;
  const crane = isCrane(item) ? item : look.crane;

  const skinName = (sk: Skin) => t(`skin.${sk.key}` as 'skin.classic');
  const craneName = (cr: CraneColor) => {
    const name = t(`crane.${cr.key}` as 'crane.red');
    return cr.color ? t('craneNamed', { name }) : name;
  };

  const pick = (x: Item) => {
    setPickedId(x.id);
    if (owns(p, x)) wear(x);
  };

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1700);
  };

  const purchase = async (id: string, tokens: number) => {
    if (busy) return;
    setBusy(id);
    const r = await buy(id);
    setBusy(null);
    if (r.ok) {
      rewardFeedback();
      flash(t('tokensAdded', { n: tokens }));
      // paketteki stil denenirken alındıysa kulede kalsın
      if (id === STARTER_ID && 'starter' in item.unlock) wear(item);
    } else if (r.reason !== 'cancelled') {
      Alert.alert(
        t('dockShop'),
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

  const spend = () => {
    if (!buyCosmetic(item)) return;
    wear(item);
    rewardFeedback();
  };

  const findTokens = () => {
    if (shop.packs.length > 0) scroll.current?.scrollTo({ y: packsY.current, animated: !calm });
    else router.push('/daily');
  };

  const watchAd = async () => {
    if (busy || adsLeft <= 0) return;
    if (!rewardedReady()) {
      Alert.alert(t('freeTokens'), t('adNotReady'));
      return;
    }
    setBusy('ad');
    const ok = await showRewarded();
    setBusy(null);
    if (ok) {
      const n = grantAdTokens();
      if (n) flash(t('tokensAdded', { n }));
    }
  };

  const restore = async () => {
    const r = await restorePurchases();
    Alert.alert(t('restore'), r.ok ? (r.restored ? t('thanks') : t('restoredNone')) : t('purchaseUnavailable'));
  };

  const price = 'tokens' in item.unlock ? item.unlock.tokens : 0;
  const status = {
    inUse: t('inUse'),
    use: t('tapToUse'),
    buy: t('previewing'),
    short: t('notEnough', { n: price - p.tokens }),
    pro: t('withPro'),
    starter: t('inStarter'),
  }[offer];

  const action = {
    inUse: <Ionicons name="checkmark-circle" size={28} color={theme.accent} />,
    use: <Capsule title={t('use')} tint={theme.accent} onPress={() => wear(item)} />,
    buy: <Capsule title={t('buyFor', { n: price })} tint={theme.accent} onPress={spend} />,
    short: <Capsule title={t(shop.packs.length > 0 ? 'getTokens' : 'earnTokens')} onPress={findTokens} />,
    pro: <Capsule title={t('proCta')} icon="diamond" gold onPress={() => router.push('/pro')} />,
    starter: (
      <Capsule
        title={shop.price(STARTER_ID)}
        label={`${t('starterTitle')}, ${shop.price(STARTER_ID)}`}
        tint={theme.accent}
        busy={busy === STARTER_ID}
        onPress={() => purchase(STARTER_ID, STARTER_TOKENS)}
      />
    ),
  }[offer];

  const lead = shop.plans.find((x) => x.plan === 'monthly') ?? shop.plans[0];
  const leadPrice = lead && shop.price(lead.id) + (lead.plan === 'lifetime' ? '' : t(`unit.${lead.plan}`));
  const perks: { icon: IconName; text: string }[] = [
    { icon: 'heart', text: t('perkFreeLife') },
    { icon: 'gift', text: t('perkWeekly', { n: PRO_GIFT }) },
    { icon: 'partly-sunny', text: t('perkSkies') },
    { icon: 'business', text: t('perkGold') },
  ];

  const packs = shop.packs.length > 0 && (
    <View key="packs" style={styles.section} onLayout={(e) => (packsY.current = e.nativeEvent.layout.y)}>
      <View style={{ paddingHorizontal: space.lg, gap: space.xs }}>
        <T v="heading" accessibilityRole="header">
          {t('shopTitle')}
        </T>
        <T v="caption" muted style={{ lineHeight: 18 }}>
          {t('shopHint')}
        </T>
      </View>
      <View style={styles.grid}>
        {shop.packs.map((pack, i) => (
          <Press
            key={pack.id}
            label={`${pack.tokens} ${t('tokens')}, ${shop.price(pack.id)}`}
            onPress={() => purchase(pack.id, pack.tokens)}
            style={styles.pack}
          >
            <CoinStack count={Math.min(4, 1 + i)} />
            <T style={styles.amount}>{pack.tokens}</T>
            <T v="caption" faint>
              {pack.bonus ? t('bonusPct', { n: pack.bonus }) : t('tokens')}
            </T>
            <View style={[styles.packPrice, { backgroundColor: theme.accent }]}>
              {busy === pack.id ? (
                <ActivityIndicator color={color.accentInk} size="small" />
              ) : (
                <T v="heading" style={styles.packPriceText}>
                  {shop.price(pack.id)}
                </T>
              )}
            </View>
          </Press>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <FocusBar style="dark" />
      <View style={styles.header}>
        <T v="title" accessibilityRole="header" style={{ flex: 1 }}>
          {t('dockShop')}
        </T>
        <View style={styles.balance} accessible accessibilityLabel={`${t('balance')}: ${p.tokens} ${t('tokens')}`}>
          <Coin size={18} />
          <T v="heading" style={{ fontVariant: ['tabular-nums'] }}>
            {p.tokens.toLocaleString(t.locale)}
          </T>
        </View>
        {modal && <IconButton icon="close" label={t('back')} size={38} onPress={leave} />}
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ paddingTop: space.md, paddingBottom: bottom + space.lg, gap: space.xl }}
          showsVerticalScrollIndicator={false}
        >
          {/* oyunun içinden jeton için gelindi, paketler önce */}
          {modal && packs}

          <View style={{ gap: space.lg }}>
            <View style={[styles.card, styles.inset]}>
              <StyleScene
                theme={theme}
                skin={skin}
                crane={crane}
                width={cardW}
                height={Math.round(Math.max(172, Math.min(232, height * 0.25)))}
                calm={calm}
              />
              <View style={styles.action}>
                <View style={{ flex: 1 }}>
                  <T v="heading" numberOfLines={1}>
                    {isCrane(item) ? craneName(item) : skinName(item)}
                  </T>
                  <T v="caption" muted numberOfLines={1}>
                    {status}
                  </T>
                </View>
                {action}
              </View>
            </View>

            <View style={{ gap: space.sm }}>
              <T v="heading" accessibilityRole="header" style={styles.railTitle}>
                {t('skinsTitle')}
              </T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                <View style={styles.shelf} pointerEvents="none">
                  <StyleShelf
                    theme={theme}
                    skins={skins.map((sk) => sk.key)}
                    width={TILE_W}
                    height={TILE_H}
                    gap={RING * 2 + TILE_GAP}
                    round={TILE_R}
                  />
                </View>
                {skins.map((sk) => {
                  const o = offerFor(sk, owns(p, sk), look.skin === sk.key, p.tokens);
                  return (
                    <SkinTile
                      key={sk.id}
                      skin={sk}
                      name={skinName(sk)}
                      accent={theme.accent}
                      on={skin === sk.key}
                      worn={o === 'inUse'}
                      owned={o === 'inUse' || o === 'use'}
                      onPress={() => pick(sk)}
                    />
                  );
                })}
              </ScrollView>
            </View>

            <View style={[styles.card, styles.inset, styles.cranes]}>
              <T
                v="heading"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{ flex: 1, marginRight: space.sm }}
              >
                {t('cranesTitle')}
              </T>
              {CRANES.map((cr) => {
                const owned = owns(p, cr);
                const cost = 'tokens' in cr.unlock ? cr.unlock.tokens : 0;
                return (
                  <Press
                    key={cr.id}
                    label={owned ? craneName(cr) : `${craneName(cr)}, ${cost} ${t('tokens')}`}
                    selected={look.crane.key === cr.key}
                    hitSlop={3}
                    onPress={() => pick(cr)}
                    style={[styles.swatchRing, crane.key === cr.key && { borderColor: theme.accent }]}
                  >
                    <View style={[styles.swatch, { backgroundColor: cr.color ?? theme.crane }]} />
                    {!owned && (
                      <View style={styles.swatchCoin}>
                        <Coin size={13} />
                      </View>
                    )}
                  </Press>
                );
              })}
            </View>
          </View>

          {pro ? (
            <LinkRow icon="diamond" title={t('pro')} sub={t('proActive')} gold onPress={() => router.push('/pro')} />
          ) : lead ? (
            <Press
              label={[t('pro'), ...perks.map((x) => x.text), leadPrice, t('proCta')].join(', ')}
              onPress={() => router.push('/pro')}
              style={[styles.card, styles.inset]}
            >
              <ProArt width={cardW} height={PRO_ART} />
              <View style={styles.proBody}>
                <T v="heading" style={styles.proTitle}>
                  {t('pro')}
                </T>
                <View style={{ gap: 10 }}>
                  {perks.map((x) => (
                    <Perk key={x.icon} {...x} />
                  ))}
                </View>
                <View style={styles.proFoot}>
                  <View style={{ flex: 1 }}>
                    <T v="heading" style={{ fontVariant: ['tabular-nums'] }}>
                      {leadPrice}
                    </T>
                    <T v="caption" muted>
                      {t(lead.plan === 'lifetime' ? 'per.lifetime' : 'cancelAnytime')}
                    </T>
                  </View>
                  <View style={[styles.capsule, styles.capsuleBig, { backgroundColor: color.gold }]}>
                    <T v="heading" style={{ color: color.goldInk, fontWeight: font.bold }}>
                      {t('proCta')}
                    </T>
                  </View>
                </View>
              </View>
            </Press>
          ) : null}

          {shop.starter && !p.starter && (
            <View style={[styles.card, styles.inset, styles.row]}>
              <View style={styles.thumb}>
                <StyleTile theme={theme} skin="copper" size={68} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="heading">{t('starterTitle')}</T>
                <T v="caption" muted style={{ lineHeight: 17 }}>
                  {t('starterSub', { n: STARTER_TOKENS })}
                </T>
              </View>
              <Capsule
                title={shop.price(STARTER_ID)}
                label={`${t('starterTitle')}, ${shop.price(STARTER_ID)}`}
                tint={theme.accent}
                busy={busy === STARTER_ID}
                onPress={() => purchase(STARTER_ID, STARTER_TOKENS)}
              />
            </View>
          )}

          {!modal && packs}

          {adsAvailable() && (
            <View style={[styles.card, styles.inset, styles.row]}>
              <View style={styles.rowIcon}>
                <Ionicons name="play" size={18} color={color.goldIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="heading">{t('watchForTokens', { n: AD_TOKENS })}</T>
                <T v="caption" muted>
                  {adsLeft > 0 ? t('adsLeftToday', { n: adsLeft }) : t('comeBackTomorrow')}
                </T>
              </View>
              <Capsule
                title={t('freeTokens')}
                tint={theme.accent}
                disabled={adsLeft <= 0}
                busy={busy === 'ad'}
                onPress={watchAd}
              />
            </View>
          )}

          {!modal && (
            <LinkRow icon="gift" title={t('earnTokens')} sub={t('earnHint')} onPress={() => router.push('/daily')} />
          )}

          {shop.open && (
            <View style={[styles.inset, { gap: space.sm, alignItems: 'center' }]}>
              <Press label={t('restore')} onPress={restore} hitSlop={8} style={{ padding: space.sm }}>
                <T v="label" muted>
                  {t('restore')}
                </T>
              </Press>
              <T v="caption" faint style={{ textAlign: 'center' }}>
                {t('storeNote')} {(shop.packs.length > 0 || shop.starter) && t('tokenNote')}
              </T>
            </View>
          )}
        </ScrollView>
        {/* kayan içerik başlığın altında keskin kesilmesin */}
        <LinearGradient colors={[color.bg, 'rgba(242,242,247,0)']} style={styles.fade} pointerEvents="none" />
      </View>

      {toast && (
        <Animated.View entering={ZoomIn.springify()} style={[styles.toast, { bottom }]}>
          <Coin size={18} />
          <T v="heading" style={{ fontSize: 15 }}>
            {toast}
          </T>
        </Animated.View>
      )}
    </View>
  );
}

// tek satırlık yuvarlak düğme; tint verilmezse gri zemin üstünde koyu yazı
function Capsule({
  title,
  onPress,
  label = title,
  tint,
  gold,
  icon,
  busy,
  disabled,
}: {
  title: string;
  onPress: () => void;
  label?: string;
  tint?: string;
  gold?: boolean;
  icon?: IconName;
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
      style={[styles.capsule, { backgroundColor: gold ? color.gold : (tint ?? color.surfaceStrong) }]}
    >
      {busy ? (
        <ActivityIndicator color={ink} size="small" />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={14} color={ink} />}
          <T v="label" numberOfLines={1} style={{ color: ink, fontSize: 15, fontWeight: font.bold }}>
            {title}
          </T>
        </>
      )}
    </Press>
  );
}

// resmi arkadaki ortak tuvalde (StyleShelf); burada halka, ad ve fiyat var
function SkinTile({
  skin,
  name,
  accent,
  on,
  worn,
  owned,
  onPress,
}: {
  skin: Skin;
  name: string;
  accent: string;
  on: boolean;
  worn: boolean;
  owned: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const u = skin.unlock;
  let tag: ReactNode;
  let said: string;
  if (owned) {
    said = t(worn ? 'inUse' : 'tapToUse');
    tag = (
      <T
        v="caption"
        numberOfLines={1}
        style={[{ fontSize: 12, color: color.textMuted }, worn && { color: color.text, fontWeight: font.semibold }]}
      >
        {said}
      </T>
    );
  } else if ('tokens' in u) {
    said = `${u.tokens} ${t('tokens')}`;
    tag = (
      <View style={styles.cost}>
        <Coin size={13} />
        <T v="caption" style={{ fontWeight: font.semibold }}>
          {u.tokens}
        </T>
      </View>
    );
  } else if ('pro' in u) {
    said = t('withPro');
    tag = (
      <View style={styles.cost}>
        <Ionicons name="diamond" size={11} color={color.goldIcon} />
        <T v="caption" style={{ fontWeight: font.bold, color: color.goldText }}>
          Pro
        </T>
      </View>
    );
  } else {
    said = t('inStarter');
    tag = (
      <T v="caption" muted numberOfLines={1} style={{ fontSize: 12 }}>
        {t('starterOnly')}
      </T>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${said}`}
      accessibilityState={{ selected: worn }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={styles.tile}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.tileRing, on && { borderColor: accent }]}>
            <View style={[styles.tileArt, pressed && { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
            {worn && (
              <View style={[styles.check, { backgroundColor: accent }]}>
                <Ionicons name="checkmark" size={13} color={color.accentInk} />
              </View>
            )}
          </View>
          <T v="caption" numberOfLines={1} style={{ fontWeight: font.semibold, marginTop: 6 }}>
            {name}
          </T>
          <View style={styles.tagLine}>{tag}</View>
        </>
      )}
    </Pressable>
  );
}

function Perk({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.perk}>
      <Ionicons name={icon} size={18} color={color.goldIcon} style={{ width: 22, textAlign: 'center' }} />
      <T v="body" style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>
        {text}
      </T>
    </View>
  );
}

function LinkRow({
  icon,
  title,
  sub,
  gold,
  onPress,
}: {
  icon: IconName;
  title: string;
  sub: string;
  gold?: boolean;
  onPress: () => void;
}) {
  return (
    <Press label={`${title}, ${sub}`} onPress={onPress} style={[styles.card, styles.inset, styles.row]}>
      <View style={[styles.rowIcon, gold && { backgroundColor: color.gold }]}>
        <Ionicons name={icon} size={18} color={gold ? color.goldInk : color.goldIcon} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="heading">{title}</T>
        <T v="caption" muted>
          {sub}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={color.textFaint} />
    </Press>
  );
}

// paket büyüdükçe üst üste binen jetonlar
function CoinStack({ count }: { count: number }) {
  return (
    <View style={{ height: 44, width: 64, marginBottom: 6 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ position: 'absolute', bottom: i * 5, left: 16 + (i % 2 ? 5 : i ? -5 : 0) }}>
          <Coin size={32} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 38,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
  },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: space.md },
  inset: { marginHorizontal: space.lg },
  section: { paddingHorizontal: space.lg, gap: space.md },

  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: color.surface },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 64,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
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
  capsuleBig: { height: 46, paddingHorizontal: 22 },
  railTitle: { paddingHorizontal: space.xxl },
  rail: { paddingHorizontal: space.lg - RING, gap: TILE_GAP },
  shelf: { position: 'absolute', left: space.lg, top: RING },
  tile: { width: TILE_W + RING * 2, alignItems: 'center' },
  tileRing: { padding: RING / 2, borderWidth: RING / 2, borderColor: 'transparent', borderRadius: TILE_R + RING },
  tileArt: { width: TILE_W, height: TILE_H, borderRadius: TILE_R },
  tagLine: { minHeight: 18, justifyContent: 'center' },
  check: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: color.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cost: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cranes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  swatchRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 31, height: 31, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  swatchCoin: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    padding: 1.5,
    borderRadius: 9,
    backgroundColor: color.surface,
  },
  proBody: { padding: space.lg, gap: space.lg },
  proTitle: { fontSize: 22, fontWeight: font.bold },
  proFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.lg },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF3D1',
  },
  thumb: { borderRadius: 14, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  pack: {
    width: '48.4%',
    alignItems: 'center',
    paddingTop: space.lg,
    paddingBottom: space.md,
    paddingHorizontal: space.md,
    borderRadius: 22,
    backgroundColor: color.surface,
    gap: 2,
  },
  amount: { fontWeight: font.black, fontSize: 28, color: color.text, fontVariant: ['tabular-nums'] },
  packPrice: {
    marginTop: space.md,
    alignSelf: 'stretch',
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packPriceText: { color: color.accentInk, fontWeight: font.bold, fontSize: 15 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
});
