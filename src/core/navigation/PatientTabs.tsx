import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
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

export const HIDDEN_TAB_BAR_RECORD_ROUTES: ReadonlySet<string> = new Set([
  'RedAlertScreening',
  'ClassifyStart',
  'PhotoComparisonScreening',
  'AllergyTriggerScreening',
  'RiskWarningScreening',
  'AcuteGuidance',
  'ChronicSubgroupGuidance',
  'ChronicUas7Day1',
  'CreateMedicalRecord',
  'PreVisitReport',
]);

export function shouldHidePatientTabBar(routeName?: string): boolean {
  return routeName ? HIDDEN_TAB_BAR_RECORD_ROUTES.has(routeName) : false;
}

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

const hiddenTabBarStyles = StyleSheet.create({
  hidden: {
    display: 'none',
  },
});

export function PatientTabs(): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, theme.spacing.sm);

  const baseTabBarStyle = {
    backgroundColor: theme.colors.background,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    height: 60 + bottomInset,
    paddingBottom: bottomInset,
    paddingTop: theme.spacing.xs,
  };

  return (
    <Tab.Navigator
      initialRouteName="HomeRecords"
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: baseTabBarStyle,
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
        options={({ route }) => {
          const focusedRouteName = getFocusedRouteNameFromRoute(route);
          const hideTabBar = shouldHidePatientTabBar(focusedRouteName);
          return {
            title: 'Bệnh án',
            tabBarIcon: renderHomeRecordsIcon,
            tabBarStyle: hideTabBar
              ? hiddenTabBarStyles.hidden
              : baseTabBarStyle,
          };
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
