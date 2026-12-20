import { useState, type FormEvent } from 'react';
import { ClipboardList, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { PendingItem } from '@/types';

interface PendingListPanelProps {
  pending: PendingItem[];
  onAddPending: (name: string, estimatedQty: number) => void;
  onRemovePending: (id: string) => void;
  onSelectForCart: (item: PendingItem) => void;
}

export function PendingListPanel({
  pending,
  onAddPending,
  onRemovePending,
  onSelectForCart,
}: PendingListPanelProps) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const parsedQty = parseFloat(qty);
    onAddPending(trimmed, Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1);
    setName('');
    setQty('1');
  };

  return (
    <section className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-line bg-card p-3 shadow-sm"
      >
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">
          Anota en casa lo que necesitas comprar
        </p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            list="ve-products-datalist"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: Café molido, Leche, Pollo..."
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-field px-3 text-sm font-medium text-ink outline-none focus:border-brand"
          />
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="any"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label="Cantidad estimada"
            className="h-10 w-16 rounded-xl border border-line bg-field px-2 text-center font-mono text-sm font-bold text-ink outline-none focus:border-brand"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-brand px-3.5 text-xs font-extrabold uppercase text-white shadow-sm transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>Anotar</span>
          </button>
        </div>
      </form>

      {pending.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/50 px-6 py-10 text-center">
          <ClipboardList className="mx-auto mb-2.5 h-10 w-10 text-ink-muted/60" />
          <p className="text-sm font-bold text-ink">Tu lista de pendientes está vacía</p>
          <p className="mt-1 text-xs text-ink-muted">
            Agrega aquí los productos antes de salir al supermercado y pásalos al carrito con su
            precio en un toque.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {pending.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-card px-3.5 py-2.5 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{item.name}</p>
                <p className="text-xs text-ink-muted">Cantidad: ×{item.estimatedQty}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectForCart(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-extrabold text-white transition active:scale-95"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>Al carrito</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemovePending(item.id)}
                  aria-label={`Eliminar ${item.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted hover:bg-rose-500/15 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
