import type { ProPlan, ProState } from './schema';

// Mağazadan gelen doğrulanmış işlem. Hangi ürünün ne verdiği sadece burada yazar.
export type Receipt = { id: string; productId: string; revoked: boolean; expires?: number };

const DAY = 24 * 60 * 60 * 1000;

export const PRO_IDS: Record<string, ProPlan> = {
  'citystacker.pro.weekly': 'weekly',
  'citystacker.pro.monthly': 'monthly',
  'citystacker.pro.yearly': 'yearly',
  'citystacker.pro.lifetime': 'lifetime',
};

export const STARTER_ID = 'citystacker.starter';
export const STARTER_TOKENS = 30;

export const TOKEN_IDS: Record<string, number> = {
  'citystacker.tokens.10': 10,
  'citystacker.tokens.50': 50,
  'citystacker.tokens.100': 100,
  'citystacker.tokens.200': 200,
};

const pick = <T>(table: Record<string, T>, id: string) => (Object.hasOwn(table, id) ? table[id] : undefined);

export const tokensIn = (productId: string) =>
  productId === STARTER_ID ? STARTER_TOKENS : (pick(TOKEN_IDS, productId) ?? 0);

// Ömür boyu varsa o geçerli, yoksa en geç biten abonelik. Mağaza ödeme ek süresinde
// bitişi geçmiş aboneliği de geçerli sayar; o durumda bir sonraki kontrole kadar bir gün verilir.
export function proFrom(list: Receipt[], now = Date.now()): ProState | null {
  let best: ProState | null = null;
  for (const r of list) {
    const plan = pick(PRO_IDS, r.productId);
    if (!plan || r.revoked) continue;
    if (plan === 'lifetime') return { plan, until: null };
    if (r.expires === undefined) continue;
    const until = Math.max(r.expires, now + DAY);
    if (!best || until > best.until!) best = { plan, until };
  }
  return best;
}

export const hasStarter = (list: Receipt[]) => list.some((r) => r.productId === STARTER_ID && !r.revoked);
