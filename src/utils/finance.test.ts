import { describe, expect, it } from 'vitest';
import { safeEvaluate } from './math';
import {
  calculateBudgetStatus,
  calculateCartTotals,
  calculateItem,
  getActiveRate,
} from './finance';
import { buildWhatsAppReceiptText, formatBs, formatForeign } from './formatters';
import type { ExchangeRatesState, ProductItem } from '@/types';

describe('safeEvaluate (parser matemático determinístico)', () => {
  it('evalúa operaciones básicas con precedencia y paréntesis', () => {
    expect(safeEvaluate('2 + 3 * 4')).toBe(14);
    expect(safeEvaluate('(2 + 3) * 4')).toBe(20);
    expect(safeEvaluate('100 ÷ 4 × 2')).toBe(50);
    expect(safeEvaluate('0.1 + 0.2')).toBe(0.3);
    expect(safeEvaluate('200 * 16%')).toBe(32);
    expect(safeEvaluate('-5 + 12.5')).toBe(7.5);
  });

  it('rechaza división entre cero y cadenas maliciosas o inválidas', () => {
    expect(safeEvaluate('10 / 0')).toBeNull();
    expect(safeEvaluate('alert(1)')).toBeNull();
    expect(safeEvaluate('window.location')).toBeNull();
    expect(safeEvaluate('2 + * 3')).toBeNull();
    expect(safeEvaluate('(5 + 2')).toBeNull();
  });
});

describe('motor financiero dual Bs / USD y presupuesto', () => {
  const sampleItems: ProductItem[] = [
    {
      id: 'p1',
      name: 'Harina PAN 1kg',
      currency: 'USD',
      price: 1.5,
      quantity: 2,
      inCart: true,
      applyIva: false,
      createdAt: 1,
    },
    {
      id: 'p2',
      name: 'Queso blanco',
      currency: 'BS',
      price: 500,
      quantity: 1,
      inCart: false,
      applyIva: true,
      createdAt: 2,
    },
  ];

  it('calcula correctamente productos mixtos en USD y Bs con IVA individual', () => {
    const rate = 50;
    const item1 = calculateItem(sampleItems[0]!, rate);
    expect(item1.totalForeign).toBeCloseTo(3, 5);
    expect(item1.totalBs).toBeCloseTo(150, 5);

    const item2 = calculateItem(sampleItems[1]!, rate);
    expect(item2.subtotalBs).toBeCloseTo(500, 5);
    expect(item2.ivaBs).toBeCloseTo(80, 5);
    expect(item2.totalBs).toBeCloseTo(580, 5);
    expect(item2.totalForeign).toBeCloseTo(11.6, 5);

    const totals = calculateCartTotals(sampleItems, rate);
    expect(totals.totalBs).toBeCloseTo(730, 5);
    expect(totals.totalForeign).toBeCloseTo(14.6, 5);
    expect(totals.itemCount).toBe(2);
    expect(totals.inCartCount).toBe(1);
    expect(totals.totalUnits).toBe(3);
  });

  it('selecciona la tasa activa correctamente (BCV USD, BCV EUR, Personalizada)', () => {
    const rates: ExchangeRatesState = {
      activeSource: 'bcv_eur',
      bcvUsd: 52.4,
      bcvEur: 55.8,
      customRate: 60,
      lastUpdatedIso: null,
      lastFetchedAt: null,
    };
    expect(getActiveRate(rates)).toBe(55.8);
    expect(getActiveRate({ ...rates, activeSource: 'custom' })).toBe(60);
    expect(getActiveRate({ ...rates, activeSource: 'bcv_usd' })).toBe(52.4);
  });

  it('calcula estado del presupuesto (ok, warning, exceeded)', () => {
    const totals = calculateCartTotals(sampleItems, 50); // $14.60 / 730 Bs
    const ok = calculateBudgetStatus(
      { enabled: true, amount: 30, currency: 'USD' },
      totals,
      50
    );
    expect(ok.state).toBe('ok');
    expect(ok.remainingForeign).toBeCloseTo(15.4, 2);

    const exceeded = calculateBudgetStatus(
      { enabled: true, amount: 500, currency: 'BS' },
      totals,
      50
    );
    expect(exceeded.state).toBe('exceeded');
    expect(exceeded.remainingBs).toBeCloseTo(-230, 2);
  });

  it('formatea totales y genera recibo limpio para WhatsApp', () => {
    expect(formatForeign(14.6, '$')).toBe('$ 14.60');
    expect(formatBs(730)).toContain('730');

    const freeText = buildWhatsAppReceiptText({
      items: sampleItems,
      rate: 50,
      rateSource: 'bcv_usd',
      includeIvaGlobal: false,
      isDeluxe: false,
    });
    expect(freeText).toContain('Harina PAN 1kg');
    expect(freeText).toContain('MercadoDeluxe');

    const deluxeText = buildWhatsAppReceiptText({
      items: sampleItems,
      rate: 50,
      rateSource: 'bcv_usd',
      includeIvaGlobal: false,
      isDeluxe: true,
    });
    expect(deluxeText).not.toContain('Calculado con MercadoDeluxe');
  });
});
