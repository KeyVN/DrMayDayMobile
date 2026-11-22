import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NotificationStackParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<NotificationStackParamList>();

function NotificationListStub(): React.JSX.Element {
  return (
    <View style={styles.container} testID="notification-list-screen">
      <Text style={styles.title}>NotificationList</Text>
    </View>
  );
}

/**
 * Thin Wave 0 stub. Replaced in Wave 4 / EPIC-12.
 */
export function NotificationNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="NotificationList">
      <Stack.Screen name="NotificationList" component={NotificationListStub} />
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
