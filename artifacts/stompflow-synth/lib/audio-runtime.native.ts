import {
  AudioContext,
  AudioManager,
  AudioRecorder,
  type AudioNode,
} from 'react-native-audio-api';
import { createPedalboardGraph, type AudioContextLike, type PedalboardSettings } from '@/lib/pedalboard-graph';
import type { AudioCaptureHandler, AudioInputDevice, AudioRuntime } from '@/lib/audio-runtime.types';

export async function createAudioRuntime(settings: PedalboardSettings): Promise<AudioRuntime> {
  const context = new AudioContext({ latencyHint: 'interactive' });
  const graph = createPedalboardGraph(context as unknown as AudioContextLike, settings);
  const recorder = new AudioRecorder({
    androidInputPreset: 'unprocessed',
    iosVoiceProcessing: false,
  });
  let inputActive = false;
  let disposed = false;
  let captureHandler: AudioCaptureHandler | null = null;

  const usePlaybackSession = () => AudioManager.setSystemOptions({
    ios: {
      category: 'playback',
      mode: 'default',
      options: ['mixWithOthers'],
    },
  });
  const useInputSession = () => AudioManager.setSystemOptions({
    ios: {
      category: 'playAndRecord',
      mode: 'measurement',
      options: ['allowBluetoothHFP', 'defaultToSpeaker', 'mixWithOthers'],
    },
  });
  usePlaybackSession();

  const listInputs = async (): Promise<AudioInputDevice[]> => {
    const info = await AudioManager.getDevicesInfo();
    return info.availableInputs.map((device) => ({ id: device.id, label: device.name }));
  };

  const stopInput = async () => {
    graph.setMicrophoneMonitoring(false);
    captureHandler = null;
    recorder.clearOnAudioReady();
    let stopError: string | null = null;
    if (inputActive) {
      const result = await recorder.stop();
      inputActive = false;
      recorder.disconnect();
      if (result.status === 'error') stopError = result.message;
    }
    usePlaybackSession();
    if (stopError) throw new Error(stopError);
  };

  const setCaptureHandler = (handler: AudioCaptureHandler | null) => {
    captureHandler = handler;
    recorder.clearOnAudioReady();
    if (!handler) return;
    const result = recorder.onAudioReady(
      { sampleRate: context.sampleRate, bufferLength: 2048, channelCount: 1 },
      (event) => {
        const frames = Math.min(event.numFrames, event.buffer.getChannelData(0).length);
        if (frames > 0 && captureHandler === handler) {
          handler(event.buffer.getChannelData(0).slice(0, frames), context.sampleRate);
        }
      },
    );
    if (result.status === 'error') throw new Error(`Could not start audio capture: ${result.message}`);
  };

  const startInput = async (deviceId = 'default'): Promise<AudioInputDevice[]> => {
    const permission = await AudioManager.requestRecordingPermissions();
    if (permission !== 'Granted') {
      throw new Error('Microphone permission was denied. Allow it in system settings to use live input.');
    }
    useInputSession();
    try {
      await AudioManager.setAudioSessionActivity(true);
      await AudioManager.setInputDevice(deviceId);
      if (!inputActive) {
        recorder.connect(context, graph.micInput as unknown as AudioNode);
        const result = await recorder.start();
        if (result.status === 'error') {
          recorder.disconnect();
          throw new Error(`Could not start audio input: ${result.message}`);
        }
        inputActive = true;
      }
    } catch (error) {
      usePlaybackSession();
      throw error;
    }
    graph.setMicrophoneMonitoring(false);
    await context.resume();
    return listInputs();
  };

  return {
    context: context as unknown as AudioContextLike,
    synthInput: graph.synthInput,
    acidInput: graph.acidInput,
    kickInput: graph.kickInput,
    snareInput: graph.snareInput,
    hatInput: graph.hatInput,
    loopInput: graph.loopInput,
    configure(nextSettings: PedalboardSettings) {
      graph.configure(nextSettings);
    },
    setMicrophoneMonitoring(enabled: boolean) {
      graph.setMicrophoneMonitoring(enabled);
    },
    setCaptureHandler,
    listInputs,
    startInput,
    async stopInput() {
      await stopInput();
    },
    async selectInput(deviceId: string) {
      await AudioManager.setInputDevice(deviceId);
      return listInputs();
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      await stopInput();
      graph.dispose();
      await context.close();
      await AudioManager.setAudioSessionActivity(false);
    },
  };
}
