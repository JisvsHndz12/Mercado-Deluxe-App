import { Capacitor } from '@capacitor/core';
import { Crown } from 'lucide-react';

interface AdBannerSlotProps {
  isDeluxe: boolean;
  onOpenDeluxe: () => void;
}

/**
 * En Android/iOS reserva los 54px inferiores exactos donde AdMob monta
 * el Adaptive Banner nativo sin tapar el resumen de totales.
 * En Web/PWA muestra un espacio discreto con CTA para quitar anuncios por $0,99.
 * Si el usuario compró Deluxe, desaparece por completo.
 */
export function AdBannerSlot({ isDeluxe, onOpenDeluxe }: AdBannerSlotProps) {
  if (isDeluxe) return null;

  const isNative = Capacitor.isNativePlatform();

  if (isNative) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-x-0 bottom-0 z-20 h-[calc(var(--ad-banner-height)+env(safe-area-inset-bottom))] bg-depth"
      />
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex h-[var(--ad-banner-height)] items-center justify-between border-t border-line bg-depth/95 px-4 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 rounded bg-field px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
            AD
          </span>
          <p className="truncate text-xs text-ink-muted">
            Espacio de Banner AdMob (solo versión gratis)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenDeluxe}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-400 transition hover:bg-amber-500/25"
        >
          <Crown className="h-3 w-3" />
          <span>Quitar $0,99</span>
        </button>
      </div>
    </div>
  );
}
