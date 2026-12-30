import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Receipt } from '@/state/receipts';

// Apple tarafinin yerine gecen sahte magaza
const apple = vi.hoisted(() => ({
  open: [] as Receipt[], // odenmis, teslim bekleyen
  owned: [] as Receipt[],
  finished: [] as string[],
  shelf: [] as { id: string; price: string; amount: number }[],
  reply: { status: 'cancelled' } as unknown,
  change: () => {},
}));
const disk = vi.hoisted(() => ({ ok: true }));

vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }));
vi.mock('expo-localization', () => ({ getLocales: () => [{ regionCode: 'TR' }] }));
vi.mock('@/services/storage', () => ({
  readJSON: (_: string, parse: (v: unknown) => unknown) => parse(undefined),
  writeJSON: () => disk.ok,
  removeKey: () => {},
}));
vi.mock('../nativeStore', () => ({
  nativeStore: {
    products: async () => apple.shelf,
    purchase: async () => apple.reply,
    entitlements: async () => apple.owned,
    unfinished: async () => [...apple.open],
    finish: async (id: string) => {
      apple.finished.push(id);
      apple.open = apple.open.filter((r) => r.id !== id);
    },
    restore: async () => true,
    manage: async () => {},
    addListener: (_: string, cb: () => void) => {
      apple.change = cb;
      return { remove() {} };
    },
  },
}));

const tokens50: Receipt = { id: '15', productId: 'citystacker.tokens.50', revoked: false };
const lifetime: Receipt = { id: '9', productId: 'citystacker.pro.lifetime', revoked: false };

async function open() {
  vi.stubGlobal('__DEV__', false);
  vi.resetModules();
  return { ...(await import('../purchases')), ...(await import('@/state/store')) };
}

beforeEach(() => {
  Object.assign(apple, { open: [], owned: [], finished: [], shelf: [], reply: { status: 'cancelled' } });
  disk.ok = true;
});

describe('satin alma', () => {
  it('onaylanan alim teslim edilir ve kapatilir', async () => {
    const a = await open();
    const before = a.getProgress().tokens;
    apple.open = [tokens50];
    apple.reply = { status: 'ok', transaction: tokens50 };
    expect(await a.buy(tokens50.productId)).toEqual({ ok: true });
    expect(a.getProgress().tokens).toBe(before + 50);
    expect(apple.finished).toContain('15');
  });

  it('ayni odeme hem dugmeden hem Apple bildiriminden gelse de bir kez sayilir', async () => {
    const a = await open();
    a.startStore();
    const before = a.getProgress().tokens;
    apple.open = [tokens50];
    apple.reply = { status: 'ok', transaction: tokens50 };
    const p = a.buy(tokens50.productId);
    apple.change();
    apple.change();
    await p;
    await new Promise((r) => setTimeout(r, 10));
    expect(a.getProgress().tokens).toBe(before + 50);
  });

  it('kayit yazilamazsa odeme acik kalir, sonra yeniden denenir', async () => {
    const a = await open();
    disk.ok = false;
    apple.open = [tokens50];
    apple.reply = { status: 'ok', transaction: tokens50 };
    await a.buy(tokens50.productId);
    expect(apple.finished).toEqual([]);
  });

  it.each(['cancelled', 'pending', 'unavailable'])('%s hicbir sey vermez', async (status) => {
    const a = await open();
    const before = a.getProgress();
    apple.reply = { status };
    expect(await a.buy(tokens50.productId)).toEqual({ ok: false, reason: status });
    expect(a.getProgress()).toBe(before);
  });

  it('imzasi dogrulanamayan islem hicbir sey vermez', async () => {
    const a = await open();
    const before = a.getProgress();
    apple.reply = { status: 'unverified' };
    expect(await a.buy(lifetime.productId)).toEqual({ ok: false, reason: 'failed' });
    expect(a.getProgress()).toBe(before);
    expect(a.isPro()).toBe(false);
  });

  it('acilista yarim kalmis odeme tamamlanir ve Pro geri gelir', async () => {
    apple.open = [tokens50];
    apple.owned = [lifetime];
    const a = await open();
    const before = a.getProgress().tokens;
    a.startStore();
    await vi.waitFor(() => expect(a.isPro()).toBe(true));
    expect(a.getProgress().tokens).toBe(before + 50);
  });

  it('iade edilen Pro bir sonraki kontrolde kapanir', async () => {
    apple.owned = [lifetime];
    const a = await open();
    a.startStore();
    await vi.waitFor(() => expect(a.isPro()).toBe(true));
    apple.owned = [];
    apple.change();
    await vi.waitFor(() => expect(a.isPro()).toBe(false));
  });

  it('geri yukleme bulduysa soyler', async () => {
    const a = await open();
    expect(await a.restorePurchases()).toEqual({ ok: true, restored: false });
    apple.owned = [lifetime];
    expect(await a.restorePurchases()).toEqual({ ok: true, restored: true });
    expect(a.isPro()).toBe(true);
  });
});

describe('jeton paketleri', () => {
  const at = (id: string, amount: number) => ({ [id]: { id, amount, price: String(amount) } });

  it('tasarruf magazadan gelen gercek fiyattan hesaplanir', async () => {
    const { packsIn } = await open();
    const list = packsIn({ ...at('citystacker.tokens.10', 20), ...at('citystacker.tokens.50', 70) });
    expect(list.map((x) => [x.tokens, x.saving])).toEqual([
      [10, 0],
      [50, 30],
    ]);
  });

  it('acilmamis paket gorunmez, pahaliya gelen pakete tasarruf yazilmaz', async () => {
    const { packsIn } = await open();
    expect(packsIn({})).toEqual([]);
    const list = packsIn({ ...at('citystacker.tokens.10', 20), ...at('citystacker.tokens.200', 900) });
    expect(list.map((x) => [x.tokens, x.saving])).toEqual([
      [10, 0],
      [200, 0],
    ]);
  });
});
