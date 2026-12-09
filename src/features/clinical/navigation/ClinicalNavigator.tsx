import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { ClinicalFlowParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { LabRequestScreen } from '../screens/LabRequestScreen';
import { LabResultEntryScreen } from '../screens/LabResultEntryScreen';
import { PrescriptionScreen } from '../screens/PrescriptionScreen';

const Stack = createNativeStackNavigator<ClinicalFlowParamList>();

/**
 * Clinical flow navigator for Doctor role (EPIC-11 / ADR-0003).
 * Screens: LabRequest, LabResultEntry, Prescription.
 */
export function ClinicalNavigator(): React.JSX.Element {
  const theme = useTheme();
  const role = useSessionStore(state => state.role);

  if (role !== null && role !== 'DOCTOR') {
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
    </Stack.Navigator>
  );
}
