import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';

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

const LoginStub = createStubScreen('Login', 'auth-login-screen');
const SignupStub = createStubScreen('Signup', 'auth-signup-screen');
const ForgotPasswordStub = createStubScreen(
  'ForgotPassword',
  'auth-forgot-password-screen',
);
const OtpResetPasswordStub = createStubScreen(
  'OtpResetPassword',
  'auth-otp-reset-password-screen',
);

/**
 * Thin Wave 0 stub. Replaced in Wave 1 / EPIC-02.
 */
export function AuthNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="Login">
      <Stack.Screen
        name="Login"
        component={LoginStub}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="Signup" component={SignupStub} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordStub} />
      <Stack.Screen name="OtpResetPassword" component={OtpResetPasswordStub} />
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
