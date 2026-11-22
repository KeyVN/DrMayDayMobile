import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { PatientTabsParamList } from './routeTypes';
import { useTheme } from '../theme/ThemeProvider';
import { PatientRecordNavigator } from '../../features/medical-record/navigation/PatientRecordNavigator';
import { Uas7Navigator } from '../../features/uas7/navigation/Uas7Navigator';
import { LesionNavigator } from '../../features/lesion/navigation/LesionNavigator';
import { NotificationNavigator } from '../../features/notifications/navigation/NotificationNavigator';
import { ProfileNavigator } from '../../features/profile/navigation/ProfileNavigator';

const Tab = createBottomTabNavigator<PatientTabsParamList>();

export function PatientTabs(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Tab.Navigator
      initialRouteName="HomeRecords"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
      }}
    >
      <Tab.Screen
        name="HomeRecords"
        component={PatientRecordNavigator}
        options={{ title: 'Bệnh án' }}
      />
      <Tab.Screen
        name="Uas7Tab"
        component={Uas7Navigator}
        options={{ title: 'UAS7' }}
      />
      <Tab.Screen
        name="LesionTab"
        component={LesionNavigator}
        options={{ title: 'Tổn thương' }}
      />
      <Tab.Screen
        name="NotificationsTab"
        component={NotificationNavigator}
        options={{ title: 'Thông báo' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{ title: 'Hồ sơ' }}
      />
    </Tab.Navigator>
  );
}
