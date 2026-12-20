import { Linking } from 'react-native';
import {
  buildGoogleMapsSearchUrl,
  DEFAULT_NEAREST_FACILITY_QUERY,
  isAllowedExternalMapUrl,
  openSafeMapUrl,
} from '../../../src/features/patient-screening/utils/safeMapUrl';

describe('safeMapUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  describe('buildGoogleMapsSearchUrl', () => {
    it('encodes Vietnamese queries safely', () => {
      const url = buildGoogleMapsSearchUrl('Bệnh viện Da liễu TW, Hà Nội');
      expect(url).toBe(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          'Bệnh viện Da liễu TW, Hà Nội',
        )}`,
      );
      expect(isAllowedExternalMapUrl(url)).toBe(true);
    });

    it('falls back to default nearest medical facility query when empty', () => {
      const url = buildGoogleMapsSearchUrl('   ');
      expect(url).toBe(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          DEFAULT_NEAREST_FACILITY_QUERY,
        )}`,
      );
    });
  });

  describe('isAllowedExternalMapUrl', () => {
    it.each([
      'https://www.google.com/maps/search/?api=1&query=hospital',
      'HTTPS://maps.apple.com/?q=clinic',
      'geo:21.0285,105.8542?q=hospital',
      'maps:?q=Bệnh+viện',
      'maps://?q=hospital',
    ])('allows safe map url: %s', url => {
      expect(isAllowedExternalMapUrl(url)).toBe(true);
    });

    it.each([
      '',
      '   ',
      'java' + 'script:alert(1)',
      'JAVA' + 'SCRIPT:void(0)',
      'http://www.google.com/maps/search/?api=1&query=hospital',
      'file:///etc/passwd',
      'tel:115',
      'mailto:doctor@example.com',
      'data:text/html,<script>alert(1)</script>',
      'intent://maps.google.com',
      'https://',
      'geo:',
      'maps:   ',
      'not-a-url',
      'https://example.com/\nheader',
    ])('rejects disallowed or malformed url: %s', url => {
      expect(isAllowedExternalMapUrl(url)).toBe(false);
    });
  });

  describe('openSafeMapUrl', () => {
    it('opens allowed urls via Linking.openURL', async () => {
      const openSpy = jest
        .spyOn(Linking, 'openURL')
        .mockResolvedValueOnce(undefined);

      const url = buildGoogleMapsSearchUrl('15A Phương Mai, Hà Nội');
      const result = await openSafeMapUrl(url);

      expect(openSpy).toHaveBeenCalledWith(url);
      expect(result).toEqual({ opened: true });
    });

    it('blocks disallowed schemes without calling Linking.openURL', async () => {
      const openSpy = jest.spyOn(Linking, 'openURL');

      const result = await openSafeMapUrl('java' + 'script:alert(1)');

      expect(openSpy).not.toHaveBeenCalled();
      expect(result.opened).toBe(false);
      expect(result.errorMessage).toBeTruthy();
    });

    it('handles Linking.openURL rejection gracefully', async () => {
      jest
        .spyOn(Linking, 'openURL')
        .mockRejectedValueOnce(new Error('No handler for URL'));

      const result = await openSafeMapUrl(
        'https://www.google.com/maps/search/?api=1&query=hospital',
      );

      expect(result.opened).toBe(false);
      expect(result.errorMessage).toBeTruthy();
    });
  });
});
