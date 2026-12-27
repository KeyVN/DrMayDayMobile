import React from 'react';
import { Linking } from 'react-native';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createEmptyAllergyTriggersDraft } from '../../../src/contracts/patientScreening.contract';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  clearMedicalCache,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { RISK_ASSESSMENT_DISCLAIMER } from '../../../src/features/patient-screening/engine/riskAssessmentEngine';
import {
  RiskWarningScreeningScreen,
  type RiskWarningScreeningScreenProps,
} from '../../../src/features/patient-screening/screens/RiskWarningScreeningScreen';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../../../src/features/patient-screening/storage/screeningDraftStore';
import {
  buildGoogleMapsSearchUrl,
  DEFAULT_NEAREST_FACILITY_QUERY,
} from '../../../src/features/patient-screening/utils/safeMapUrl';
import * as profileRepository from '../../../src/features/profile/api/profileRepository';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function wrapWithProviders(ui: React.ReactElement): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

function createNavigationMock() {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as RiskWarningScreeningScreenProps['navigation'];
}

describe('RiskWarningScreeningScreen', () => {
  const userId = 'pat-risk-1';

  beforeEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: userId, role: 'PATIENT', fullName: 'Trần Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(async () => {
    await cleanup();
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
    jest.restoreAllMocks();
  });

  it('renders high-risk warning, reasons, disclaimer, and persists riskAssessment without clobbering draft', async () => {
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    allergyTriggers.anaphylaxisTriggerDetail = 'Tôm sú';
    allergyTriggers.comorbidities = ['asthma', 'cardiovascular'];

    patchScreeningDraft(userId, {
      branchType: 'acute',
      templateId: 'tmpl-acute-99',
      allergyTriggers,
      photoComparison: {
        outcome: 'worsening_rapidly',
        comparedAt: '2026-12-20T09:00:00.000Z',
      },
    });

    const navigation = createNavigationMock();
    const route: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-1',
      name: 'RiskWarningScreening',
      params: { branchType: 'acute', templateId: 'tmpl-acute-99' },
    };

    await render(
      wrapWithProviders(
        <RiskWarningScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    expect(screen.getByTestId('risk-warning-high-card')).toBeTruthy();
    expect(screen.getByText('HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ')).toBeTruthy();
    expect(screen.getByText('AUTO')).toBeTruthy();
    expect(screen.getByText('Bạn có yếu tố nguy cơ cao')).toBeTruthy();
    expect(screen.getByText('CĂN CỨ CẢNH BÁO')).toBeTruthy();
    expect(screen.getByTestId('risk-warning-level-badge')).toHaveTextContent(
      'Nguy cơ cao',
    );
    expect(
      screen.getByTestId('risk-warning-open-branches-button'),
    ).toHaveStyle({
      backgroundColor: '#C8402F',
    });
    expect(
      screen.getByTestId('risk-warning-reasons-count-badge'),
    ).toHaveTextContent('3 yếu tố');
    expect(screen.getByText(/Dr Mày Đay phát hiện 3 căn cứ/)).toBeTruthy();
    expect(screen.getByTestId('risk-warning-reasons-card')).toBeTruthy();
    expect(screen.getByTestId('risk-reason-item-anaphylaxis_history')).toBeTruthy();
    expect(screen.getByTestId('risk-reason-item-high_risk_comorbidity')).toBeTruthy();
    expect(screen.getByTestId('risk-reason-item-photo_worsening_rapidly')).toBeTruthy();
    expect(screen.getByText(RISK_ASSESSMENT_DISCLAIMER)).toBeTruthy();

    await waitFor(() => {
      const saved = loadScreeningDraft(userId);
      expect(saved?.riskAssessment?.level).toBe('high');
      expect(saved?.riskAssessment?.recommendHospital).toBe(true);
      expect(saved?.riskAssessment?.reasons).toHaveLength(3);
      expect(saved?.allergyTriggers?.anaphylaxisTriggerDetail).toBe('Tôm sú');
      expect(saved?.photoComparison?.outcome).toBe('worsening_rapidly');
    });

    await fireEvent.press(screen.getByTestId('risk-warning-continue-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('AcuteGuidance', {
      templateId: 'tmpl-acute-99',
      hasHighRiskNotice: true,
    });
  });

  it('opens NearestBranchSheet, lists active branches, and opens safe Google Maps urls', async () => {
    const listBranchesSpy = jest
      .spyOn(profileRepository, 'listBranches')
      .mockResolvedValueOnce([
        {
          branchId: 1,
          branchName: 'Cơ sở Phương Mai',
          address: '15A Phương Mai, Hà Nội',
          phoneNumber: '024-1234-5678',
          isActive: true,
        },
        {
          branchId: 2,
          branchName: 'Cơ sở tạm ngưng',
          address: '99 Đường Cũ',
          phoneNumber: null,
          isActive: false,
        },
      ]);
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(undefined);

    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    patchScreeningDraft(userId, { allergyTriggers });

    const navigation = createNavigationMock();
    const route: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-2',
      name: 'RiskWarningScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <RiskWarningScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    await fireEvent.press(
      screen.getByTestId('risk-warning-open-branches-button'),
    );

    await waitFor(() => {
      expect(listBranchesSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('nearest-branch-item-1')).toBeTruthy();
    });
    expect(screen.queryByTestId('nearest-branch-item-2')).toBeNull();
    expect(screen.getByText('Cơ sở Phương Mai')).toBeTruthy();
    expect(screen.getByText('15A Phương Mai, Hà Nội')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('nearest-branch-open-map-1'));
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsSearchUrl('15A Phương Mai, Hà Nội'),
    );

    await fireEvent.press(screen.getByTestId('nearest-branch-search-map-button'));
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsSearchUrl(DEFAULT_NEAREST_FACILITY_QUERY),
    );
  });

  it('keeps nearest facility map button working when listBranches fails and shows soft error if Linking rejects', async () => {
    jest
      .spyOn(profileRepository, 'listBranches')
      .mockRejectedValueOnce(new Error('Network offline'));
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValueOnce(new Error('No map app'));

    const navigation = createNavigationMock();
    const route: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-3',
      name: 'RiskWarningScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <RiskWarningScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    await fireEvent.press(
      screen.getByTestId('risk-warning-open-branches-button'),
    );

    await waitFor(() => {
      expect(screen.getByTestId('nearest-branch-load-error')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('nearest-branch-search-map-button'));

    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith(
        buildGoogleMapsSearchUrl(DEFAULT_NEAREST_FACILITY_QUERY),
      );
      expect(screen.getByTestId('nearest-branch-map-error')).toBeTruthy();
    });
  });

  it('renders standard risk safely when draft is null and navigates to CreateMedicalRecord', async () => {
    const navigation = createNavigationMock();
    const route: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-4',
      name: 'RiskWarningScreening',
      params: { templateId: 'tmpl-default-1' },
    };

    await render(
      wrapWithProviders(
        <RiskWarningScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    expect(screen.getByTestId('risk-warning-standard-card')).toBeTruthy();
    expect(screen.getByTestId('risk-warning-level-badge')).toHaveTextContent(
      'Nguy cơ thông thường',
    );
    expect(
      screen.getByText(/Từ thông tin sàng lọc trên Dr Mày Đay/),
    ).toBeTruthy();
    expect(screen.queryByTestId('risk-warning-reasons-card')).toBeNull();
    expect(screen.getByText(RISK_ASSESSMENT_DISCLAIMER)).toBeTruthy();

    await waitFor(() => {
      const saved = loadScreeningDraft(userId);
      expect(saved?.riskAssessment?.level).toBe('standard');
      expect(saved?.riskAssessment?.recommendHospital).toBe(false);
    });

    await fireEvent.press(screen.getByTestId('risk-warning-continue-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('CreateMedicalRecord', {
      templateId: 'tmpl-default-1',
    });
  });

  it('falls back to session branchType when route param is omitted (chronic -> ChronicSubgroupGuidance)', async () => {
    patchScreeningDraft(userId, {
      branchType: 'chronic',
      templateId: 'tmpl-chronic-7',
    });

    const navigation = createNavigationMock();
    const route: RiskWarningScreeningScreenProps['route'] = {
      key: 'RiskWarningScreening-5',
      name: 'RiskWarningScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <RiskWarningScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    await fireEvent.press(screen.getByTestId('risk-warning-continue-button'));
    expect(navigation.navigate).toHaveBeenCalledWith(
      'ChronicSubgroupGuidance',
      { templateId: 'tmpl-chronic-7' },
    );
  });
});
