import { useSyncExternalStore } from 'react';
import { readJSON, removeKey, writeJSON } from '@/services/storage';
import { isOwned, type Unlock } from './cosmetics';
import { todayKey } from './daily';
import { allowedLook } from './look';
import { advance, missionsFor, type Mission } from './missions';
import { STARTER_ID, hasStarter, proFrom, tokensIn, type Receipt } from './receipts';
import {
  MAX_RUNS,
  MAX_TOKENS,
  MAX_TXS,
  isProActive,
  parseHeldRun,
  parseProgress,
  parseSettings,
  type Progress,
  type RunEntry,
  type RunResult,
  type Settings,
} from './schema';

const K_SETTINGS = 'settings.v2';
const K_PROGRESS = 'progress.v2';
const K_HELD = 'held.v1';

const DAY = 24 * 60 * 60 * 1000;

// ekonomi ayarları
export const DAILY_REWARDS = [2, 3, 4, 5, 6, 8, 12];
export const AD_TOKENS = 3;
export const AD_DAILY_MAX = 5;
export const PRO_GIFT = 10;

type State = { settings: Settings; progress: Progress };

let state: State | null = null;
const listeners = new Set<() => void>();

function get(): State {
  if (!state) {
    state = {
      settings: readJSON(K_SETTINGS, parseSettings),
      progress: readJSON(K_PROGRESS, parseProgress),
    };
  }
  return state;
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings() {
  return useSyncExternalStore(subscribe, () => get().settings);
}

export function useProgress() {
  return useSyncExternalStore(subscribe, () => get().progress);
}

// kullanıcının gerçekten hakkı olan tema, kat stili ve vinç rengi
export function useLook() {
  return allowedLook(useSettings(), useProgress());
}

export const getSettings = () => get().settings;
export const getProgress = () => get().progress;

export function updateSettings(patch: Partial<Settings>) {
  const s = get();
  state = { ...s, settings: { ...s.settings, ...patch } };
  writeJSON(K_SETTINGS, state.settings);
  emit();
}

let saved = true; // son kayıt diske ulaştı mı

function setProgress(next: Progress): boolean {
  state = { ...get(), progress: next };
  saved = writeJSON(K_PROGRESS, next);
  emit();
  return saved;
}

const clampTokens = (n: number) => Math.max(0, Math.min(MAX_TOKENS, Math.floor(n)));

export function spendTokens(n: number): boolean {
  const p = get().progress;
  if (n <= 0 || p.tokens < n) return false;
  setProgress({ ...p, tokens: p.tokens - n });
  return true;
}

// Bugün daha toplanabilecek jeton: günlük ödül, bitmemişler dahil görevler ve Pro hediyesi.
export function earnToday(p: Progress, now = Date.now()): number {
  const st = dailyStatus(p, now);
  const missions = missionView(p, todayKey(new Date(now))).reduce((n, m) => n + (m.claimed ? 0 : m.reward), 0);
  return (st.claimable ? st.reward : 0) + missions + (proGiftReady(p, now) ? PRO_GIFT : 0);
}

/* --------------------------- satın alma --------------------------- */

// Parası ödenmiş bir işlemi teslim eder. Jeton ile işlem numarası tek yazımda kaydedilir;
// araya çökme girerse mağaza işlemi yeniden gönderir ama jeton ikinci kez verilmez.
// Dönen değer false ise kayıt diske yazılamamıştır, işlem mağazada açık bırakılmalı.
export function deliver(r: Receipt): boolean {
  const p = get().progress;
  // jeton bellekte verilmiş ama yazılamamış olabilir, o zaman yazmayı yeniden dene
  if (p.txs.includes(r.id)) return saved || setProgress(p);
  const tokens = r.revoked ? 0 : tokensIn(r.productId);
  return setProgress({
    ...p,
    tokens: clampTokens(p.tokens + tokens),
    starter: p.starter || (r.productId === STARTER_ID && !r.revoked),
    txs: [...p.txs, r.id].slice(-MAX_TXS),
  });
}

// Mağazanın şu an geçerli saydığı alımlar. Listede olmayan (biten, iade edilen) düşer.
export function applyReceipts(list: Receipt[]) {
  const p = get().progress;
  const pro = proFrom(list);
  const starter = hasStarter(list);
  if (starter === p.starter && pro?.plan === p.pro?.plan && pro?.until === p.pro?.until) return;
  setProgress({ ...p, pro, starter });
}

/* ------------------------------ Pro ------------------------------ */

export function useIsPro() {
  return isProActive(useProgress().pro);
}

export const isPro = () => isProActive(get().progress.pro);

// Pro: her 7 günde bir jeton hediyesi
export function proGiftReady(p: Progress, now = Date.now()) {
  return isProActive(p.pro, now) && now - p.proGiftAt >= 7 * DAY;
}

export function claimProGift(): boolean {
  const p = get().progress;
  if (!proGiftReady(p)) return false;
  setProgress({ ...p, tokens: clampTokens(p.tokens + PRO_GIFT), proGiftAt: Date.now() });
  return true;
}

/* -------------------------- günlük ödül -------------------------- */

function dayBefore(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return todayKey(new Date(y, m - 1, d - 1));
}

export type DailyStatus = { claimable: boolean; day: number; reward: number; claimedToday: boolean };

// Seri: art arda her gün alınırsa 1→7 ilerler, bir gün kaçarsa başa döner.
// Saat geri alınarak tekrar tekrar ödül toplanmasın diye son alımın zamanı da tutulur.
export function dailyStatus(p: Progress, now = Date.now()): DailyStatus {
  const today = todayKey(new Date(now));
  if (p.streak.last === today) {
    return { claimable: false, day: p.streak.day, reward: DAILY_REWARDS[p.streak.day - 1] ?? 0, claimedToday: true };
  }
  const day = p.streak.last && p.streak.last === dayBefore(today) ? (p.streak.day % 7) + 1 : 1;
  const clockOk = now >= p.streak.at - 60 * 60 * 1000;
  return { claimable: clockOk, day, reward: DAILY_REWARDS[day - 1], claimedToday: false };
}

export function claimDaily(multiplier = 1): number {
  const p = get().progress;
  const st = dailyStatus(p);
  if (!st.claimable) return 0;
  const amount = st.reward * multiplier;
  setProgress({
    ...p,
    tokens: clampTokens(p.tokens + amount),
    streak: { last: todayKey(), day: st.day, at: Date.now() },
  });
  return amount;
}

/* ---------------------------- görevler ---------------------------- */

export type MissionView = Mission & { progress: number; claimed: boolean; done: boolean };

export function missionView(p: Progress, today = todayKey()): MissionView[] {
  const saved = p.missions?.date === today ? p.missions.items : [];
  return missionsFor(today).map((m) => {
    const s = saved.find((x) => x.id === m.id);
    const progress = s?.progress ?? 0;
    return { ...m, progress, claimed: s?.claimed ?? false, done: progress >= m.target };
  });
}

export function claimMission(id: string): number {
  const p = get().progress;
  const today = todayKey();
  const list = missionView(p, today);
  const m = list.find((x) => x.id === id);
  if (!m || !m.done || m.claimed) return 0;
  setProgress({
    ...p,
    tokens: clampTokens(p.tokens + m.reward),
    missions: {
      date: today,
      items: list.map((x) => ({ id: x.id, progress: x.progress, claimed: x.id === id ? true : x.claimed })),
    },
  });
  return m.reward;
}

/* ------------------------- reklamla jeton ------------------------- */

export function adTokensLeft(p: Progress, today = todayKey()) {
  const used = p.adTokens?.date === today ? p.adTokens.count : 0;
  return Math.max(0, AD_DAILY_MAX - used);
}

// reklam gerçekten izlendikten sonra çağrılır (services/ads)
export function grantAdTokens(): number {
  const p = get().progress;
  const today = todayKey();
  if (adTokensLeft(p, today) <= 0) return 0;
  const used = p.adTokens?.date === today ? p.adTokens.count : 0;
  setProgress({ ...p, tokens: clampTokens(p.tokens + AD_TOKENS), adTokens: { date: today, count: used + 1 } });
  return AD_TOKENS;
}

/* ---------------------------- kozmetik ---------------------------- */

export function owns(p: Progress, item: { id: string; unlock: Unlock }) {
  return isOwned(item, p.owned, isProActive(p.pro), p.starter);
}

export function buyCosmetic(item: { id: string; unlock: Unlock }): boolean {
  const p = get().progress;
  if (owns(p, item) || !('tokens' in item.unlock)) return false;
  const price = item.unlock.tokens;
  if (p.tokens < price) return false;
  setProgress({ ...p, tokens: p.tokens - price, owned: [...p.owned, item.id] });
  return true;
}

export function markTutorialDone() {
  setProgress({ ...get().progress, tutorialDone: true });
}

/* ---------------------------- oyun sonu ---------------------------- */

// Uygulama arkaya geçince süren koşu kenara yazılır. Kullanıcı uygulamayı kapatırsa
// skor bir sonraki açılışta işlenir; oyun normal biterse kenardaki kayıt silinir.
export const holdRun = (r: RunResult) => writeJSON(K_HELD, r);
export const dropHeldRun = () => removeKey(K_HELD);

export function settleHeldRun() {
  const r = readJSON(K_HELD, parseHeldRun);
  if (!r) return;
  dropHeldRun();
  recordRun(r);
}

export function recordRun(r: RunResult): { newBest: boolean } {
  const p = get().progress;
  const prevBest = r.dailyKey ? (p.daily?.date === r.dailyKey ? p.daily.best : 0) : p.best[r.difficulty];
  const newBest = r.score > prevBest;

  const entry: RunEntry = { score: r.score, floors: r.floors, difficulty: r.difficulty, ts: Date.now() };
  if (r.dailyKey) entry.daily = r.dailyKey;
  const runs = r.score > 0 ? [...p.runs, entry].sort((a, b) => b.score - a.score).slice(0, MAX_RUNS) : p.runs;

  // görev ilerlemesi
  const today = todayKey();
  const missions = missionView(p, today).map((m) => ({
    id: m.id,
    progress: m.claimed ? m.progress : advance(m, m.progress, r),
    claimed: m.claimed,
  }));

  const ghosts = { ...p.ghosts };
  if (!r.dailyKey && newBest && r.record) ghosts[r.difficulty] = r.record;

  setProgress({
    ...p,
    best: r.dailyKey || !newBest ? p.best : { ...p.best, [r.difficulty]: r.score },
    bestFloors: Math.max(p.bestFloors, r.floors),
    games: p.games + 1,
    totalFloors: p.totalFloors + r.floors,
    totalPerfects: p.totalPerfects + r.perfects,
    runs,
    daily: r.dailyKey ? { date: r.dailyKey, best: Math.max(prevBest, r.score) } : p.daily,
    missions: { date: today, items: missions },
    ghosts,
  });
  return { newBest };
}

export function resetProgress() {
  const p = get().progress;
  // rekor ve istatistikler silinir; satın alınan/kazanılan her şey korunur
  setProgress({
    ...parseProgress(undefined),
    tokens: p.tokens,
    owned: p.owned,
    pro: p.pro,
    proGiftAt: p.proGiftAt,
    starter: p.starter,
    txs: p.txs,
    streak: p.streak,
    adTokens: p.adTokens,
    missions: p.missions,
    tutorialDone: true,
  });
}

// ana menü rozeti: alınabilecek bir şey var mı
export function hasClaimable(p: Progress) {
  return dailyStatus(p).claimable || missionView(p).some((m) => m.done && !m.claimed) || proGiftReady(p);
}
