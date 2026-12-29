import Constants, { ExecutionEnvironment } from 'expo-constants';
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import type { MMKV } from 'react-native-mmkv';

// Kayıtlar AES-256 ile şifreli MMKV'de, anahtar Keychain / Keystore'da.
// Amaç: jeton bakiyesi gibi verilerin dosyadan elle düzenlenememesi.

const KEY_NAME = 'cs.storage.key';
const STORE_ID = 'cs-save';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function loadKey(): { key: string; fresh: boolean } {
  const saved = SecureStore.getItem(KEY_NAME);
  if (saved && saved.length === 32) return { key: saved, fresh: false };
  // AES-256 anahtarı 32 bayt; her karakter 6 bit rastgelelik taşır (192 bit)
  const key = Array.from(getRandomBytes(32), (b) => ALPHABET[b & 63]).join('');
  SecureStore.setItem(KEY_NAME, key, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  return { key, fresh: true };
}

type Store = Pick<MMKV, 'getString' | 'set' | 'remove'>;

let store: Store | null = null;
let persistent = false;

// keychain erişilemezse (çok nadir) ya da Expo Go'da MMKV yoksa
// şifresiz diske düşmek yerine sadece bellekte tut
function memoryStore(): Store {
  const m = new Map<string, string>();
  return {
    getString: (k) => m.get(k),
    set: (k, v) => void m.set(k, String(v)),
    remove: (k) => m.delete(k),
  };
}

function db(): Store {
  if (store) return store;
  // Expo Go'da bu yerel modül yok ve yüklemeyi denemek bile kırmızı ekran açıyor
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    store = memoryStore();
    return store;
  }
  try {
    const mmkv = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const { key, fresh } = loadKey();
    // Yedekten yeni telefona dönülünce dosya gelir ama anahtar gelmez. Eski dosya
    // yanlış anahtarla açılıp bozuk veri okunmasın diye baştan başlanır.
    if (fresh && mmkv.existsMMKV(STORE_ID)) mmkv.deleteMMKV(STORE_ID);
    store = mmkv.createMMKV({ id: STORE_ID, encryptionKey: key, encryptionType: 'AES-256' });
    persistent = true;
  } catch {
    store = memoryStore();
  }
  return store;
}

export function readJSON<T>(key: string, parse: (raw: unknown) => T): T {
  let raw: unknown = undefined;
  try {
    const str = db().getString(key);
    if (str) raw = JSON.parse(str);
  } catch {
    raw = undefined;
  }
  return parse(raw);
}

// kayıt gerçekten diske yazıldıysa true. Oyun için önemi yok ama satın alınan
// jeton, yazıldığından emin olmadan mağazaya "teslim edildi" denmez.
export function writeJSON(key: string, value: unknown): boolean {
  try {
    db().set(key, JSON.stringify(value));
    return persistent;
  } catch {
    return false;
  }
}

export function removeKey(key: string) {
  try {
    db().remove(key);
  } catch {
    /* yok say */
  }
}
