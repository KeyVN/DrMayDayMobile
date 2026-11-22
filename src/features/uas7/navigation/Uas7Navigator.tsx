import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<Uas7StackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const Uas7DailyScoreStub = createStubScreen(
  'Uas7DailyScore',
  'uas7-daily-score-screen',
);
const Uas7HistoryStub = createStubScreen('Uas7History', 'uas7-history-screen');

/**
 * Thin Wave 0 stub. Replaced in Wave 2 / EPIC-07.
 */
export function Uas7Navigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="Uas7DailyScore">
      <Stack.Screen name="Uas7DailyScore" component={Uas7DailyScoreStub} />
      <Stack.Screen name="Uas7History" component={Uas7HistoryStub} />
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
