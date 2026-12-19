import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import studioColors from '@/constants/colors';
import { StudioProvider } from '@/contexts/StudioContext';
import { AudioEngineProvider } from '@/contexts/AudioEngineContext';
import { LoopzProvider } from '@/contexts/LoopzContext';
import { MidiProvider } from '@/contexts/MidiContext';
import { TransportProvider } from '@/contexts/TransportContext';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: 'Back' }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [fontFallbackReady, setFontFallbackReady] = React.useState(false);

  useEffect(() => {
    if (fontsLoaded || fontError) return undefined;
    const fallbackDelay = Platform.OS === 'web' ? 1400 : 5000;
    const timeout = setTimeout(() => setFontFallbackReady(true), fallbackDelay);
    return () => clearTimeout(timeout);
  }, [fontsLoaded, fontError]);

  const appReady = fontsLoaded || fontError || fontFallbackReady;
  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync();
    }
  }, [appReady]);

  if (!appReady) {
    return <View style={{ flex: 1, backgroundColor: studioColors.dark.background }} />;
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <StudioProvider>
            <AudioEngineProvider>
              <LoopzProvider>
                <MidiProvider>
                  <TransportProvider>
                    <GestureHandlerRootView>
                      <KeyboardProvider>
                        <RootLayoutNav />
                      </KeyboardProvider>
                    </GestureHandlerRootView>
                  </TransportProvider>
                </MidiProvider>
              </LoopzProvider>
            </AudioEngineProvider>
          </StudioProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
