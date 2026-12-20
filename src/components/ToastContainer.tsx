import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '@/types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex max-w-md flex-col gap-2 px-3 safe-top"
    >
      {toasts.map((toast) => {
        const borderTone =
          toast.type === 'success'
            ? 'border-emerald-500/60'
            : toast.type === 'warning'
              ? 'border-amber-500/60'
              : toast.type === 'error'
                ? 'border-rose-500/60'
                : 'border-brand/60';

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning' || toast.type === 'error'
              ? AlertCircle
              : Info;

        const iconColor =
          toast.type === 'success'
            ? 'text-emerald-400'
            : toast.type === 'warning'
              ? 'text-amber-400'
              : toast.type === 'error'
                ? 'text-rose-400'
                : 'text-brand';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border bg-card/95 px-3.5 py-2.5 text-xs font-bold text-ink shadow-xl backdrop-blur-md ${borderTone}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
              <span className="truncate">{toast.message}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className="rounded-lg bg-brand px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Cerrar notificación"
                className="p-0.5 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
