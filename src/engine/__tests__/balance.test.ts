import { describe, expect, it } from 'vitest';
import {
  BLOCK,
  PERFECT_TOL,
  SCORE,
  UNREST_MAX,
  createGame,
  decay,
  drop,
  predictOffset,
  step,
  toRecord,
  verify,
  type Difficulty,
  type GameEvent,
  type GameState,
} from '../index';

function place(s: GameState, ok: (d: number) => boolean) {
  for (let i = 0; i < 120 * 40 && s.phase === 'swinging'; i++) {
    const d = predictOffset(s);
    if (d !== null && ok(d)) {
      drop(s);
      break;
    }
    step(s);
  }
  for (let i = 0; i < 600 && s.phase !== 'swinging' && s.phase !== 'over'; i++) step(s);
}
const centered = (d: number) => Math.abs(d) < 2;
const sloppy = (d: number) => Math.abs(d) > 24 && Math.abs(d) < 34;
const tower = (n: number, d: Difficulty = 'normal') => {
  const s = createGame(8, d, { weather: 'clear' });
  while (s.blocks.length < n) place(s, centered);
  return s;
};
// kusursuz bırakış için gereken sürenin tersi: dipteki hız
const reach = (s: GameState) => {
  let v = 0;
  for (let i = 0; i < 600; i++) {
    step(s);
    v = Math.max(v, Math.abs(s.cur!.vx));
  }
  return v;
};

describe('zorluk egrisi', () => {
  it('salinim her yukseklikte hizlanmaya devam eder', () => {
    const v = [5, 15, 30, 50, 80].map((n) => reach(tower(n)));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
  });

  it('asili kat hicbir yukseklikte ekrandan tasmaz', () => {
    for (const n of [10, 40, 90, 160]) {
      const s = tower(n, 'hard');
      for (let i = 0; i < 1200; i++) {
        step(s);
        expect(Math.abs(s.cur!.x + BLOCK / 2 - 195) + BLOCK / 2).toBeLessThan(195);
      }
    }
  });

  it('azalma carpani tek yonlu ve sinirli', () => {
    expect(decay(0.978, 0)).toBe(1);
    expect(decay(0.978, -5)).toBe(1);
    expect(decay(0.978, 10)).toBeGreaterThan(decay(0.978, 11));
    expect(decay(0.978, 1e9)).toBeLessThan(1e-5);
  });
});

describe('kule dengesi', () => {
  it('kacik katlar kuleyi sallandirir, ust sinir asilmaz', () => {
    const s = tower(10);
    expect(s.unrest).toBe(0);
    place(s, sloppy);
    const one = s.unrest;
    expect(one).toBeGreaterThan(5);
    for (let i = 0; i < 8; i++) place(s, sloppy);
    expect(s.unrest).toBeGreaterThan(one);
    expect(s.unrest).toBeLessThanOrEqual(UNREST_MAX);
  });

  it('mukemmel katlar kuleyi yatistirir', () => {
    const s = tower(10);
    for (let i = 0; i < 3; i++) place(s, sloppy);
    const before = s.unrest;
    for (let i = 0; i < 6; i++) place(s, (d) => Math.abs(d) < PERFECT_TOL - 4);
    expect(s.unrest).toBeLessThan(before * 0.2);
  });

  it('sallanan kulede de kayit birebir oynatilir', () => {
    const s = createGame(19, 'hard');
    for (let i = 0; i < 60 && s.phase !== 'over'; i++) place(s, i % 3 ? centered : (d) => Math.abs(d) > 26);
    for (let i = 0; i < 20 && s.phase !== 'over'; i++) place(s, (d) => Math.abs(d) > BLOCK / 2 + 3);
    expect(s.phase).toBe('over');
    expect(verify(toRecord(s))).toBe(true);
  });
});

describe('kombo puani', () => {
  it('sayac surer ama puan sinirdan sonra buyumez', () => {
    const s = createGame(8, 'normal', { weather: 'clear' });
    const base: number[] = [];
    while (s.blocks.length < 30) {
      place(s, centered);
      for (const e of s.events.splice(0) as GameEvent[]) if (e.type === 'land') base.push(e.points);
    }
    expect(s.combo).toBe(30);
    const cap = SCORE.perfectBase + SCORE.comboMax * SCORE.perfectPerCombo + SCORE.speedMax;
    for (const p of base) expect(p).toBeLessThanOrEqual(cap);
  });
});
