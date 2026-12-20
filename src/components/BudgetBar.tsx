import { useState } from 'react';
import { ChevronDown, ChevronUp, Wallet } from 'lucide-react';
import type { BudgetConfig, Currency } from '@/types';
import { calculateBudgetStatus, type CartTotals } from '@/utils/finance';
import { formatBs, formatForeign } from '@/utils/formatters';

interface BudgetBarProps {
  budget: BudgetConfig;
  totals: CartTotals;
  exchangeRate: number;
  currencySymbol: string;
  onUpdateBudget: (updates: Partial<BudgetConfig>) => void;
}

export function BudgetBar({
  budget,
  totals,
  exchangeRate,
  currencySymbol,
  onUpdateBudget,
}: BudgetBarProps) {
  const [expanded, setExpanded] = useState(false);
  const status = calculateBudgetStatus(budget, totals, exchangeRate);

  const barColor =
    status.state === 'exceeded'
      ? 'bg-rose-500'
      : status.state === 'warning'
        ? 'bg-amber-400'
        : 'bg-emerald-500';

  const badgeColor =
    status.state === 'exceeded'
      ? 'text-rose-400'
      : status.state === 'warning'
        ? 'text-amber-400'
        : 'text-emerald-400';

  const toggleCurrency = () => {
    const next: Currency = budget.currency === 'USD' ? 'BS' : 'USD';
    const converted =
      next === 'BS'
        ? Math.round(budget.amount * exchangeRate * 100) / 100
        : Math.round((budget.amount / exchangeRate) * 100) / 100;
    onUpdateBudget({ currency: next, amount: converted });
  };

  return (
    <section className="rounded-2xl border border-line bg-card p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Wallet className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Presupuesto
              </span>
              {budget.enabled ? (
                <span className={`text-xs font-extrabold ${badgeColor}`}>
                  {status.remainingForeign >= 0
                    ? `Quedan ${formatForeign(status.remainingForeign, currencySymbol)}`
                    : `Excedido por ${formatForeign(Math.abs(status.remainingForeign), currencySymbol)}`}
                </span>
              ) : (
                <span className="text-xs font-medium text-ink-muted">
                  Toca para fijar un límite
                </span>
              )}
            </div>
            {budget.enabled && (
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-field">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(100, status.percentUsed)}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold text-ink-muted">
                  {Math.round(status.percentUsed)}%
                </span>
              </div>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-ink-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={budget.enabled}
              onChange={(e) => onUpdateBudget({ enabled: e.target.checked })}
              className="h-4 w-4 rounded accent-brand"
            />
            Activar alerta
          </label>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleCurrency}
              className="rounded-lg border border-line bg-field px-2.5 py-1.5 text-xs font-extrabold text-brand transition active:scale-95"
            >
              {budget.currency === 'USD' ? currencySymbol : 'Bs'}
            </button>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={budget.amount || ''}
              placeholder="Ej: 50"
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                onUpdateBudget({
                  enabled: true,
                  amount: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                });
              }}
              className="w-28 rounded-lg border border-line bg-field px-2.5 py-1.5 text-right font-mono text-sm font-bold text-ink outline-none focus:border-brand"
            />
          </div>

          {budget.enabled && (
            <p className="w-full text-right text-[11px] text-ink-muted">
              Límite: {formatForeign(status.limitForeign, currencySymbol)} •{' '}
              {formatBs(status.limitBs)} Bs
              {status.remainingBs < 0 && (
                <span className="ml-1 font-bold text-rose-400">
                  ({formatBs(Math.abs(status.remainingBs))} Bs de más)
                </span>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
