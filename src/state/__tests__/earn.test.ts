import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/storage', () => ({
  readJSON: (_k: string, parse: (v: unknown) => unknown) => parse(undefined),
  writeJSON: () => true,
  removeKey: () => {},
}));

import { missionsFor } from '../missions';
import { parseProgress } from '../schema';
import { DAILY_REWARDS, PRO_GIFT, earnToday } from '../store';

const now = new Date(2026, 11, 29, 12).getTime();
const day = '2026-12-29';
const missions = missionsFor(day);
const all = missions.reduce((n, m) => n + m.reward, 0);
const save = (over: object) => parseProgress({ ...over });

describe('bugun toplanabilecek jeton', () => {
  it('ilk gun odul ve uc gorevin toplamidir', () => {
    expect(earnToday(save({}), now)).toBe(DAILY_REWARDS[0] + all);
  });

  it('odul alininca yalnizca gorevler kalir', () => {
    expect(earnToday(save({ streak: { last: day, day: 1, at: now } }), now)).toBe(all);
  });

  it('toplanan gorev dusulur, bitmis ama toplanmamis gorev kalir', () => {
    const items = missions.map((m, i) => ({ id: m.id, progress: m.target, claimed: i === 0 }));
    const p = save({ streak: { last: day, day: 1, at: now }, missions: { date: day, items } });
    expect(earnToday(p, now)).toBe(all - missions[0].reward);
  });

  it('hepsi toplaninca sifirdir', () => {
    const items = missions.map((m) => ({ id: m.id, progress: m.target, claimed: true }));
    const p = save({ streak: { last: day, day: 1, at: now }, missions: { date: day, items } });
    expect(earnToday(p, now)).toBe(0);
  });

  it('pro hediyesi hazirsa eklenir', () => {
    const p = save({ streak: { last: day, day: 1, at: now }, pro: { plan: 'lifetime' } });
    expect(earnToday(p, now)).toBe(all + PRO_GIFT);
  });
});
