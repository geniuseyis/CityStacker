import { describe, expect, it } from 'vitest';
import { parseHeldRun, parseProgress, parseRecord } from '../schema';

const rec = (over: object = {}) => ({
  v: 5,
  seed: 42,
  difficulty: 'normal',
  weather: 'clear',
  inputs: [
    { tick: 10, kind: 'drop' },
    { tick: 20, kind: 'drop' },
  ],
  score: 100,
  floors: 2,
  ...over,
});

describe('parseRecord', () => {
  it('gecerli kayit okunur', () => {
    expect(parseRecord(rec())).toEqual(rec());
  });

  it('eski surum kayit reddedilir', () => {
    expect(parseRecord(rec({ v: 1 }))).toBeNull();
  });

  it('liste olmayan girdiler reddedilir', () => {
    expect(parseRecord(rec({ inputs: 'x' }))).toBeNull();
  });

  it('cok uzun kayit reddedilir', () => {
    const inputs = Array.from({ length: 3001 }, (_, i) => ({ tick: i, kind: 'drop' }));
    expect(parseRecord(rec({ inputs }))).toBeNull();
  });

  it('bilinmeyen hava reddedilir', () => {
    expect(parseRecord(rec({ weather: 'kar' }))).toBeNull();
  });

  it('bilinmeyen girdi turu reddedilir', () => {
    expect(parseRecord(rec({ inputs: [{ tick: 1, kind: 'hile' }] }))).toBeNull();
  });

  it('geriye giden adim reddedilir', () => {
    expect(parseRecord(rec({ inputs: [{ tick: 9, kind: 'drop' }, { tick: 3, kind: 'drop' }] }))).toBeNull();
  });

  it('negatif adim sifira cekilir', () => {
    expect(parseRecord(rec({ inputs: [{ tick: -4, kind: 'drop' }] }))?.inputs[0].tick).toBe(0);
  });

  it('sayi olmayan adim reddedilir', () => {
    expect(parseRecord(rec({ inputs: [{ tick: 'a', kind: 'drop' }] }))).toBeNull();
  });

  it('ayni adimda iki girdi kabul edilir', () => {
    const inputs = [{ tick: 5, kind: 'continue' }, { tick: 5, kind: 'drop' }];
    expect(parseRecord(rec({ inputs }))?.inputs).toHaveLength(2);
  });

  it('seed 32 bit ile sinirli', () => {
    expect(parseRecord(rec({ seed: 2 ** 40 }))?.seed).toBe(0xffffffff);
  });

  it('zorlugu tutmayan hayalet yuklenmez', () => {
    const p = parseProgress({ ghosts: { hard: rec({ difficulty: 'easy' }) } });
    expect(p.ghosts.hard).toBeUndefined();
  });

  it('zorlugu tutan hayalet yuklenir', () => {
    const p = parseProgress({ ghosts: { normal: rec() } });
    expect(p.ghosts.normal?.seed).toBe(42);
  });
});

describe('kenara yazilan kosu', () => {
  const held = (over: object = {}) => ({
    score: 369,
    floors: 3,
    perfects: 1,
    perfectStreak: 1,
    weather: 'storm',
    ghostBeaten: false,
    difficulty: 'normal',
    record: rec(),
    ...over,
  });

  it('kapanan uygulamadaki skor geri okunur', () => {
    expect(parseHeldRun(JSON.parse(JSON.stringify(held())))).toEqual({ ...held(), daily: false });
  });

  it('gunun kulesi basladigi gune yazilir', () => {
    expect(parseHeldRun(held({ dailyKey: '2026-12-29' }))).toMatchObject({ daily: true, dailyKey: '2026-12-29' });
    expect(parseHeldRun(held({ dailyKey: 'yarin' }))).toMatchObject({ daily: false });
  });

  it('bozuk kayit yok sayilir', () => {
    for (const v of [undefined, null, 5, [], {}, held({ weather: 'kar' })]) expect(parseHeldRun(v)).toBeNull();
    expect(parseHeldRun(held({ score: -4, record: 'x' }))).toMatchObject({ score: 0, record: null });
  });
});
