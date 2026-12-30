import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Receipt } from '../receipts';

const disk = vi.hoisted(() => ({ data: new Map<string, unknown>(), ok: true }));
vi.mock('@/services/storage', () => ({
  readJSON: (k: string, parse: (v: unknown) => unknown) => parse(disk.data.get(k)),
  writeJSON: (k: string, v: unknown) => {
    if (disk.ok) disk.data.set(k, structuredClone(v));
    return disk.ok;
  },
  removeKey: (k: string) => disk.data.delete(k),
}));

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
const rc = (productId: string, over: Partial<Receipt> = {}): Receipt => ({
  id: '1',
  productId,
  revoked: false,
  ...over,
});

const { proFrom, tokensIn } = await import('../receipts');

describe('makbuzdan Pro', () => {
  it('alim yoksa Pro yok', () => expect(proFrom([], NOW)).toBeNull());

  it('omur boyu plan abonelikten once gelir', () => {
    const list = [rc('citystacker.pro.monthly', { expires: NOW + 30 * DAY }), rc('citystacker.pro.lifetime')];
    expect(proFrom(list, NOW)).toEqual({ plan: 'lifetime', until: null });
  });

  it('iki abonelikten gec biten gecerli', () => {
    const list = [
      rc('citystacker.pro.yearly', { expires: NOW + 300 * DAY }),
      rc('citystacker.pro.monthly', { expires: NOW + 30 * DAY }),
    ];
    expect(proFrom(list, NOW)).toEqual({ plan: 'yearly', until: NOW + 300 * DAY });
  });

  it('iade edilen ya da taninmayan urun Pro vermez', () => {
    expect(proFrom([rc('citystacker.pro.lifetime', { revoked: true }), rc('baska.pro')], NOW)).toBeNull();
  });

  it('bitis tarihi olmayan abonelik Pro vermez', () => {
    expect(proFrom([rc('citystacker.pro.monthly')], NOW)).toBeNull();
  });

  it('odeme ek suresindeki abonelige bir gun taninir', () => {
    expect(proFrom([rc('citystacker.pro.monthly', { expires: NOW - DAY })], NOW)?.until).toBe(NOW + DAY);
  });

  it('taninmayan urunde jeton yok', () => {
    expect(tokensIn('citystacker.tokens.200')).toBe(200);
    expect(tokensIn('citystacker.tokens.9999')).toBe(0);
    expect(tokensIn('toString')).toBe(0);
  });
});

describe('teslimat', () => {
  beforeEach(() => {
    disk.data.clear();
    disk.ok = true;
    vi.resetModules();
  });
  const open = () => import('../store');

  it('ayni islem iki kez gelirse jeton bir kez eklenir', async () => {
    const s = await open();
    const before = s.getProgress().tokens;
    expect(s.deliver(rc('citystacker.tokens.50', { id: '77' }))).toBe(true);
    expect(s.deliver(rc('citystacker.tokens.50', { id: '77' }))).toBe(true);
    expect(s.getProgress().tokens).toBe(before + 50);
  });

  it('uygulama yeniden acilsa da islem hatirlanir', async () => {
    const a = await open();
    a.deliver(rc('citystacker.tokens.50', { id: '77' }));
    const after = a.getProgress().tokens;
    vi.resetModules();
    const b = await open();
    b.deliver(rc('citystacker.tokens.50', { id: '77' }));
    expect(b.getProgress().tokens).toBe(after);
  });

  it('istatistik sifirlama teslim edilen islemi unutturmaz', async () => {
    const s = await open();
    s.deliver(rc('citystacker.tokens.50', { id: '77' }));
    s.resetProgress();
    const t = s.getProgress().tokens;
    s.deliver(rc('citystacker.tokens.50', { id: '77' }));
    expect(s.getProgress().tokens).toBe(t);
  });

  it('kayit diske yazilamazsa islem teslim edilmis sayilmaz', async () => {
    const s = await open();
    disk.ok = false;
    expect(s.deliver(rc('citystacker.tokens.50', { id: '77' }))).toBe(false);
  });

  it('iade edilmis islem jeton vermez', async () => {
    const s = await open();
    const before = s.getProgress().tokens;
    s.deliver(rc('citystacker.tokens.100', { id: '5', revoked: true }));
    expect(s.getProgress().tokens).toBe(before);
  });

  it('geri yukleme paketi acar ama jetonunu yeniden vermez', async () => {
    const s = await open();
    const before = s.getProgress().tokens;
    s.applyReceipts([rc('citystacker.starter')]);
    expect(s.getProgress().starter).toBe(true);
    expect(s.getProgress().tokens).toBe(before);
  });

  it('magazada artik gecerli olmayan Pro duser', async () => {
    const s = await open();
    s.applyReceipts([rc('citystacker.pro.lifetime')]);
    expect(s.isPro()).toBe(true);
    s.applyReceipts([]);
    expect(s.isPro()).toBe(false);
  });
});
