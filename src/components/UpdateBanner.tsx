import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import {
  checkRemoteAppUpdate,
  type AvailableAppUpdate,
} from '@/services/appUpdate';
import { applyPwaUpdate, subscribePwaUpdate } from '@/services/pwaUpdater';

const CHECK_COOLDOWN_MS = 30 * 60 * 1000; // 30 min entre comprobaciones automáticas

export function UpdateBanner() {
  const [pwaNeedsRefresh, setPwaNeedsRefresh] = useState(false);
  const [remoteUpdate, setRemoteUpdate] = useState<AvailableAppUpdate | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const lastCheckRef = useRef<number>(0);

  useEffect(() => {
    return subscribePwaUpdate((needRefresh) => {
      setPwaNeedsRefresh(needRefresh);
      if (needRefresh) {
        setDismissed(false);
      }
    });
  }, []);

  useEffect(() => {
    const runCheck = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheckRef.current < CHECK_COOLDOWN_MS) return;
      lastCheckRef.current = now;

      const available = await checkRemoteAppUpdate();
      if (available) {
        setRemoteUpdate(available);
        setDismissed(false);
      }
    };

    void runCheck(true);

    const handleOnline = () => void runCheck(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck(false);
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  if (dismissed || (!pwaNeedsRefresh && !remoteUpdate)) {
    return null;
  }

  // Prioridad 1: nuevo Service Worker listo en PWA (recarga instantánea en 1 toque)
  if (pwaNeedsRefresh) {
    return (
      <div
        role="status"
        className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs shadow-sm"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          <p className="truncate font-bold text-ink">
            ¡Nueva versión disponible!
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={updating}
            onClick={() => {
              setUpdating(true);
              void applyPwaUpdate();
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 transition active:scale-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${updating ? 'animate-spin' : ''}`} />
            <span>Actualizar ahora</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Cerrar aviso de actualización"
            className="p-1 text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Prioridad 2: actualización remota detectada vía version.json (APK / iOS / Web)
  if (!remoteUpdate) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-2 rounded-2xl border border-accent-cyan/50 bg-accent-cyan/15 px-3.5 py-2.5 text-xs shadow-sm"
    >
      <div className="flex min-w-0 items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
        <div className="min-w-0">
          <p className="truncate font-extrabold text-ink">
            Nueva versión v{remoteUpdate.version} disponible
          </p>
          {remoteUpdate.notes && (
            <p className="truncate text-[11px] text-ink-muted">{remoteUpdate.notes}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <a
          href={remoteUpdate.targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-accent-cyan px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 transition active:scale-95"
        >
          Actualizar
        </a>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Cerrar aviso de actualización"
          className="p-1 text-ink-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
