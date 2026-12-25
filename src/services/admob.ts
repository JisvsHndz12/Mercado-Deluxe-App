import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  MaxAdContentRating,
} from '@capacitor-community/admob';

// IDs de prueba oficiales de Google AdMob (formato Intersticial de Video: 15-30s saltable tras ~5s)
const GOOGLE_TEST_IDS = {
  androidBanner: 'ca-app-pub-3940256099942544/6300978111',
  androidInterstitial: 'ca-app-pub-3940256099942544/8691691433',
  iosBanner: 'ca-app-pub-3940256099942544/2934735716',
  iosInterstitial: 'ca-app-pub-3940256099942544/5135589807',
} as const;

// Pausa mínima entre dos videos intersticiales (75 s para cumplir Google Play Better Ads)
const INTERSTITIAL_MIN_GAP_MS = 75_000;
const INTERSTITIAL_LOAD_TIMEOUT_MS = 3_500;
const INTERSTITIAL_SHOW_TIMEOUT_MS = 45_000;

let initialized = false;
let bannerVisible = false;
let sizeListenerRegistered = false;
let currentDeluxeState = false;
let lastInterstitialShownAt = 0;
let interstitialReady = false;
let interstitialLoading: Promise<void> | null = null;
let interstitialShowing = false;

/**
 * Mantiene la variable CSS `--ad-banner-height` sincronizada con la altura real
 * del banner de AdMob (o 0px en versión Deluxe) para que ni los totales ni los
 * modales (calculadora, recibo, historial, etc.) queden nunca tapados.
 */
export function syncAdBannerCssHeight(isDeluxe: boolean, measuredDp?: number): void {
  currentDeluxeState = isDeluxe;
  if (typeof document === 'undefined') return;

  if (isDeluxe) {
    document.documentElement.style.setProperty('--ad-banner-height', '0px');
    return;
  }

  if (Capacitor.isNativePlatform()) {
    const heightPx = measuredDp && measuredDp > 0 ? Math.ceil(measuredDp) + 8 : 72;
    document.documentElement.style.setProperty('--ad-banner-height', `${heightPx}px`);
  } else {
    document.documentElement.style.setProperty('--ad-banner-height', '56px');
  }
}

function isTestingMode(): boolean {
  const flag = import.meta.env.VITE_ADMOB_TESTING as string | undefined;
  return flag !== 'false';
}

function getAdIds(): { bannerId: string; interstitialId: string } {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios') {
    return {
      bannerId:
        (import.meta.env.VITE_ADMOB_IOS_BANNER_ID as string | undefined) ||
        GOOGLE_TEST_IDS.iosBanner,
      interstitialId:
        (import.meta.env.VITE_ADMOB_IOS_INTERSTITIAL_ID as string | undefined) ||
        GOOGLE_TEST_IDS.iosInterstitial,
    };
  }
  return {
    bannerId:
      (import.meta.env.VITE_ADMOB_ANDROID_BANNER_ID as string | undefined) ||
      GOOGLE_TEST_IDS.androidBanner,
    interstitialId:
      (import.meta.env.VITE_ADMOB_ANDROID_INTERSTITIAL_ID as string | undefined) ||
      GOOGLE_TEST_IDS.androidInterstitial,
  };
}

export async function initializeAds(isDeluxe: boolean): Promise<void> {
  syncAdBannerCssHeight(isDeluxe);
  if (!Capacitor.isNativePlatform()) return;
  if (isDeluxe) {
    await hideBannerAd();
    return;
  }

  if (!initialized) {
    try {
      // Solicitar ATT en iOS 14+ (requisito obligatorio de Apple)
      if (Capacitor.getPlatform() === 'ios') {
        const tracking = await AdMob.trackingAuthorizationStatus();
        if (tracking.status === 'notDetermined') {
          await AdMob.requestTrackingAuthorization();
        }
      }

      // Consentimiento UMP (GDPR/privacidad para usuarios de diáspora en Europa)
      try {
        const consentInfo = await AdMob.requestConsentInfo();
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          await AdMob.showConsentForm();
        }
      } catch {
        // Si UMP no está configurado aún en AdMob Console, continuamos sin bloquear la app
      }

      await AdMob.initialize({
        initializeForTesting: isTestingMode(),
        maxAdContentRating: MaxAdContentRating.General,
      });

      if (!sizeListenerRegistered) {
        sizeListenerRegistered = true;
        await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info) => {
          if (!currentDeluxeState) {
            syncAdBannerCssHeight(false, info.height);
          }
        });
      }

      initialized = true;
    } catch (error) {
      console.warn('[AdMob] Error inicializando SDK:', error);
      return;
    }
  }

  await showBannerAd(isDeluxe);
  void preloadInterstitialAd(false);
}

export async function showBannerAd(isDeluxe: boolean): Promise<void> {
  if (isDeluxe) {
    await hideBannerAd();
    return;
  }
  syncAdBannerCssHeight(false);
  if (!Capacitor.isNativePlatform() || bannerVisible) {
    return;
  }
  if (!initialized) {
    await initializeAds(false);
    return;
  }
  const { bannerId } = getAdIds();
  try {
    await AdMob.showBanner({
      adId: bannerId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: isTestingMode(),
    });
    bannerVisible = true;
  } catch (error) {
    console.warn('[AdMob] No se pudo mostrar banner:', error);
  }
  void preloadInterstitialAd(false);
}

export async function hideBannerAd(): Promise<void> {
  syncAdBannerCssHeight(true);
  interstitialReady = false;
  if (!Capacitor.isNativePlatform() || !bannerVisible) return;
  try {
    await AdMob.removeBanner();
  } catch (error) {
    console.warn('[AdMob] Error ocultando banner:', error);
  } finally {
    bannerVisible = false;
  }
}

/**
 * Precarga en segundo plano el siguiente anuncio intersticial de video para que
 * abra al instante cuando el usuario toque Calculadora, Historial, PNG o WhatsApp.
 */
export async function preloadInterstitialAd(isDeluxe: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || isDeluxe || !initialized) return;
  if (interstitialReady) return;
  if (interstitialLoading) return interstitialLoading;

  const { interstitialId } = getAdIds();
  interstitialLoading = (async () => {
    try {
      await AdMob.prepareInterstitial({
        adId: interstitialId,
        isTesting: isTestingMode(),
      });
      interstitialReady = true;
    } catch (error) {
      interstitialReady = false;
      console.warn('[AdMob] No se pudo precargar video intersticial:', error);
    } finally {
      interstitialLoading = null;
    }
  })();

  return interstitialLoading;
}

/**
 * Muestra un anuncio intersticial de video (15-30s, saltable tras ~5s) antes de
 * acciones clave en la versión gratis. Nunca bloquea la app si el usuario es Deluxe,
 * está offline o el anuncio tarda en cargar.
 */
export async function showVideoInterstitialGate(isDeluxe: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || isDeluxe || interstitialShowing) {
    return;
  }

  const now = Date.now();
  if (lastInterstitialShownAt > 0 && now - lastInterstitialShownAt < INTERSTITIAL_MIN_GAP_MS) {
    return;
  }

  if (!initialized) {
    await initializeAds(false);
    if (!initialized) return;
  }

  if (!interstitialReady) {
    await Promise.race([
      preloadInterstitialAd(false),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, INTERSTITIAL_LOAD_TIMEOUT_MS);
      }),
    ]);
  }

  if (!interstitialReady || currentDeluxeState) {
    return;
  }

  interstitialShowing = true;
  interstitialReady = false;

  const handles: PluginListenerHandle[] = [];
  let finished = false;
  let safetyTimer: number | null = null;

  await new Promise<void>((resolve) => {
    const cleanupAndResolve = () => {
      if (finished) return;
      finished = true;
      if (safetyTimer !== null) {
        window.clearTimeout(safetyTimer);
      }
      for (const h of handles) {
        void h.remove().catch(() => undefined);
      }
      resolve();
    };

    safetyTimer = window.setTimeout(cleanupAndResolve, INTERSTITIAL_SHOW_TIMEOUT_MS);

    void (async () => {
      try {
        const dismissed = await AdMob.addListener(
          InterstitialAdPluginEvents.Dismissed,
          cleanupAndResolve
        );
        const failedToShow = await AdMob.addListener(
          InterstitialAdPluginEvents.FailedToShow,
          cleanupAndResolve
        );
        handles.push(dismissed, failedToShow);

        await AdMob.showInterstitial();
        lastInterstitialShownAt = Date.now();
      } catch (error) {
        console.warn('[AdMob] Video intersticial omitido:', error);
        cleanupAndResolve();
      }
    })();
  });

  interstitialShowing = false;
  if (!currentDeluxeState) {
    void preloadInterstitialAd(false);
  }
}

export const maybeShowInterstitialAfterAction = showVideoInterstitialGate;
