import { Capacitor } from '@capacitor/core';

export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '3.0.4';

export const CURRENT_BUILD_NUMBER: number =
  typeof __APP_BUILD_NUMBER__ !== 'undefined' ? __APP_BUILD_NUMBER__ : 5;

const DEFAULT_VERSION_CHECK_URL =
  'https://jisvshndz12.github.io/Mercado-Deluxe-App/version.json';

const VERSION_CHECK_URL =
  (import.meta.env.VITE_VERSION_CHECK_URL as string | undefined)?.trim() ||
  DEFAULT_VERSION_CHECK_URL;

export function isStoreBuild(): boolean {
  return (import.meta.env.VITE_STORE_BUILD as string | undefined) === 'true';
}

export function isAllowedStoreUpdateUrl(url: string, platform: string): boolean {
  const normalized = url.trim().toLowerCase();
  if (!normalized.startsWith('https://')) {
    return false;
  }
  if (platform === 'android') {
    return normalized.startsWith('https://play.google.com/');
  }
  if (platform === 'ios') {
    return normalized.startsWith('https://apps.apple.com/');
  }
  return true;
}

export interface RemoteVersionManifest {
  version: string;
  buildNumber: number;
  releasedAt?: string;
  notes?: string;
  pwaUrl?: string;
  androidUrl?: string;
  iosUrl?: string;
}

export interface AvailableAppUpdate {
  version: string;
  buildNumber: number;
  notes?: string;
  targetUrl: string;
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string): [number, number, number] => {
    const clean = v.trim().replace(/^v/i, '').split('-')[0] ?? '0.0.0';
    const parts = clean.split('.').map((p) => {
      const n = Number.parseInt(p, 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };

  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function isRemoteNewer(
  remote: RemoteVersionManifest,
  currentVersion: string = CURRENT_APP_VERSION,
  currentBuild: number = CURRENT_BUILD_NUMBER
): boolean {
  if (!remote || typeof remote.version !== 'string') return false;
  const remoteBuild = Number(remote.buildNumber);
  if (Number.isFinite(remoteBuild) && remoteBuild > currentBuild) {
    return true;
  }
  return compareSemver(remote.version, currentVersion) > 0;
}

export function getUpdateTargetUrl(
  remote: RemoteVersionManifest,
  platform: string
): string {
  const fallback = 'https://jisvshndz12.github.io/Mercado-Deluxe-App/';
  if (platform === 'android') {
    return remote.androidUrl || remote.pwaUrl || fallback;
  }
  if (platform === 'ios') {
    return remote.iosUrl || remote.pwaUrl || fallback;
  }
  return remote.pwaUrl || fallback;
}

export async function checkRemoteAppUpdate(
  timeoutMs = 5000
): Promise<AvailableAppUpdate | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const separator = VERSION_CHECK_URL.includes('?') ? '&' : '?';
    const res = await fetch(`${VERSION_CHECK_URL}${separator}t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const remote = (await res.json()) as RemoteVersionManifest;
    if (!isRemoteNewer(remote, CURRENT_APP_VERSION, CURRENT_BUILD_NUMBER)) {
      return null;
    }

    const platform = Capacitor.getPlatform();
    const targetUrl = getUpdateTargetUrl(remote, platform);
    if (
      Capacitor.isNativePlatform() &&
      isStoreBuild() &&
      !isAllowedStoreUpdateUrl(targetUrl, platform)
    ) {
      return null;
    }

    return {
      version: remote.version,
      buildNumber: Number(remote.buildNumber) || CURRENT_BUILD_NUMBER,
      notes: typeof remote.notes === 'string' ? remote.notes : undefined,
      targetUrl,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
