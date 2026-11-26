import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NotificationStackParamList } from '../../../core/navigation/routeTypes';
import { NotificationListScreen } from '../screens/NotificationListScreen';

const Stack = createNativeStackNavigator<NotificationStackParamList>();

export function NotificationNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator
      initialRouteName="NotificationList"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="NotificationList" component={NotificationListScreen} />
    </Stack.Navigator>
  );
}
