import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../core/navigation/routeTypes';
import { DoctorCaseDetailScreen } from '../cases/screens/DoctorCaseDetailScreen';
import { DoctorPendingQueueScreen } from '../cases/screens/DoctorPendingQueueScreen';

const Stack = createNativeStackNavigator<DoctorWorkspaceStackParamList>();

function DoctorPatientsListPlaceholder(): React.JSX.Element {
  return (
    <View style={styles.container} testID="doctor-patients-list-screen">
      <Text style={styles.title}>DoctorPatientsList</Text>
    </View>
  );
}

function DoctorPatientCreatePlaceholder(): React.JSX.Element {
  return (
    <View style={styles.container} testID="doctor-patient-create-screen">
      <Text style={styles.title}>DoctorPatientCreate</Text>
    </View>
  );
}

/**
 * Doctor Workspace Stack Navigator (Wave 1 / EPIC-10a).
 * Wires Wave 3 Case stubs (`DoctorPendingQueueScreen`, `DoctorCaseDetailScreen`)
 * so Wave 3 `#13a`/`#13b` can evolve independently without editing this file.
 */
export function DoctorWorkspaceNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="DoctorPendingQueue">
      <Stack.Screen
        name="DoctorPendingQueue"
        component={DoctorPendingQueueScreen}
        options={{ title: 'Hàng đợi khám' }}
      />
      <Stack.Screen
        name="DoctorPatientsList"
        component={DoctorPatientsListPlaceholder}
        options={{ title: 'Tìm kiếm bệnh nhân' }}
      />
      <Stack.Screen
        name="DoctorPatientCreate"
        component={DoctorPatientCreatePlaceholder}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
});
