import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

type PwaUpdateListener = (needRefresh: boolean) => void;

const listeners = new Set<PwaUpdateListener>();
let needRefreshState = false;
let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener(needRefreshState);
  }
}

export function initPwaUpdater(): void {
  if (initialized || Capacitor.isNativePlatform()) return;
  initialized = true;

  updateSwFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefreshState = true;
      notifyListeners();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Comprobar actualizaciones periódicamente cada 30 min mientras la pestaña siga abierta
      window.setInterval(() => {
        if (navigator.onLine) {
          void registration.update();
        }
      }, 30 * 60 * 1000);
    },
  });
}

export function subscribePwaUpdate(listener: PwaUpdateListener): () => void {
  listeners.add(listener);
  listener(needRefreshState);
  return () => {
    listeners.delete(listener);
  };
}

export async function applyPwaUpdate(): Promise<void> {
  if (updateSwFn) {
    await updateSwFn(true);
    return;
  }
  window.location.reload();
}
