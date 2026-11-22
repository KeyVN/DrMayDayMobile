import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<PatientRecordStackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const MedicalRecordHistoryStub = createStubScreen(
  'MedicalRecordHistory',
  'patient-record-history-screen',
);
const ClassifyStartStub = createStubScreen(
  'ClassifyStart',
  'patient-classify-start-screen',
);
const CreateMedicalRecordStub = createStubScreen(
  'CreateMedicalRecord',
  'patient-create-record-screen',
);
const MedicalRecordDetailStub = createStubScreen(
  'MedicalRecordDetail',
  'patient-record-detail-screen',
);
const PatientLabResultStub = createStubScreen(
  'PatientLabResult',
  'patient-lab-result-screen',
);
const PatientPrescriptionStub = createStubScreen(
  'PatientPrescription',
  'patient-prescription-screen',
);

/**
 * Thin Wave 0 stub. Replaced in Wave 2 / EPIC-06.
 */
export function PatientRecordNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="MedicalRecordHistory">
      <Stack.Screen
        name="MedicalRecordHistory"
        component={MedicalRecordHistoryStub}
      />
      <Stack.Screen name="ClassifyStart" component={ClassifyStartStub} />
      <Stack.Screen
        name="CreateMedicalRecord"
        component={CreateMedicalRecordStub}
      />
      <Stack.Screen
        name="MedicalRecordDetail"
        component={MedicalRecordDetailStub}
      />
      <Stack.Screen name="PatientLabResult" component={PatientLabResultStub} />
      <Stack.Screen
        name="PatientPrescription"
        component={PatientPrescriptionStub}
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
