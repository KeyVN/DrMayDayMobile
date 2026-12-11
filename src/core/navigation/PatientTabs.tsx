import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PatientTabsParamList } from './routeTypes';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon, type AppIconName } from '../ui/AppIcon';
import { PatientRecordNavigator } from '../../features/medical-record/navigation/PatientRecordNavigator';
import { Uas7Navigator } from '../../features/uas7/navigation/Uas7Navigator';
import { LesionNavigator } from '../../features/lesion/navigation/LesionNavigator';
import { NotificationNavigator } from '../../features/notifications/navigation/NotificationNavigator';
import { ProfileNavigator } from '../../features/profile/navigation/ProfileNavigator';

const Tab = createBottomTabNavigator<PatientTabsParamList>();

function createTabIcon(name: AppIconName) {
  return ({ color }: { color: string }) => (
    <AppIcon name={name} size={20} color={color} />
  );
}

const renderHomeRecordsIcon = createTabIcon('file-text');
const renderUas7Icon = createTabIcon('activity');
const renderLesionIcon = createTabIcon('scan');
const renderNotificationsIcon = createTabIcon('bell');
const renderProfileIcon = createTabIcon('user');

export function PatientTabs(): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, theme.spacing.sm);

  return (
    <Tab.Navigator
      initialRouteName="HomeRecords"
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.background,
          borderTopColor: theme.colors.border,
          borderTopWidth: 1,
          height: 60 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: theme.spacing.xs,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: theme.typography.fontFamily.semibold,
          fontWeight: theme.typography.fontWeight.semibold,
        },
      }}
    >
      <Tab.Screen
        name="HomeRecords"
        component={PatientRecordNavigator}
        options={{
          title: 'Bệnh án',
          tabBarIcon: renderHomeRecordsIcon,
        }}
      />
      <Tab.Screen
        name="Uas7Tab"
        component={Uas7Navigator}
        options={{
          title: 'UAS7',
          tabBarIcon: renderUas7Icon,
        }}
      />
      <Tab.Screen
        name="LesionTab"
        component={LesionNavigator}
        options={{
          title: 'Tổn thương',
          tabBarIcon: renderLesionIcon,
        }}
      />
      <Tab.Screen
        name="NotificationsTab"
        component={NotificationNavigator}
        options={{
          title: 'Thông báo',
          tabBarIcon: renderNotificationsIcon,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{
          title: 'Hồ sơ',
          tabBarIcon: renderProfileIcon,
        }}
      />
    </Tab.Navigator>
  );
}
