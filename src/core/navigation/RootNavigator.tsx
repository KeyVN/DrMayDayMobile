import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootParamList } from './routeTypes';
import { useSessionStore } from '../session/sessionStore';
import { useTheme } from '../theme/ThemeProvider';
import { AuthNavigator } from '../../features/auth/navigation/AuthNavigator';
import { PatientTabs } from './PatientTabs';
import { DoctorRootStack } from './DoctorRootStack';

const RootStack = createNativeStackNavigator<RootParamList>();

/**
 * Enforces strict role isolation (ADR-0003) at the root navigation seam:
 * - Unauthenticated -> AuthStack
 * - Authenticated PATIENT -> PatientTabs
 * - Authenticated DOCTOR -> DoctorRootStack
 */
export function RootNavigator(): React.JSX.Element {
  const token = useSessionStore(state => state.token);
  const role = useSessionStore(state => state.role);
  const isHydrated = useSessionStore(state => state.isHydrated);
  const theme = useTheme();

  if (!isHydrated) {
    return (
      <View style={styles.loadingContainer} testID="root-navigator-loading">
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const isDoctor = Boolean(token) && role === 'DOCTOR';
  const isPatient = Boolean(token) && role === 'PATIENT';

  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      {isDoctor ? (
        <RootStack.Screen name="DoctorRootStack" component={DoctorRootStack} />
      ) : isPatient ? (
        <RootStack.Screen name="PatientTabs" component={PatientTabs} />
      ) : (
        <RootStack.Screen name="AuthStack" component={AuthNavigator} />
      )}
    </RootStack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
