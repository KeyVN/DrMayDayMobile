/**
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/core/theme/ThemeProvider';
import { QueryPersistProvider } from './src/core/storage/QueryPersistProvider';
import { navigationRef } from './src/core/navigation/navigationRef';
import { RootNavigator } from './src/core/navigation/RootNavigator';
import { useSessionStore } from './src/core/session/sessionStore';
import { ForegroundNotificationBanner } from './src/features/notifications/components/ForegroundNotificationBanner';
import { usePushNotificationListener } from './src/features/notifications/hooks/usePushNotificationListener';

function App(): React.JSX.Element {
  const { foregroundMessage, dismissForegroundMessage } =
    usePushNotificationListener();

  useEffect(() => {
    Promise.resolve(useSessionStore.getState().hydrateSession()).catch(
      () => undefined,
    );
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryPersistProvider>
          <StatusBar barStyle="dark-content" />
          <NavigationContainer ref={navigationRef}>
            <RootNavigator />
          </NavigationContainer>
          <ForegroundNotificationBanner
            message={foregroundMessage}
            onDismiss={dismissForegroundMessage}
          />
        </QueryPersistProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
