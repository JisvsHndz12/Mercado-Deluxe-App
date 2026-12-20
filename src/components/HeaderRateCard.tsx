import { useEffect, useState } from 'react';
import {
  Calculator,
  Crown,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { ExchangeRatesState, RateSource, ThemeMode } from '@/types';
import { getActiveCurrencySymbol, getActiveRate } from '@/utils/finance';
import { formatRelativeUpdate } from '@/utils/formatters';

interface HeaderRateCardProps {
  rates: ExchangeRatesState;
  isSyncingRate: boolean;
  isOnline: boolean;
  theme: ThemeMode;
  isDeluxe: boolean;
  onSelectSource: (source: RateSource) => void;
  onChangeRateValue: (source: RateSource, value: number) => void;
  onRefreshRates: () => void;
  onCycleTheme: () => void;
  onOpenCalculator: () => void;
  onOpenDeluxe: () => void;
}

const SOURCE_OPTIONS: Array<{ id: RateSource; label: string }> = [
  { id: 'bcv_usd', label: 'BCV $' },
  { id: 'bcv_eur', label: 'BCV €' },
  { id: 'custom', label: 'Manual' },
];

export function HeaderRateCard({
  rates,
  isSyncingRate,
  isOnline,
  theme,
  isDeluxe,
  onSelectSource,
  onChangeRateValue,
  onRefreshRates,
  onCycleTheme,
  onOpenCalculator,
  onOpenDeluxe,
}: HeaderRateCardProps) {
  const activeRate = getActiveRate(rates);
  const symbol = getActiveCurrencySymbol(rates.activeSource);
  const [draftRate, setDraftRate] = useState(activeRate.toFixed(2));
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraftRate(activeRate.toFixed(2));
    }
  }, [activeRate, isEditing]);

  const handleRateInput = (val: string) => {
    setDraftRate(val);
    const parsed = parseFloat(val.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      onChangeRateValue(rates.activeSource, parsed);
    }
  };

  return (
    <header className="rounded-2xl border border-line bg-card p-3.5 shadow-lg shadow-black/10">
      {/* Barra de marca y acciones rápidas */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={`${import.meta.env.BASE_URL}icon-192.png`}
            alt="MercadoDeluxe"
            className="h-9 w-9 shrink-0 rounded-xl border border-line object-cover shadow-sm"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-base font-extrabold tracking-tight text-ink">
                MercadoDeluxe
              </h1>
              {isDeluxe && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  <Crown className="h-2.5 w-2.5" />
                  PRO
                </span>
              )}
            </div>
            <p className="flex items-center gap-1 text-[11px] font-medium text-ink-muted">
              {!isOnline ? (
                <>
                  <WifiOff className="h-3 w-3 text-amber-400" />
                  <span>Sin conexión • Modo offline</span>
                </>
              ) : (
                <span>{formatRelativeUpdate(rates.lastFetchedAt)}</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isDeluxe && (
            <button
              type="button"
              onClick={onOpenDeluxe}
              title="Eliminar anuncios ($0,99)"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-400 transition active:scale-95"
            >
              <Crown className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Sin Ads</span>
            </button>
          )}
          {isDeluxe && (
            <button
              type="button"
              onClick={onOpenDeluxe}
              title="Versión Deluxe activa"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-400 transition active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onCycleTheme}
            aria-label="Cambiar tema visual"
            title={`Tema actual: ${theme}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-card-alt text-ink transition hover:border-brand/50 active:scale-95"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4 text-brand" />
            ) : (
              <Sun className="h-4 w-4 text-brand" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCalculator}
            aria-label="Abrir calculadora y conversor"
            title="Calculadora y conversor Bs/$"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-brand/50 bg-brand text-white shadow-md shadow-brand/25 transition active:scale-95"
          >
            <Calculator className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Selector de tasa (BCV $, BCV €, Manual) + Input editable */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card-alt p-2">
        <div className="flex items-center gap-1 rounded-lg bg-depth/70 p-0.5">
          {SOURCE_OPTIONS.map((opt) => {
            const active = rates.activeSource === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectSource(opt.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-2.5 text-[11px] font-bold text-ink-muted">
              Bs/{symbol}
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              aria-label={`Tasa de cambio en Bolívares por ${symbol}`}
              value={draftRate}
              onFocus={() => setIsEditing(true)}
              onBlur={() => {
                setIsEditing(false);
                setDraftRate(activeRate.toFixed(2));
              }}
              onChange={(e) => handleRateInput(e.target.value)}
              className="w-32 rounded-xl border-2 border-brand/70 bg-field py-1.5 pr-2.5 pl-12 text-right font-mono text-base font-extrabold text-brand outline-none focus:border-brand"
            />
          </div>

          <button
            type="button"
            onClick={onRefreshRates}
            disabled={isSyncingRate}
            aria-label="Actualizar tasas BCV"
            title="Sincronizar tasas BCV ahora"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-field text-ink transition hover:border-brand/60 active:scale-95 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 text-accent-cyan ${isSyncingRate ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
