import React from 'react';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { ClinicalFlowParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { DoctorAngioedemaScreen } from '../../doctor-clinical/screens/DoctorAngioedemaScreen';
import { DoctorCinduTestScreen } from '../../doctor-clinical/screens/DoctorCinduTestScreen';
import { DoctorClinicalRecordHubScreen } from '../../doctor-clinical/screens/DoctorClinicalRecordHubScreen';
import { DoctorDiagnosisScreen } from '../../doctor-clinical/screens/DoctorDiagnosisScreen';
import { DoctorFollowUpScreen } from '../../doctor-clinical/screens/DoctorFollowUpScreen';
import { DoctorHistoryScreen } from '../../doctor-clinical/screens/DoctorHistoryScreen';
import { DoctorLabsScreen } from '../../doctor-clinical/screens/DoctorLabsScreen';
import { DoctorPhotosScreen } from '../../doctor-clinical/screens/DoctorPhotosScreen';
import { DoctorPhysicalExamScreen } from '../../doctor-clinical/screens/DoctorPhysicalExamScreen';
import { DoctorRecordReviewSignScreen } from '../../doctor-clinical/screens/DoctorRecordReviewSignScreen';
import { DoctorTreatmentScreen } from '../../doctor-clinical/screens/DoctorTreatmentScreen';
import { DoctorWhealScreen } from '../../doctor-clinical/screens/DoctorWhealScreen';
import { LabRequestScreen } from '../screens/LabRequestScreen';
import { LabResultEntryScreen } from '../screens/LabResultEntryScreen';
import { PrescriptionScreen } from '../screens/PrescriptionScreen';

const Stack = createNativeStackNavigator<ClinicalFlowParamList>();

function adaptClinicalScreen<RouteName extends keyof ClinicalFlowParamList>() {
  return function <SourceProps>(
    Component: React.ComponentType<SourceProps>,
  ): React.ComponentType<
    NativeStackScreenProps<ClinicalFlowParamList, RouteName>
  > {
    return Component as unknown as React.ComponentType<
      NativeStackScreenProps<ClinicalFlowParamList, RouteName>
    >;
  };
}

const DoctorClinicalRecordHubFlowScreen =
  adaptClinicalScreen<'DoctorClinicalRecordHub'>()(
    DoctorClinicalRecordHubScreen,
  );
const DoctorWhealFlowScreen =
  adaptClinicalScreen<'DoctorWheal'>()(DoctorWhealScreen);
const DoctorAngioedemaFlowScreen = adaptClinicalScreen<'DoctorAngioedema'>()(
  DoctorAngioedemaScreen,
);
const DoctorHistoryFlowScreen =
  adaptClinicalScreen<'DoctorHistory'>()(DoctorHistoryScreen);
const DoctorPhysicalExamFlowScreen =
  adaptClinicalScreen<'DoctorPhysicalExam'>()(DoctorPhysicalExamScreen);
const DoctorLabsFlowScreen =
  adaptClinicalScreen<'DoctorLabs'>()(DoctorLabsScreen);
const DoctorCinduTestFlowScreen = adaptClinicalScreen<'DoctorCinduTest'>()(
  DoctorCinduTestScreen,
);
const DoctorDiagnosisFlowScreen = adaptClinicalScreen<'DoctorDiagnosis'>()(
  DoctorDiagnosisScreen,
);
const DoctorTreatmentFlowScreen = adaptClinicalScreen<'DoctorTreatment'>()(
  DoctorTreatmentScreen,
);
const DoctorPhotosFlowScreen =
  adaptClinicalScreen<'DoctorPhotos'>()(DoctorPhotosScreen);
const DoctorFollowUpFlowScreen =
  adaptClinicalScreen<'DoctorFollowUp'>()(DoctorFollowUpScreen);
const DoctorRecordReviewSignFlowScreen =
  adaptClinicalScreen<'DoctorRecordReviewSign'>()(DoctorRecordReviewSignScreen);

/**
 * Clinical flow navigator for Doctor role (EPIC-11 / ADR-0003).
 * Preserves LabRequest, LabResultEntry, and Prescription modal screens alongside
 * the 12 V3 clinical record screens declared in `ClinicalFlowParamList`.
 */
export function ClinicalNavigator(): React.JSX.Element {
  const theme = useTheme();
  const role = useSessionStore(state => state.role);

  if (role !== 'DOCTOR') {
    return (
      <ScreenContainer testID="clinical-role-guard-screen">
        <ErrorBanner
          testID="clinical-role-guard-banner"
          title="Truy cập bị từ chối"
          message="Chỉ tài khoản Bác sĩ mới có quyền truy cập luồng cận lâm sàng và kê đơn."
        />
      </ScreenContainer>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName="LabRequest"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="LabRequest"
        component={LabRequestScreen}
        options={{ title: 'Chỉ định xét nghiệm' }}
      />
      <Stack.Screen
        name="LabResultEntry"
        component={LabResultEntryScreen}
        options={{ title: 'Nhập kết quả xét nghiệm' }}
      />
      <Stack.Screen
        name="Prescription"
        component={PrescriptionScreen}
        options={{ title: 'Kê đơn thuốc' }}
      />
      <Stack.Screen
        name="DoctorClinicalRecordHub"
        component={DoctorClinicalRecordHubFlowScreen}
        options={{ title: 'Bệnh án lâm sàng' }}
      />
      <Stack.Screen
        name="DoctorWheal"
        component={DoctorWhealFlowScreen}
        options={{ title: 'Đánh giá sẩn phù' }}
      />
      <Stack.Screen
        name="DoctorAngioedema"
        component={DoctorAngioedemaFlowScreen}
        options={{ title: 'Đánh giá phù mạch' }}
      />
      <Stack.Screen
        name="DoctorHistory"
        component={DoctorHistoryFlowScreen}
        options={{ title: 'Bệnh sử & tiền sử' }}
      />
      <Stack.Screen
        name="DoctorPhysicalExam"
        component={DoctorPhysicalExamFlowScreen}
        options={{ title: 'Khám thực thể' }}
      />
      <Stack.Screen
        name="DoctorLabs"
        component={DoctorLabsFlowScreen}
        options={{ title: 'Cận lâm sàng' }}
      />
      <Stack.Screen
        name="DoctorCinduTest"
        component={DoctorCinduTestFlowScreen}
        options={{ title: 'Test CIndU' }}
      />
      <Stack.Screen
        name="DoctorDiagnosis"
        component={DoctorDiagnosisFlowScreen}
        options={{ title: 'Chẩn đoán' }}
      />
      <Stack.Screen
        name="DoctorTreatment"
        component={DoctorTreatmentFlowScreen}
        options={{ title: 'Điều trị' }}
      />
      <Stack.Screen
        name="DoctorPhotos"
        component={DoctorPhotosFlowScreen}
        options={{ title: 'Ảnh tổn thương' }}
      />
      <Stack.Screen
        name="DoctorFollowUp"
        component={DoctorFollowUpFlowScreen}
        options={{ title: 'Hẹn khám & tóm tắt' }}
      />
      <Stack.Screen
        name="DoctorRecordReviewSign"
        component={DoctorRecordReviewSignFlowScreen}
        options={{ title: 'Kiểm tra & ký xác nhận' }}
      />
    </Stack.Navigator>
  );
}
