import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { OtpResetPasswordScreen } from '../screens/OtpResetPasswordScreen';
import { SignupScreen } from '../screens/SignupScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { RedAlertScreeningScreen } from '../../triage/screens/RedAlertScreeningScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export interface AuthNavigatorProps {
  initialRouteName?: keyof AuthStackParamList;
}

export function AuthNavigator({
  initialRouteName = 'Welcome',
}: AuthNavigatorProps = {}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Signup"
        component={SignupScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
        options={{ title: 'Quên mật khẩu' }}
      />
      <Stack.Screen
        name="OtpResetPassword"
        component={OtpResetPasswordScreen}
        options={{ title: 'Đặt lại mật khẩu' }}
      />
      <Stack.Screen
        name="RedAlertScreening"
        component={RedAlertScreeningScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
