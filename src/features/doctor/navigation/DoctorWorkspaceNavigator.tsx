import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { DoctorWorkspaceStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { DoctorCaseDetailScreen } from '../cases/screens/DoctorCaseDetailScreen';
import { DoctorPendingQueueScreen } from '../cases/screens/DoctorPendingQueueScreen';
import { DoctorPatientCreateScreen } from '../patients/screens/DoctorPatientCreateScreen';
import { DoctorPatientSearchScreen } from '../patients/screens/DoctorPatientSearchScreen';

const Stack = createNativeStackNavigator<DoctorWorkspaceStackParamList>();

/**
 * Doctor Workspace Stack Navigator (Wave 1 / EPIC-10a).
 * Wires real `DoctorPatientSearchScreen` & `DoctorPatientCreateScreen`,
 * plus Wave 3 Case stubs (`DoctorPendingQueueScreen`, `DoctorCaseDetailScreen`)
 * so Wave 3 `#13a`/`#13b` can evolve independently without editing this file.
 */
export function DoctorWorkspaceNavigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="DoctorPendingQueue"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="DoctorPendingQueue"
        component={DoctorPendingQueueScreen}
        options={{ title: 'Hàng đợi khám' }}
      />
      <Stack.Screen
        name="DoctorPatientsList"
        component={DoctorPatientSearchScreen}
        options={{ title: 'Tìm kiếm bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorPatientCreate"
        component={DoctorPatientCreateScreen}
        options={{ title: 'Tạo mới bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorCaseDetail"
        component={DoctorCaseDetailScreen}
        options={{ title: 'Chi tiết ca khám' }}
      />
    </Stack.Navigator>
  );
}
