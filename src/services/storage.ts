import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { PersistedMercadoState, ProductItem } from '@/types';
import { createId } from '@/utils/id';
import { loadUnlimitedHistory, saveUnlimitedHistory } from '@/services/historyDb';

const STORAGE_KEY = 'mercado_deluxe_v3_state';
const LEGACY_V2_KEY = 'mercado_state';
const LEGACY_V1_DATA_KEY = 'mercado_data';
const LEGACY_V1_RATE_KEY = 'tasa_bcv';

export const DEFAULT_STATE: PersistedMercadoState = {
  version: 3,
  products: [
    {
      id: 'item_welcome_1',
      name: 'Harina PAN 1kg',
      currency: 'USD',
      price: 0,
      quantity: 1,
      inCart: false,
      applyIva: false,
      createdAt: Date.now(),
    },
  ],
  pending: [],
  rates: {
    activeSource: 'bcv_usd',
    bcvUsd: 52.0,
    bcvEur: 56.0,
    customRate: 52.0,
    lastUpdatedIso: null,
    lastFetchedAt: null,
  },
  budget: {
    enabled: false,
    amount: 50,
    currency: 'USD',
  },
  history: [],
  theme: 'dark',
  includeIvaGlobal: false,
  entitlement: {
    isDeluxe: false,
    priceLabel: '$0,99',
    source: 'free',
    lastCheckedAt: null,
  },
};

function sanitizeLoadedState(raw: Partial<PersistedMercadoState>): PersistedMercadoState {
  return {
    version: 3,
    products: Array.isArray(raw.products)
      ? raw.products.map((p) => ({
          id: typeof p.id === 'string' ? p.id : createId('item'),
          name: typeof p.name === 'string' ? p.name : '',
          currency: p.currency === 'BS' ? 'BS' : 'USD',
          price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
          quantity: Number.isFinite(Number(p.quantity)) ? Number(p.quantity) : 1,
          inCart: Boolean(p.inCart),
          applyIva: Boolean(p.applyIva),
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        }))
      : DEFAULT_STATE.products,
    pending: Array.isArray(raw.pending) ? raw.pending : [],
    rates: {
      ...DEFAULT_STATE.rates,
      ...(raw.rates ?? {}),
    },
    budget: {
      ...DEFAULT_STATE.budget,
      ...(raw.budget ?? {}),
    },
    history: Array.isArray(raw.history) ? raw.history : [],
    theme:
      raw.theme === 'light' ||
      raw.theme === 'dark' ||
      raw.theme === 'amoled' ||
      raw.theme === 'emerald'
        ? raw.theme
        : 'dark',
    includeIvaGlobal: Boolean(raw.includeIvaGlobal),
    entitlement: {
      ...DEFAULT_STATE.entitlement,
      ...(raw.entitlement ?? {}),
    },
  };
}

interface LegacyV2Product {
  id?: number | string;
  item?: string;
  currency?: string;
  price?: number | string;
  quantity?: number | string;
}

interface LegacyV2State {
  products?: LegacyV2Product[];
  exchangeRate?: number;
  theme?: string;
}

async function readRaw(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { value } = await Preferences.get({ key });
      if (value !== null) return value;
    } catch {
      // fallback a localStorage
    }
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key, value });
    } catch (error) {
      console.warn('Error guardando en Capacitor Preferences:', error);
    }
  }
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    console.warn('Error guardando en localStorage:', error);
  }
}

function migrateLegacyV2(rawJson: string): PersistedMercadoState | null {
  try {
    const legacy = JSON.parse(rawJson) as LegacyV2State;
    const products: ProductItem[] = (legacy.products ?? []).map((p) => ({
      id: createId('item'),
      name: typeof p.item === 'string' ? p.item : '',
      currency: p.currency === 'BS' ? 'BS' : 'USD',
      price: Number(p.price) || 0,
      quantity: Number(p.quantity) || 1,
      inCart: false,
      applyIva: false,
      createdAt: Date.now(),
    }));
    const rate =
      typeof legacy.exchangeRate === 'number' && legacy.exchangeRate > 0
        ? legacy.exchangeRate
        : DEFAULT_STATE.rates.bcvUsd;

    return {
      ...DEFAULT_STATE,
      products,
      rates: {
        ...DEFAULT_STATE.rates,
        bcvUsd: rate,
        customRate: rate,
      },
      theme: legacy.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return null;
  }
}

export async function loadPersistedState(): Promise<PersistedMercadoState> {
  let baseState: PersistedMercadoState | null = null;

  const v3Raw = await readRaw(STORAGE_KEY);
  if (v3Raw) {
    try {
      baseState = sanitizeLoadedState(JSON.parse(v3Raw) as Partial<PersistedMercadoState>);
    } catch {
      // continúa intentando migración o estado por defecto
    }
  }

  // Migración transparente desde MercadoDeluxe V2 si el usuario actualizó la app
  if (!baseState) {
    const v2Raw = await readRaw(LEGACY_V2_KEY);
    if (v2Raw) {
      baseState = migrateLegacyV2(v2Raw);
    }
  }

  // Migración desde V1 HTML monolítico
  if (!baseState) {
    const v1Raw = await readRaw(LEGACY_V1_DATA_KEY);
    if (v1Raw) {
      try {
        const rows = JSON.parse(v1Raw) as Array<{
          item?: string;
          mnd?: string;
          prc?: string;
          cnt?: string;
        }>;
        const rateStr = await readRaw(LEGACY_V1_RATE_KEY);
        const rate = rateStr ? parseFloat(rateStr) : DEFAULT_STATE.rates.bcvUsd;
        baseState = {
          ...DEFAULT_STATE,
          products: rows.map((r) => ({
            id: createId('item'),
            name: r.item ?? '',
            currency: r.mnd === 'BS' ? 'BS' : 'USD',
            price: parseFloat(r.prc ?? '0') || 0,
            quantity: parseFloat(r.cnt ?? '1') || 1,
            inCart: false,
            applyIva: false,
            createdAt: Date.now(),
          })),
          rates: {
            ...DEFAULT_STATE.rates,
            bcvUsd: Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_STATE.rates.bcvUsd,
          },
        };
      } catch {
        // ignora datos corruptos de v1
      }
    }
  }

  const resolved = baseState ?? DEFAULT_STATE;
  const unlimitedHistory = await loadUnlimitedHistory(resolved.history);

  const hydrated: PersistedMercadoState = {
    ...resolved,
    history: unlimitedHistory,
  };

  if (baseState && baseState.history.length > 0) {
    // Migra el historial fuera de localStorage hacia IndexedDB + espejo nativo
    await savePersistedState(hydrated);
  }

  return hydrated;
}

export async function savePersistedState(state: PersistedMercadoState): Promise<void> {
  // Guardamos el historial sin límite en IndexedDB + espejo nativo (Documents)
  await saveUnlimitedHistory(state.history);
  // En Preferences/localStorage guardamos el resto del estado ligero para no saturar la cuota de 5MB
  const lightweight: PersistedMercadoState = {
    ...state,
    history: [],
  };
  await writeRaw(STORAGE_KEY, JSON.stringify(lightweight));
}
