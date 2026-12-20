import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type { ShoppingHistoryEntry } from '@/types';

const DB_NAME = 'MercadoDeluxeDB';
const DB_VERSION = 1;
const STORE_NAME = 'history';
const LOCAL_FALLBACK_KEY = 'mercado_deluxe_v3_history_unlimited';
const NATIVE_MIRROR_PATH = 'MercadoDeluxe/historial-respaldo.json';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('savedAt', 'savedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });
}

export async function requestPersistentBrowserStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

async function readAllFromIdb(): Promise<ShoppingHistoryEntry[]> {
  if (!hasIndexedDb()) return [];
  const db = await openHistoryDb();
  try {
    return await new Promise<ShoppingHistoryEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as ShoppingHistoryEntry[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read error'));
    });
  } finally {
    db.close();
  }
}

async function writeAllToIdb(entries: ShoppingHistoryEntry[]): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await openHistoryDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const entry of entries) {
        store.put(entry);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write error'));
    });
  } finally {
    db.close();
  }
}

async function readNativeMirror(): Promise<ShoppingHistoryEntry[]> {
  if (!Capacitor.isNativePlatform()) return [];
  try {
    const file = await Filesystem.readFile({
      path: NATIVE_MIRROR_PATH,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    if (typeof file.data !== 'string' || !file.data) return [];
    const parsed = JSON.parse(file.data) as { history?: ShoppingHistoryEntry[] };
    return Array.isArray(parsed.history) ? parsed.history : [];
  } catch {
    return [];
  }
}

async function writeNativeMirror(entries: ShoppingHistoryEntry[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.writeFile({
      path: NATIVE_MIRROR_PATH,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
      data: JSON.stringify({
        app: 'MercadoDeluxe',
        version: 3,
        updatedAt: new Date().toISOString(),
        history: entries,
      }),
    });
  } catch (err) {
    console.warn('[HistoryDB] No se pudo actualizar espejo en Documents:', err);
  }
}

function sortNewestFirst(entries: ShoppingHistoryEntry[]): ShoppingHistoryEntry[] {
  return [...entries].sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

export function mergeHistoryEntries(
  primary: ShoppingHistoryEntry[],
  incoming: ShoppingHistoryEntry[]
): ShoppingHistoryEntry[] {
  const map = new Map<string, ShoppingHistoryEntry>();
  for (const item of incoming) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  for (const item of primary) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  return sortNewestFirst(Array.from(map.values()));
}

/**
 * Carga el historial ilimitado desde IndexedDB (con autorrecuperación desde
 * espejo nativo en Documents y/o migración desde registros previos en state).
 */
export async function loadUnlimitedHistory(
  seedEntries: ShoppingHistoryEntry[] = []
): Promise<ShoppingHistoryEntry[]> {
  void requestPersistentBrowserStorage();

  let idbEntries: ShoppingHistoryEntry[] = [];
  try {
    idbEntries = await readAllFromIdb();
  } catch (err) {
    console.warn('[HistoryDB] Fallback desde IndexedDB:', err);
  }

  let fallbackEntries: ShoppingHistoryEntry[] = [];
  if (idbEntries.length === 0) {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ShoppingHistoryEntry[];
        if (Array.isArray(parsed)) fallbackEntries = parsed;
      }
    } catch {
      // ignora errores de cuota/JSON
    }
  }

  const nativeEntries = await readNativeMirror();
  const merged = mergeHistoryEntries(
    mergeHistoryEntries(idbEntries, fallbackEntries),
    mergeHistoryEntries(nativeEntries, seedEntries)
  );

  if (merged.length > 0 && (idbEntries.length !== merged.length || seedEntries.length > 0)) {
    await saveUnlimitedHistory(merged);
  }

  return merged;
}

/**
 * Persiste el historial sin límite en IndexedDB + espejo nativo Documents (Android/iOS).
 */
export async function saveUnlimitedHistory(entries: ShoppingHistoryEntry[]): Promise<void> {
  const sorted = sortNewestFirst(entries);

  try {
    await writeAllToIdb(sorted);
  } catch (err) {
    console.warn('[HistoryDB] Error guardando en IndexedDB, usando fallback:', err);
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(sorted));
    } catch {
      // ignora si localStorage alcanza cuota
    }
  }

  await writeNativeMirror(sorted);
}
