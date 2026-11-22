import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { DoctorTabsParamList } from './routeTypes';
import { useTheme } from '../theme/ThemeProvider';
import { DoctorWorkspaceNavigator } from '../../features/doctor/navigation/DoctorWorkspaceNavigator';
import { NotificationNavigator } from '../../features/notifications/navigation/NotificationNavigator';
import { ProfileNavigator } from '../../features/profile/navigation/ProfileNavigator';

const Tab = createBottomTabNavigator<DoctorTabsParamList>();

export function DoctorTabs(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Tab.Navigator
      initialRouteName="DoctorWorkspaceTab"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
      }}
    >
      <Tab.Screen
        name="DoctorWorkspaceTab"
        component={DoctorWorkspaceNavigator}
        options={{ title: 'Khám bệnh' }}
      />
      <Tab.Screen
        name="DoctorNotificationsTab"
        component={NotificationNavigator}
        options={{ title: 'Thông báo' }}
      />
      <Tab.Screen
        name="DoctorProfileTab"
        component={ProfileNavigator}
        options={{ title: 'Hồ sơ' }}
      />
    </Tab.Navigator>
  );
}
