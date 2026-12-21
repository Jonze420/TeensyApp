import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useStudio } from '@/contexts/StudioContext';
import {
  configurePedalboard,
  getAudioEngineSnapshot,
  refreshAudioInputs,
  selectAudioInput,
  setInputMonitoring,
  startLiveInput,
  stopLiveInput,
  subscribeToAudioEngine,
  type AudioEngineSnapshot,
} from '@/lib/synth-audio';

type AudioEngineContextValue = AudioEngineSnapshot & {
  enableInput: () => Promise<void>;
  disableInput: () => Promise<void>;
  refreshInputs: () => Promise<void>;
  chooseInput: (deviceId: string) => Promise<void>;
  setMonitoring: (enabled: boolean) => void;
};

const AudioEngineContext = createContext<AudioEngineContextValue | null>(null);

export function AudioEngineProvider({ children }: { children: React.ReactNode }) {
  const { state } = useStudio();
  const [audioState, setAudioState] = useState(getAudioEngineSnapshot);

  useEffect(() => subscribeToAudioEngine(setAudioState), []);

  useEffect(() => {
    configurePedalboard({
      fx: state.fx,
      busMode: state.busMode,
      trimGain: state.trimGain,
      masterVolume: state.masterVolume,
      mixer: state.mixer,
    });
    if (state.busMode === 'SYNTH_ONLY') setInputMonitoring(false);
  }, [state.fx, state.busMode, state.trimGain, state.masterVolume, state.mixer]);

  const enableInput = useCallback(async () => {
    try { await startLiveInput(); } catch { /* The shared status reports the failure to the user. */ }
  }, []);
  const disableInput = useCallback(async () => {
    try { await stopLiveInput(); } catch { /* The shared status reports the failure to the user. */ }
  }, []);
  const refreshInputs = useCallback(async () => {
    try { await refreshAudioInputs(); } catch { /* The shared status reports the failure to the user. */ }
  }, []);
  const chooseInput = useCallback(async (deviceId: string) => {
    try { await selectAudioInput(deviceId); } catch { /* The shared status reports the failure to the user. */ }
  }, []);
  const setMonitoring = useCallback((enabled: boolean) => setInputMonitoring(enabled), []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') void stopLiveInput().catch(() => undefined);
    });
    const stopWhenHidden = () => {
      if (document.visibilityState === 'hidden') void stopLiveInput().catch(() => undefined);
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', stopWhenHidden);
    }
    return () => {
      subscription.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', stopWhenHidden);
      }
    };
  }, []);

  const value = useMemo(() => ({
    ...audioState,
    enableInput,
    disableInput,
    refreshInputs,
    chooseInput,
    setMonitoring,
  }), [audioState, enableInput, disableInput, refreshInputs, chooseInput, setMonitoring]);

  return <AudioEngineContext.Provider value={value}>{children}</AudioEngineContext.Provider>;
}

export function useAudioEngine() {
  const context = useContext(AudioEngineContext);
  if (!context) throw new Error('useAudioEngine must be used inside AudioEngineProvider.');
  return context;
}
