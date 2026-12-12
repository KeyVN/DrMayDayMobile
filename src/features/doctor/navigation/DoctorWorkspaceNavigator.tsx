import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { DoctorWorkspaceStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { DoctorAngioedemaScreen } from '../../doctor-clinical/screens/DoctorAngioedemaScreen';
import { DoctorCinduTestScreen } from '../../doctor-clinical/screens/DoctorCinduTestScreen';
import { DoctorClinicalRecordHubScreen } from '../../doctor-clinical/screens/DoctorClinicalRecordHubScreen';
import { DoctorDataSourceScreen } from '../../doctor-clinical/screens/DoctorDataSourceScreen';
import { DoctorDiagnosisScreen } from '../../doctor-clinical/screens/DoctorDiagnosisScreen';
import { DoctorFollowUpScreen } from '../../doctor-clinical/screens/DoctorFollowUpScreen';
import { DoctorHistoryScreen } from '../../doctor-clinical/screens/DoctorHistoryScreen';
import { DoctorLabsScreen } from '../../doctor-clinical/screens/DoctorLabsScreen';
import { DoctorPhotosScreen } from '../../doctor-clinical/screens/DoctorPhotosScreen';
import { DoctorPhysicalExamScreen } from '../../doctor-clinical/screens/DoctorPhysicalExamScreen';
import { DoctorPreExamSummaryScreen } from '../../doctor-clinical/screens/DoctorPreExamSummaryScreen';
import { DoctorRecordReviewSignScreen } from '../../doctor-clinical/screens/DoctorRecordReviewSignScreen';
import { DoctorTreatmentScreen } from '../../doctor-clinical/screens/DoctorTreatmentScreen';
import { DoctorWhealScreen } from '../../doctor-clinical/screens/DoctorWhealScreen';
import { DoctorCaseDetailScreen } from '../cases/screens/DoctorCaseDetailScreen';
import { DoctorPendingQueueScreen } from '../cases/screens/DoctorPendingQueueScreen';
import { DoctorHomeScreen } from '../home/screens/DoctorHomeScreen';
import { DoctorCreateMedicalRecordScreen } from '../patients/screens/DoctorCreateMedicalRecordScreen';
import { DoctorPatientCreateScreen } from '../patients/screens/DoctorPatientCreateScreen';
import { DoctorPatientRecordsScreen } from '../patients/screens/DoctorPatientRecordsScreen';
import { DoctorPatientSearchScreen } from '../patients/screens/DoctorPatientSearchScreen';
import { DoctorScheduleScreen } from '../schedule/screens/DoctorScheduleScreen';
import { DoctorPatientsListScreen } from '../patients/screens/DoctorPatientsListScreen';

const Stack = createNativeStackNavigator<DoctorWorkspaceStackParamList>();

/**
 * Doctor Workspace Stack Navigator (V3 Warm Paper & Ink).
 * Defaults to `DoctorHome` and wires all 20 routes in `DoctorWorkspaceStackParamList`,
 * preserving legacy case/queue routes for backward compatibility.
 */
export function DoctorWorkspaceNavigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="DoctorHome"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="DoctorHome"
        component={DoctorHomeScreen}
        options={{ headerShown: false, title: 'Trang chủ' }}
      />
      <Stack.Screen
        name="DoctorPatientsList"
        component={DoctorPatientsListScreen}
        options={{ title: 'Bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorPatientSearch"
        component={DoctorPatientSearchScreen}
        options={{ title: 'Tìm kiếm bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorPatientSearchResults"
        component={DoctorPatientsListScreen}
        options={{ title: 'Kết quả tìm kiếm' }}
      />
      <Stack.Screen
        name="DoctorPatientCreate"
        component={DoctorPatientCreateScreen}
        options={{ title: 'Tạo mới bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorPatientRecords"
        component={DoctorPatientRecordsScreen}
        options={{ title: 'Hồ sơ bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorCreateMedicalRecord"
        component={DoctorCreateMedicalRecordScreen}
        options={{ title: 'Tạo bệnh án mới' }}
      />
      <Stack.Screen
        name="DoctorPendingQueue"
        component={DoctorPendingQueueScreen}
        options={{ title: 'Hàng đợi khám' }}
      />
      <Stack.Screen
        name="DoctorSchedule"
        component={DoctorScheduleScreen}
        options={{ headerShown: false, title: 'Lịch khám' }}
      />
      <Stack.Screen
        name="DoctorCaseDetail"
        component={DoctorCaseDetailScreen}
        options={{ title: 'Chi tiết ca khám' }}
      />
      <Stack.Screen
        name="DoctorPreExamSummary"
        component={DoctorPreExamSummaryScreen}
        options={{ title: 'Tóm tắt trước khám' }}
      />
      <Stack.Screen
        name="DoctorDataSource"
        component={DoctorDataSourceScreen}
        options={{ title: 'Nguồn dữ liệu' }}
      />
      <Stack.Screen
        name="DoctorClinicalRecordHub"
        component={DoctorClinicalRecordHubScreen}
        options={{ title: 'Bệnh án lâm sàng' }}
      />
      <Stack.Screen
        name="DoctorWheal"
        component={DoctorWhealScreen}
        options={{ title: 'Đánh giá sẩn phù' }}
      />
      <Stack.Screen
        name="DoctorAngioedema"
        component={DoctorAngioedemaScreen}
        options={{ title: 'Đánh giá phù mạch' }}
      />
      <Stack.Screen
        name="DoctorHistory"
        component={DoctorHistoryScreen}
        options={{ title: 'Bệnh sử & tiền sử' }}
      />
      <Stack.Screen
        name="DoctorPhysicalExam"
        component={DoctorPhysicalExamScreen}
        options={{ title: 'Khám thực thể' }}
      />
      <Stack.Screen
        name="DoctorLabs"
        component={DoctorLabsScreen}
        options={{ title: 'Cận lâm sàng' }}
      />
      <Stack.Screen
        name="DoctorCinduTest"
        component={DoctorCinduTestScreen}
        options={{ title: 'Test CIndU' }}
      />
      <Stack.Screen
        name="DoctorDiagnosis"
        component={DoctorDiagnosisScreen}
        options={{ title: 'Chẩn đoán' }}
      />
      <Stack.Screen
        name="DoctorTreatment"
        component={DoctorTreatmentScreen}
        options={{ title: 'Điều trị' }}
      />
      <Stack.Screen
        name="DoctorPhotos"
        component={DoctorPhotosScreen}
        options={{ title: 'Ảnh tổn thương' }}
      />
      <Stack.Screen
        name="DoctorFollowUp"
        component={DoctorFollowUpScreen}
        options={{ title: 'Hẹn khám & tóm tắt' }}
      />
      <Stack.Screen
        name="DoctorRecordReviewSign"
        component={DoctorRecordReviewSignScreen}
        options={{ title: 'Kiểm tra & ký xác nhận' }}
      />
    </Stack.Navigator>
  );
}
