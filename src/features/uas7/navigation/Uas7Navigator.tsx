import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { Uas7DailyScoreScreen } from '../screens/Uas7DailyScoreScreen';
import { Uas7HistoryScreen } from '../screens/Uas7HistoryScreen';

const Stack = createNativeStackNavigator<Uas7StackParamList>();

export function Uas7Navigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="Uas7DailyScore">
      <Stack.Screen
        name="Uas7DailyScore"
        component={Uas7DailyScoreScreen}
        options={{ title: 'Chấm điểm UAS7' }}
      />
      <Stack.Screen
        name="Uas7History"
        component={Uas7HistoryScreen}
        options={{ title: 'Lịch sử & Biểu đồ UAS7' }}
      />
    </Stack.Navigator>
  );
}
