import { describe, expect, it } from 'vitest';
import { upper } from '../upper';

describe('buyuk harf', () => {
  it('turkcede i ve ı ayri kalir', () => {
    expect(upper('Kat stili', 'tr')).toBe('KAT STİLİ');
    expect(upper('Sıfırla', 'tr')).toBe('SIFIRLA');
  });

  it('ingilizcede i noktasiz buyur', () => {
    expect(upper('Floor style', 'en')).toBe('FLOOR STYLE');
    expect(upper('Difficulty', 'en')).toBe('DIFFICULTY');
  });
});
