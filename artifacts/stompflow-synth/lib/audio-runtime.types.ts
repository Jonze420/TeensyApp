import type { AudioContextLike, GainNodeLike, PedalboardSettings } from '@/lib/pedalboard-graph';

export type AudioInputDevice = {
  id: string;
  label: string;
};

export type AudioCaptureHandler = (samples: Float32Array, sampleRate: number) => void;

export type AudioRuntime = {
  context: AudioContextLike;
  synthInput: GainNodeLike;
  acidInput: GainNodeLike;
  kickInput: GainNodeLike;
  snareInput: GainNodeLike;
  hatInput: GainNodeLike;
  loopInput: GainNodeLike;
  configure(settings: PedalboardSettings): void;
  setMicrophoneMonitoring(enabled: boolean): void;
  setCaptureHandler(handler: AudioCaptureHandler | null): void;
  listInputs(): Promise<AudioInputDevice[]>;
  startInput(deviceId?: string): Promise<AudioInputDevice[]>;
  stopInput(): Promise<void>;
  selectInput(deviceId: string): Promise<AudioInputDevice[]>;
  dispose(): Promise<void>;
};
