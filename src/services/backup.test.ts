import { describe, expect, it } from 'vitest';
import {
  computeMonthlySummaries,
  filterHistoryEntries,
  parseBackupJson,
} from './backup';
import { mergeHistoryEntries } from './historyDb';
import type { ShoppingHistoryEntry } from '@/types';

const makeEntry = (overrides: Partial<ShoppingHistoryEntry>): ShoppingHistoryEntry => ({
  id: 'hist_1',
  title: 'Mercado Quincena',
  savedAt: '2026-12-19T14:30:00.000Z',
  rateUsed: 52.5,
  rateSource: 'bcv_usd',
  totalUsd: 40,
  totalBs: 2100,
  itemCount: 1,
  items: [
    {
      id: 'i1',
      name: 'Harina PAN 1kg',
      currency: 'USD',
      price: 2,
      quantity: 2,
      inCart: true,
      applyIva: false,
      createdAt: 1,
    },
  ],
  ...overrides,
});

describe('historial ilimitado, resumen mensual y respaldo JSON', () => {
  it('agrupa y calcula totales y promedios por mes sin límite de registros', () => {
    const entries: ShoppingHistoryEntry[] = [
      makeEntry({ id: 'h1', savedAt: '2026-12-19T15:00:00.000Z', totalUsd: 60, totalBs: 3000 }),
      makeEntry({ id: 'h2', savedAt: '2026-12-05T15:00:00.000Z', totalUsd: 40, totalBs: 2000 }),
      makeEntry({ id: 'h3', savedAt: '2026-11-20T15:00:00.000Z', totalUsd: 50, totalBs: 2400 }),
    ];

    const summaries = computeMonthlySummaries(entries);
    expect(summaries).toHaveLength(2);
    expect(summaries[0]!.monthKey).toBe('2026-12');
    expect(summaries[0]!.count).toBe(2);
    expect(summaries[0]!.totalUsd).toBe(100);
    expect(summaries[0]!.avgUsd).toBe(50);
    expect(summaries[1]!.monthKey).toBe('2026-11');
  });

  it('filtra por mes y busca tanto por título como por nombre de producto', () => {
    const entries = [
      makeEntry({ id: 'h1', title: 'Abasto', savedAt: '2026-12-19T15:00:00.000Z' }),
      makeEntry({
        id: 'h2',
        title: 'Supermercado',
        savedAt: '2026-11-10T15:00:00.000Z',
        items: [
          {
            id: 'i2',
            name: 'Café molido 500g',
            currency: 'USD',
            price: 5,
            quantity: 1,
            inCart: true,
            applyIva: false,
            createdAt: 2,
          },
        ],
      }),
    ];

    expect(filterHistoryEntries(entries, '2026-12', '')).toHaveLength(1);
    expect(filterHistoryEntries(entries, 'all', 'café')).toHaveLength(1);
    expect(filterHistoryEntries(entries, 'all', 'harina')).toHaveLength(1);
    expect(filterHistoryEntries(entries, '2026-12', 'café')).toHaveLength(0);
  });

  it('parsea respaldos JSON y fusiona historiales sin duplicar ni perder datos', () => {
    const existing = [
      makeEntry({ id: 'h1', savedAt: '2026-12-19T15:00:00.000Z', title: 'Mercado Dic' }),
    ];
    const backupJson = JSON.stringify({
      app: 'MercadoDeluxe',
      schemaVersion: 3,
      exportedAt: '2026-12-19T20:00:00.000Z',
      history: [
        makeEntry({ id: 'h1', savedAt: '2026-12-19T15:00:00.000Z', title: 'Duplicado' }),
        makeEntry({ id: 'h2', savedAt: '2026-10-01T15:00:00.000Z', title: 'Mercado Oct' }),
      ],
    });

    const parsed = parseBackupJson(backupJson);
    expect(parsed).toHaveLength(2);

    const merged = mergeHistoryEntries(existing, parsed);
    expect(merged).toHaveLength(2);
    expect(merged[0]!.id).toBe('h1');
    expect(merged[0]!.title).toBe('Mercado Dic'); // preserva local sin sobreescribir
    expect(merged[1]!.id).toBe('h2');
  });

  it('rechaza archivos JSON con estructura inválida', () => {
    expect(() => parseBackupJson('{"foo":"bar"}')).toThrow();
  });
});
