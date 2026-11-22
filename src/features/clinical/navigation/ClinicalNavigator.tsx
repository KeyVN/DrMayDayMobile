import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ClinicalFlowParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<ClinicalFlowParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const LabRequestStub = createStubScreen(
  'LabRequest',
  'clinical-lab-request-screen',
);
const LabResultEntryStub = createStubScreen(
  'LabResultEntry',
  'clinical-lab-result-entry-screen',
);
const PrescriptionStub = createStubScreen(
  'Prescription',
  'clinical-prescription-screen',
);

/**
 * Thin Wave 0 stub. Replaced in Wave 3 / EPIC-11.
 */
export function ClinicalNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="LabRequest">
      <Stack.Screen name="LabRequest" component={LabRequestStub} />
      <Stack.Screen name="LabResultEntry" component={LabResultEntryStub} />
      <Stack.Screen name="Prescription" component={PrescriptionStub} />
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
