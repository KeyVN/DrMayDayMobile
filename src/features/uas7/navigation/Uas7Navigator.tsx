import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { Aas7DiaryScreen } from '../screens/Aas7DiaryScreen';
import { Uas7DailyScoreScreen } from '../screens/Uas7DailyScoreScreen';
import { Uas7HistoryScreen } from '../screens/Uas7HistoryScreen';

const Stack = createNativeStackNavigator<Uas7StackParamList>();

export function Uas7Navigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="Uas7DailyScore"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="Uas7DailyScore"
        component={Uas7DailyScoreScreen}
        options={{ title: 'Chấm điểm UAS7', headerShown: false }}
      />
      <Stack.Screen
        name="Uas7History"
        component={Uas7HistoryScreen}
        options={{ title: 'Lịch sử & Biểu đồ UAS7' }}
      />
      <Stack.Screen
        name="Aas7Diary"
        component={Aas7DiaryScreen}
        options={{ title: 'Nhật ký phù mạch (AAS7)', headerShown: false }}
      />
    </Stack.Navigator>
  );
}
