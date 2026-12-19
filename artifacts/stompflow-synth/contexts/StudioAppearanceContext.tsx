import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { isStudioTheme, type StudioTheme } from '@/constants/colors';

export type StudioOrientationPreference = 'auto' | 'portrait' | 'landscape';

type StudioAppearanceValue = {
  theme: StudioTheme;
  setTheme: (theme: StudioTheme) => void;
  orientation: StudioOrientationPreference;
  setOrientation: (orientation: StudioOrientationPreference) => Promise<void>;
  orientationError: string | null;
  storageError: string | null;
};

const STORAGE_KEY = 'stompflow-appearance-v1';
const StudioAppearanceContext = createContext<StudioAppearanceValue | null>(null);

function isOrientationPreference(value: unknown): value is StudioOrientationPreference {
  return value === 'auto' || value === 'portrait' || value === 'landscape';
}

async function applyOrientation(orientation: StudioOrientationPreference) {
  if (Platform.OS === 'web') return;
  const ScreenOrientation = await import('expo-screen-orientation');
  if (orientation === 'auto') {
    await ScreenOrientation.unlockAsync();
    return;
  }
  await ScreenOrientation.lockAsync(
    orientation === 'portrait'
      ? ScreenOrientation.OrientationLock.PORTRAIT_UP
      : ScreenOrientation.OrientationLock.LANDSCAPE,
  );
}

export function StudioAppearanceProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<StudioTheme>('neon_noir');
  const [orientation, setOrientationState] = useState<StudioOrientationPreference>('auto');
  const [isHydrated, setIsHydrated] = useState(false);
  const [orientationError, setOrientationError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const themeChangedByUser = useRef(false);
  const orientationChangedByUser = useRef(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!active || !stored) return;
        const parsed: unknown = JSON.parse(stored);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return;
        const preferences = parsed as { theme?: unknown; orientation?: unknown };
        if (!themeChangedByUser.current && isStudioTheme(preferences.theme)) {
          setThemeState(preferences.theme);
        }
        if (!orientationChangedByUser.current && isOrientationPreference(preferences.orientation)) {
          setOrientationState(preferences.orientation);
        }
      })
      .catch(() => {
        if (active) setStorageError('Saved display preferences could not be read. Current choices still work.');
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, orientation }))
      .then(() => setStorageError(null))
      .catch(() => setStorageError('Display preferences could not be saved on this device.'));
  }, [isHydrated, theme, orientation]);

  useEffect(() => {
    if (!isHydrated) return;
    let active = true;
    void applyOrientation(orientation)
      .then(() => { if (active) setOrientationError(null); })
      .catch(() => {
        if (active) setOrientationError('This device could not apply that orientation. Use Auto or rotate the device.');
      });
    return () => { active = false; };
  }, [isHydrated, orientation]);

  const setTheme = useCallback((nextTheme: StudioTheme) => {
    themeChangedByUser.current = true;
    setThemeState(nextTheme);
  }, []);

  const setOrientation = useCallback(async (nextOrientation: StudioOrientationPreference) => {
    orientationChangedByUser.current = true;
    try {
      await applyOrientation(nextOrientation);
      setOrientationState(nextOrientation);
      setOrientationError(null);
    } catch {
      setOrientationError('This device could not apply that orientation. Use Auto or rotate the device.');
    }
  }, []);

  const value = useMemo(() => ({
    theme,
    setTheme,
    orientation,
    setOrientation,
    orientationError,
    storageError,
  }), [theme, setTheme, orientation, setOrientation, orientationError, storageError]);

  return <StudioAppearanceContext.Provider value={value}>{children}</StudioAppearanceContext.Provider>;
}

export function useStudioAppearance() {
  const context = useContext(StudioAppearanceContext);
  if (!context) throw new Error('useStudioAppearance must be used inside StudioAppearanceProvider.');
  return context;
}
