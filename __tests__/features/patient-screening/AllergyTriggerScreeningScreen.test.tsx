import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SCREENING_COMORBIDITIES } from '../../../src/contracts/patientScreening.contract';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  clearMedicalCache,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  AllergyTriggerScreeningScreen,
  type AllergyTriggerScreeningScreenProps,
} from '../../../src/features/patient-screening/screens/AllergyTriggerScreeningScreen';
import {
  getScreeningDraftKey,
  loadScreeningDraft,
  patchScreeningDraft,
} from '../../../src/features/patient-screening/storage/screeningDraftStore';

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
  } as unknown as AllergyTriggerScreeningScreenProps['navigation'];
}

describe('AllergyTriggerScreeningScreen', () => {
  beforeEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-screening-1', role: 'PATIENT', fullName: 'Lê An' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(async () => {
    await cleanup();
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  it('renders all 4 allergy groups, anaphylaxis section, and 7 comorbidity chips', async () => {
    const navigation = createNavigationMock();
    const route: AllergyTriggerScreeningScreenProps['route'] = {
      key: 'AllergyTriggerScreening-1',
      name: 'AllergyTriggerScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <AllergyTriggerScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    expect(screen.getByText('TIỀN SỬ DỊ NGUYÊN')).toBeTruthy();
    expect(screen.getByText('BA CẤP 3.1')).toBeTruthy();
    expect(screen.getByTestId('allergy-group-card-food')).toBeTruthy();
    expect(screen.getByTestId('allergy-group-card-medication')).toBeTruthy();
    expect(screen.getByTestId('allergy-group-card-insect')).toBeTruthy();
    expect(screen.getByTestId('allergy-group-card-other')).toBeTruthy();
    expect(screen.getByTestId('allergy-anaphylaxis-card')).toBeTruthy();
    expect(screen.getByTestId('allergy-comorbidities-card')).toBeTruthy();
    expect(screen.queryByTestId('anaphylaxis-trigger-detail-input')).toBeNull();
    expect(screen.getByTestId('allergy-group-food-reaction-yes')).toBeTruthy();
    expect(screen.getByTestId('allergy-group-food-reaction-no')).toBeTruthy();
    expect(
      screen.getByTestId('allergy-group-food-reaction-unknown'),
    ).toBeTruthy();

    for (const item of SCREENING_COMORBIDITIES) {
      expect(screen.getByTestId(`comorbidity-chip-${item.key}`)).toBeTruthy();
    }
  });

  it('saves 4 trigger groups, anaphylaxis detail, and comorbidities to encrypted MMKV and navigates to RiskWarningScreening when templateId is provided', async () => {
    const navigation = createNavigationMock();
    const route: AllergyTriggerScreeningScreenProps['route'] = {
      key: 'AllergyTriggerScreening-2',
      name: 'AllergyTriggerScreening',
      params: { templateId: 'tmpl-acute-1', branchType: 'acute' },
    };

    patchScreeningDraft('pat-screening-1', {
      photoComparison: {
        newPhotoUri: 'file:///photo-new.jpg',
        outcome: 'better',
        comparedAt: '2026-12-20T08:00:00.000Z',
      },
    });

    await render(
      wrapWithProviders(
        <AllergyTriggerScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    await fireEvent.changeText(
      screen.getByTestId('allergy-group-food-agent'),
      'Tôm hùm',
    );
    await fireEvent.changeText(
      screen.getByTestId('allergy-group-food-duration'),
      '30 phút',
    );
    await fireEvent.press(
      screen.getByTestId('allergy-group-food-reaction-yes'),
    );

    await fireEvent.changeText(
      screen.getByTestId('allergy-group-medication-agent'),
      'Ibuprofen',
    );
    await fireEvent.changeText(
      screen.getByTestId('allergy-group-insect-agent'),
      'Kiến lửa',
    );
    await fireEvent.changeText(
      screen.getByTestId('allergy-group-other-agent'),
      'Gió lạnh',
    );

    await fireEvent.press(screen.getByTestId('anaphylaxis-history-yes'));
    expect(screen.getByTestId('anaphylaxis-detail-hint')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByTestId('anaphylaxis-trigger-detail-input'),
      'Phản vệ do thuốc giảm đau',
    );

    await fireEvent.press(screen.getByTestId('comorbidity-chip-asthma'));
    await fireEvent.press(
      screen.getByTestId('comorbidity-chip-mast_cell_disorder'),
    );
    await fireEvent.changeText(
      screen.getByTestId('other-comorbidity-detail-input'),
      'Viêm tuyến giáp',
    );

    await fireEvent.press(screen.getByTestId('allergy-screening-continue-btn'));

    const saved = loadScreeningDraft('pat-screening-1');
    expect(saved?.branchType).toBe('acute');
    expect(saved?.templateId).toBe('tmpl-acute-1');
    expect(saved?.photoComparison?.outcome).toBe('better');
    expect(saved?.allergyTriggers).toEqual({
      food: {
        suspectedAgent: 'Tôm hùm',
        exposureDuration: '30 phút',
        previousSimilarReaction: 'yes',
      },
      medication: {
        suspectedAgent: 'Ibuprofen',
        exposureDuration: '',
        previousSimilarReaction: 'unknown',
      },
      insect: {
        suspectedAgent: 'Kiến lửa',
        exposureDuration: '',
        previousSimilarReaction: 'unknown',
      },
      other: {
        suspectedAgent: 'Gió lạnh',
        exposureDuration: '',
        previousSimilarReaction: 'unknown',
      },
      hasAnaphylaxisHistory: 'yes',
      anaphylaxisTriggerDetail: 'Phản vệ do thuốc giảm đau',
      comorbidities: ['asthma', 'mast_cell_disorder'],
      otherComorbidityDetail: 'Viêm tuyến giáp',
    });

    expect(
      getPreferencesMmkv().getString(getScreeningDraftKey('pat-screening-1')),
    ).toBeUndefined();
    expect(navigation.navigate).toHaveBeenCalledWith('RiskWarningScreening', {
      templateId: 'tmpl-acute-1',
      branchType: 'acute',
    });
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  it('allows continuing with empty groups and calls goBack() when templateId is absent', async () => {
    const navigation = createNavigationMock();
    const route: AllergyTriggerScreeningScreenProps['route'] = {
      key: 'AllergyTriggerScreening-3',
      name: 'AllergyTriggerScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <AllergyTriggerScreeningScreen navigation={navigation} route={route} />,
      ),
    );

    await fireEvent.press(screen.getByTestId('allergy-group-toggle-other'));
    expect(screen.queryByTestId('allergy-group-other-agent')).toBeNull();

    await fireEvent.press(screen.getByTestId('allergy-screening-continue-btn'));

    const saved = loadScreeningDraft('pat-screening-1');
    expect(saved?.allergyTriggers?.food.suspectedAgent).toBe('');
    expect(saved?.allergyTriggers?.hasAnaphylaxisHistory).toBe('unknown');
    expect(saved?.allergyTriggers?.comorbidities).toEqual([]);
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});
