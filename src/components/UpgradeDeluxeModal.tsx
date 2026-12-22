import { useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { EntitlementState, ThemeMode } from '@/types';
import { isPreReleasePreviewAllowed } from '@/services/billing';
import { CURRENT_APP_VERSION, CURRENT_BUILD_NUMBER } from '@/services/appUpdate';

interface UpgradeDeluxeModalProps {
  open: boolean;
  entitlement: EntitlementState;
  theme: ThemeMode;
  onClose: () => void;
  onBuyDeluxe: () => Promise<unknown>;
  onRestorePurchases: () => Promise<unknown>;
  onSelectTheme: (theme: ThemeMode) => void;
  onToggleDevPreview: () => void;
}

const THEMES: Array<{ id: ThemeMode; name: string; swatch: string; deluxeOnly: boolean }> = [
  { id: 'dark', name: 'Deluxe Oscuro', swatch: '#b829ff', deluxeOnly: false },
  { id: 'light', name: 'Claro', swatch: '#6d28d9', deluxeOnly: false },
  { id: 'amoled', name: 'AMOLED Puro', swatch: '#000000', deluxeOnly: true },
  { id: 'emerald', name: 'Esmeralda VE', swatch: '#10b981', deluxeOnly: true },
];

export function UpgradeDeluxeModal({
  open,
  entitlement,
  theme,
  onClose,
  onBuyDeluxe,
  onRestorePurchases,
  onSelectTheme,
  onToggleDevPreview,
}: UpgradeDeluxeModalProps) {
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const canPreviewDeluxe = isPreReleasePreviewAllowed();

  if (!open) return null;

  const handleBuy = async () => {
    setBusy('buy');
    try {
      await onBuyDeluxe();
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async () => {
    setBusy('restore');
    try {
      await onRestorePurchases();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 backdrop-blur-xs">
      <div className="modal-panel w-full max-w-md overflow-y-auto rounded-3xl border border-amber-400/40 bg-card p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-400">
            <Crown className="h-4 w-4" />
            <span>MercadoDeluxe PRO</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-muted hover:bg-field hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="text-xl font-black tracking-tight text-ink">
          {entitlement.isDeluxe
            ? '¡Eres usuario MercadoDeluxe!'
            : 'Compra más rápido, cero anuncios'}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {entitlement.isDeluxe
            ? 'Disfrutas de la experiencia completa sin anuncios, recibos limpios y temas exclusivos.'
            : `Pago único de ${entitlement.priceLabel} USD — sin suscripciones mensuales. Apoyas el desarrollo independiente hecho para Venezuela.`}
        </p>

        {/* Lista de beneficios */}
        <ul className="my-4 space-y-2.5 rounded-2xl border border-line bg-card-alt p-3.5 text-xs">
          {[
            'Elimina el 100% de los banners y anuncios intersticiales para siempre.',
            'Recibos PNG y texto para WhatsApp sin marca de agua.',
            'Desbloquea los temas exclusivos AMOLED Negro Puro y Esmeralda VE.',
            'Pago único de por vida vinculado a tu cuenta de Google Play o Apple ID.',
          ].map((benefit) => (
            <li key={benefit} className="flex items-start gap-2.5 text-ink">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>

        {/* Selector de temas */}
        <div className="mb-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-muted">
            <Palette className="h-3.5 w-3.5" />
            <span>Temas visuales</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {THEMES.map((t) => {
              const locked = t.deluxeOnly && !entitlement.isDeluxe;
              const selected = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    selected
                      ? 'border-brand bg-brand-soft text-ink'
                      : 'border-line bg-field text-ink-muted hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: t.swatch }}
                    />
                    {t.name}
                  </span>
                  {locked && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Botones de compra + Restaurar Compras (obligatorio Apple & Google) */}
        {!entitlement.isDeluxe ? (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleBuy()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.98] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {busy === 'buy'
                  ? 'Conectando con la tienda...'
                  : `Quitar anuncios — Pago único ${entitlement.priceLabel}`}
              </span>
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleRestore()}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-card-alt py-2.5 text-xs font-bold text-ink-muted transition hover:text-ink disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy === 'restore' ? 'animate-spin' : ''}`} />
              <span>Restaurar compras anteriores</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 py-3 text-xs font-extrabold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Licencia Deluxe activa • Sin anuncios</span>
          </div>
        )}

        {/* Visible mientras no haya claves reales de RevenueCat configuradas */}
        {canPreviewDeluxe && (
          <div className="mt-4 rounded-xl border border-dashed border-line bg-depth/60 p-3 text-center">
            <p className="text-[11px] font-semibold text-ink-muted">
              Versión de pruebas (sin publicar) — Probar modo Deluxe:
            </p>
            <button
              type="button"
              onClick={onToggleDevPreview}
              className="mt-1.5 rounded-lg bg-field px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-brand-soft"
            >
              {entitlement.isDeluxe
                ? 'Volver a modo Gratis (mostrar anuncios)'
                : 'Activar Deluxe en pruebas (sin Ads)'}
            </button>
          </div>
        )}

        <p className="mt-4 text-center text-[10px] font-medium text-ink-muted/80">
          Versión instalada: v{CURRENT_APP_VERSION} (build {CURRENT_BUILD_NUMBER})
        </p>
      </div>
    </div>
  );
}
