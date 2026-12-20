const PRIMARY_BASE =
  (import.meta.env.VITE_RATES_API_PRIMARY as string | undefined)?.replace(/\/$/, '') ||
  'https://ve.dolarapi.com/v1';

interface DolarApiQuote {
  fuente?: string;
  nombre?: string;
  promedio?: number;
  venta?: number;
  compra?: number;
  fechaActualizacion?: string;
}

export interface BcvRatesSnapshot {
  bcvUsd: number | null;
  bcvEur: number | null;
  updatedIso: string | null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

function extractRate(quote: DolarApiQuote | null): number | null {
  if (!quote) return null;
  const candidate = quote.promedio ?? quote.venta ?? quote.compra;
  if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
    return Math.round(candidate * 100) / 100;
  }
  return null;
}

export async function fetchBcvRates(): Promise<BcvRatesSnapshot> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('OFFLINE');
  }

  const [usdResult, eurResult] = await Promise.allSettled([
    fetchJsonWithTimeout<DolarApiQuote>(`${PRIMARY_BASE}/dolares/oficial`),
    fetchJsonWithTimeout<DolarApiQuote>(`${PRIMARY_BASE}/euros/oficial`),
  ]);

  const usdQuote = usdResult.status === 'fulfilled' ? usdResult.value : null;
  const eurQuote = eurResult.status === 'fulfilled' ? eurResult.value : null;

  const bcvUsd = extractRate(usdQuote);
  const bcvEur = extractRate(eurQuote);

  if (bcvUsd === null && bcvEur === null) {
    throw new Error('UNAVAILABLE');
  }

  return {
    bcvUsd,
    bcvEur,
    updatedIso: usdQuote?.fechaActualizacion ?? eurQuote?.fechaActualizacion ?? new Date().toISOString(),
  };
}
