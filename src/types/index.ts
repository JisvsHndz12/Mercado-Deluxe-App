export type Currency = 'USD' | 'BS';

export type RateSource = 'bcv_usd' | 'bcv_eur' | 'custom';

export type ThemeMode = 'dark' | 'light' | 'amoled' | 'emerald';

export interface ProductItem {
  id: string;
  name: string;
  currency: Currency;
  price: number;
  quantity: number;
  inCart: boolean;
  applyIva: boolean;
  createdAt: number;
}

export interface PendingItem {
  id: string;
  name: string;
  estimatedQty: number;
  note?: string;
  createdAt: number;
}

export interface ExchangeRatesState {
  activeSource: RateSource;
  bcvUsd: number;
  bcvEur: number;
  customRate: number;
  lastUpdatedIso: string | null;
  lastFetchedAt: number | null;
}

export interface BudgetConfig {
  enabled: boolean;
  amount: number;
  currency: Currency;
}

export interface ShoppingHistoryEntry {
  id: string;
  title: string;
  savedAt: string;
  rateUsed: number;
  rateSource: RateSource;
  totalUsd: number;
  totalBs: number;
  itemCount: number;
  items: ProductItem[];
}

export interface EntitlementState {
  isDeluxe: boolean;
  priceLabel: string;
  source: 'free' | 'store' | 'dev_preview';
  lastCheckedAt: number | null;
}

export interface PersistedMercadoState {
  version: number;
  products: ProductItem[];
  pending: PendingItem[];
  rates: ExchangeRatesState;
  budget: BudgetConfig;
  history: ShoppingHistoryEntry[];
  theme: ThemeMode;
  includeIvaGlobal: boolean;
  entitlement: EntitlementState;
}

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  actionLabel?: string;
  onAction?: () => void;
}
