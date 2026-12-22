import { useEffect, useState, type FormEvent } from 'react';
import { ShoppingCart, X } from 'lucide-react';
import type { Currency, PendingItem } from '@/types';
import { formatBs, formatForeign } from '@/utils/formatters';

interface MoveToCartModalProps {
  item: PendingItem | null;
  exchangeRate: number;
  currencySymbol: string;
  onClose: () => void;
  onConfirm: (payload: {
    pendingId: string;
    name: string;
    currency: Currency;
    price: number;
    quantity: number;
    applyIva: boolean;
  }) => void;
}

export function MoveToCartModal({
  item,
  exchangeRate,
  currencySymbol,
  onClose,
  onConfirm,
}: MoveToCartModalProps) {
  const [currency, setCurrency] = useState<Currency>('USD');
  const [priceStr, setPriceStr] = useState('');
  const [qtyStr, setQtyStr] = useState('1');
  const [applyIva, setApplyIva] = useState(false);

  useEffect(() => {
    if (item) {
      setPriceStr('');
      setQtyStr(String(item.estimatedQty || 1));
      setApplyIva(false);
    }
  }, [item]);

  if (!item) return null;

  const price = parseFloat(priceStr.replace(',', '.')) || 0;
  const qty = parseFloat(qtyStr.replace(',', '.')) || 1;
  const mult = applyIva ? 1.16 : 1;
  const previewUsd =
    currency === 'USD' ? price * qty * mult : ((price * qty) / exchangeRate) * mult;
  const previewBs =
    currency === 'BS' ? price * qty * mult : price * qty * exchangeRate * mult;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onConfirm({
      pendingId: item.id,
      name: item.name,
      currency,
      price,
      quantity: qty > 0 ? qty : 1,
      applyIva,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-3 backdrop-blur-xs">
      <div className="modal-panel w-full max-w-md overflow-y-auto rounded-3xl border border-brand/40 bg-card p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-brand" />
            <h2 className="text-base font-extrabold text-ink">Pasar al carrito</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-muted hover:bg-field hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 rounded-xl bg-card-alt px-3 py-2 text-sm font-bold text-ink">
          {item.name}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-xl border py-2.5 text-sm font-extrabold transition ${
                currency === 'USD'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-field text-ink-muted'
              }`}
            >
              En {currencySymbol}
            </button>
            <button
              type="button"
              onClick={() => setCurrency('BS')}
              className={`rounded-xl border py-2.5 text-sm font-extrabold transition ${
                currency === 'BS'
                  ? 'border-accent-cyan bg-accent-cyan text-slate-950'
                  : 'border-line bg-field text-ink-muted'
              }`}
            >
              En Bolívares (Bs)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-muted">
                Precio ({currency === 'USD' ? currencySymbol : 'Bs'})
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                autoFocus
                placeholder="0.00"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                className="w-full rounded-xl border border-line bg-field px-3 py-2.5 font-mono text-base font-bold text-ink outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink-muted">Cantidad</label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                value={qtyStr}
                onChange={(e) => setQtyStr(e.target.value)}
                className="w-full rounded-xl border border-line bg-field px-3 py-2.5 font-mono text-base font-bold text-ink outline-none focus:border-brand"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={applyIva}
              onChange={(e) => setApplyIva(e.target.checked)}
              className="h-4 w-4 rounded accent-brand"
            />
            Sumar IVA (16%) a este producto
          </label>

          <div className="rounded-xl border border-line bg-card-alt px-3.5 py-2.5 text-right">
            <p className="text-[11px] font-bold uppercase text-ink-muted">Subtotal</p>
            <p className="font-mono text-lg font-black text-brand">{formatBs(previewBs)} Bs</p>
            <p className="font-mono text-xs font-bold text-ink">
              {formatForeign(previewUsd, currencySymbol)}
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-line bg-field py-3 text-xs font-bold uppercase text-ink"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-brand py-3 text-xs font-extrabold uppercase text-white shadow-md shadow-brand/25"
            >
              Agregar al carrito
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
