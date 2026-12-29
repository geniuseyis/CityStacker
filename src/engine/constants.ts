import type { Difficulty, Weather } from './types';

// Motor sanal bir ekranda çalışır, renderer bunu cihaza ölçekler.
// Böylece telefon/tablet farkı oynanışı değiştirmez.
export const VIEW_W = 390;
export const VIEW_H = 844;

export const STEP = 1 / 120;

export const BLOCK = 76;
export const GROUND_H = 108;
export const GROUND_Y = VIEW_H - GROUND_H;

// vinç makarası (ekranda sabit)
export const PIVOT_Y = 150;

// Tek bir yerçekimi: hem sarkaç hem serbest düşüş bununla işler (birim/sn²)
export const GRAVITY = 1250;

// vinç, katı her zaman kulenin bu kadar üstüne indirir (kat altı ile kule tepesi arası)
export const HOOK_GAP = 70;
// kule bu yüksekliğe gelince kamera yukarı kaymaya başlar
export const DESIRED_TOP_Y = 484;
export const ROPE_MIN = 120;
export const ROPE_MAX = 520;

// Zorluk eğrisi. Salınımın yatay genliği her katta kalan farkın küçük bir payı kadar
// büyür: ilk katlar kolay, artış hiç durmaz ama gittikçe yumuşar. Zorlukla çarpılır.
export const SWING_BASE = 40;
export const SWING_GROW = 72;
export const SWING_DECAY = 0.978; // kat başına
// Bu kattan sonra ip kısalır, sarkaç hızlanır. İsabet toleransı hiç daralmaz.
export const ROPE_CUT_FROM = 25;
export const ROPE_CUT = 0.35;
export const ROPE_CUT_DECAY = 0.978;

// Kule dengesi: kaçık katlar kuleyi kalıcı sallandırır, mükemmel katlar yatıştırır.
export const UNREST_MAX = 26; // birim, referans yükseklikte
export const UNREST_OK = 0.35; // normal inişte kaçıklık başına
export const UNREST_GOOD = 0.12;
export const UNREST_CALM = 0.7; // mükemmel inişte kalan pay
export const UNREST_WARN = 13;

// kule esnekliği: kaçık iniş yaya darbe verir
export const WOBBLE_FREQ = 0.7; // Hz, yükseldikçe düşer
export const WOBBLE_DAMP = 0.09; // sönüm oranı
export const WOBBLE_IMPULSE = 2.2; // birim/sn, kaçıklık başına
export const WIND_SPEED = 1.2;

// isabet toleransları (birim, kat merkezleri arası)
export const PERFECT_TOL = 9;
export const GOOD_TOL = 22;

export const CAMERA_LERP = 6;

export const COMBO_MAX = 10;
// kombo sayacı (sn): isabetli iniş doldurur, bitince kombo sıfırlanır
export const COMBO_TIME = 6;
// hız bonusu: kat vinçte belirdikten sonra bu sürede yerleşirse (sn) azalarak verilir
export const SPEED_WINDOW = 4;
// Oyun 3 hakla başlar. Haklar bitince oyun durur, jetonla devam edilir.
// Devam fiyatı her seferinde bir artar (1, 2, 3...).
export const LIVES_MAX = 3;
export const MAX_CONTINUES = 5;
export const BLOCK_STYLES = 4;

export const DIFFICULTY: Record<Difficulty, { swing: number; wind: number; tol: number }> = {
  easy: { swing: 0.8, wind: 0.5, tol: 1.3 },
  normal: { swing: 1.0, wind: 1.0, tol: 1.0 },
  hard: { swing: 1.25, wind: 1.6, tol: 0.75 },
};

// Hava olayları. push: kata etki eden yan rüzgâr ivmesi (birim/sn²),
// wind: kule salınımı çarpanı, windFrom: rüzgârın hissedilmeye başladığı kat
export const WEATHER: Record<Weather, { push: number; wind: number; windFrom: number; gusts: boolean; score: number }> =
  {
    clear: { push: 0, wind: 1, windFrom: 5, gusts: false, score: 1 },
    windy: { push: 26, wind: 2.2, windFrom: 2, gusts: false, score: 1.2 },
    storm: { push: 34, wind: 2.8, windFrom: 1, gusts: true, score: 1.5 },
    fog: { push: 0, wind: 1, windFrom: 5, gusts: false, score: 1.15 },
  };

export const SCORE = {
  perfectBase: 100,
  perfectPerCombo: 25,
  goodBase: 40,
  goodPerCombo: 8,
  ok: 15,
  speedMax: 60,
  comboMax: 20, // kombo puanı bundan sonra büyümez, sayaç sürer
};
