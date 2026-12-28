import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ClassifyStartScreen } from '../screens/ClassifyStartScreen';
import { CreateMedicalRecordScreen } from '../screens/CreateMedicalRecordScreen';
import { MedicalRecordDetailScreen } from '../screens/MedicalRecordDetailScreen';
import { MedicalRecordHistoryScreen } from '../screens/MedicalRecordHistoryScreen';
import { PatientLabResultScreen } from '../screens/PatientLabResultScreen';
import { PatientPrescriptionScreen } from '../screens/PatientPrescriptionScreen';
import { PreVisitReportScreen } from '../screens/PreVisitReportScreen';
import { AllergyTriggerScreeningScreen } from '../../patient-screening/screens/AllergyTriggerScreeningScreen';
import { RedAlertScreeningScreen } from '../../triage/screens/RedAlertScreeningScreen';
import { AcuteGuidanceScreen } from '../../patient-screening/screens/AcuteGuidanceScreen';
import { ChronicSubgroupGuidanceScreen } from '../../patient-screening/screens/ChronicSubgroupGuidanceScreen';
import { ChronicUas7Day1Screen } from '../../patient-screening/screens/ChronicUas7Day1Screen';
import { RiskWarningScreeningScreen } from '../../patient-screening/screens/RiskWarningScreeningScreen';
import { PhotoComparisonScreeningScreen } from '../../patient-screening/screens/PhotoComparisonScreeningScreen';

const Stack = createNativeStackNavigator<PatientRecordStackParamList>();

export function PatientRecordNavigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="MedicalRecordHistory"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="MedicalRecordHistory"
        component={MedicalRecordHistoryScreen}
        options={{ title: 'Lịch sử bệnh án' }}
      />
      <Stack.Screen
        name="RedAlertScreening"
        component={RedAlertScreeningScreen}
        options={{ title: 'Sàng lọc báo động đỏ', headerShown: false }}
      />
      <Stack.Screen
        name="ClassifyStart"
        component={ClassifyStartScreen}
        options={{ title: 'Phân loại triệu chứng', headerShown: false }}
      />
      <Stack.Screen
        name="CreateMedicalRecord"
        component={CreateMedicalRecordScreen}
        options={{ title: 'Khai báo bệnh án', headerShown: false }}
      />
      <Stack.Screen
        name="MedicalRecordDetail"
        component={MedicalRecordDetailScreen}
        options={{ title: 'Chi tiết bệnh án' }}
      />
      <Stack.Screen
        name="PatientLabResult"
        component={PatientLabResultScreen}
        options={{ title: 'Kết quả xét nghiệm' }}
      />
      <Stack.Screen
        name="PatientPrescription"
        component={PatientPrescriptionScreen}
        options={{ title: 'Đơn thuốc điện tử' }}
      />
      <Stack.Screen
        name="PreVisitReport"
        component={PreVisitReportScreen}
        options={{ title: 'Báo cáo trước tái khám', headerShown: false }}
      />
      <Stack.Screen
        name="AcuteGuidance"
        component={AcuteGuidanceScreen}
        options={{ title: 'Tư vấn mày đay cấp', headerShown: false }}
      />
      <Stack.Screen
        name="AllergyTriggerScreening"
        component={AllergyTriggerScreeningScreen}
        options={{ title: 'Dị nguyên & tiền sử', headerShown: false }}
      />
      <Stack.Screen
        name="ChronicSubgroupGuidance"
        component={ChronicSubgroupGuidanceScreen}
        options={{ title: 'Định hướng mạn tính', headerShown: false }}
      />
      <Stack.Screen
        name="ChronicUas7Day1"
        component={ChronicUas7Day1Screen}
        options={{ title: 'UAS7 Ngày 1/7', headerShown: false }}
      />
      <Stack.Screen
        name="RiskWarningScreening"
        component={RiskWarningScreeningScreen}
        options={{ title: 'Đánh giá nguy cơ', headerShown: false }}
      />
      <Stack.Screen
        name="PhotoComparisonScreening"
        component={PhotoComparisonScreeningScreen}
        options={{ title: 'So sánh ảnh tổn thương', headerShown: false }}
      />
    </Stack.Navigator>
  );
}
