import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useRef, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { CraneShelf, PLACE_MS, ProArt, StyleScene, StyleShelf, StyleTile } from '@/render/ShopArt';
import { adsAvailable, rewardedReady, showRewarded } from '@/services/ads';
import { dropFeedback, rewardFeedback } from '@/services/feedback';
import { buy, useShop } from '@/services/purchases';
import { CRANES, SKINS, offerFor, skinByKey, type CraneColor, type Skin } from '@/state/cosmetics';
import { STARTER_ID, STARTER_TOKENS } from '@/state/receipts';
import {
  AD_TOKENS,
  PRO_GIFT,
  adTokensLeft,
  buyCosmetic,
  earnToday,
  grantAdTokens,
  owns,
  updateSettings,
  useIsPro,
  useLook,
  useProgress,
} from '@/state/store';
import { Balance, touchPoint, useCoinFlight } from '@/ui/Balance';
import { Capsule, Coin, IconButton, Press, T } from '@/ui/components';
import { FocusBar } from '@/ui/FocusBar';
import { useBarSpace } from '@/ui/GlassTabBar';
import { leave } from '@/ui/nav';
import { Option, RING } from '@/ui/Option';
import { CARD, Page } from '@/ui/Page';
import { LinkRow } from '@/ui/Rows';
import { color, font, radius, space } from '@/ui/tokens';
import { useCalm } from '@/ui/useCalm';
import { useRestore } from '@/ui/useRestore';

type IconName = ComponentProps<typeof Ionicons>['name'];
type Item = Skin | CraneColor;

const isCrane = (x: Item): x is CraneColor => 'color' in x;
const wear = (x: Item) => updateSettings(isCrane(x) ? { crane: x.key } : { skin: x.key });

const TILE = 86;
const TILE_R = 16;
const CRANE_R = 14;
const GAP = 2; // komşu halkaların arası

export default function Shop() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const modal = usePathname() === '/store'; // oyun içinden açılan pencere
  const barSpace = useBarSpace();
  const p = useProgress();
  const pro = useIsPro();
  const look = useLook();
  const { theme } = look;
  const calm = useCalm();
  const { dock, fly, layer } = useCoinFlight();
  const shop = useShop();
  const scroll = useRef<ScrollViewInstance>(null);
  const packsY = useRef(0);
  const [busy, setBusy] = useState<string | null>(null);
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
  const [placedId, setPlacedId] = useState<string | null>(null); // az önce alınan
  const item: Item = [...skins, ...CRANES].find((x) => x.id === pickedId) ?? skinByKey(look.skin);
  const inUse = isCrane(item) ? look.crane.key === item.key : look.skin === item.key;
  const offer = offerFor(item, owns(p, item), inUse, p.tokens);
  const skin = isCrane(item) ? look.skin : item.key;
  const crane = isCrane(item) ? item : look.crane;

  const skinName = (sk: Skin) => t(`skin.${sk.key}` as 'skin.classic');
  const craneName = (cr: CraneColor) => t('craneNamed', { name: t(`crane.${cr.key}` as 'crane.red') });

  const pick = (x: Item) => {
    setPickedId(x.id);
    setPlacedId(null);
    if (owns(p, x)) wear(x);
  };

  // Alınan parça giyilir ve vinç onu yere bırakır; ödül sesi kat yere değince gelir.
  const place = (x: Item) => {
    wear(x);
    setPickedId(x.id);
    setPlacedId(x.id);
    if (calm) {
      rewardFeedback();
      return;
    }
    dropFeedback();
    setTimeout(rewardFeedback, PLACE_MS);
  };

  const purchase = async (id: string, tokens: number, e: GestureResponderEvent) => {
    if (busy) return;
    setBusy(id);
    const r = await buy(id);
    setBusy(null);
    if (r.ok) {
      fly(tokens, touchPoint(e));
      // paketteki stil denenirken alındıysa kulede kalsın
      if (id === STARTER_ID && 'starter' in item.unlock) place(item);
      else rewardFeedback();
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
    if (buyCosmetic(item)) place(item);
  };

  const findTokens = () => {
    if (shop.packs.length > 0) scroll.current?.scrollTo({ y: packsY.current, animated: !calm });
    else router.push('/daily');
  };

  const watchAd = async (e: GestureResponderEvent) => {
    if (busy || adsLeft <= 0) return;
    if (!rewardedReady()) {
      Alert.alert(t('freeTokens'), t('adNotReady'));
      return;
    }
    setBusy('ad');
    const ok = await showRewarded();
    setBusy(null);
    const n = ok ? grantAdTokens() : 0;
    if (n) {
      rewardFeedback();
      fly(n, touchPoint(e));
    }
  };

  const restore = useRestore();

  const price = 'tokens' in item.unlock ? item.unlock.tokens : 0;
  // stilin neye benzediği; renk değiştiren standart vinç de aynı cümleyle anlatılır
  const looks = !isCrane(item) ? t(`note.${item.key}` as 'note.classic') : item.color ? null : t('note.classic');
  const status = {
    inUse: pickedId ? (looks ?? t('inUse')) : t('tryHint'),
    use: looks ?? t('owned'),
    buy: looks ?? t('previewing'),
    short: t('priceShort', { price, n: price - p.tokens }),
    pro: t('withPro'),
    starter: t('inStarter'),
  }[offer];

  const starterBuy = (
    <Capsule
      title={shop.price(STARTER_ID)}
      label={`${t('starterTitle')}, ${shop.price(STARTER_ID)}`}
      tint={color.accent}
      busy={busy === STARTER_ID}
      onPress={(e) => purchase(STARTER_ID, STARTER_TOKENS, e)}
    />
  );
  const action = {
    inUse: <Ionicons name="checkmark-circle" size={30} color={color.accent} accessibilityLabel={t('inUse')} />,
    use: <Capsule title={t('use')} tint={color.accent} onPress={() => wear(item)} />,
    buy: <Capsule title={t('buyFor', { n: price })} tint={color.accent} onPress={spend} />,
    short: <Capsule title={t(shop.packs.length > 0 ? 'getTokens' : 'earnTokens')} onPress={findTokens} />,
    pro: <Capsule title={t('seePlans')} icon="diamond" gold onPress={() => router.push('/pro')} />,
    starter: starterBuy,
  }[offer];

  const earn = earnToday(p);
  const craneW = Math.floor((cardW - space.lg * 2 + RING * 2) / CRANES.length) - RING * 2;
  const craneH = Math.round(craneW * 0.8);

  const lead = shop.plans.find((x) => x.plan === 'monthly') ?? shop.plans[0];
  const leadPrice = lead && shop.price(lead.id) + (lead.plan === 'lifetime' ? '' : t(`unit.${lead.plan}`));
  const allPlans = ['yearly', 'lifetime'].every((k) => shop.plans.some((x) => x.plan === k));
  const perks: { icon: IconName; text: string }[] = [
    { icon: 'heart', text: t('perkFreeLife') },
    { icon: 'gift', text: t('perkWeekly', { n: PRO_GIFT }) },
    { icon: 'partly-sunny', text: t('perkSkies') },
    { icon: 'business', text: t('perkGold') },
  ];

  const packs = shop.packs.length > 0 && (
    <View key="packs" style={styles.packs} onLayout={(e) => (packsY.current = e.nativeEvent.layout.y)}>
      <View style={{ paddingHorizontal: space.lg, gap: space.xs }}>
        <T v="heading" accessibilityRole="header">
          {t('getTokens')}
        </T>
        <T v="caption" muted style={{ lineHeight: 18 }}>
          {t('tokenUse')}
        </T>
      </View>
      <View style={styles.grid}>
        {shop.packs.map((pack, i) => (
          <Press
            key={pack.id}
            label={`${pack.tokens} ${t('tokens')}, ${shop.price(pack.id)}`}
            onPress={(e) => purchase(pack.id, pack.tokens, e)}
            style={styles.pack}
          >
            <CoinStack count={Math.min(4, 1 + i)} />
            <T style={styles.amount}>{pack.tokens}</T>
            <T v="caption" faint>
              {pack.saving >= 5 ? t('savePct', { n: pack.saving }) : t('tokens')}
            </T>
            <View style={styles.packPrice}>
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
    <>
      <FocusBar style="dark" />
      <Page
        title={t('dockShop')}
        right={
          <>
            <Balance dock={dock} onPress={findTokens} />
            {modal && <IconButton icon="close" label={t('back')} size={38} onPress={leave} />}
          </>
        }
        bottom={modal ? insets.bottom + space.xl : barSpace}
        scroll={scroll}
        footer={layer}
      >
        {/* oyunun içinden jeton için gelindi, paketler önce */}
        {modal && packs}

        {/* kule ve ona giydirilecekler tek kartta */}
        <View style={styles.card}>
          <StyleScene
            theme={theme}
            skin={skin}
            crane={crane}
            width={cardW}
            height={Math.round(Math.max(160, Math.min(224, height * 0.235)))}
            calm={calm}
            placed={placedId === item.id}
          />
          {/* yüksekliği sabit: seçim değişince alttaki kareler parmağın altından kaymasın */}
          <View style={[styles.action, { height: fontScale > 1.1 ? 92 : 66 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading" numberOfLines={1}>
                {isCrane(item) ? craneName(item) : skinName(item)}
              </T>
              <T v="caption" muted numberOfLines={2}>
                {status}
              </T>
            </View>
            {action}
          </View>
          <View style={styles.rule} />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            <View style={styles.shelf} pointerEvents="none">
              <StyleShelf
                theme={theme}
                skins={skins.map((sk) => sk.key)}
                width={TILE}
                height={TILE}
                gap={RING * 2 + GAP}
                round={TILE_R}
              />
            </View>
            {skins.map((sk) => {
              const mine = owns(p, sk);
              return (
                <Option
                  key={sk.id}
                  width={TILE}
                  height={TILE}
                  round={TILE_R}
                  on={skin === sk.key}
                  used={look.skin === sk.key}
                  label={`${skinName(sk)}, ${mine ? t('owned') : said(sk, t)}`}
                  onPress={() => pick(sk)}
                >
                  <T v="caption" numberOfLines={1} style={{ fontWeight: font.semibold }}>
                    {skinName(sk)}
                  </T>
                  {mine ? (
                    <T v="caption" muted numberOfLines={1}>
                      {t(look.skin === sk.key ? 'inUse' : 'owned')}
                    </T>
                  ) : (
                    <Cost item={sk} tokens={p.tokens} />
                  )}
                </Option>
              );
            })}
          </ScrollView>

          <View style={[styles.rail, styles.cranes]}>
            <View style={styles.shelf} pointerEvents="none">
              <CraneShelf theme={theme} cranes={CRANES} width={craneW} height={craneH} gap={RING * 2} round={CRANE_R} />
            </View>
            {CRANES.map((cr) => {
              const mine = owns(p, cr);
              return (
                <Option
                  key={cr.id}
                  width={craneW}
                  height={craneH}
                  round={CRANE_R}
                  on={crane.key === cr.key}
                  used={look.crane.key === cr.key}
                  label={`${craneName(cr)}, ${mine ? t('owned') : said(cr, t)}`}
                  onPress={() => pick(cr)}
                >
                  {!mine && <Cost item={cr} tokens={p.tokens} />}
                </Option>
              );
            })}
          </View>
        </View>

        {pro ? (
          <View style={styles.card}>
            <LinkRow
              art={<Ionicons name="diamond" size={22} color={color.goldIcon} />}
              label={t('pro')}
              sub={t('proActive')}
              onPress={() => router.push('/pro')}
              last
            />
          </View>
        ) : lead ? (
          <Press
            label={[t('pro'), ...perks.map((x) => x.text), leadPrice, t('seePlans')].join(', ')}
            onPress={() => router.push('/pro')}
            squeeze={0.98}
            style={styles.card}
          >
            <ProArt width={cardW} height={124} />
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
                <View style={{ flex: 1, gap: 1 }}>
                  <T v="heading" style={{ fontVariant: ['tabular-nums'] }}>
                    {leadPrice}
                  </T>
                  <T v="caption" muted>
                    {t(allPlans ? 'otherPlans' : lead.plan === 'lifetime' ? 'per.lifetime' : 'cancelAnytime')}
                  </T>
                </View>
                <View style={styles.proBtn}>
                  <T v="label" style={{ color: color.goldInk, fontSize: 15, fontWeight: font.bold }}>
                    {t('seePlans')}
                  </T>
                </View>
              </View>
            </View>
          </Press>
        ) : null}

        {shop.starter && !p.starter && (
          <View style={[styles.card, styles.starter]}>
            <View>
              <View style={styles.thumb}>
                <StyleTile theme={theme} skin="copper" size={72} />
              </View>
              <View style={styles.thumbTag}>
                <Coin size={14} />
                <T v="caption" maxFontSizeMultiplier={1.1} style={{ fontWeight: font.bold }}>
                  {STARTER_TOKENS}
                </T>
              </View>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="heading">{t('starterTitle')}</T>
              <T v="caption" muted style={{ lineHeight: 17 }}>
                {t('starterSub', { n: STARTER_TOKENS })}
              </T>
            </View>
            {starterBuy}
          </View>
        )}

        {!modal && packs}

        {adsAvailable() && (
          <View style={[styles.card, styles.starter]}>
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
              busy={busy === 'ad'}
              onPress={watchAd}
            />
          </View>
        )}

        {(!modal || shop.open) && (
          <View style={{ gap: space.sm }}>
            <View style={styles.card}>
              {!modal && !packs && (
                <LinkRow
                  art={
                    <View style={{ flexDirection: 'row' }}>
                      <Coin size={24} />
                      <View style={{ marginLeft: -12 }}>
                        <Coin size={24} />
                      </View>
                    </View>
                  }
                  label={t('earnTokens')}
                  sub={earn > 0 ? t('earnLeft', { n: earn }) : t('earnNone')}
                  onPress={() => router.push('/daily')}
                  last={!shop.open}
                />
              )}
              {shop.open && <LinkRow label={t('restore')} action onPress={restore} last />}
            </View>
            <T v="caption" muted style={styles.note}>
              {[!packs && t('tokenUse'), t('tokenNote'), shop.open && t('buyNote')].filter(Boolean).join(' ')}
            </T>
          </View>
        )}
      </Page>
    </>
  );
}

// ürünün nasıl alınacağı, VoiceOver için
const said = ({ unlock: u }: Item, t: ReturnType<typeof useT>) =>
  'tokens' in u ? t('nTokens', { n: u.tokens }) : t('pro' in u ? 'withPro' : 'inStarter');

// seçeneğin altındaki fiyat; jeton yetmiyorsa daha sönük
function Cost({ item: { unlock: u }, tokens }: { item: Item; tokens: number }) {
  const t = useT();
  if ('tokens' in u) {
    const enough = tokens >= u.tokens;
    return (
      <View style={styles.cost}>
        <Coin size={13} />
        <T v="caption" muted={!enough} style={{ fontWeight: enough ? font.semibold : font.regular }}>
          {u.tokens}
        </T>
      </View>
    );
  }
  if ('pro' in u) {
    return (
      <View style={styles.cost}>
        <Ionicons name="diamond" size={11} color={color.goldIcon} />
        <T v="caption" style={{ fontWeight: font.semibold, color: color.goldText }}>
          Pro
        </T>
      </View>
    );
  }
  return (
    <View style={styles.cost}>
      <Ionicons name="gift" size={12} color={color.goldIcon} />
      <T v="caption" numberOfLines={1} style={{ fontWeight: font.semibold, color: color.goldText }}>
        {t('starterOnly')}
      </T>
    </View>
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
  card: CARD,
  note: { paddingHorizontal: space.xxl, lineHeight: 18 },

  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: space.lg, backgroundColor: color.borderStrong },

  rail: { flexDirection: 'row', gap: GAP, paddingTop: 10, paddingHorizontal: space.lg - RING },
  cranes: { gap: 0, paddingBottom: space.md },
  shelf: { position: 'absolute', left: space.lg, top: 10 + RING },
  cost: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  starter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  proBody: { padding: space.lg, gap: space.lg },
  proTitle: { fontSize: 22, fontWeight: font.bold },
  proFoot: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  proBtn: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.gold,
  },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { borderRadius: 14, overflow: 'hidden' },
  thumbTag: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 24,
    paddingLeft: 5,
    paddingRight: 8,
    borderRadius: 12,
    backgroundColor: color.surface,
    boxShadow: '0px 1px 4px rgba(0,0,0,0.18)',
  },

  packs: { paddingHorizontal: space.lg, gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  pack: {
    width: '48.4%',
    alignItems: 'center',
    paddingTop: space.lg,
    paddingBottom: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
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
    backgroundColor: color.accent,
  },
  packPriceText: { color: color.accentInk, fontWeight: font.bold, fontSize: 15 },
});
