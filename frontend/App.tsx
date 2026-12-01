import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { TamaguiProvider } from 'tamagui';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AuthProvider } from './src/contexts/AuthContext';
import { DarkModeProvider, useDarkMode } from './src/contexts/DarkModeContext';
import { queryClient, persister } from './src/api/cache/queryClient';
import { store } from './src/store';
import { tamaguiConfig } from './tamagui.config';
import { useWebMouseDrag } from './src/utils/useWebMouseDrag';

export default function App() {
  useWebMouseDrag();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Kết hợp Redux Toolkit (Client State) + TanStack Query (Server State) */}
        <Provider store={store}>
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{ persister }}
          >
            <DarkModeProvider>
              <AppContent />
            </DarkModeProvider>
          </PersistQueryClientProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppContent() {
  const { isDarkMode } = useDarkMode();

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme={isDarkMode ? 'dark' : 'light'}>
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
    </TamaguiProvider>
  );
}
