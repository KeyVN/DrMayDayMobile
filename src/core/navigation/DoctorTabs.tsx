import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DoctorTabsParamList } from './routeTypes';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon, type AppIconName } from '../ui/AppIcon';
import { useKeyboardHeight } from '../ui/useKeyboardAvoidance';
import { DoctorQuickActionsSheet } from '../../features/doctor/components/DoctorQuickActionsSheet';
import { DoctorWorkspaceNavigator } from '../../features/doctor/navigation/DoctorWorkspaceNavigator';
import { NotificationNavigator } from '../../features/notifications/navigation/NotificationNavigator';
import { ProfileNavigator } from '../../features/profile/navigation/ProfileNavigator';

const Tab = createBottomTabNavigator<DoctorTabsParamList>();

const PATIENT_FOCUSED_ROUTES = new Set([
  'DoctorPatientsList',
  'DoctorPatientCreate',
]);

function getActiveWorkspaceRouteName(
  state: BottomTabBarProps['state'],
): string {
  const activeTab = state.routes[state.index];
  if (!activeTab) {
    return 'DoctorHome';
  }
  if (activeTab.name !== 'DoctorWorkspaceTab') {
    return activeTab.name;
  }
  const nestedState = activeTab.state;
  if (!nestedState || typeof nestedState.index !== 'number') {
    return 'DoctorHome';
  }
  return nestedState.routes[nestedState.index]?.name ?? 'DoctorHome';
}

interface DoctorV3TabBarProps extends BottomTabBarProps {
  onOpenQuickActions: () => void;
  onRegisterNavigation: (navigation: BottomTabBarProps['navigation']) => void;
}

interface TabBarItemConfig {
  key: 'home' | 'patients' | 'schedule';
  label: string;
  icon: AppIconName;
  testID: string;
  active: boolean;
  onPress: () => void;
}

function DoctorV3TabBar({
  state,
  navigation,
  onOpenQuickActions,
  onRegisterNavigation,
}: DoctorV3TabBarProps): React.JSX.Element | null {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const bottomInset = Math.max(insets.bottom, theme.spacing.sm);

  useEffect(() => {
    onRegisterNavigation(navigation);
  }, [navigation, onRegisterNavigation]);

  if (Platform.OS === 'android' && keyboardHeight > 0) {
    return null;
  }

  const activeTabName = state.routes[state.index]?.name ?? 'DoctorWorkspaceTab';
  const activeWorkspaceRoute = getActiveWorkspaceRouteName(state);

  const isWorkspaceTab = activeTabName === 'DoctorWorkspaceTab';
  const isPatientsActive =
    isWorkspaceTab && PATIENT_FOCUSED_ROUTES.has(activeWorkspaceRoute);
  const isScheduleActive =
    isWorkspaceTab && activeWorkspaceRoute === 'DoctorSchedule';
  const isHomeActive = isWorkspaceTab && !isPatientsActive && !isScheduleActive;

  const items: TabBarItemConfig[] = [
    {
      key: 'home',
      label: 'Trang chủ',
      icon: 'home',
      testID: 'doctor-tab-home',
      active: isHomeActive,
      onPress: () =>
        navigation.navigate('DoctorWorkspaceTab', { screen: 'DoctorHome' }),
    },
    {
      key: 'patients',
      label: 'Bệnh nhân',
      icon: 'users',
      testID: 'doctor-tab-patients',
      active: isPatientsActive,
      onPress: () =>
        navigation.navigate('DoctorWorkspaceTab', {
          screen: 'DoctorPatientsList',
        }),
    },
    {
      key: 'schedule',
      label: 'Lịch khám',
      icon: 'calendar',
      testID: 'doctor-tab-schedule',
      active: isScheduleActive,
      onPress: () =>
        navigation.navigate('DoctorWorkspaceTab', { screen: 'DoctorSchedule' }),
    },
  ];

  return (
    <View
      testID="doctor-v3-tabbar"
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.colors.background,
          borderTopColor: theme.colors.border,
          paddingBottom: bottomInset,
          paddingTop: theme.spacing.xs,
          minHeight: 62 + bottomInset,
        },
      ]}
    >
      {items.map(item => {
        const tintColor = item.active
          ? theme.colors.primary
          : theme.colors.textMuted;
        return (
          <Pressable
            key={item.key}
            testID={item.testID}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.active }}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.tabItem,
              {
                minHeight: theme.touchTarget.min,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppIcon name={item.icon} size={20} color={tintColor} />
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                {
                  color: tintColor,
                  fontFamily: item.active
                    ? theme.typography.fontFamily.bold
                    : theme.typography.fontFamily.semibold,
                  fontWeight: item.active
                    ? theme.typography.fontWeight.bold
                    : theme.typography.fontWeight.semibold,
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}

      <Pressable
        testID="doctor-tab-quick-actions"
        accessibilityRole="button"
        accessibilityLabel="Tác vụ nhanh"
        onPress={onOpenQuickActions}
        style={({ pressed }) => [
          styles.tabItem,
          {
            minHeight: theme.touchTarget.min,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View
          style={[
            styles.plusBadge,
            {
              backgroundColor: theme.colors.primarySoft,
              borderColor: theme.colors.primaryBorder,
              borderRadius: theme.radii.pill,
            },
          ]}
        >
          <AppIcon name="plus" size={16} color={theme.colors.primary} />
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.tabLabel,
            {
              color: theme.colors.primary,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          Thêm
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * Doctor Bottom Tab Navigator (Warm Paper & Ink V3).
 * Exposes primary V3 tabs (`Trang chủ`, `Bệnh nhân`, `Lịch khám` + `+` Quick Sheet)
 * while keeping `DoctorNotificationsTab` and `DoctorProfileTab` mounted for
 * bell/avatar/Quick Sheet navigation and notification deep-links.
 */
export function DoctorTabs(): React.JSX.Element {
  const [quickSheetVisible, setQuickSheetVisible] = useState(false);
  const tabNavigationRef = useRef<BottomTabBarProps['navigation'] | null>(null);

  const handleRegisterNavigation = useCallback(
    (nav: BottomTabBarProps['navigation']) => {
      tabNavigationRef.current = nav;
    },
    [],
  );

  const handleOpenQuickActions = useCallback(() => {
    setQuickSheetVisible(true);
  }, []);

  const renderTabBar = useCallback(
    (props: BottomTabBarProps) => (
      <DoctorV3TabBar
        {...props}
        onOpenQuickActions={handleOpenQuickActions}
        onRegisterNavigation={handleRegisterNavigation}
      />
    ),
    [handleOpenQuickActions, handleRegisterNavigation],
  );

  return (
    <>
      <Tab.Navigator
        initialRouteName="DoctorWorkspaceTab"
        tabBar={renderTabBar}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tab.Screen
          name="DoctorWorkspaceTab"
          component={DoctorWorkspaceNavigator}
          options={{ title: 'Trang chủ' }}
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

      <DoctorQuickActionsSheet
        visible={quickSheetVisible}
        onClose={() => setQuickSheetVisible(false)}
        onOpenPatients={() =>
          tabNavigationRef.current?.navigate('DoctorWorkspaceTab', {
            screen: 'DoctorPatientsList',
          })
        }
        onOpenPendingQueue={() =>
          tabNavigationRef.current?.navigate('DoctorWorkspaceTab', {
            screen: 'DoctorPendingQueue',
          })
        }
        onOpenSchedule={() =>
          tabNavigationRef.current?.navigate('DoctorWorkspaceTab', {
            screen: 'DoctorSchedule',
          })
        }
        onOpenNotifications={() =>
          tabNavigationRef.current?.navigate('DoctorNotificationsTab', {
            screen: 'NotificationList',
          })
        }
        onOpenProfile={() =>
          tabNavigationRef.current?.navigate('DoctorProfileTab', {
            screen: 'ProfileHome',
          })
        }
        onOpenHisSyncError={() =>
          tabNavigationRef.current?.navigate('DoctorWorkspaceTab', {
            screen: 'DoctorSchedule',
            params: { showHisError: true },
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  plusBadge: {
    width: 28,
    height: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
