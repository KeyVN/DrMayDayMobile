import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { ProfileStackParamList } from '../../../core/navigation/routeTypes';
import { ChangePasswordScreen } from '../../auth/screens/ChangePasswordScreen';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const ProfileHomeStub = createStubScreen('ProfileHome', 'profile-home-screen');
const NotificationSettingsStub = createStubScreen(
  'NotificationSettings',
  'profile-notification-settings-screen',
);

/**
 * Thin Wave 0 stub. Replaced in Wave 2 / EPIC-03.
 */
export function ProfileNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="ProfileHome">
      <Stack.Screen name="ProfileHome" component={ProfileHomeStub} />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsStub}
      />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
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
