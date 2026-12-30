import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { PRO_IDS, STARTER_ID, TOKEN_IDS, type Receipt } from '@/state/receipts';
import type { ProPlan } from '@/state/schema';
import { applyReceipts, deliver } from '@/state/store';
import { nativeStore, type StoreProduct } from './nativeStore';

// Satın almalar doğrudan Apple üzerinden yürür (StoreKit 2, modules/city-store).
// Araya sunucu ya da üçüncü taraf girmez, uygulamada gizli anahtar yoktur.
// Hangi ürünün satıldığını ve fiyatını App Store Connect belirler: orada açılmayan
// ürün burada hiç görünmez, hiçbiri yoksa satın alma ekranları da kapalı kalır.

// geliştirme sürümünde mağaza taklit edilir ki akışlar denenebilsin
const SIMULATE = __DEV__;

// saving: jeton başına en küçük pakete göre yüzde kaç ucuz (gerçek fiyatlardan)
export type TokenPack = { id: string; tokens: number; saving: number };
export type ProProduct = { id: string; plan: ProPlan };

const PRO_PRODUCTS: ProProduct[] = Object.entries(PRO_IDS).map(([id, plan]) => ({ id, plan }));
const ALL_IDS = [...Object.keys(TOKEN_IDS), STARTER_ID, ...PRO_PRODUCTS.map((p) => p.id)];

type Shelf = Record<string, StoreProduct>;

// sadece geliştirmede kullanılan örnek fiyatlar: [TL, dolar]
const SAMPLE: Record<string, [number, number]> = {
  'citystacker.tokens.10': [19.99, 0.99],
  'citystacker.tokens.50': [69.99, 2.99],
  'citystacker.tokens.100': [119.99, 4.99],
  'citystacker.tokens.200': [199.99, 8.99],
  'citystacker.starter': [49.99, 1.99],
  'citystacker.pro.monthly': [39.99, 1.99],
  'citystacker.pro.yearly': [199.99, 9.99],
  'citystacker.pro.lifetime': [349.99, 14.99],
};

function sampleShelf(): Shelf {
  const tr = getLocales()[0]?.regionCode === 'TR';
  return Object.fromEntries(
    Object.entries(SAMPLE).map(([id, [lira, usd]]) => {
      const amount = tr ? lira : usd;
      return [id, { id, amount, price: tr ? `₺${amount.toFixed(2).replace('.', ',')}` : `$${amount.toFixed(2)}` }];
    })
  );
}

let shelf: Shelf = SIMULATE ? sampleShelf() : {};
const listeners = new Set<() => void>();

const getShelf = () => shelf;
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export type Shop = {
  open: boolean; // satılan en az bir ürün var mı
  packs: TokenPack[];
  starter: boolean;
  plans: ProProduct[];
  price: (id: string) => string;
  // yıllık plan, aylığı 12 ay ödemeye göre yüzde kaç ucuz (gerçek fiyatlardan)
  yearlySaving: number;
};

export function packsIn(s: Shelf): TokenPack[] {
  const list = Object.entries(TOKEN_IDS).filter(([id]) => s[id]);
  if (list.length === 0) return [];
  const each = ([id, tokens]: [string, number]) => s[id].amount / tokens;
  const base = each(list[0]);
  return list.map((x) => ({
    id: x[0],
    tokens: x[1],
    saving: base > 0 ? Math.max(0, Math.round((1 - each(x) / base) * 100)) : 0,
  }));
}

function describe(s: Shelf): Shop {
  const month = s['citystacker.pro.monthly']?.amount;
  const year = s['citystacker.pro.yearly']?.amount;
  return {
    open: Object.keys(s).length > 0,
    packs: packsIn(s),
    starter: !!s[STARTER_ID],
    plans: PRO_PRODUCTS.filter((p) => s[p.id]),
    price: (id) => s[id]?.price ?? '',
    yearlySaving: month && year ? Math.max(0, Math.floor((1 - year / (month * 12)) * 100)) : 0,
  };
}

let shop = describe(shelf);

export const useShop = () => useSyncExternalStore(subscribe, () => shop);

async function loadShelf() {
  if (!nativeStore) return;
  const list = await nativeStore.products(ALL_IDS);
  shelf = Object.fromEntries(list.filter((p) => ALL_IDS.includes(p.id)).map((p) => [p.id, p]));
  shop = describe(getShelf());
  listeners.forEach((l) => l());
}

// Teslim edilmemiş ödemeleri verir, sonra Pro ve paket durumunu mağazayla eşitler.
// Aynı anda iki kez çalışmasın diye sıraya konur.
let queue: Promise<unknown> = Promise.resolve();

function settle(fresh: Receipt[] = []): Promise<void> {
  const run = async () => {
    if (!nativeStore) return;
    const hand = async (list: Receipt[]) => {
      for (const r of list) if (deliver(r)) await nativeStore!.finish(r.id);
    };
    await hand(fresh);
    await hand(await nativeStore.unfinished());
    applyReceipts([...(await nativeStore.entitlements()), ...fresh]);
  };
  const next = queue.then(run);
  queue = next.catch(() => {});
  return next;
}

// uygulama açılışında bir kez (app/_layout)
export function startStore() {
  if (SIMULATE || !nativeStore) return () => {};
  const refresh = () => {
    if (!shop.open) loadShelf().catch(() => {});
    settle().catch(() => {});
  };
  refresh();
  const change = nativeStore.addListener('onChange', () => settle().catch(() => {}));
  const app = AppState.addEventListener('change', (st) => {
    if (st === 'active') refresh();
  });
  return () => {
    change.remove();
    app.remove();
  };
}

export type PurchaseResult = { ok: true } | { ok: false; reason: 'cancelled' | 'pending' | 'unavailable' | 'failed' };

function simulateBuy(id: string) {
  const plan = PRO_IDS[id];
  const days = plan === 'weekly' ? 7 : plan === 'monthly' ? 30 : 365;
  const expires = plan && plan !== 'lifetime' ? Date.now() + days * 86_400_000 : undefined;
  const r: Receipt = { id: String(Date.now()), productId: id, revoked: false, expires };
  deliver(r);
  if (plan) applyReceipts([r]);
}

export async function buy(id: string): Promise<PurchaseResult> {
  if (SIMULATE) {
    await new Promise((r) => setTimeout(r, 700));
    simulateBuy(id);
    return { ok: true };
  }
  if (!nativeStore) return { ok: false, reason: 'unavailable' };
  try {
    const r = await nativeStore.purchase(id);
    if (r.status === 'ok') {
      // para alındı; eşitleme yarıda kalırsa bir sonraki açılışta tamamlanır
      await settle([r.transaction]).catch(() => {});
      return { ok: true };
    }
    // imzası doğrulanamayan işlem hiçbir şey vermez
    return { ok: false, reason: r.status === 'unverified' ? 'failed' : r.status };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

export async function restorePurchases(): Promise<{ ok: boolean; restored: boolean }> {
  if (SIMULATE) return { ok: true, restored: false };
  if (!nativeStore) return { ok: false, restored: false };
  try {
    if (!(await nativeStore.restore())) return { ok: false, restored: false };
    await settle();
    return { ok: true, restored: (await nativeStore.entitlements()).length > 0 };
  } catch {
    return { ok: false, restored: false };
  }
}

export const manageSubscription = () => nativeStore?.manage().catch(() => {});
