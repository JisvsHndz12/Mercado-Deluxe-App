import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type {
  BudgetConfig,
  Currency,
  PendingItem,
  PersistedMercadoState,
  ProductItem,
  RateSource,
  ShoppingHistoryEntry,
  ThemeMode,
  ToastItem,
  ToastType,
} from '@/types';
import { createId } from '@/utils/id';
import {
  calculateCartTotals,
  getActiveCurrencySymbol,
  getActiveRate,
} from '@/utils/finance';
import { DEFAULT_STATE, loadPersistedState, savePersistedState } from '@/services/storage';
import { mergeHistoryEntries } from '@/services/historyDb';
import { exportLocalBackupFile, parseBackupJson } from '@/services/backup';
import { fetchBcvRates } from '@/services/ratesApi';
import { hapticSuccess, hapticTap, hapticWarning } from '@/services/haptics';
import {
  hideBannerAd,
  initializeAds,
  showBannerAd,
  syncAdBannerCssHeight,
} from '@/services/admob';
import {
  initializeBilling,
  isPreReleasePreviewAllowed,
  purchaseRemoveAds,
  restoreDeluxePurchases,
} from '@/services/billing';

const THEME_BG_COLORS: Record<ThemeMode, string> = {
  dark: '#0b0d14',
  light: '#f3f6fa',
  amoled: '#000000',
  emerald: '#061311',
};

export function useMercadoStore() {
  const [state, setState] = useState<PersistedMercadoState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [isSyncingRate, setIsSyncingRate] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const pushToast = useCallback(
    (
      message: string,
      type: ToastType = 'info',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = createId('toast');
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          type,
          actionLabel: action?.label,
          onAction: action?.onAction,
        },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 5200 : 3200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sincronización de tasas BCV (USD y EUR)
  const refreshBcvRates = useCallback(
    async (silent = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silent) {
          pushToast('Sin conexión. Usando última tasa guardada.', 'warning');
        }
        return;
      }
      setIsSyncingRate(true);
      try {
        const snapshot = await fetchBcvRates();
        setState((prev) => ({
          ...prev,
          rates: {
            ...prev.rates,
            bcvUsd: snapshot.bcvUsd ?? prev.rates.bcvUsd,
            bcvEur: snapshot.bcvEur ?? prev.rates.bcvEur,
            lastUpdatedIso: snapshot.updatedIso,
            lastFetchedAt: Date.now(),
          },
        }));
        if (!silent) {
          const usdTxt = snapshot.bcvUsd ? `$ ${snapshot.bcvUsd.toFixed(2)}` : '';
          const eurTxt = snapshot.bcvEur ? `€ ${snapshot.bcvEur.toFixed(2)}` : '';
          const summary = [usdTxt, eurTxt].filter(Boolean).join(' • ');
          pushToast(`Tasas BCV actualizadas (${summary})`, 'success');
          void hapticSuccess();
        }
      } catch (err) {
        if (!silent) {
          const msg =
            err instanceof Error && err.message === 'OFFLINE'
              ? 'Sin conexión. Puedes editar la tasa manualmente.'
              : 'No se pudo consultar la tasa BCV. Intenta de nuevo o edítala manual.';
          pushToast(msg, 'warning');
        }
      } finally {
        setIsSyncingRate(false);
      }
    },
    [pushToast]
  );

  // Carga inicial desde storage + Billing + Ads + BCV
  useEffect(() => {
    let active = true;
    void (async () => {
      const loaded = await loadPersistedState();
      if (!active) return;

      const billing = await initializeBilling();
      if (!active) return;

      const merged: PersistedMercadoState = {
        ...loaded,
        entitlement: billing.configuredNative
          ? {
              isDeluxe: billing.isDeluxe,
              priceLabel: billing.priceLabel,
              source: billing.isDeluxe ? 'store' : 'free',
              lastCheckedAt: Date.now(),
            }
          : loaded.entitlement,
      };

      setState(merged);
      setHydrated(true);

      void initializeAds(merged.entitlement.isDeluxe);
      void refreshBcvRates(true);
    })();

    return () => {
      active = false;
    };
  }, [refreshBcvRates]);

  // Persistencia con debounce ligero
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void savePersistedState(state);
    }, 180);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state, hydrated]);

  // Aplicar tema visual al DOM y StatusBar nativo
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', state.theme);
    html.classList.toggle('dark', state.theme !== 'light');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_BG_COLORS[state.theme]);
    }

    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({
        style: state.theme === 'light' ? Style.Light : Style.Dark,
      }).catch(() => undefined);
      void StatusBar.setBackgroundColor({
        color: THEME_BG_COLORS[state.theme],
      }).catch(() => undefined);
    }
  }, [state.theme]);

  // Sincronizar banner de anuncios cuando cambia estado Deluxe
  useEffect(() => {
    if (!hydrated) return;
    syncAdBannerCssHeight(state.entitlement.isDeluxe);
    if (state.entitlement.isDeluxe) {
      void hideBannerAd();
    } else {
      void showBannerAd(false);
    }
  }, [state.entitlement.isDeluxe, hydrated]);

  // Escuchar reconexión a internet
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void refreshBcvRates(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      pushToast('Modo sin conexión activo. Tus datos siguen seguros.', 'warning');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshBcvRates, pushToast]);

  // --- Acciones de Productos ---
  const addProduct = useCallback(
    (partial?: Partial<Omit<ProductItem, 'id' | 'createdAt'>>) => {
      const id = createId('item');
      const item: ProductItem = {
        id,
        name: partial?.name ?? '',
        currency: partial?.currency ?? 'USD',
        price: partial?.price ?? 0,
        quantity: partial?.quantity ?? 1,
        inCart: partial?.inCart ?? false,
        applyIva: partial?.applyIva ?? false,
        createdAt: Date.now(),
      };
      setLastAddedId(id);
      setState((prev) => ({
        ...prev,
        products: [...prev.products, item],
      }));
      void hapticTap();
    },
    []
  );

  const updateProduct = useCallback((id: string, updates: Partial<ProductItem>) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    }));
  }, []);

  const removeProduct = useCallback(
    (id: string) => {
      let removed: ProductItem | undefined;
      let removedIndex = -1;

      setState((prev) => {
        removedIndex = prev.products.findIndex((p) => p.id === id);
        removed = prev.products[removedIndex];
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
        };
      });

      void hapticWarning();

      if (removed) {
        const snapshot = removed;
        const idx = removedIndex;
        pushToast(
          `Eliminado: ${snapshot.name.trim() || 'Producto'}`,
          'info',
          {
            label: 'Deshacer',
            onAction: () => {
              setState((prev) => {
                if (prev.products.some((p) => p.id === snapshot.id)) return prev;
                const copy = [...prev.products];
                copy.splice(Math.min(idx, copy.length), 0, snapshot);
                return { ...prev, products: copy };
              });
            },
          }
        );
      }
    },
    [pushToast]
  );

  const removeCompletedProducts = useCallback(() => {
    let removedItems: ProductItem[] = [];
    setState((prev) => {
      removedItems = prev.products.filter((p) => p.inCart);
      if (removedItems.length === 0) return prev;
      return {
        ...prev,
        products: prev.products.filter((p) => !p.inCart),
      };
    });

    if (removedItems.length === 0) {
      pushToast('No hay productos marcados como listos.', 'info');
      return;
    }

    const backup = removedItems;
    pushToast(
      `Se quitaron ${backup.length} producto${backup.length > 1 ? 's' : ''} marcados`,
      'info',
      {
        label: 'Deshacer',
        onAction: () => {
          setState((prev) => ({
            ...prev,
            products: [...prev.products, ...backup],
          }));
        },
      }
    );
  }, [pushToast]);

  const clearAllProducts = useCallback(() => {
    const backup = state.products;
    setState((prev) => ({ ...prev, products: [] }));
    void hapticWarning();
    pushToast('Lista vaciada por completo', 'warning', {
      label: 'Deshacer',
      onAction: () => {
        setState((prev) => ({ ...prev, products: backup }));
      },
    });
  }, [state.products, pushToast]);

  // --- Acciones de Pendientes ---
  const addPending = useCallback((name: string, estimatedQty: number) => {
    const item: PendingItem = {
      id: createId('pend'),
      name,
      estimatedQty,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, pending: [item, ...prev.pending] }));
    void hapticTap();
  }, []);

  const removePending = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      pending: prev.pending.filter((p) => p.id !== id),
    }));
  }, []);

  const movePendingToCart = useCallback(
    (payload: {
      pendingId: string;
      name: string;
      currency: Currency;
      price: number;
      quantity: number;
      applyIva: boolean;
    }) => {
      const newProduct: ProductItem = {
        id: createId('item'),
        name: payload.name,
        currency: payload.currency,
        price: payload.price,
        quantity: payload.quantity,
        inCart: true,
        applyIva: payload.applyIva,
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        pending: prev.pending.filter((p) => p.id !== payload.pendingId),
        products: [...prev.products, newProduct],
      }));
      void hapticSuccess();
      pushToast(`"${payload.name}" agregado al carrito`, 'success');
    },
    [pushToast]
  );

  // --- Acciones de Tasas, Presupuesto, IVA, Tema ---
  const selectRateSource = useCallback((activeSource: RateSource) => {
    setState((prev) => ({
      ...prev,
      rates: { ...prev.rates, activeSource },
    }));
    void hapticTap();
  }, []);

  const setRateValue = useCallback((source: RateSource, value: number) => {
    if (!Number.isFinite(value) || value <= 0) return;
    setState((prev) => {
      const nextRates = { ...prev.rates };
      if (source === 'bcv_usd') nextRates.bcvUsd = value;
      else if (source === 'bcv_eur') nextRates.bcvEur = value;
      else nextRates.customRate = value;
      return { ...prev, rates: nextRates };
    });
  }, []);

  const updateBudget = useCallback((updates: Partial<BudgetConfig>) => {
    setState((prev) => ({
      ...prev,
      budget: { ...prev.budget, ...updates },
    }));
  }, []);

  const toggleGlobalIva = useCallback(() => {
    setState((prev) => ({ ...prev, includeIvaGlobal: !prev.includeIvaGlobal }));
    void hapticTap();
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      if ((theme === 'amoled' || theme === 'emerald') && !state.entitlement.isDeluxe) {
        pushToast('Los temas AMOLED y Esmeralda son exclusivos de Deluxe ($0,99).', 'warning');
        return;
      }
      setState((prev) => ({ ...prev, theme }));
      void hapticTap();
    },
    [state.entitlement.isDeluxe, pushToast]
  );

  const cycleTheme = useCallback(() => {
    setState((prev) => {
      const available: ThemeMode[] = prev.entitlement.isDeluxe
        ? ['dark', 'light', 'amoled', 'emerald']
        : ['dark', 'light'];
      const idx = available.indexOf(prev.theme);
      const next = available[(idx + 1) % available.length] ?? 'dark';
      return { ...prev, theme: next };
    });
    void hapticTap();
  }, []);

  // --- Historial ilimitado y respaldo local ---
  const saveCurrentToHistory = useCallback(
    (title: string, clearCartAfterSave = false) => {
      if (state.products.length === 0) {
        pushToast('Agrega al menos un producto antes de guardar.', 'warning');
        return;
      }
      const rateUsed = getActiveRate(state.rates);
      const currentTotals = calculateCartTotals(
        state.products,
        rateUsed,
        state.includeIvaGlobal
      );
      const entry: ShoppingHistoryEntry = {
        id: createId('hist'),
        title: title.trim() || `Mercado ${new Date().toLocaleDateString('es-VE')}`,
        savedAt: new Date().toISOString(),
        rateUsed,
        rateSource: state.rates.activeSource,
        totalUsd: currentTotals.totalForeign,
        totalBs: currentTotals.totalBs,
        itemCount: state.products.length,
        items: state.products.map((p) => ({ ...p })),
      };
      setState((prev) => ({
        ...prev,
        products: clearCartAfterSave ? [] : prev.products,
        history: [entry, ...prev.history],
      }));
      void hapticSuccess();
      pushToast(
        clearCartAfterSave
          ? `Guardado "${entry.title}" y carrito listo para tu próxima compra`
          : `Guardado en historial: "${entry.title}"`,
        'success'
      );
    },
    [state.products, state.rates, state.includeIvaGlobal, pushToast]
  );

  const exportHistoryBackup = useCallback(async () => {
    try {
      const result = await exportLocalBackupFile(state);
      void hapticSuccess();
      pushToast(
        result.method === 'native'
          ? `Respaldo guardado en Documentos/MercadoDeluxe (${result.fileName})`
          : `Copia de seguridad descargada: ${result.fileName}`,
        'success'
      );
    } catch (error) {
      console.error('Error exportando respaldo:', error);
      pushToast('No se pudo exportar el archivo de respaldo.', 'error');
    }
  }, [state, pushToast]);

  const importHistoryBackup = useCallback(
    (rawJson: string) => {
      try {
        const incoming = parseBackupJson(rawJson);
        if (incoming.length === 0) {
          pushToast('El respaldo no contenía mercados guardados.', 'warning');
          return;
        }
        let addedCount = 0;
        setState((prev) => {
          const existingIds = new Set(prev.history.map((h) => h.id));
          addedCount = incoming.filter((h) => !existingIds.has(h.id)).length;
          return {
            ...prev,
            history: mergeHistoryEntries(prev.history, incoming),
          };
        });
        void hapticSuccess();
        pushToast(
          addedCount > 0
            ? `Respaldo importado: +${addedCount} mercado${addedCount > 1 ? 's' : ''} restaurado${addedCount > 1 ? 's' : ''}`
            : `Historial sincronizado (${incoming.length} registros ya estaban guardados)`,
          'success'
        );
      } catch (error) {
        const msg =
          error instanceof Error
            ? error.message
            : 'No se pudo leer el archivo de respaldo.';
        pushToast(msg, 'error');
      }
    },
    [pushToast]
  );

  const loadFromHistory = useCallback(
    (entry: ShoppingHistoryEntry) => {
      const cloned: ProductItem[] = entry.items.map((item) => ({
        ...item,
        id: createId('item'),
        inCart: false,
        createdAt: Date.now(),
      }));
      setState((prev) => ({ ...prev, products: cloned }));
      void hapticSuccess();
      pushToast(`Lista "${entry.title}" cargada (${cloned.length} ítems)`, 'success');
    },
    [pushToast]
  );

  const deleteHistoryEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      history: prev.history.filter((h) => h.id !== id),
    }));
  }, []);

  // --- Monetización ($0,99 IAP + Restaurar + Simulación Web) ---
  const handleBuyDeluxe = useCallback(async () => {
    const result = await purchaseRemoveAds();
    if (result.entitlement) {
      setState((prev) => ({ ...prev, entitlement: result.entitlement! }));
    }
    if (result.ok) {
      void hapticSuccess();
      pushToast(result.message, 'success');
    } else if (!result.cancelled) {
      pushToast(result.message, 'info');
    }
    return result;
  }, [pushToast]);

  const handleRestoreDeluxe = useCallback(async () => {
    const result = await restoreDeluxePurchases();
    if (result.entitlement) {
      setState((prev) => ({ ...prev, entitlement: result.entitlement! }));
    }
    pushToast(result.message, result.ok ? 'success' : 'info');
    return result;
  }, [pushToast]);

  const toggleWebDevDeluxePreview = useCallback(() => {
    if (!isPreReleasePreviewAllowed()) return;
    const activating = !state.entitlement.isDeluxe;
    setState((prev) => {
      const nextDeluxe = !prev.entitlement.isDeluxe;
      const nextTheme: ThemeMode =
        !nextDeluxe && (prev.theme === 'amoled' || prev.theme === 'emerald')
          ? 'dark'
          : prev.theme;
      return {
        ...prev,
        theme: nextTheme,
        entitlement: {
          ...prev.entitlement,
          isDeluxe: nextDeluxe,
          source: nextDeluxe ? 'dev_preview' : 'free',
          lastCheckedAt: Date.now(),
        },
      };
    });
    if (activating) {
      void hapticSuccess();
      pushToast('¡Modo Deluxe activado en pruebas! Sin anuncios.', 'success');
    } else {
      pushToast('Volviste al modo Gratis (con anuncios).', 'info');
    }
  }, [state.entitlement.isDeluxe, pushToast]);

  const activeRate = useMemo(() => getActiveRate(state.rates), [state.rates]);
  const currencySymbol = useMemo(
    () => getActiveCurrencySymbol(state.rates.activeSource),
    [state.rates.activeSource]
  );
  const totals = useMemo(
    () => calculateCartTotals(state.products, activeRate, state.includeIvaGlobal),
    [state.products, activeRate, state.includeIvaGlobal]
  );

  return {
    state,
    hydrated,
    activeRate,
    currencySymbol,
    totals,
    isSyncingRate,
    isOnline,
    toasts,
    lastAddedId,
    pushToast,
    dismissToast,
    refreshBcvRates,
    addProduct,
    updateProduct,
    removeProduct,
    removeCompletedProducts,
    clearAllProducts,
    addPending,
    removePending,
    movePendingToCart,
    selectRateSource,
    setRateValue,
    updateBudget,
    toggleGlobalIva,
    setTheme,
    cycleTheme,
    saveCurrentToHistory,
    loadFromHistory,
    deleteHistoryEntry,
    exportHistoryBackup,
    importHistoryBackup,
    handleBuyDeluxe,
    handleRestoreDeluxe,
    toggleWebDevDeluxePreview,
  };
}
