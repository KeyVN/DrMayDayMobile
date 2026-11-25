import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { LoginScreen } from '../screens/LoginScreen';
import { SignupScreen } from '../screens/SignupScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const ForgotPasswordStub = createStubScreen(
  'ForgotPassword',
  'auth-forgot-password-screen',
);
const OtpResetPasswordStub = createStubScreen(
  'OtpResetPassword',
  'auth-otp-reset-password-screen',
);

export function AuthNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="Login">
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Signup"
        component={SignupScreen}
        options={{ title: 'Đăng ký' }}
      />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordStub}
        options={{ title: 'Quên mật khẩu' }}
      />
      <Stack.Screen
        name="OtpResetPassword"
        component={OtpResetPasswordStub}
        options={{ title: 'Đặt lại mật khẩu' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
});
