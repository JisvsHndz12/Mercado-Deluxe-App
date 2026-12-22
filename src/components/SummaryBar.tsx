import { Percent } from 'lucide-react';
import type { CartTotals } from '@/utils/finance';
import { formatBs, formatForeign } from '@/utils/formatters';

interface SummaryBarProps {
  totals: CartTotals;
  currencySymbol: string;
  includeIvaGlobal: boolean;
  showAdSpacer: boolean;
  onToggleGlobalIva: () => void;
}

export function SummaryBar({
  totals,
  currencySymbol,
  includeIvaGlobal,
  showAdSpacer,
  onToggleGlobalIva,
}: SummaryBarProps) {
  return (
    <div
      className={`fixed inset-x-0 z-30 border-t-2 border-brand/80 bg-card/95 px-4 pt-3 shadow-[0_-12px_30px_rgba(0,0,0,0.28)] backdrop-blur-md transition-all ${
        showAdSpacer
          ? 'bottom-[calc(var(--ad-banner-height)+env(safe-area-inset-bottom))] pb-2.5'
          : 'bottom-0 safe-bottom'
      }`}
    >
      <div className="mx-auto max-w-xl">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-bold text-ink-muted">
            <span>
              {totals.itemCount} {totals.itemCount === 1 ? 'producto' : 'productos'}
            </span>
            {totals.itemCount > 0 && (
              <>
                <span>•</span>
                <span className="text-emerald-400">
                  {totals.inCartCount}/{totals.itemCount} listos
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleGlobalIva}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition active:scale-95 ${
              includeIvaGlobal
                ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40'
                : 'bg-field text-ink-muted hover:text-ink'
            }`}
          >
            <Percent className="h-3 w-3" />
            <span>IVA 16% {includeIvaGlobal ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-extrabold tracking-wider uppercase text-ink-muted">
            Total Bolívares
          </span>
          <span className="font-mono text-2xl font-black tracking-tight text-brand sm:text-3xl">
            {formatBs(totals.totalBs)} <span className="text-sm font-extrabold">Bs</span>
          </span>
        </div>

        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">
            Total en {currencySymbol === '€' ? 'Euros' : 'Dólares'}
            {totals.ivaForeign > 0 && (
              <span className="ml-1.5 text-[10px] font-bold text-amber-400">
                (incl. IVA {formatForeign(totals.ivaForeign, currencySymbol)})
              </span>
            )}
          </span>
          <span className="font-mono text-lg font-extrabold text-ink">
            {formatForeign(totals.totalForeign, currencySymbol)}
          </span>
        </div>
      </div>
    </div>
  );
}
