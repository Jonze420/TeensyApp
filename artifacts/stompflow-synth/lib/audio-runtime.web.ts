import { createPedalboardGraph, type AudioContextLike, type PedalboardSettings } from '@/lib/pedalboard-graph';
import type { AudioInputDevice, AudioRuntime } from '@/lib/audio-runtime.types';

type AudioContextRoot = typeof globalThis & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

export async function createAudioRuntime(settings: PedalboardSettings): Promise<AudioRuntime> {
  const root = globalThis as AudioContextRoot;
  const Constructor = root.AudioContext ?? root.webkitAudioContext;
  if (!Constructor) {
    throw new Error('This browser does not support the Web Audio API needed for real-time effects.');
  }

  const context = new Constructor({ latencyHint: 'interactive' });
  const graph = createPedalboardGraph(context as unknown as AudioContextLike, settings);
  let stream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let selectedInputId = 'default';
  let disposed = false;

  const listInputs = async (): Promise<AudioInputDevice[]> => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      throw new Error('This browser cannot list microphone and audio-interface inputs.');
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === 'audioinput')
      .map((device, index) => ({
        id: device.deviceId || 'default',
        label: device.label || `Audio input ${index + 1}`,
      }));
  };

  const stopInput = async () => {
    graph.setMicrophoneMonitoring(false);
    try { source?.disconnect(); } catch { /* Already disconnected. */ }
    source = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  };

  const startInput = async (deviceId = selectedInputId): Promise<AudioInputDevice[]> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not support secure microphone capture.');
    }
    const constraints: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    };
    if (deviceId !== 'default') constraints.deviceId = { exact: deviceId };
    const nextStream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
    await stopInput();
    stream = nextStream;
    selectedInputId = deviceId;
    source = context.createMediaStreamSource(nextStream);
    source.connect(graph.micInput as unknown as AudioNode);
    graph.setMicrophoneMonitoring(false);
    await context.resume();
    return listInputs();
  };

  return {
    context: context as unknown as AudioContextLike,
    synthInput: graph.synthInput,
    configure(nextSettings) {
      graph.configure(nextSettings);
    },
    setMicrophoneMonitoring(enabled) {
      graph.setMicrophoneMonitoring(enabled);
    },
    listInputs,
    startInput,
    stopInput,
    async selectInput(deviceId) {
      selectedInputId = deviceId;
      if (stream) return startInput(deviceId);
      return listInputs();
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      await stopInput();
      graph.dispose();
      await context.close();
    },
  };
}
