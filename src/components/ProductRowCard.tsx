import { useEffect, useState } from 'react';
import { Check, Minus, Plus, Trash2 } from 'lucide-react';
import type { Currency, ProductItem } from '@/types';
import { formatItemPrimary, formatItemSecondary } from '@/utils/formatters';

interface ProductRowCardProps {
  product: ProductItem;
  exchangeRate: number;
  currencySymbol: string;
  includeIvaGlobal: boolean;
  autoFocusName?: boolean;
  onUpdate: (id: string, updates: Partial<ProductItem>) => void;
  onRemove: (id: string) => void;
}

export function ProductRowCard({
  product,
  exchangeRate,
  currencySymbol,
  includeIvaGlobal,
  autoFocusName = false,
  onUpdate,
  onRemove,
}: ProductRowCardProps) {
  const [priceDraft, setPriceDraft] = useState<string>(
    product.price > 0 ? String(product.price) : ''
  );
  const [qtyDraft, setQtyDraft] = useState<string>(String(product.quantity));
  const [editingPrice, setEditingPrice] = useState(false);
  const [editingQty, setEditingQty] = useState(false);

  useEffect(() => {
    if (!editingPrice) {
      setPriceDraft(product.price > 0 ? String(product.price) : '');
    }
  }, [product.price, editingPrice]);

  useEffect(() => {
    if (!editingQty) {
      setQtyDraft(String(product.quantity));
    }
  }, [product.quantity, editingQty]);

  const toggleCurrency = () => {
    const next: Currency = product.currency === 'USD' ? 'BS' : 'USD';
    onUpdate(product.id, { currency: next });
  };

  const stepQty = (delta: number) => {
    const next = Math.max(0.25, Math.round((product.quantity + delta) * 100) / 100);
    onUpdate(product.id, { quantity: next });
  };

  const hasIva = includeIvaGlobal || product.applyIva;

  return (
    <article
      className={`rounded-2xl border p-3 transition-all ${
        product.inCart
          ? 'border-emerald-500/40 bg-card/70 opacity-85'
          : 'border-line bg-card shadow-sm'
      }`}
    >
      {/* Fila superior: Check en carrito + Nombre + IVA + Eliminar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onUpdate(product.id, { inCart: !product.inCart })}
          aria-label={
            product.inCart ? 'Desmarcar del carrito' : 'Marcar como en el carrito'
          }
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
            product.inCart
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-ink-muted/50 bg-transparent text-transparent hover:border-brand'
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </button>

        <input
          type="text"
          list="ve-products-datalist"
          autoFocus={autoFocusName}
          value={product.name}
          placeholder="Nombre del producto..."
          onChange={(e) => onUpdate(product.id, { name: e.target.value })}
          className={`min-w-0 flex-1 bg-transparent py-0.5 text-sm font-semibold outline-none placeholder:text-ink-muted/60 ${
            product.inCart ? 'text-ink-muted line-through' : 'text-ink'
          }`}
        />

        <button
          type="button"
          onClick={() => onUpdate(product.id, { applyIva: !product.applyIva })}
          title="Aplicar IVA 16% a este producto"
          className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold tracking-wide transition active:scale-95 ${
            hasIva
              ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/40'
              : 'bg-field text-ink-muted hover:text-ink'
          }`}
        >
          +IVA
        </button>

        <button
          type="button"
          onClick={() => onRemove(product.id)}
          aria-label="Eliminar producto"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition hover:bg-rose-500/15 hover:text-rose-400 active:scale-90"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Fila inferior: Moneda + Precio + Cantidad + Total Dual */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {/* Selector instantáneo de moneda ($ o Bs) */}
          <button
            type="button"
            onClick={toggleCurrency}
            aria-label="Cambiar moneda del producto"
            className={`flex h-9 min-w-[44px] items-center justify-center rounded-xl border text-xs font-extrabold transition active:scale-95 ${
              product.currency === 'USD'
                ? 'border-brand/50 bg-brand-soft text-brand'
                : 'border-accent-cyan/50 bg-accent-cyan/15 text-accent-cyan'
            }`}
          >
            {product.currency === 'USD' ? currencySymbol : 'Bs'}
          </button>

          {/* Precio unitario */}
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              aria-label="Precio unitario"
              placeholder="0.00"
              value={priceDraft}
              onFocus={(e) => {
                setEditingPrice(true);
                e.target.select();
              }}
              onBlur={() => {
                setEditingPrice(false);
                setPriceDraft(product.price > 0 ? String(product.price) : '');
              }}
              onChange={(e) => {
                setPriceDraft(e.target.value);
                const parsed = parseFloat(e.target.value.replace(',', '.'));
                onUpdate(product.id, {
                  price: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                });
              }}
              className="h-9 w-24 rounded-xl border border-line bg-field px-2.5 text-right font-mono text-sm font-bold text-ink outline-none focus:border-brand"
            />
          </div>

          {/* Stepper de cantidad */}
          <div className="flex h-9 items-center rounded-xl border border-line bg-field">
            <button
              type="button"
              onClick={() => stepQty(-1)}
              aria-label="Reducir cantidad"
              className="flex h-full w-7 items-center justify-center text-ink-muted hover:text-ink active:scale-90"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              aria-label="Cantidad"
              value={qtyDraft}
              onFocus={(e) => {
                setEditingQty(true);
                e.target.select();
              }}
              onBlur={() => {
                setEditingQty(false);
                setQtyDraft(String(product.quantity));
              }}
              onChange={(e) => {
                setQtyDraft(e.target.value);
                const parsed = parseFloat(e.target.value.replace(',', '.'));
                onUpdate(product.id, {
                  quantity: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                });
              }}
              className="w-10 bg-transparent text-center font-mono text-xs font-extrabold text-ink outline-none"
            />
            <button
              type="button"
              onClick={() => stepQty(1)}
              aria-label="Aumentar cantidad"
              className="flex h-full w-7 items-center justify-center text-ink-muted hover:text-ink active:scale-90"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Subtotales duales (principal + equivalente) */}
        <div className="min-w-0 text-right leading-tight">
          <div className="truncate font-mono text-sm font-extrabold text-ink">
            {formatItemPrimary(product, exchangeRate, currencySymbol, includeIvaGlobal)}
          </div>
          <div className="truncate font-mono text-[11px] font-bold text-brand">
            {formatItemSecondary(product, exchangeRate, currencySymbol, includeIvaGlobal)}
          </div>
        </div>
      </div>
    </article>
  );
}
