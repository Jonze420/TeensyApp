import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MasterTransportBar } from '@/components/StudioUI';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StudioProvider } from '@/contexts/StudioContext';
import { StudioAppearanceProvider } from '@/contexts/StudioAppearanceContext';
import { AudioEngineProvider } from '@/contexts/AudioEngineContext';
import { LoopzProvider } from '@/contexts/LoopzContext';
import { MidiProvider } from '@/contexts/MidiContext';
import { TransportProvider } from '@/contexts/TransportContext';
import colors from '@/constants/colors';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();
const studioFonts = {
  Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
};

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: 'Back' }}>
      <Stack.Screen
        name="(tabs)"
        options={{
          headerShown: true,
          header: () => <MasterTransportBar />,
        }}
      />
    </Stack>
  );
}

function LoadingScreen() {
  const rotation = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const animation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.loadingScreen}>
      <Animated.Image
        accessibilityElementsHidden
        importantForAccessibility="no"
        resizeMode="contain"
        source={require('../assets/images/icon.png')}
        style={[styles.loadingLogo, { transform: [{ rotate }] }]}
      />
      <Text
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        style={styles.loadingLabel}
      >
        Loading StompFlow Synth
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(studioFonts);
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
    return <LoadingScreen />;
  }

  return (
    <SafeAreaProvider>
      <StudioAppearanceProvider>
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
      </StudioAppearanceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    backgroundColor: colors.dark.background,
  },
  loadingLogo: { width: 144, height: 144 },
  loadingLabel: {
    color: colors.dark.secondary,
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});
