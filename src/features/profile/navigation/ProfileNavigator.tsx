import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { ProfileStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ChangePasswordScreen } from '../../auth/screens/ChangePasswordScreen';
import { NotificationSettingsScreen } from '../screens/NotificationSettingsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

/**
 * Profile stack navigator (Wave 1 / EPIC-03).
 * Wires ProfileScreen, NotificationSettingsScreen, and Wave 0 ChangePasswordScreen stub.
 */
export function ProfileNavigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="ProfileHome"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="ProfileHome"
        component={ProfileScreen}
        options={{ title: 'Hồ sơ cá nhân' }}
      />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{ title: 'Cấu hình thông báo' }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Đổi mật khẩu' }}
      />
    </Stack.Navigator>
  );
}
