import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DoctorTabsParamList } from './routeTypes';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon, type AppIconName } from '../ui/AppIcon';
import { DoctorWorkspaceNavigator } from '../../features/doctor/navigation/DoctorWorkspaceNavigator';
import { NotificationNavigator } from '../../features/notifications/navigation/NotificationNavigator';
import { ProfileNavigator } from '../../features/profile/navigation/ProfileNavigator';

const Tab = createBottomTabNavigator<DoctorTabsParamList>();

function createTabIcon(name: AppIconName) {
  return ({ color }: { color: string }) => (
    <AppIcon name={name} size={20} color={color} />
  );
}

const renderWorkspaceIcon = createTabIcon('stethoscope');
const renderNotificationsIcon = createTabIcon('bell');
const renderProfileIcon = createTabIcon('user');

export function DoctorTabs(): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, theme.spacing.sm);

  return (
    <Tab.Navigator
      initialRouteName="DoctorWorkspaceTab"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.borderSubtle,
          borderTopWidth: 1,
          height: 56 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: theme.spacing.xs,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: theme.typography.fontWeight.medium,
        },
      }}
    >
      <Tab.Screen
        name="DoctorWorkspaceTab"
        component={DoctorWorkspaceNavigator}
        options={{
          title: 'Khám bệnh',
          tabBarIcon: renderWorkspaceIcon,
        }}
      />
      <Tab.Screen
        name="DoctorNotificationsTab"
        component={NotificationNavigator}
        options={{
          title: 'Thông báo',
          tabBarIcon: renderNotificationsIcon,
        }}
      />
      <Tab.Screen
        name="DoctorProfileTab"
        component={ProfileNavigator}
        options={{
          title: 'Hồ sơ',
          tabBarIcon: renderProfileIcon,
        }}
      />
    </Tab.Navigator>
  );
}
