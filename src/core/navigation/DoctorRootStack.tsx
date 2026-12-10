import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { DoctorRootStackParamList } from './routeTypes';
import { DoctorTabs } from './DoctorTabs';
import { ClinicalNavigator } from '../../features/clinical/navigation/ClinicalNavigator';

const Stack = createNativeStackNavigator<DoctorRootStackParamList>();

/**
 * Root stack for authenticated Doctor role.
 * Mounts V3 DoctorTabs and the modal ClinicalFlow (LabRequest / LabResultEntry /
 * Prescription plus V3 ClinicalFlowParamList screens).
 */
export function DoctorRootStack(): React.JSX.Element {
  return (
    <Stack.Navigator
      initialRouteName="DoctorTabs"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="DoctorTabs" component={DoctorTabs} />
      <Stack.Screen
        name="ClinicalFlow"
        component={ClinicalNavigator}
        options={{ presentation: 'modal', headerShown: false }}
      />
    </Stack.Navigator>
  );
}
