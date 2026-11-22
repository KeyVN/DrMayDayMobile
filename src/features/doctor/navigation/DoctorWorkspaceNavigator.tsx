import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<DoctorWorkspaceStackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const DoctorPatientsListStub = createStubScreen(
  'DoctorPatientsList',
  'doctor-patients-list-screen',
);
const DoctorPatientCreateStub = createStubScreen(
  'DoctorPatientCreate',
  'doctor-patient-create-screen',
);
const DoctorPendingQueueStub = createStubScreen(
  'DoctorPendingQueue',
  'doctor-pending-queue-screen',
);
const DoctorCaseDetailStub = createStubScreen(
  'DoctorCaseDetail',
  'doctor-case-detail-screen',
);

/**
 * Thin Wave 0 stub. Replaced in Wave 3 / EPIC-10.
 */
export function DoctorWorkspaceNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="DoctorPendingQueue">
      <Stack.Screen
        name="DoctorPendingQueue"
        component={DoctorPendingQueueStub}
      />
      <Stack.Screen
        name="DoctorPatientsList"
        component={DoctorPatientsListStub}
      />
      <Stack.Screen
        name="DoctorPatientCreate"
        component={DoctorPatientCreateStub}
      />
      <Stack.Screen name="DoctorCaseDetail" component={DoctorCaseDetailStub} />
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
