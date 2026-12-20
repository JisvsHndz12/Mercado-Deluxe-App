import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  HardDrive,
  History,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ShoppingHistoryEntry } from '@/types';
import { calculateItem, getActiveCurrencySymbol, getRateSourceLabel } from '@/utils/finance';
import { formatBs, formatForeign } from '@/utils/formatters';
import { computeMonthlySummaries, filterHistoryEntries } from '@/services/backup';

interface HistoryModalProps {
  open: boolean;
  history: ShoppingHistoryEntry[];
  hasCurrentItems: boolean;
  onClose: () => void;
  onSaveCurrent: (title: string, clearCartAfterSave: boolean) => void;
  onLoadEntry: (entry: ShoppingHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (rawJson: string) => void;
}

export function HistoryModal({
  open,
  history,
  hasCurrentItems,
  onClose,
  onSaveCurrent,
  onLoadEntry,
  onDeleteEntry,
  onExportBackup,
  onImportBackup,
}: HistoryModalProps) {
  const [title, setTitle] = useState('');
  const [clearAfterSave, setClearAfterSave] = useState(false);
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const monthlySummaries = useMemo(() => computeMonthlySummaries(history), [history]);

  const filteredEntries = useMemo(
    () => filterHistoryEntries(history, monthFilter, searchQuery),
    [history, monthFilter, searchQuery]
  );

  const periodStats = useMemo(() => {
    let totalUsd = 0;
    let totalBs = 0;
    for (const entry of filteredEntries) {
      totalUsd += Number.isFinite(entry.totalUsd) ? entry.totalUsd : 0;
      totalBs += Number.isFinite(entry.totalBs) ? entry.totalBs : 0;
    }
    const count = filteredEntries.length;
    return {
      count,
      totalUsd,
      totalBs,
      avgUsd: count > 0 ? totalUsd / count : 0,
    };
  }, [filteredEntries]);

  if (!open) return null;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onSaveCurrent(title, clearAfterSave);
    setTitle('');
    setMonthFilter('all');
    setSearchQuery('');
  };

  const handleExportClick = async () => {
    setExporting(true);
    try {
      await onExportBackup();
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportBackup(text);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-3xl border border-brand/40 bg-card shadow-2xl">
        {/* Cabecera fija */}
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 shrink-0 text-brand" />
              <h2 className="truncate text-base font-extrabold text-ink">
                Historial Permanente
              </h2>
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand">
                {history.length}
              </span>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
              <HardDrive className="h-3 w-3 text-emerald-400" />
              <span>Respaldo local ilimitado en tu teléfono (sin tope de fechas)</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar historial"
            className="rounded-xl p-1.5 text-ink-muted hover:bg-field hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* Guardar compra actual */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-line bg-card-alt p-3"
          >
            <p className="mb-2 text-xs font-bold text-ink-muted">
              Guardar tu mercado de hoy en el historial permanente
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Mercado ${new Date().toLocaleDateString('es-VE', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}`}
                className="min-w-0 flex-1 rounded-xl border border-line bg-field px-3 py-2 text-sm text-ink outline-none focus:border-brand"
              />
              <button
                type="submit"
                disabled={!hasCurrentItems}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition active:scale-95 disabled:opacity-40"
              >
                <BookmarkPlus className="h-4 w-4" />
                <span>Guardar</span>
              </button>
            </div>
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-ink-muted">
              <input
                type="checkbox"
                checked={clearAfterSave}
                onChange={(e) => setClearAfterSave(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-brand"
              />
              Vaciar carrito automáticamente después de guardar
            </label>
          </form>

          {/* Filtros por mes, buscador y resumen mensual */}
          {history.length > 0 && (
            <>
              {/* Píldoras de meses */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setMonthFilter('all')}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    monthFilter === 'all'
                      ? 'bg-brand text-white'
                      : 'border border-line bg-field text-ink-muted hover:text-ink'
                  }`}
                >
                  Todos ({history.length})
                </button>
                {monthlySummaries.map((m) => (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => setMonthFilter(m.monthKey)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      monthFilter === m.monthKey
                        ? 'bg-brand text-white'
                        : 'border border-line bg-field text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Calendar className="h-3 w-3" />
                    <span>
                      {m.label} ({m.count})
                    </span>
                  </button>
                ))}
              </div>

              {/* Tarjeta de resumen de gastos del período */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-brand/30 bg-brand-soft/60 p-3">
                <div>
                  <p className="text-[10px] font-bold uppercase text-ink-muted">
                    Gasto total
                  </p>
                  <p className="font-mono text-sm font-black text-ink">
                    {formatForeign(periodStats.totalUsd, '$')}
                  </p>
                  <p className="truncate font-mono text-[10px] font-bold text-brand">
                    {formatBs(periodStats.totalBs)} Bs
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-ink-muted">
                    Promedio
                  </p>
                  <p className="font-mono text-sm font-black text-ink">
                    {formatForeign(periodStats.avgUsd, '$')}
                  </p>
                  <p className="text-[10px] text-ink-muted">por compra</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-ink-muted">
                    Mercados
                  </p>
                  <p className="font-mono text-lg font-black text-brand">
                    {periodStats.count}
                  </p>
                </div>
              </div>

              {/* Buscador por nombre de mercado o producto */}
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por fecha, título o producto (ej. Harina)..."
                  className="w-full rounded-xl border border-line bg-field py-2 pr-3 pl-9 text-xs font-medium text-ink outline-none focus:border-brand"
                />
              </div>
            </>
          )}

          {/* Listado de mercados guardados */}
          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-card-alt/40 px-5 py-8 text-center">
              <History className="mx-auto mb-2 h-8 w-8 text-ink-muted/60" />
              <p className="text-xs font-bold text-ink">
                Aún no tienes mercados guardados
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                Al terminar cada compra, guárdala aquí para conservar tu control de gastos y
                precios por meses y años directamente en tu teléfono.
              </p>
            </div>
          ) : filteredEntries.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">
              No se encontraron mercados para ese filtro o búsqueda.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredEntries.map((entry) => {
                const symbol = getActiveCurrencySymbol(entry.rateSource);
                const isExpanded = expandedId === entry.id;
                const isConfirmingDelete = confirmDeleteId === entry.id;

                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-line bg-card-alt p-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId((prev) => (prev === entry.id ? null : entry.id))
                      }
                      className="flex w-full items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-ink">
                          {entry.title}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {new Date(entry.savedAt).toLocaleString('es-VE', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {entry.itemCount}{' '}
                          {entry.itemCount === 1 ? 'producto' : 'productos'}
                        </p>
                        <p className="text-[10px] font-semibold text-accent-cyan">
                          {getRateSourceLabel(entry.rateSource)}: {formatBs(entry.rateUsed)} Bs/
                          {symbol}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <div className="text-right font-mono">
                          <p className="text-sm font-black text-brand">
                            {formatForeign(entry.totalUsd, symbol)}
                          </p>
                          <p className="text-[11px] font-bold text-ink-muted">
                            {formatBs(entry.totalBs)} Bs
                          </p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-ink-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-ink-muted" />
                        )}
                      </div>
                    </button>

                    {/* Detalle completo de productos comprados ese día */}
                    {isExpanded && (
                      <div className="mt-2.5 rounded-xl border border-line bg-depth/70 p-2.5">
                        <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
                          Detalle de productos ({entry.items.length})
                        </p>
                        {entry.items.length === 0 ? (
                          <p className="text-xs text-ink-muted">Sin detalle de ítems.</p>
                        ) : (
                          <ul className="divide-y divide-line/60">
                            {entry.items.map((item, idx) => {
                              const calc = calculateItem(item, entry.rateUsed, false);
                              return (
                                <li
                                  key={`${entry.id}_${item.id}_${idx}`}
                                  className="flex items-center justify-between gap-2 py-1.5 text-xs"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold text-ink">
                                      {item.name.trim() || `Producto ${idx + 1}`}
                                    </p>
                                    <p className="text-[10px] text-ink-muted">
                                      ×{item.quantity} •{' '}
                                      {item.currency === 'USD'
                                        ? formatForeign(item.price, symbol)
                                        : `${formatBs(item.price)} Bs`}
                                      {item.applyIva && ' • +IVA'}
                                    </p>
                                  </div>
                                  <div className="shrink-0 text-right font-mono">
                                    <p className="font-bold text-ink">
                                      {formatForeign(calc.totalForeign, symbol)}
                                    </p>
                                    <p className="text-[10px] font-semibold text-brand">
                                      {formatBs(calc.totalBs)} Bs
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* Acciones del registro */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/60 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) => (prev === entry.id ? null : entry.id))
                        }
                        className="text-[11px] font-bold text-ink-muted hover:text-ink"
                      >
                        {isExpanded ? 'Ocultar detalle' : 'Ver productos'}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadEntry(entry);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-bold text-brand"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Cargar lista</span>
                        </button>

                        {isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                          >
                            ¿Borrar?
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label="Borrar registro del historial"
                            className="inline-flex items-center rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Barra inferior de Copia de Seguridad Local (.json) */}
        <div className="border-t border-line bg-card-alt/60 px-4 py-3 rounded-b-3xl">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={exporting || history.length === 0}
              onClick={() => void handleExportClick()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-extrabold text-emerald-400 transition active:scale-95 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? 'Exportando...' : 'Exportar respaldo'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-field px-3 py-2.5 text-xs font-extrabold text-ink transition hover:border-brand/50 active:scale-95"
            >
              <Upload className="h-3.5 w-3.5 text-accent-cyan" />
              <span>Importar respaldo</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </div>
          <p className="mt-1.5 text-center text-[10px] text-ink-muted">
            Tu historial se guarda automáticamente en el teléfono; exporta una copia cuando
            cambies de equipo.
          </p>
        </div>
      </div>
    </div>
  );
}
