import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../../../src/core/api/apiClient';
import { DoctorRootStack } from '../../../src/core/navigation/DoctorRootStack';
import type { DoctorRootStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetClinicalMockStore } from '../../../src/features/clinical/api/clinicalMock';
import * as clinicalRepository from '../../../src/features/clinical/api/clinicalRepository';
import { ClinicalNavigator } from '../../../src/features/clinical/navigation/ClinicalNavigator';
import {
  LabRequestScreen,
  type LabRequestScreenProps,
} from '../../../src/features/clinical/screens/LabRequestScreen';
import {
  LabResultEntryScreen,
  type LabResultEntryScreenProps,
} from '../../../src/features/clinical/screens/LabResultEntryScreen';
import {
  PrescriptionScreen,
  type PrescriptionScreenProps,
} from '../../../src/features/clinical/screens/PrescriptionScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

function wrapWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient,
): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Clinical screens (EPIC-11)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv?.();
    const keychain = require('react-native-keychain');
    keychain.__resetMockKeychain?.();

    resetClinicalMockStore();
    onlineManager.setOnline(true);
    queryClient = createTestQueryClient();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'DOCTOR',
      user: { id: 'doc-1', role: 'DOCTOR', fullName: 'BS. Nguyễn Văn A' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(() => {
    queryClient.clear();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('LabRequestScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as LabRequestScreenProps['navigation'];

    const makeRoute = (
      assignedDoctorId = 'doc-1',
    ): LabRequestScreenProps['route'] => ({
      key: 'LabRequest-1',
      name: 'LabRequest',
      params: { medicalRecordId: 'mr-001', assignedDoctorId },
    });

    it('validates empty items[] and required test_name before submitting', async () => {
      await render(
        wrapWithProviders(
          <LabRequestScreen navigation={mockNavigation} route={makeRoute()} />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Định lượng IgE toàn phần')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('lab-request-submit'));
      expect(screen.getByText('Vui lòng nhập tên xét nghiệm.')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('lab-request-remove-item-0'));
      await fireEvent.press(screen.getByTestId('lab-request-submit'));
      expect(
        screen.getByText('Vui lòng thêm ít nhất một hạng mục xét nghiệm.'),
      ).toBeTruthy();
    });

    it('adds dynamic items, submits lab01, and updates React Query cache immediately', async () => {
      await render(
        wrapWithProviders(
          <LabRequestScreen navigation={mockNavigation} route={makeRoute()} />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Định lượng IgE toàn phần')).toBeTruthy();
      });

      await fireEvent.changeText(
        screen.getByTestId('lab-item-test-name-0'),
        'Xét nghiệm chức năng gan',
      );
      await fireEvent.press(screen.getByTestId('lab-request-add-item'));
      await fireEvent.changeText(
        screen.getByTestId('lab-item-test-name-1'),
        'Xét nghiệm chức năng thận',
      );
      await fireEvent.changeText(
        screen.getByTestId('lab-request-note'),
        'Kiểm tra trước khi kê đơn dài ngày',
      );

      await fireEvent.press(screen.getByTestId('lab-request-submit'));

      await waitFor(() => {
        expect(screen.getByTestId('lab-request-success-banner')).toBeTruthy();
      });

      expect(screen.getByText('• Xét nghiệm chức năng gan')).toBeTruthy();
      expect(screen.getByText('• Xét nghiệm chức năng thận')).toBeTruthy();
    });

    it('blocks non-assigned doctor via client guard and displays 1009 banner', async () => {
      await render(
        wrapWithProviders(
          <LabRequestScreen
            navigation={mockNavigation}
            route={makeRoute('doc-other')}
          />,
          queryClient,
        ),
      );

      expect(
        screen.getByTestId('lab-request-unauthorized-banner'),
      ).toBeTruthy();
      expect(
        screen.getByTestId('lab-request-submit').props.accessibilityState
          .disabled,
      ).toBe(true);
    });
  });

  describe('LabResultEntryScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as LabResultEntryScreenProps['navigation'];

    const route: LabResultEntryScreenProps['route'] = {
      key: 'LabResultEntry-1',
      name: 'LabResultEntry',
      params: { medicalRecordId: 'mr-001', assignedDoctorId: 'doc-1' },
    };

    it('validates result_value and updates lab02 cache immediately on save', async () => {
      await render(
        wrapWithProviders(
          <LabResultEntryScreen navigation={mockNavigation} route={route} />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(
          screen.getByTestId('lab-result-value-input-lab-item-2'),
        ).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('lab-result-save-lab-item-2'));
      expect(screen.getByText('Vui lòng nhập giá trị kết quả.')).toBeTruthy();

      await fireEvent.changeText(
        screen.getByTestId('lab-result-value-input-lab-item-2'),
        'Bạch cầu 6.5 G/L',
      );
      await fireEvent.changeText(
        screen.getByTestId('lab-result-note-input-lab-item-2'),
        'Trong giới hạn bình thường',
      );
      await fireEvent.press(screen.getByTestId('lab-result-save-lab-item-2'));

      await waitFor(() => {
        expect(
          screen.getByTestId('lab-result-completed-lab-item-2'),
        ).toBeTruthy();
      });

      expect(screen.getByText('Kết quả: Bạch cầu 6.5 G/L')).toBeTruthy();
    });
  });

  describe('PrescriptionScreen', () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as PrescriptionScreenProps['navigation'];

    const makeRoute = (
      assignedDoctorId = 'doc-1',
    ): PrescriptionScreenProps['route'] => ({
      key: 'Prescription-1',
      name: 'Prescription',
      params: { medicalRecordId: 'mr-001', assignedDoctorId },
    });

    it('validates empty items[] and required medicine fields', async () => {
      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Cetirizine 10mg')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('prescription-submit'));
      expect(screen.getByText('Vui lòng nhập tên thuốc.')).toBeTruthy();
      expect(screen.getByText('Vui lòng nhập liều dùng.')).toBeTruthy();
      expect(screen.getByText('Vui lòng nhập tần suất dùng.')).toBeTruthy();
      expect(
        screen.getByText('Vui lòng nhập thời gian điều trị.'),
      ).toBeTruthy();

      await fireEvent.press(screen.getByTestId('prescription-remove-item-0'));
      await fireEvent.press(screen.getByTestId('prescription-submit'));
      expect(
        screen.getByText('Vui lòng thêm ít nhất một dòng thuốc.'),
      ).toBeTruthy();
    });

    it('submits rx01 and updates prescription React Query cache immediately', async () => {
      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Cetirizine 10mg')).toBeTruthy();
      });

      await fireEvent.changeText(
        screen.getByTestId('rx-item-medicine-name-0'),
        'Desloratadine 5mg',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-dosage-0'),
        '1 viên',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-frequency-0'),
        '1 lần/ngày',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-duration-0'),
        '21 ngày',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-instruction-0'),
        'Uống buổi sáng',
      );
      await fireEvent.press(screen.getByTestId('prescription-submit'));

      await waitFor(() => {
        expect(screen.getByTestId('prescription-success-banner')).toBeTruthy();
      });

      expect(screen.getByText('• Desloratadine 5mg')).toBeTruthy();
    });

    it('blocks non-assigned doctor (client guard & server 1009)', async () => {
      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute('doc-other')}
          />,
          queryClient,
        ),
      );

      expect(
        screen.getByTestId('prescription-unauthorized-banner'),
      ).toBeTruthy();
      expect(
        screen.getByTestId('prescription-submit').props.accessibilityState
          .disabled,
      ).toBe(true);
    });

    it('handles server 1003 error when mutation rejects with 1003', async () => {
      jest
        .spyOn(clinicalRepository, 'createPrescription')
        .mockRejectedValueOnce(
          new ApiError('Forbidden', { code: '1003', status: 403 }),
        );

      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await fireEvent.changeText(
        screen.getByTestId('rx-item-medicine-name-0'),
        'Loratadine 10mg',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-dosage-0'),
        '1 viên',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-frequency-0'),
        '1 lần/ngày',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-duration-0'),
        '7 ngày',
      );
      await fireEvent.press(screen.getByTestId('prescription-submit'));

      await waitFor(() => {
        expect(screen.getByTestId('prescription-submit-error')).toBeTruthy();
      });
    });

    it('filters and selects a medicine catalog suggestion with accented Vietnamese treatment group label', async () => {
      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Cetirizine 10mg')).toBeTruthy();
      });

      const medicineInput = screen.getByTestId('rx-item-medicine-name-0');
      await fireEvent(medicineInput, 'focus');

      await waitFor(() => {
        expect(screen.getByTestId('rx-medicine-suggestions-0')).toBeTruthy();
      });

      expect(screen.getByText('Gợi ý từ danh mục thuốc')).toBeTruthy();
      expect(
        screen.getAllByText('Kháng histamine H1 TH2').length,
      ).toBeGreaterThanOrEqual(1);

      await fireEvent.changeText(medicineInput, 'omal');

      await waitFor(() => {
        expect(
          screen.getByTestId('rx-medicine-suggestion-0-MED-OMAL150'),
        ).toBeTruthy();
      });
      expect(screen.getByText('Sinh học/đích')).toBeTruthy();

      await fireEvent.press(
        screen.getByTestId('rx-medicine-suggestion-0-MED-OMAL150'),
      );

      expect(screen.getByTestId('rx-item-medicine-name-0').props.value).toBe(
        'Omalizumab 150mg',
      );
      expect(screen.queryByTestId('rx-medicine-suggestions-0')).toBeNull();
    });

    it('supports manual medicine entry outside catalog and submits cleanly when catalog API fails', async () => {
      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByText('• Cetirizine 10mg')).toBeTruthy();
      });

      const medicineInput = screen.getByTestId('rx-item-medicine-name-0');
      await fireEvent(medicineInput, 'focus');
      await fireEvent.changeText(medicineInput, 'Thuoc ngoai danh muc ABC');

      await waitFor(() => {
        expect(
          screen.getByTestId('rx-medicine-manual-fallback-0'),
        ).toBeTruthy();
      });
      expect(
        screen.getByText('Không có trong danh mục — sẽ kê theo tên nhập tay.'),
      ).toBeTruthy();

      await fireEvent.press(
        screen.getByTestId('rx-medicine-suggestions-close-0'),
      );
      expect(screen.queryByTestId('rx-medicine-suggestions-0')).toBeNull();

      queryClient.clear();
      jest
        .spyOn(clinicalRepository, 'getMedicines')
        .mockRejectedValue(
          new ApiError('Catalog unavailable', { status: 500 }),
        );
      const createSpy = jest.spyOn(clinicalRepository, 'createPrescription');

      await render(
        wrapWithProviders(
          <PrescriptionScreen
            navigation={mockNavigation}
            route={makeRoute()}
          />,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(
          screen.getByText(
            'Không tải được danh mục thuốc — bạn có thể nhập tay tự do.',
          ),
        ).toBeTruthy();
      });

      expect(
        screen.getByTestId('prescription-submit').props.accessibilityState
          .disabled,
      ).toBe(false);

      await fireEvent.changeText(
        screen.getByTestId('rx-item-medicine-name-0'),
        'Montelukast 10mg',
      );
      expect(screen.queryByTestId('rx-medicine-suggestions-0')).toBeNull();

      await fireEvent.changeText(
        screen.getByTestId('rx-item-dosage-0'),
        '1 viên',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-frequency-0'),
        '1 lần/ngày',
      );
      await fireEvent.changeText(
        screen.getByTestId('rx-item-duration-0'),
        '14 ngày',
      );
      await fireEvent.press(screen.getByTestId('prescription-submit'));

      await waitFor(() => {
        expect(screen.getByTestId('prescription-success-banner')).toBeTruthy();
      });

      expect(createSpy).toHaveBeenCalledWith(
        {
          medical_record_id: 'mr-001',
          note: null,
          items: [
            {
              medicine_name: 'Montelukast 10mg',
              dosage: '1 viên',
              frequency: '1 lần/ngày',
              duration: '14 ngày',
              instruction: null,
            },
          ],
        },
        { assignedDoctorId: 'doc-1' },
      );
      expect(screen.getByText('• Montelukast 10mg')).toBeTruthy();
    });
  });

  describe('ClinicalNavigator', () => {
    it('blocks non-DOCTOR role per ADR-0003', async () => {
      useSessionStore.setState({
        token: 'mock-jwt',
        role: 'PATIENT',
        user: { id: 'pat-1', role: 'PATIENT', fullName: 'BN Trần Thị B' },
        isHydrated: true,
        sessionExpiredMessage: null,
      });

      await render(
        wrapWithProviders(
          <NavigationContainer>
            <ClinicalNavigator />
          </NavigationContainer>,
          queryClient,
        ),
      );

      expect(screen.getByTestId('clinical-role-guard-banner')).toBeTruthy();
    });

    it('blocks unauthenticated null role (fail-closed per ADR-0003)', async () => {
      useSessionStore.setState({
        token: null,
        role: null,
        user: null,
        isHydrated: true,
        sessionExpiredMessage: null,
      });

      await render(
        wrapWithProviders(
          <NavigationContainer>
            <ClinicalNavigator />
          </NavigationContainer>,
          queryClient,
        ),
      );

      expect(screen.getByTestId('clinical-role-guard-banner')).toBeTruthy();
    });

    it('mounts V3 ClinicalFlow screens from DoctorRootStack and routes cross-stack back to workspace', async () => {
      const doctorNavRef =
        createNavigationContainerRef<DoctorRootStackParamList>();

      await render(
        wrapWithProviders(
          <NavigationContainer ref={doctorNavRef}>
            <DoctorRootStack />
          </NavigationContainer>,
          queryClient,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('doctor-home-screen')).toBeTruthy();
      });

      await act(async () => {
        doctorNavRef.navigate('ClinicalFlow', {
          screen: 'DoctorClinicalRecordHub',
          params: {
            medicalRecordId: 'mr-active-001',
            assignedDoctorId: 'doc-1',
            patientId: 'pat-001',
          },
        });
      });

      await waitFor(() => {
        expect(
          screen.getByTestId('record-hub-open-legacy-form-button'),
        ).toBeTruthy();
      });

      await act(async () => {
        fireEvent.press(
          screen.getByTestId('record-hub-open-legacy-form-button'),
        );
      });

      await waitFor(() => {
        expect(screen.getByTestId('doctor-case-summary-card')).toBeTruthy();
      });

      await act(async () => {
        doctorNavRef.navigate('ClinicalFlow', {
          screen: 'DoctorWheal',
          params: {
            medicalRecordId: 'mr-active-001',
            assignedDoctorId: 'doc-1',
            patientId: 'pat-001',
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByTestId('doctor-wheal-screen')).toBeTruthy();
      });

      await act(async () => {
        doctorNavRef.navigate('ClinicalFlow', {
          screen: 'Prescription',
          params: {
            medicalRecordId: 'mr-active-001',
            assignedDoctorId: 'doc-1',
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByTestId('prescription-submit')).toBeTruthy();
      });
    });
  });
});
