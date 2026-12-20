import type { BudgetConfig, ExchangeRatesState, ProductItem, RateSource } from '@/types';

export const VENEZUELA_IVA_RATE = 0.16;
export const VENEZUELA_IGTF_RATE = 0.03;

export function getActiveRate(rates: ExchangeRatesState): number {
  let rate: number;
  switch (rates.activeSource) {
    case 'bcv_eur':
      rate = rates.bcvEur;
      break;
    case 'custom':
      rate = rates.customRate;
      break;
    case 'bcv_usd':
    default:
      rate = rates.bcvUsd;
      break;
  }
  return Number.isFinite(rate) && rate > 0 ? rate : 1;
}

export function getActiveCurrencySymbol(source: RateSource): string {
  return source === 'bcv_eur' ? '€' : '$';
}

export function getActiveCurrencyCode(source: RateSource): string {
  return source === 'bcv_eur' ? 'EUR' : 'USD';
}

export function getRateSourceLabel(source: RateSource): string {
  switch (source) {
    case 'bcv_usd':
      return 'BCV Dólar ($)';
    case 'bcv_eur':
      return 'BCV Euro (€)';
    case 'custom':
      return 'Tasa Personalizada';
  }
}

export interface ItemCalculation {
  subtotalForeign: number;
  subtotalBs: number;
  ivaForeign: number;
  ivaBs: number;
  totalForeign: number;
  totalBs: number;
}

export function calculateItem(
  item: ProductItem,
  exchangeRate: number,
  includeIvaGlobal = false
): ItemCalculation {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1;
  const price = Math.max(0, Number.isFinite(item.price) ? item.price : 0);
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);

  let subtotalForeign: number;
  let subtotalBs: number;

  if (item.currency === 'USD') {
    subtotalForeign = price * qty;
    subtotalBs = subtotalForeign * safeRate;
  } else {
    subtotalBs = price * qty;
    subtotalForeign = subtotalBs / safeRate;
  }

  const taxMultiplier = includeIvaGlobal || item.applyIva ? VENEZUELA_IVA_RATE : 0;
  const ivaForeign = subtotalForeign * taxMultiplier;
  const ivaBs = subtotalBs * taxMultiplier;

  return {
    subtotalForeign,
    subtotalBs,
    ivaForeign,
    ivaBs,
    totalForeign: subtotalForeign + ivaForeign,
    totalBs: subtotalBs + ivaBs,
  };
}

export interface CartTotals {
  subtotalForeign: number;
  subtotalBs: number;
  ivaForeign: number;
  ivaBs: number;
  totalForeign: number;
  totalBs: number;
  igtfEstimateForeign: number;
  igtfEstimateBs: number;
  itemCount: number;
  inCartCount: number;
  totalUnits: number;
}

export function calculateCartTotals(
  items: ProductItem[],
  exchangeRate: number,
  includeIvaGlobal = false
): CartTotals {
  let subtotalForeign = 0;
  let subtotalBs = 0;
  let ivaForeign = 0;
  let ivaBs = 0;
  let inCartCount = 0;
  let totalUnits = 0;

  for (const item of items) {
    const calc = calculateItem(item, exchangeRate, includeIvaGlobal);
    subtotalForeign += calc.subtotalForeign;
    subtotalBs += calc.subtotalBs;
    ivaForeign += calc.ivaForeign;
    ivaBs += calc.ivaBs;
    if (item.inCart) inCartCount++;
    totalUnits += Math.max(0, item.quantity);
  }

  const totalForeign = subtotalForeign + ivaForeign;
  const totalBs = subtotalBs + ivaBs;

  return {
    subtotalForeign,
    subtotalBs,
    ivaForeign,
    ivaBs,
    totalForeign,
    totalBs,
    igtfEstimateForeign: totalForeign * VENEZUELA_IGTF_RATE,
    igtfEstimateBs: totalBs * VENEZUELA_IGTF_RATE,
    itemCount: items.length,
    inCartCount,
    totalUnits,
  };
}

export interface BudgetStatus {
  limitForeign: number;
  limitBs: number;
  remainingForeign: number;
  remainingBs: number;
  percentUsed: number;
  state: 'ok' | 'warning' | 'exceeded';
}

export function calculateBudgetStatus(
  budget: BudgetConfig,
  totals: CartTotals,
  exchangeRate: number
): BudgetStatus {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1;
  const amount = Math.max(0, budget.amount);

  const limitForeign = budget.currency === 'USD' ? amount : amount / safeRate;
  const limitBs = budget.currency === 'BS' ? amount : amount * safeRate;

  const remainingForeign = limitForeign - totals.totalForeign;
  const remainingBs = limitBs - totals.totalBs;

  const percentUsed =
    limitForeign > 0 ? Math.min(999, (totals.totalForeign / limitForeign) * 100) : 0;

  let state: BudgetStatus['state'] = 'ok';
  if (percentUsed > 100) {
    state = 'exceeded';
  } else if (percentUsed >= 80) {
    state = 'warning';
  }

  return {
    limitForeign,
    limitBs,
    remainingForeign,
    remainingBs,
    percentUsed,
    state,
  };
}
