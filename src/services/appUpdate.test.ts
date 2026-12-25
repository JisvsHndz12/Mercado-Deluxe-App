import { describe, expect, it } from 'vitest';
import {
  compareSemver,
  getUpdateTargetUrl,
  isAllowedStoreUpdateUrl,
  isRemoteNewer,
  type RemoteVersionManifest,
} from './appUpdate';

const sampleRemote: RemoteVersionManifest = {
  version: '3.0.3',
  buildNumber: 4,
  notes: 'Mejoras de rendimiento',
  pwaUrl: 'https://jisvshndz12.github.io/Mercado-Deluxe-App/',
  androidUrl: 'https://github.com/JisvsHndz12/Mercado-Deluxe-App/releases/latest',
  iosUrl: 'https://jisvshndz12.github.io/Mercado-Deluxe-App/',
};

describe('appUpdate (detector automático de versiones)', () => {
  it('compara versiones semver correctamente', () => {
    expect(compareSemver('3.0.2', '3.0.1')).toBe(1);
    expect(compareSemver('3.1.0', '3.0.9')).toBe(1);
    expect(compareSemver('v4.0.0', '3.9.9')).toBe(1);
    expect(compareSemver('3.0.2', '3.0.2')).toBe(0);
    expect(compareSemver('3.0.1', '3.0.2')).toBe(-1);
  });

  it('detecta actualización cuando el semver o el buildNumber es mayor', () => {
    expect(isRemoteNewer(sampleRemote, '3.0.2', 3)).toBe(true);
    expect(isRemoteNewer({ ...sampleRemote, version: '3.0.2', buildNumber: 5 }, '3.0.2', 3)).toBe(
      true
    );
    expect(isRemoteNewer({ ...sampleRemote, version: '3.0.4', buildNumber: 3 }, '3.0.2', 3)).toBe(
      true
    );
  });

  it('no marca actualización si la versión remota es igual o anterior', () => {
    expect(isRemoteNewer({ ...sampleRemote, version: '3.0.2', buildNumber: 3 }, '3.0.2', 3)).toBe(
      false
    );
    expect(isRemoteNewer({ ...sampleRemote, version: '3.0.1', buildNumber: 2 }, '3.0.2', 3)).toBe(
      false
    );
  });

  it('selecciona la URL destino correcta según plataforma', () => {
    expect(getUpdateTargetUrl(sampleRemote, 'android')).toBe(sampleRemote.androidUrl);
    expect(getUpdateTargetUrl(sampleRemote, 'ios')).toBe(sampleRemote.iosUrl);
    expect(getUpdateTargetUrl(sampleRemote, 'web')).toBe(sampleRemote.pwaUrl);
  });

  it('solo permite URLs oficiales de tienda en builds de producción', () => {
    expect(
      isAllowedStoreUpdateUrl(
        'https://play.google.com/store/apps/details?id=com.jisvsmusicinc.mercadodeluxe',
        'android'
      )
    ).toBe(true);
    expect(
      isAllowedStoreUpdateUrl(
        'https://github.com/JisvsHndz12/Mercado-Deluxe-App/releases/latest',
        'android'
      )
    ).toBe(false);
    expect(
      isAllowedStoreUpdateUrl(
        'https://example.com/MercadoDeluxe.apk',
        'android'
      )
    ).toBe(false);

    expect(
      isAllowedStoreUpdateUrl(
        'https://apps.apple.com/app/mercadodeluxe/id123456789',
        'ios'
      )
    ).toBe(true);
    expect(
      isAllowedStoreUpdateUrl(
        'https://jisvshndz12.github.io/Mercado-Deluxe-App/',
        'ios'
      )
    ).toBe(false);

    expect(
      isAllowedStoreUpdateUrl(
        'https://jisvshndz12.github.io/Mercado-Deluxe-App/',
        'web'
      )
    ).toBe(true);
    expect(isAllowedStoreUpdateUrl('http://insecure.example.com/', 'web')).toBe(false);
  });
});
