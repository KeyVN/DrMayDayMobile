import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  LOCAL_API_BASE_URL,
  PRODUCTION_API_BASE_URL,
  TEAM_API_BASE_URL,
  USE_MOCK,
  isMockEnabled,
} from '../../../src/core/config/mockConfig';

describe('mockConfig API configuration', () => {
  it('points API_BASE_URL to TEAM_API_BASE_URL while keeping PRODUCTION_API_BASE_URL', () => {
    expect(PRODUCTION_API_BASE_URL).toBe(
      'https://drmaydaybackend-production.up.railway.app',
    );
    expect(TEAM_API_BASE_URL).toBe('http://160.191.46.107:8090');
    expect(API_BASE_URL).toBe(TEAM_API_BASE_URL);
    expect(API_TIMEOUT_MS).toBe(15000);
  });

  it('retains local backend URL helper and expected module flags', () => {
    expect(LOCAL_API_BASE_URL).toMatch(
      /^http:\/\/(10\.0\.2\.2|localhost):8080$/,
    );
    expect(USE_MOCK.auth).toBe(false);
    expect(USE_MOCK.profile).toBe(false);
    expect(isMockEnabled('triage')).toBe(true);
    expect(isMockEnabled('aiPredict')).toBe(true);
  });
});
