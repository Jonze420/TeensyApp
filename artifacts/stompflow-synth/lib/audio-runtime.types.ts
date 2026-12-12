import type { AudioContextLike, GainNodeLike, PedalboardSettings } from '@/lib/pedalboard-graph';

export type AudioInputDevice = {
  id: string;
  label: string;
};

export type AudioRuntime = {
  context: AudioContextLike;
  synthInput: GainNodeLike;
  configure(settings: PedalboardSettings): void;
  setMicrophoneMonitoring(enabled: boolean): void;
  listInputs(): Promise<AudioInputDevice[]>;
  startInput(deviceId?: string): Promise<AudioInputDevice[]>;
  stopInput(): Promise<void>;
  selectInput(deviceId: string): Promise<AudioInputDevice[]>;
  dispose(): Promise<void>;
};
