import { describe, expect, it } from 'vitest';
import { allowedLook } from '../look';
import { DEFAULT_SETTINGS, parseProgress } from '../schema';

const look = (settings: object, progress: object) =>
  allowedLook({ ...DEFAULT_SETTINGS, ...settings }, parseProgress(progress), 1000);

describe('gorunum haklari', () => {
  it('sahip olunmayan kat stili klasige doner', () => {
    expect(look({ skin: 'neon' }, {}).skin).toBe('classic');
    expect(look({ skin: 'neon' }, { owned: ['skin.neon'] }).skin).toBe('neon');
  });

  it('pro bitince altin stil ve kilitli gokyuzu kapanir', () => {
    const wanted = { skin: 'gold', theme: 'night' };
    const active = look(wanted, { pro: { plan: 'weekly', until: 2000 } });
    expect([active.skin, active.theme.key]).toEqual(['gold', 'night']);
    const ended = look(wanted, { pro: { plan: 'weekly', until: 500 } });
    expect([ended.skin, ended.theme.key]).toEqual(['classic', 'day']);
  });

  it('kat rekoruyla acilan gokyuzu pro olmadan da kalir', () => {
    expect(look({ theme: 'night' }, { bestFloors: 50 }).theme.key).toBe('night');
  });

  it('bilinmeyen vinc rengi temanin rengine doner', () => {
    expect(look({ crane: 'yok' }, {}).crane.key).toBe('theme');
    expect(look({ crane: 'red' }, {}).crane.key).toBe('theme');
  });
});
