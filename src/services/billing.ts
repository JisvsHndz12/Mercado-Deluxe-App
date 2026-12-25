import { Capacitor } from '@capacitor/core';
import { Purchases, PRODUCT_CATEGORY, type CustomerInfo } from '@revenuecat/purchases-capacitor';
import type { EntitlementState } from '@/types';

const ENTITLEMENT_ID =
  (import.meta.env.VITE_REVENUECAT_ENTITLEMENT_ID as string | undefined) || 'deluxe';
const PRODUCT_ID =
  (import.meta.env.VITE_IAP_PRODUCT_ID as string | undefined) || 'mercadodeluxe_remove_ads_099';

let configured = false;

function getRevenueCatApiKey(): string | null {
  const platform = Capacitor.getPlatform();
  const key =
    platform === 'ios'
      ? (import.meta.env.VITE_REVENUECAT_IOS_KEY as string | undefined)
      : (import.meta.env.VITE_REVENUECAT_ANDROID_KEY as string | undefined);
  return key && key.trim().length > 0 ? key.trim() : null;
}

function hasDeluxeEntitlement(customerInfo: CustomerInfo): boolean {
  const active = customerInfo.entitlements.active;
  return Boolean(active && active[ENTITLEMENT_ID]);
}

export function isStoreBuild(): boolean {
  return (import.meta.env.VITE_STORE_BUILD as string | undefined) === 'true';
}

export function isNativeBillingReady(): boolean {
  return Capacitor.isNativePlatform() && getRevenueCatApiKey() !== null;
}

/**
 * Permite activar/probar la versión Deluxe sin pagar mientras no existan claves
 * públicas reales de RevenueCat configuradas en `.env.local` y no sea un build
 * de producción para tiendas (`VITE_STORE_BUILD=true`).
 */
export function isPreReleasePreviewAllowed(): boolean {
  if (isStoreBuild()) {
    return false;
  }
  return !isNativeBillingReady();
}

export async function initializeBilling(): Promise<{
  isDeluxe: boolean;
  priceLabel: string;
  configuredNative: boolean;
}> {
  if (!Capacitor.isNativePlatform()) {
    return { isDeluxe: false, priceLabel: '$0,99', configuredNative: false };
  }

  const apiKey = getRevenueCatApiKey();
  if (!apiKey) {
    return { isDeluxe: false, priceLabel: '$0,99', configuredNative: false };
  }

  try {
    if (!configured) {
      await Purchases.configure({ apiKey });
      configured = true;
    }

    const { customerInfo } = await Purchases.getCustomerInfo();
    let priceLabel = '$0,99';

    try {
      const offerings = await Purchases.getOfferings();
      const firstPkg = offerings.current?.availablePackages[0];
      if (firstPkg?.product.priceString) {
        priceLabel = firstPkg.product.priceString;
      }
    } catch {
      // mantiene $0,99 por defecto si las ofertas aún no responden
    }

    return {
      isDeluxe: hasDeluxeEntitlement(customerInfo),
      priceLabel,
      configuredNative: true,
    };
  } catch (error) {
    console.warn('[Billing] Error inicializando RevenueCat:', error);
    return { isDeluxe: false, priceLabel: '$0,99', configuredNative: false };
  }
}

export interface PurchaseActionResult {
  ok: boolean;
  cancelled?: boolean;
  entitlement?: EntitlementState;
  message: string;
}

export async function purchaseRemoveAds(): Promise<PurchaseActionResult> {
  if (isPreReleasePreviewAllowed()) {
    return {
      ok: true,
      entitlement: {
        isDeluxe: true,
        priceLabel: '$0,99',
        source: 'dev_preview',
        lastCheckedAt: Date.now(),
      },
      message:
        '¡Versión Deluxe activada en modo pruebas! Anuncios desactivados y temas exclusivos desbloqueados.',
    };
  }

  const apiKey = getRevenueCatApiKey();
  if (!apiKey || !configured) {
    return {
      ok: false,
      message:
        'Falta configurar la clave pública de RevenueCat en .env para conectar con Google Play / App Store.',
    };
  }

  try {
    // 1. Intenta usar Offering configurado en RevenueCat (recomendado)
    const offerings = await Purchases.getOfferings();
    const pkg =
      offerings.current?.lifetime ??
      offerings.current?.availablePackages[0];

    if (pkg) {
      const result = await Purchases.purchasePackage({ aPackage: pkg });
      const unlocked = hasDeluxeEntitlement(result.customerInfo);
      return {
        ok: unlocked,
        entitlement: {
          isDeluxe: unlocked,
          priceLabel: pkg.product.priceString || '$0,99',
          source: unlocked ? 'store' : 'free',
          lastCheckedAt: Date.now(),
        },
        message: unlocked
          ? '¡Gracias! Versión Deluxe activada sin anuncios.'
          : 'Compra registrada; verificando desbloqueo...',
      };
    }

    // 2. Fallback directo por SKU no-suscripción (compra única)
    const { products } = await Purchases.getProducts({
      productIdentifiers: [PRODUCT_ID],
      type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
    });
    const product = products[0];
    if (!product) {
      return {
        ok: false,
        message: `Producto ${PRODUCT_ID} no encontrado aún en la tienda.`,
      };
    }

    const result = await Purchases.purchaseStoreProduct({ product });
    const unlocked = hasDeluxeEntitlement(result.customerInfo);
    return {
      ok: unlocked,
      entitlement: {
        isDeluxe: unlocked,
        priceLabel: product.priceString || '$0,99',
        source: unlocked ? 'store' : 'free',
        lastCheckedAt: Date.now(),
      },
      message: unlocked
        ? '¡Gracias! Versión Deluxe activada sin anuncios.'
        : 'No se confirmó el desbloqueo Deluxe.',
    };
  } catch (err: unknown) {
    const maybeErr = err as { userCancelled?: boolean; message?: string };
    if (maybeErr?.userCancelled) {
      return { ok: false, cancelled: true, message: 'Compra cancelada.' };
    }
    return {
      ok: false,
      message: maybeErr?.message || 'No se pudo completar la compra en la tienda.',
    };
  }
}

export async function restoreDeluxePurchases(): Promise<PurchaseActionResult> {
  if (isPreReleasePreviewAllowed()) {
    return {
      ok: false,
      message:
        'La restauración de compras con Google Play / App Store se activará cuando la app esté publicada con RevenueCat configurado.',
    };
  }

  if (!configured) {
    return {
      ok: false,
      message: 'El servicio de compras de la tienda aún no está configurado.',
    };
  }

  try {
    const { customerInfo } = await Purchases.restorePurchases();
    const unlocked = hasDeluxeEntitlement(customerInfo);
    return {
      ok: unlocked,
      entitlement: {
        isDeluxe: unlocked,
        priceLabel: '$0,99',
        source: unlocked ? 'store' : 'free',
        lastCheckedAt: Date.now(),
      },
      message: unlocked
        ? '¡Compra Deluxe restaurada con éxito!'
        : 'No se encontraron compras previas en esta cuenta.',
    };
  } catch (err: unknown) {
    const maybeErr = err as { message?: string };
    return {
      ok: false,
      message: maybeErr?.message || 'Error al restaurar compras.',
    };
  }
}
