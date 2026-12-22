import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  MaxAdContentRating,
} from '@capacitor-community/admob';

// IDs de prueba oficiales de Google AdMob (seguros durante desarrollo)
const GOOGLE_TEST_IDS = {
  androidBanner: 'ca-app-pub-3940256099942544/6300978111',
  androidInterstitial: 'ca-app-pub-3940256099942544/1033173712',
  iosBanner: 'ca-app-pub-3940256099942544/2934735716',
  iosInterstitial: 'ca-app-pub-3940256099942544/4411468910',
} as const;

const INTERSTITIAL_COOLDOWN_MS = 5 * 60 * 1000; // Máximo 1 intersticial cada 5 min

let initialized = false;
let bannerVisible = false;
let sizeListenerRegistered = false;
let currentDeluxeState = false;
let lastInterstitialShownAt = 0;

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
}

export async function hideBannerAd(): Promise<void> {
  syncAdBannerCssHeight(true);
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
 * Muestra un anuncio intersticial solo en pausas naturales (ej. tras exportar recibo)
 * y respetando un cooldown estricto para no molestar en el supermercado.
 */
export async function maybeShowInterstitialAfterAction(isDeluxe: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || isDeluxe || !initialized) return;

  const now = Date.now();
  if (now - lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS) {
    return;
  }

  const { interstitialId } = getAdIds();
  try {
    await AdMob.prepareInterstitial({
      adId: interstitialId,
      isTesting: isTestingMode(),
    });
    await AdMob.showInterstitial();
    lastInterstitialShownAt = Date.now();
  } catch (error) {
    console.warn('[AdMob] Intersticial omitido:', error);
  }
}
