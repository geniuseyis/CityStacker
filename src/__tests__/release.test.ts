import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import app from '../../app.json';
import { en } from '../i18n/en';
import { tr } from '../i18n/tr';

// Magaza incelemesinde ret sebebi olan ayarlarin geri gelmemesi icin
const { expo } = app;
const plugin = (name: string) => {
  const p = (expo.plugins as unknown[]).find((x) => Array.isArray(x) && x[0] === name) as [string, object] | undefined;
  return p?.[1];
};

describe('yayin ayarlari', () => {
  it('kullanilmayan mikrofon, face id ve arka plan sesi istenmez', () => {
    expect(plugin('expo-audio')).toEqual({
      microphonePermission: false,
      recordAudioAndroid: false,
      enableBackgroundPlayback: false,
    });
    expect(plugin('expo-secure-store')).toMatchObject({ faceIDPermission: false });
  });

  it('sifresiz baglantiya izin yok', () => {
    expect(expo.ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads).toBe(false);
  });

  it('gizlilik bildirimi izleme ve veri toplama olmadigini soyler', () => {
    const m = expo.ios.privacyManifests;
    expect(m.NSPrivacyTracking).toBe(false);
    expect(m.NSPrivacyCollectedDataTypes).toEqual([]);
  });

  it('oyun metinlerinde baska magazanin adi gecmez', () => {
    for (const s of [...Object.values(tr), ...Object.values(en)]) expect(s).not.toMatch(/google|android|play store/i);
  });

  it('gelistirme disinda satin alma ve reklam taklit edilmez', () => {
    for (const f of ['purchases', 'ads']) {
      const src = readFileSync(new URL(`../services/${f}.ts`, import.meta.url), 'utf8');
      expect(src).toMatch(/^const SIMULATE = __DEV__;/m);
    }
  });
});
