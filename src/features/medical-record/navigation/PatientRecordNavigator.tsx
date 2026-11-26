import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { ClassifyStartScreen } from '../screens/ClassifyStartScreen';
import { CreateMedicalRecordScreen } from '../screens/CreateMedicalRecordScreen';
import { MedicalRecordDetailScreen } from '../screens/MedicalRecordDetailScreen';
import { MedicalRecordHistoryScreen } from '../screens/MedicalRecordHistoryScreen';
import { PatientLabResultScreen } from '../screens/PatientLabResultScreen';
import { PatientPrescriptionScreen } from '../screens/PatientPrescriptionScreen';

const Stack = createNativeStackNavigator<PatientRecordStackParamList>();

export function PatientRecordNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="MedicalRecordHistory">
      <Stack.Screen
        name="MedicalRecordHistory"
        component={MedicalRecordHistoryScreen}
        options={{ title: 'Lịch sử bệnh án' }}
      />
      <Stack.Screen
        name="ClassifyStart"
        component={ClassifyStartScreen}
        options={{ title: 'Phân loại triệu chứng' }}
      />
      <Stack.Screen
        name="CreateMedicalRecord"
        component={CreateMedicalRecordScreen}
        options={{ title: 'Khai báo bệnh án' }}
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
    </Stack.Navigator>
  );
}
