import { useState } from 'react';
import { ArrowDownUp, Calculator, Delete, HandCoins, X } from 'lucide-react';
import { safeEvaluate } from '@/utils/math';
import { formatBs, formatForeign } from '@/utils/formatters';

interface CalculatorModalProps {
  open: boolean;
  exchangeRate: number;
  currencySymbol: string;
  cartTotalForeign: number;
  onClose: () => void;
}

type CalcTab = 'calc' | 'vuelto';

const KEYPAD: Array<{ label: string; value: string; variant?: 'op' | 'accent' | 'danger' }> = [
  { label: 'C', value: 'CLEAR', variant: 'danger' },
  { label: '(', value: '(', variant: 'op' },
  { label: ')', value: ')', variant: 'op' },
  { label: '⌫', value: 'BACK', variant: 'op' },
  { label: '7', value: '7' },
  { label: '8', value: '8' },
  { label: '9', value: '9' },
  { label: '÷', value: '÷', variant: 'op' },
  { label: '4', value: '4' },
  { label: '5', value: '5' },
  { label: '6', value: '6' },
  { label: '×', value: '×', variant: 'op' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '-', value: '-', variant: 'op' },
  { label: '0', value: '0' },
  { label: '.', value: '.' },
  { label: '%', value: '%', variant: 'op' },
  { label: '+', value: '+', variant: 'op' },
];

export function CalculatorModal({
  open,
  exchangeRate,
  currencySymbol,
  cartTotalForeign,
  onClose,
}: CalculatorModalProps) {
  const [tab, setTab] = useState<CalcTab>('calc');
  const [display, setDisplay] = useState('0');
  const [lastExpr, setLastExpr] = useState('');
  const [convBs, setConvBs] = useState('');
  const [convForeign, setConvForeign] = useState('');

  // Calculadora de vuelto
  const [billForeign, setBillForeign] = useState('');
  const [paidForeign, setPaidForeign] = useState('');

  if (!open) return null;

  const handleKey = (val: string) => {
    if (val === 'CLEAR') {
      setDisplay('0');
      setLastExpr('');
      return;
    }
    if (val === 'BACK') {
      setDisplay((prev) => {
        if (prev === 'Error' || prev.length <= 1) return '0';
        return prev.slice(0, -1);
      });
      return;
    }
    setDisplay((prev) => {
      if (prev === 'Error') return val;
      if (prev === '0' && val !== '.' && !['+', '-', '×', '÷', '%', ')'].includes(val)) {
        return val;
      }
      return prev + val;
    });
  };

  const handleEquals = () => {
    const res = safeEvaluate(display);
    if (res === null) {
      setLastExpr(display);
      setDisplay('Error');
    } else {
      setLastExpr(`${display} =`);
      setDisplay(String(res));
    }
  };

  const handleBsChange = (raw: string) => {
    setConvBs(raw);
    const num = parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(num)) {
      setConvForeign((num / exchangeRate).toFixed(2));
    } else {
      setConvForeign('');
    }
  };

  const handleForeignChange = (raw: string) => {
    setConvForeign(raw);
    const num = parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(num)) {
      setConvBs((num * exchangeRate).toFixed(2));
    } else {
      setConvBs('');
    }
  };

  const sendResultToConverter = (asCurrency: 'USD' | 'BS') => {
    const numeric = safeEvaluate(display);
    if (numeric === null) return;
    if (asCurrency === 'USD') {
      handleForeignChange(numeric.toFixed(2));
    } else {
      handleBsChange(numeric.toFixed(2));
    }
  };

  const parsedBill = parseFloat(billForeign.replace(',', '.')) || 0;
  const parsedPaid = parseFloat(paidForeign.replace(',', '.')) || 0;
  const changeForeign = parsedPaid - parsedBill;
  const changeBs = changeForeign * exchangeRate;

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 backdrop-blur-xs">
      <div className="modal-panel w-full max-w-md overflow-y-auto rounded-3xl border border-brand/40 bg-card p-3.5 shadow-2xl">
        {/* Header */}
        <div className="mb-2.5 flex items-center justify-between border-b border-line pb-2.5">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-brand" />
            <h2 className="text-base font-extrabold text-ink">Calculadora y Conversor</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar calculadora"
            className="rounded-xl p-1.5 text-ink-muted hover:bg-field hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pestañas internas */}
        <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-field p-1">
          <button
            type="button"
            onClick={() => setTab('calc')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
              tab === 'calc' ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
            <span>Calc & Conversor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('vuelto');
              if (!billForeign && cartTotalForeign > 0) {
                setBillForeign(cartTotalForeign.toFixed(2));
              }
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition ${
              tab === 'vuelto' ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <HandCoins className="h-3.5 w-3.5" />
            <span>Vuelto / Cambio</span>
          </button>
        </div>

        {tab === 'calc' ? (
          <>
            {/* Pantalla de calculadora */}
            <div className="mb-2.5 rounded-2xl border border-line bg-field px-3.5 py-2 text-right">
              <div className="min-h-4 truncate font-mono text-xs text-ink-muted">
                {lastExpr || '\u00A0'}
              </div>
              <div className="break-all font-mono text-2xl font-black text-ink">
                {display}
              </div>
              <div className="mt-1.5 flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => sendResultToConverter('USD')}
                  className="rounded-lg bg-brand-soft px-2 py-1 text-[10px] font-bold text-brand"
                >
                  Usar como {currencySymbol}
                </button>
                <button
                  type="button"
                  onClick={() => sendResultToConverter('BS')}
                  className="rounded-lg bg-accent-cyan/15 px-2 py-1 text-[10px] font-bold text-accent-cyan"
                >
                  Usar como Bs
                </button>
              </div>
            </div>

            {/* Teclado simétrico 4 columnas */}
            <div className="mb-2 grid grid-cols-4 gap-1.5">
              {KEYPAD.map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => handleKey(btn.value)}
                  className={`flex h-9 items-center justify-center rounded-xl border text-base font-extrabold transition active:scale-95 ${
                    btn.variant === 'danger'
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                      : btn.variant === 'op'
                        ? 'border-brand/30 bg-brand-soft text-brand'
                        : 'border-line bg-card-alt text-ink'
                  }`}
                >
                  {btn.value === 'BACK' ? <Delete className="h-4 w-4" /> : btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleEquals}
                className="col-span-4 h-9 rounded-xl bg-brand text-lg font-black text-white shadow-md shadow-brand/25 transition active:scale-[0.98]"
              >
                =
              </button>
            </div>

            {/* Conversor bidireccional en vivo */}
            <div className="rounded-2xl border border-line bg-card-alt p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-ink-muted">
                <span>CONVERSOR RÁPIDO</span>
                <span className="text-brand">
                  Tasa activa: {formatBs(exchangeRate)} Bs/{currencySymbol}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-10 text-xs font-extrabold text-accent-cyan">Bs</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder="Monto en Bolívares"
                    value={convBs}
                    onChange={(e) => handleBsChange(e.target.value)}
                    className="flex-1 rounded-xl border border-line bg-field px-3 py-1.5 font-mono text-sm font-bold text-ink outline-none focus:border-brand"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-10 text-xs font-extrabold text-brand">
                    {currencySymbol === '€' ? 'EUR' : 'USD'}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder={`Monto en ${currencySymbol === '€' ? 'Euros' : 'Dólares'}`}
                    value={convForeign}
                    onChange={(e) => handleForeignChange(e.target.value)}
                    className="flex-1 rounded-xl border border-line bg-field px-3 py-1.5 font-mono text-sm font-bold text-ink outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Pestaña Vuelto / Cambio en caja */
          <div className="space-y-3">
            <p className="text-xs text-ink-muted">
              Calcula cuánto vuelto te corresponde en divisas y en bolívares (Pago Móvil) al pagar
              en caja.
            </p>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-muted">
                Total de la compra ({currencySymbol})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={billForeign}
                onChange={(e) => setBillForeign(e.target.value)}
                placeholder="Ej: 13.40"
                className="w-full rounded-xl border border-line bg-field px-3 py-2.5 font-mono text-base font-bold text-ink outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-ink-muted">
                Billete / Monto con el que pagas ({currencySymbol})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={paidForeign}
                onChange={(e) => setPaidForeign(e.target.value)}
                placeholder="Ej: 20.00"
                className="w-full rounded-xl border border-line bg-field px-3 py-2.5 font-mono text-base font-bold text-ink outline-none focus:border-brand"
              />
              <div className="mt-2 flex gap-1.5">
                {[5, 10, 20, 50, 100].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setPaidForeign(String(bill))}
                    className="flex-1 rounded-lg border border-line bg-card-alt py-1.5 text-xs font-extrabold text-ink transition active:scale-95"
                  >
                    {currencySymbol}
                    {bill}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-card-alt p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                {changeForeign >= 0 ? 'Tu vuelto exacto' : 'Te falta por pagar'}
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-black ${
                  changeForeign >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatForeign(Math.abs(changeForeign), currencySymbol)}
              </p>
              <p className="mt-0.5 font-mono text-base font-extrabold text-brand">
                {formatBs(Math.abs(changeBs))} Bs
              </p>
              <p className="mt-2 text-[11px] text-ink-muted">
                Calculado a {formatBs(exchangeRate)} Bs/{currencySymbol}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
