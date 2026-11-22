import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/**
 * Thin Wave 0 stub for ChangePasswordScreen.
 * Replaced in Wave 1 / EPIC-02.
 */
export function ChangePasswordScreen(): React.JSX.Element {
  return (
    <View style={styles.container} testID="change-password-screen">
      <Text style={styles.title}>ChangePassword</Text>
    </View>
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
