import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  LOCAL_API_BASE_URL,
  PRODUCTION_API_BASE_URL,
  USE_MOCK,
  isMockEnabled,
} from '../../../src/core/config/mockConfig';

describe('mockConfig production API configuration', () => {
  it('points API_BASE_URL to the Railway HTTPS production endpoint', () => {
    expect(PRODUCTION_API_BASE_URL).toBe(
      'https://drmaydaybackend-production.up.railway.app',
    );
    expect(API_BASE_URL).toBe(PRODUCTION_API_BASE_URL);
    expect(API_BASE_URL.startsWith('https://')).toBe(true);
    expect(API_TIMEOUT_MS).toBe(15000);
  });

  it('retains local backend URL helper and expected module flags', () => {
    expect(LOCAL_API_BASE_URL).toMatch(
      /^http:\/\/(10\.0\.2\.2|localhost):8080$/,
    );
    expect(USE_MOCK.auth).toBe(false);
    expect(USE_MOCK.profile).toBe(false);
    expect(isMockEnabled('aiPredict')).toBe(true);
  });
});
