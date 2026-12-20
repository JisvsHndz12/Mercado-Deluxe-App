import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { PersistedMercadoState, ShoppingHistoryEntry } from '@/types';
import { createId } from '@/utils/id';

export interface MercadoBackupFile {
  app: 'MercadoDeluxe';
  schemaVersion: 3;
  exportedAt: string;
  history: ShoppingHistoryEntry[];
  stateSnapshot?: Pick<
    PersistedMercadoState,
    'products' | 'pending' | 'budget' | 'rates'
  >;
}

export interface MonthlySummary {
  monthKey: string; // YYYY-MM
  label: string;    // ej. "Diciembre 2026"
  count: number;
  totalUsd: number;
  totalBs: number;
  avgUsd: number;
  avgBs: number;
}

export function getMonthKey(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'sin-fecha';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'sin-fecha') return 'Sin fecha';
  const [yearStr, monthStr] = monthKey.split('-');
  const y = Number(yearStr);
  const m = Number(monthStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  const date = new Date(y, m - 1, 1);
  const raw = date.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function computeMonthlySummaries(entries: ShoppingHistoryEntry[]): MonthlySummary[] {
  const buckets = new Map<string, { count: number; totalUsd: number; totalBs: number }>();

  for (const entry of entries) {
    const key = getMonthKey(entry.savedAt);
    const prev = buckets.get(key) ?? { count: 0, totalUsd: 0, totalBs: 0 };
    prev.count += 1;
    prev.totalUsd += Number.isFinite(entry.totalUsd) ? entry.totalUsd : 0;
    prev.totalBs += Number.isFinite(entry.totalBs) ? entry.totalBs : 0;
    buckets.set(key, prev);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, stats]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      count: stats.count,
      totalUsd: stats.totalUsd,
      totalBs: stats.totalBs,
      avgUsd: stats.count > 0 ? stats.totalUsd / stats.count : 0,
      avgBs: stats.count > 0 ? stats.totalBs / stats.count : 0,
    }));
}

export function filterHistoryEntries(
  entries: ShoppingHistoryEntry[],
  monthFilter: string,
  searchQuery: string
): ShoppingHistoryEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return entries.filter((entry) => {
    if (monthFilter !== 'all' && getMonthKey(entry.savedAt) !== monthFilter) {
      return false;
    }
    if (!q) return true;
    if (entry.title.toLowerCase().includes(q)) return true;
    return entry.items.some((item) => item.name.toLowerCase().includes(q));
  });
}

export function buildBackupPayload(state: PersistedMercadoState): MercadoBackupFile {
  return {
    app: 'MercadoDeluxe',
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    history: state.history,
    stateSnapshot: {
      products: state.products,
      pending: state.pending,
      budget: state.budget,
      rates: state.rates,
    },
  };
}

export function parseBackupJson(rawText: string): ShoppingHistoryEntry[] {
  const parsed = JSON.parse(rawText) as Partial<MercadoBackupFile> | ShoppingHistoryEntry[];
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.history)
      ? parsed.history
      : null;

  if (!list) {
    throw new Error('El archivo no tiene un formato válido de respaldo de MercadoDeluxe.');
  }

  return list
    .filter((entry): entry is ShoppingHistoryEntry => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id : createId('hist'),
      title: typeof entry.title === 'string' && entry.title.trim() ? entry.title : 'Mercado importado',
      savedAt:
        typeof entry.savedAt === 'string' && !Number.isNaN(new Date(entry.savedAt).getTime())
          ? entry.savedAt
          : new Date().toISOString(),
      rateUsed: Number.isFinite(Number(entry.rateUsed)) && Number(entry.rateUsed) > 0 ? Number(entry.rateUsed) : 1,
      rateSource:
        entry.rateSource === 'bcv_eur' || entry.rateSource === 'custom'
          ? entry.rateSource
          : 'bcv_usd',
      totalUsd: Number.isFinite(Number(entry.totalUsd)) ? Number(entry.totalUsd) : 0,
      totalBs: Number.isFinite(Number(entry.totalBs)) ? Number(entry.totalBs) : 0,
      itemCount: Array.isArray(entry.items) ? entry.items.length : Number(entry.itemCount) || 0,
      items: Array.isArray(entry.items)
        ? entry.items.map((item) => ({
            id: typeof item.id === 'string' ? item.id : createId('item'),
            name: typeof item.name === 'string' ? item.name : '',
            currency: item.currency === 'BS' ? 'BS' : 'USD',
            price: Number.isFinite(Number(item.price)) ? Number(item.price) : 0,
            quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 1,
            inCart: Boolean(item.inCart),
            applyIva: Boolean(item.applyIva),
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
          }))
        : [],
    }));
}

export async function exportLocalBackupFile(
  state: PersistedMercadoState
): Promise<{ fileName: string; method: 'native' | 'download' }> {
  const payload = buildBackupPayload(state);
  const json = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `MercadoDeluxe_Respaldo_${stamp}.json`;

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: `MercadoDeluxe/${fileName}`,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
      data: json,
    });

    try {
      await Share.share({
        title: 'Respaldo de Historial — MercadoDeluxe',
        text: `Copia de seguridad con ${state.history.length} mercados guardados.`,
        url: written.uri,
        dialogTitle: 'Guardar o enviar copia de seguridad',
      });
    } catch {
      // Ya quedó guardado en Documents/MercadoDeluxe aunque el usuario cierre el diálogo de compartir
    }

    return { fileName, method: 'native' };
  }

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return { fileName, method: 'download' };
}
