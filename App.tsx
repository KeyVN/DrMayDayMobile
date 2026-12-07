/**
 * @format
 */

import React, { useEffect } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/core/theme/ThemeProvider';
import { QueryPersistProvider } from './src/core/storage/QueryPersistProvider';
import { navigationRef } from './src/core/navigation/navigationRef';
import { RootNavigator } from './src/core/navigation/RootNavigator';
import { useSessionStore } from './src/core/session/sessionStore';
import { usePushNotificationListener } from './src/features/notifications/hooks/usePushNotificationListener';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  usePushNotificationListener();

  useEffect(() => {
    void useSessionStore.getState().hydrateSession();
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryPersistProvider>
          <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
          <NavigationContainer ref={navigationRef}>
            <RootNavigator />
          </NavigationContainer>
        </QueryPersistProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
