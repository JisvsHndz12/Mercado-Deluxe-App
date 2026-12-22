import { useRef, useState } from 'react';
import { Camera, Check, Copy, Crown, MessageCircle, X } from 'lucide-react';
import type { ProductItem, RateSource, ThemeMode } from '@/types';
import {
  calculateCartTotals,
  calculateItem,
  getActiveCurrencySymbol,
  getRateSourceLabel,
} from '@/utils/finance';
import {
  buildWhatsAppReceiptText,
  formatBs,
  formatForeign,
  formatReceiptDate,
} from '@/utils/formatters';
import { exportReceiptImage, shareOrCopyWhatsAppText } from '@/services/receipt';
import { showVideoInterstitialGate } from '@/services/admob';

interface ReceiptModalProps {
  open: boolean;
  items: ProductItem[];
  exchangeRate: number;
  rateSource: RateSource;
  includeIvaGlobal: boolean;
  theme: ThemeMode;
  isDeluxe: boolean;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenDeluxe: () => void;
}

export function ReceiptModal({
  open,
  items,
  exchangeRate,
  rateSource,
  includeIvaGlobal,
  theme,
  isDeluxe,
  onClose,
  onNotify,
  onOpenDeluxe,
}: ReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [sharingText, setSharingText] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const symbol = getActiveCurrencySymbol(rateSource);
  const totals = calculateCartTotals(items, exchangeRate, includeIvaGlobal);
  const bgForCapture =
    theme === 'light'
      ? '#f3f6fa'
      : theme === 'amoled'
        ? '#000000'
        : theme === 'emerald'
          ? '#061311'
          : '#0b0d14';

  const handleExportPng = async () => {
    if (!receiptRef.current) return;
    setExporting(true);
    try {
      // Video intersticial en versión gratis antes de abrir la hoja de compartir nativa
      await showVideoInterstitialGate(isDeluxe);
      const summary = `Total Mercado: ${formatBs(totals.totalBs)} Bs (${formatForeign(totals.totalForeign, symbol)})`;
      const result = await exportReceiptImage(receiptRef.current, bgForCapture, summary);
      onNotify(
        result.method === 'download'
          ? `Imagen guardada: ${result.fileName}`
          : 'Recibo listo para compartir',
        'success'
      );
    } catch (error) {
      console.error('Error exportando recibo:', error);
      onNotify('No se pudo generar la imagen del recibo.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleShareWhatsAppText = async () => {
    setSharingText(true);
    try {
      // Video intersticial en versión gratis antes de compartir/copiar el resumen
      await showVideoInterstitialGate(isDeluxe);
      const text = buildWhatsAppReceiptText({
        items,
        rate: exchangeRate,
        rateSource,
        includeIvaGlobal,
        isDeluxe,
      });
      const mode = await shareOrCopyWhatsAppText(text);
      if (mode === 'copied') {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        onNotify('Texto copiado para pegar en WhatsApp', 'success');
      }
    } catch {
      onNotify('No se pudo compartir el texto.', 'error');
    } finally {
      setSharingText(false);
    }
  };

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 backdrop-blur-xs">
      <div className="modal-panel w-full max-w-md overflow-y-auto rounded-3xl border border-brand/40 bg-card p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-brand" />
            <h2 className="text-base font-extrabold text-ink">Recibo de Mercado</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-muted hover:bg-field hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Área limpia que se captura como PNG */}
        <div
          ref={receiptRef}
          className="rounded-2xl border border-line bg-depth p-4 text-ink"
        >
          <div className="mb-3 flex items-center justify-between border-b border-dashed border-line pb-3">
            <div className="flex items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL}icon-192.png`}
                alt="MercadoDeluxe"
                className="h-8 w-8 rounded-lg"
              />
              <div>
                <h3 className="text-sm font-black tracking-tight">MercadoDeluxe</h3>
                <p className="text-[11px] text-ink-muted">{formatReceiptDate()}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase text-ink-muted">
                {getRateSourceLabel(rateSource)}
              </p>
              <p className="font-mono text-xs font-extrabold text-brand">
                {formatBs(exchangeRate)} Bs/{symbol}
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">
              No hay productos en tu lista actual.
            </p>
          ) : (
            <ul className="divide-y divide-line/60">
              {items.map((item, idx) => {
                const calc = calculateItem(item, exchangeRate, includeIvaGlobal);
                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-ink">
                        {item.name.trim() || `Producto ${idx + 1}`}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        ×{item.quantity} •{' '}
                        {item.currency === 'USD'
                          ? formatForeign(item.price, symbol)
                          : `${formatBs(item.price)} Bs`}
                        {(includeIvaGlobal || item.applyIva) && ' • +IVA'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <p className="font-extrabold text-ink">
                        {formatForeign(calc.totalForeign, symbol)}
                      </p>
                      <p className="text-[11px] font-bold text-brand">
                        {formatBs(calc.totalBs)} Bs
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-3 border-t-2 border-brand/60 pt-3">
            {totals.ivaBs > 0 && (
              <div className="mb-1 flex justify-between text-xs text-amber-400">
                <span>IVA (16%) incluido</span>
                <span className="font-mono font-bold">
                  {formatForeign(totals.ivaForeign, symbol)} ({formatBs(totals.ivaBs)} Bs)
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-extrabold uppercase text-ink-muted">
                Total Bolívares
              </span>
              <span className="font-mono text-xl font-black text-brand">
                {formatBs(totals.totalBs)} Bs
              </span>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <span className="text-xs font-semibold text-ink-muted">
                Total {symbol === '€' ? 'Euros' : 'Dólares'} ({totals.itemCount} ítems)
              </span>
              <span className="font-mono text-base font-extrabold text-ink">
                {formatForeign(totals.totalForeign, symbol)}
              </span>
            </div>
          </div>

          {!isDeluxe && (
            <div className="mt-3 border-t border-dashed border-line pt-2 text-center text-[10px] font-semibold text-ink-muted">
              Calculado con MercadoDeluxe 🇻🇪
            </div>
          )}
        </div>

        {/* Acciones de exportación */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={exporting || items.length === 0}
            onClick={() => void handleExportPng()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-xs font-extrabold uppercase text-white shadow-md shadow-brand/25 transition active:scale-95 disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            <span>{exporting ? 'Generando...' : 'Guardar / Enviar PNG'}</span>
          </button>

          <button
            type="button"
            disabled={sharingText || items.length === 0}
            onClick={() => void handleShareWhatsAppText()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-extrabold uppercase text-emerald-400 transition active:scale-95 disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" />
                <span>Texto WhatsApp</span>
                <Copy className="h-3.5 w-3.5 opacity-70" />
              </>
            )}
          </button>
        </div>

        {!isDeluxe && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDeluxe();
            }}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 py-2 text-[11px] font-bold text-amber-400"
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Quita la marca de agua y todos los anuncios por $0,99</span>
          </button>
        )}
      </div>
    </div>
  );
}
