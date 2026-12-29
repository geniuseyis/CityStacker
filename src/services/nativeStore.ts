import { requireOptionalNativeModule } from 'expo';
import type { Receipt } from '@/state/receipts';

// modules/city-store'daki StoreKit 2 köprüsü. Sadece iOS'ta var, başka yerde null.
export type StoreProduct = { id: string; price: string; amount: number };
export type PurchaseReply =
  | { status: 'ok'; transaction: Receipt }
  | { status: 'cancelled' | 'pending' | 'unverified' | 'unavailable' | 'failed' };

type CityStore = {
  products(ids: string[]): Promise<StoreProduct[]>;
  purchase(id: string): Promise<PurchaseReply>;
  entitlements(): Promise<Receipt[]>;
  unfinished(): Promise<Receipt[]>;
  finish(id: string): Promise<void>;
  restore(): Promise<boolean>;
  manage(): Promise<void>;
  addListener(event: 'onChange', cb: () => void): { remove(): void };
};

export const nativeStore = requireOptionalNativeModule<CityStore>('CityStore');
