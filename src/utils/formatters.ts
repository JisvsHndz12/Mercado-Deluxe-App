import type { ProductItem, RateSource } from '@/types';
import {
  calculateCartTotals,
  calculateItem,
  getActiveCurrencySymbol,
  getRateSourceLabel,
} from './finance';

export function formatBs(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatForeign(value: number, symbol = '$'): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${symbol} ${formatted}`;
}

export function formatItemPrimary(
  item: ProductItem,
  rate: number,
  symbol = '$',
  includeIvaGlobal = false
): string {
  const calc = calculateItem(item, rate, includeIvaGlobal);
  return item.currency === 'USD'
    ? formatForeign(calc.totalForeign, symbol)
    : `${formatBs(calc.totalBs)} Bs`;
}

export function formatItemSecondary(
  item: ProductItem,
  rate: number,
  symbol = '$',
  includeIvaGlobal = false
): string {
  const calc = calculateItem(item, rate, includeIvaGlobal);
  return item.currency === 'USD'
    ? `${formatBs(calc.totalBs)} Bs`
    : formatForeign(calc.totalForeign, symbol);
}

export function formatRelativeUpdate(timestampMs: number | null): string {
  if (!timestampMs) return 'Sin sincronizar aún';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Actualizada hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Hace ${diffHrs} h`;
  const diffDays = Math.floor(diffHrs / 24);
  return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`;
}

export function formatReceiptDate(date = new Date()): string {
  return date.toLocaleString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildWhatsAppReceiptText(params: {
  items: ProductItem[];
  rate: number;
  rateSource: RateSource;
  includeIvaGlobal: boolean;
  isDeluxe: boolean;
}): string {
  const { items, rate, rateSource, includeIvaGlobal, isDeluxe } = params;
  const symbol = getActiveCurrencySymbol(rateSource);
  const totals = calculateCartTotals(items, rate, includeIvaGlobal);
  const lines: string[] = [
    `🛒 *Lista de Mercado*`,
    `📅 ${formatReceiptDate()}`,
    `💱 ${getRateSourceLabel(rateSource)}: *${formatBs(rate)} Bs/${symbol}*`,
    `────────────────────`,
  ];

  if (items.length === 0) {
    lines.push('_(Sin productos en la lista)_');
  } else {
    items.forEach((item, idx) => {
      const calc = calculateItem(item, rate, includeIvaGlobal);
      const label = item.name.trim() || `Producto ${idx + 1}`;
      const check = item.inCart ? '✅' : '▫️';
      const qtyStr = item.quantity !== 1 ? ` ×${item.quantity}` : '';
      const ivaTag = includeIvaGlobal || item.applyIva ? ' (+IVA)' : '';
      lines.push(
        `${check} ${label}${qtyStr}${ivaTag} — *${formatForeign(calc.totalForeign, symbol)}* (${formatBs(calc.totalBs)} Bs)`
      );
    });
  }

  lines.push(`────────────────────`);
  if (totals.ivaBs > 0) {
    lines.push(
      `IVA (16%): ${formatForeign(totals.ivaForeign, symbol)} (${formatBs(totals.ivaBs)} Bs)`
    );
  }
  lines.push(`💵 *TOTAL ${symbol}:* ${formatForeign(totals.totalForeign, symbol)}`);
  lines.push(`🇻🇪 *TOTAL BS:* ${formatBs(totals.totalBs)} Bs`);

  if (!isDeluxe) {
    lines.push('');
    lines.push('_Calculado con MercadoDeluxe 🇻🇪_');
  }

  return lines.join('\n');
}
