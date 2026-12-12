jest.unmock('../../../src/features/media/services/mediaPermissions');

import { Alert, PermissionsAndroid, Platform } from 'react-native';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../../../src/features/media/services/mediaPermissions';

describe('mediaPermissions', () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => originalOs,
    });
    jest.restoreAllMocks();
  });

  it('returns true immediately on iOS for camera access', async () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'ios',
    });
    const reqSpy = jest.spyOn(PermissionsAndroid, 'request');

    await expect(requestCameraAccess()).resolves.toBe(true);
    expect(reqSpy).not.toHaveBeenCalled();
  });

  it('requests Android CAMERA permission and returns true when granted', async () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'android',
    });
    const reqSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    await expect(requestCameraAccess()).resolves.toBe(true);
    expect(reqSpy).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.CAMERA);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('shows denied alert and returns false when Android CAMERA permission is denied', async () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'android',
    });
    jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    await expect(requestCameraAccess()).resolves.toBe(false);
    expect(alertSpy).toHaveBeenCalledWith(
      'Chưa có quyền máy ảnh',
      expect.any(String),
      expect.any(Array),
    );
  });

  it('returns true immediately on iOS for library access to avoid UIAlertController dismissal race with PHPicker', async () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'ios',
    });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    await expect(requestLibraryAccess()).resolves.toBe(true);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('resolves requestLibraryAccess based on user alert choice on Android', async () => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'android',
    });
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _msg, buttons) => {
        buttons?.[1]?.onPress?.();
      });

    await expect(requestLibraryAccess()).resolves.toBe(true);
    expect(alertSpy).toHaveBeenCalled();

    alertSpy.mockImplementation((_title, _msg, buttons) => {
      buttons?.[0]?.onPress?.();
    });
    await expect(requestLibraryAccess()).resolves.toBe(false);

    showCameraPermissionDenied();
    expect(alertSpy).toHaveBeenCalledWith(
      'Chưa có quyền máy ảnh',
      expect.any(String),
      expect.any(Array),
    );
  });
});
