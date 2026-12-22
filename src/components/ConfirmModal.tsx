import { AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 backdrop-blur-xs">
      <div className="modal-panel w-full max-w-sm overflow-y-auto rounded-3xl border border-line bg-card p-5 shadow-2xl">
        <div className="mb-3 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-base font-extrabold text-ink">{title}</h2>
        </div>
        <p className="mb-5 text-xs leading-relaxed text-ink-muted">{description}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-xl border border-line bg-field py-2.5 text-xs font-bold text-ink"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className="flex-1 rounded-xl bg-rose-500 py-2.5 text-xs font-extrabold text-white"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
