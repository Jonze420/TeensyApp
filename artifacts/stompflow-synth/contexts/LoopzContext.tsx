import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useAudioEngine } from '@/contexts/AudioEngineContext';
import type { LoopzLayerMetadata, LoopzPortableLayer } from '@/constants/studio';
import { useStudio } from '@/contexts/StudioContext';
import {
  beginLoopCapture,
  endLoopCapture,
  playMetronomeTick,
  startLoopPlayback,
  stopLoopPlayback,
  type LoopPlaybackLayer,
} from '@/lib/synth-audio';
import {
  decodeBase64Bytes,
  decodeMonoPcmWav,
  encodeBytesBase64,
  encodeMonoPcmWav,
  LOOPZ_MAX_LAYERS,
  LOOPZ_SAMPLE_RATE,
  loopDurationSeconds,
  resampleMono,
  validatePortableLayers,
} from '@/lib/loopz-project';
import { deleteLoopAudio, readLoopAudio, writeLoopAudio } from '@/lib/loopz-storage';

const STORAGE_KEY = 'stompflow.loopz.layers.v1';

export type LoopzPhase = 'standby' | 'recording' | 'overdubbing' | 'playing';
export type LoopzLayer = LoopzLayerMetadata & { samples: Float32Array };

export type LoopzContextValue = {
  layers: LoopzLayer[];
  phase: LoopzPhase;
  playingLayerId: string | null;
  progress: number;
  isHydrated: boolean;
  isBusy: boolean;
  error: string | null;
  durationSeconds: number;
  recordLayer: () => Promise<void>;
  play: () => Promise<void>;
  playLayer: (id: string) => Promise<void>;
  stop: () => Promise<void>;
  emergencyStop: () => Promise<void>;
  clearLayer: (id: string) => Promise<void>;
  duplicateLayer: (id: string) => Promise<string | null>;
  updateLayer: (id: string, patch: Partial<LoopzLayerMetadata>) => void;
  exportPortableLayers: () => Promise<LoopzPortableLayer[]>;
  replacePortableLayers: (value: unknown) => Promise<void>;
};

const LoopzContext = createContext<LoopzContextValue | null>(null);

function layerMetadata(layer: LoopzLayer | LoopzPortableLayer): LoopzLayerMetadata {
  const { samples: _samples, audioBase64: _audioBase64, ...metadata } = layer as LoopzLayer & LoopzPortableLayer;
  return metadata;
}

function validLocalMetadata(value: unknown): value is LoopzLayerMetadata {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<LoopzLayerMetadata>;
  return typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && Number.isFinite(candidate.durationMs)
    && Number.isFinite(candidate.sampleRate)
    && Number.isFinite(candidate.offsetPct)
    && Number.isFinite(candidate.volumePct)
    && typeof candidate.muted === 'boolean'
    && Number.isFinite(candidate.filterHz)
    && Number.isFinite(candidate.distortionPct)
    && (typeof candidate.fadeInPct === 'undefined' || Number.isFinite(candidate.fadeInPct))
    && Number.isFinite(candidate.fadePct)
    && Number.isFinite(candidate.createdAt);
}

function createLayerId() {
  return `layer-${Date.now().toString(36)}-${Math.floor(Math.random() * 0x100000).toString(36)}`;
}

export function LoopzProvider({ children }: { children: React.ReactNode }) {
  const { state: studio, isHydrated: studioHydrated } = useStudio();
  const audio = useAudioEngine();
  const [layers, setLayers] = useState<LoopzLayer[]>([]);
  const [phase, setPhase] = useState<LoopzPhase>('standby');
  const [playingLayerId, setPlayingLayerId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const layersRef = useRef(layers);
  const phaseRef = useRef(phase);
  const playingLayerIdRef = useRef<string | null>(null);
  const captureChunksRef = useRef<Float32Array[]>([]);
  const captureRateRef = useRef(0);
  const keepInputRef = useRef(false);
  const captureStartPendingRef = useRef(false);
  const recordingOffsetPctRef = useRef(0);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingStartRef = useRef(0);
  const playStartRef = useRef(0);
  const generationRef = useRef(0);
  const duplicateBusyRef = useRef(false);
  const durationSeconds = loopDurationSeconds(studio.loopzSync ? studio.bpm : studio.loopzBpm, studio.loopzBars);
  const playbackSettingsRef = useRef({
    durationSeconds,
    levelPct: studio.loopzLevel,
    bpm: studio.loopzSync ? studio.bpm : studio.loopzBpm,
    clickEnabled: studio.loopzClickEnabled,
  });

  useEffect(() => { layersRef.current = layers; }, [layers]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  const persistMetadata = useCallback(async (nextLayers: LoopzLayer[]) => {
    const metadata = nextLayers.map(layerMetadata);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(metadata));
  }, []);

  useEffect(() => {
    if (!studioHydrated || isHydrated) return;
    let active = true;
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('Saved LOOPZ layer metadata is invalid.');
        const restored: LoopzLayer[] = [];
        for (const candidate of parsed) {
          if (!validLocalMetadata(candidate)) continue;
          const bytes = await readLoopAudio(candidate.id);
          if (!bytes) continue;
          const decoded = decodeMonoPcmWav(bytes);
          restored.push({ ...candidate, fadeInPct: Number.isFinite(candidate.fadeInPct) ? candidate.fadeInPct : 0, sampleRate: decoded.sampleRate, samples: decoded.samples });
        }
        if (active) setLayers(restored.slice(0, LOOPZ_MAX_LAYERS));
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not restore LOOPZ layers.');
      } finally {
        if (active) setIsHydrated(true);
      }
    })();
    return () => { active = false; };
  }, [studioHydrated, isHydrated]);

  const playbackLayers = useCallback((source: LoopzLayer[]): LoopPlaybackLayer[] => source.map((layer) => ({
    samples: layer.samples,
    sampleRate: layer.sampleRate,
    offsetPct: layer.offsetPct,
    volumePct: layer.volumePct,
    muted: layer.muted,
    filterHz: layer.filterHz,
    distortionPct: layer.distortionPct,
    fadeInPct: layer.fadeInPct,
    fadePct: layer.fadePct,
  })), []);
  const activePlaybackLayers = useCallback((source: LoopzLayer[]) => {
    const activeId = playingLayerIdRef.current;
    return playbackLayers(activeId ? source.filter((layer) => layer.id === activeId) : source);
  }, [playbackLayers]);

  const startClock = useCallback((startAt: number, duration: number, offset = 0, wraps = false, clickEnabled = false, bpm = 90) => {
    if (clockTimerRef.current) clearInterval(clockTimerRef.current);
    let previousBeat = -1;
    const updateProgress = () => {
      const elapsed = Math.max(0, (Date.now() - startAt) / 1000);
      const raw = offset + elapsed / duration;
      setProgress(wraps ? raw % 1 : Math.min(1, raw));
      const beatsPerLoop = Math.max(1, Math.round(duration * bpm / 60));
      const beat = Math.floor(raw * beatsPerLoop);
      if (clickEnabled && beat !== previousBeat && beat >= 0 && (wraps || beat < beatsPerLoop)) {
        previousBeat = beat;
        void playMetronomeTick(beat % 4 === 0).catch(() => undefined);
      }
    };
    updateProgress();
    clockTimerRef.current = setInterval(updateProgress, 40);
  }, []);

  const play = useCallback(async () => {
    if (layersRef.current.length === 0) {
      setError('Record a loop layer before playback.');
      return;
    }
    try {
      setError(null);
      playingLayerIdRef.current = null;
      setPlayingLayerId(null);
      const duration = loopDurationSeconds(studio.loopzSync ? studio.bpm : studio.loopzBpm, studio.loopzBars);
      await startLoopPlayback(playbackLayers(layersRef.current), duration, studio.loopzLevel);
      playStartRef.current = Date.now();
      phaseRef.current = 'playing';
      setPhase('playing');
      startClock(playStartRef.current, duration, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
    } catch (cause) {
      stopLoopPlayback();
      playingLayerIdRef.current = null;
      setPlayingLayerId(null);
      phaseRef.current = 'standby';
      setPhase('standby');
      setProgress(0);
      if (clockTimerRef.current) clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
      setError(cause instanceof Error ? cause.message : 'Could not start LOOPZ playback.');
    }
  }, [playbackLayers, startClock, studio.bpm, studio.loopzBars, studio.loopzLevel, studio.loopzSync, studio.loopzBpm]);

  const playLayer = useCallback(async (id: string) => {
    const layer = layersRef.current.find((item) => item.id === id);
    if (!layer) {
      setError('That LOOPZ layer is no longer available.');
      return;
    }
    if (phaseRef.current === 'recording' || phaseRef.current === 'overdubbing') return;
    try {
      setError(null);
      await startLoopPlayback(playbackLayers([layer]), durationSeconds, studio.loopzLevel);
      playingLayerIdRef.current = id;
      setPlayingLayerId(id);
      playStartRef.current = Date.now();
      phaseRef.current = 'playing';
      setPhase('playing');
      startClock(playStartRef.current, durationSeconds, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
    } catch (cause) {
      stopLoopPlayback();
      playingLayerIdRef.current = null;
      setPlayingLayerId(null);
      phaseRef.current = 'standby';
      setPhase('standby');
      setProgress(0);
      if (clockTimerRef.current) clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
      setError(cause instanceof Error ? cause.message : `Could not preview “${layer.name}”.`);
    }
  }, [durationSeconds, playbackLayers, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  const abortCapture = useCallback(async (message?: string) => {
    generationRef.current += 1;
    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    recordingTimerRef.current = null;
    captureChunksRef.current = [];
    captureRateRef.current = 0;
    if (captureStartPendingRef.current || phaseRef.current === 'recording' || phaseRef.current === 'overdubbing') {
      captureStartPendingRef.current = false;
      try { await endLoopCapture(keepInputRef.current); } catch { /* The input may already have stopped. */ }
    }
    phaseRef.current = 'standby';
    setPhase('standby');
    playingLayerIdRef.current = null;
    setPlayingLayerId(null);
    setProgress(0);
    stopLoopPlayback();
    if (clockTimerRef.current) clearInterval(clockTimerRef.current);
    clockTimerRef.current = null;
    if (message) setError(message);
  }, []);

  const stop = useCallback(async () => {
    await abortCapture();
    stopLoopPlayback();
  }, [abortCapture]);

  const emergencyStop = useCallback(async () => {
    await stop();
    setError('LOOPZ stopped.');
  }, [stop]);

  const finishCapture = useCallback(async (
    attempt: number,
    duration: number,
    offsetPct: number,
    keepInput: boolean,
  ) => {
    if (attempt !== generationRef.current) return;
    const chunks = captureChunksRef.current;
    const sourceRate = captureRateRef.current;
    captureChunksRef.current = [];
    captureRateRef.current = 0;
    recordingTimerRef.current = null;
    try {
      await endLoopCapture(keepInput);
      if (attempt !== generationRef.current) return;
      const sourceLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      if (sourceLength === 0 || sourceRate === 0) throw new Error('No audio was captured. Check the selected microphone or interface.');
      const source = new Float32Array(sourceLength);
      let cursor = 0;
      for (const chunk of chunks) { source.set(chunk, cursor); cursor += chunk.length; }
      const samples = resampleMono(source, sourceRate, LOOPZ_SAMPLE_RATE, Math.round(duration * LOOPZ_SAMPLE_RATE));
      const id = createLayerId();
      const layer: LoopzLayer = {
        id,
        name: `LOOP ${String(layersRef.current.length + 1).padStart(2, '0')}`,
        durationMs: Math.round(duration * 1000),
        sampleRate: LOOPZ_SAMPLE_RATE,
        offsetPct,
        volumePct: 100,
        muted: false,
        filterHz: 20_000,
        distortionPct: 0,
        fadeInPct: 0,
        fadePct: 0,
        createdAt: Date.now(),
        samples,
      };
      await writeLoopAudio(id, encodeMonoPcmWav(samples, LOOPZ_SAMPLE_RATE));
      const next = [...layersRef.current, layer];
      await persistMetadata(next);
      if (attempt !== generationRef.current) {
        await deleteLoopAudio(id);
        return;
      }
      layersRef.current = next;
      setLayers(next);
      setError(null);
      playingLayerIdRef.current = null;
      setPlayingLayerId(null);
      phaseRef.current = 'playing';
      setPhase('playing');
      setProgress(0);
      playStartRef.current = Date.now();
      await startLoopPlayback(playbackLayers(next), duration, studio.loopzLevel);
      startClock(playStartRef.current, duration, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
    } catch (cause) {
      if (layersRef.current.length > 0) {
        try {
          await startLoopPlayback(playbackLayers(layersRef.current), duration, studio.loopzLevel);
          playStartRef.current = Date.now();
          playingLayerIdRef.current = null;
          setPlayingLayerId(null);
          phaseRef.current = 'playing';
          setPhase('playing');
          startClock(playStartRef.current, duration, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
        } catch {
          stopLoopPlayback();
          phaseRef.current = 'standby';
          setPhase('standby');
          setProgress(0);
          if (clockTimerRef.current) clearInterval(clockTimerRef.current);
          clockTimerRef.current = null;
        }
      } else {
        phaseRef.current = 'standby';
        setPhase('standby');
        stopLoopPlayback();
      }
      setError(cause instanceof Error ? cause.message : 'Could not save the recorded layer.');
    }
  }, [persistMetadata, playbackLayers, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  const recordLayer = useCallback(async () => {
    if (phaseRef.current === 'recording' || phaseRef.current === 'overdubbing') return;
    if (layersRef.current.length >= LOOPZ_MAX_LAYERS) {
      setError(`LOOPZ supports up to ${LOOPZ_MAX_LAYERS} audio layers.`);
      return;
    }
    const duration = loopDurationSeconds(studio.loopzSync ? studio.bpm : studio.loopzBpm, studio.loopzBars);
    const isOverdub = layersRef.current.length > 0 && phaseRef.current === 'playing';
    const attempt = ++generationRef.current;
    captureChunksRef.current = [];
    captureRateRef.current = 0;
    captureStartPendingRef.current = true;
    keepInputRef.current = audio.inputEnabled;
    setError(null);
    setIsBusy(true);
    try {
      const keepInput = await beginLoopCapture((samples, sampleRate) => {
        if (attempt !== generationRef.current) return;
        if (!captureRateRef.current) captureRateRef.current = sampleRate;
        if (captureRateRef.current !== sampleRate) {
          setError('Audio input sample rate changed during recording. The incomplete take was discarded.');
          void abortCapture();
          return;
        }
        captureChunksRef.current.push(samples);
      });
      keepInputRef.current = keepInput;
      captureStartPendingRef.current = false;
      if (attempt !== generationRef.current) {
        await endLoopCapture(keepInput);
        return;
      }
      recordingOffsetPctRef.current = isOverdub
        ? Math.min(99.9, ((Date.now() - playStartRef.current) / 1000 / duration) % 1 * 100)
        : 0;
      recordingStartRef.current = Date.now();
      phaseRef.current = isOverdub ? 'overdubbing' : 'recording';
      setPhase(isOverdub ? 'overdubbing' : 'recording');
      startClock(recordingStartRef.current, duration, recordingOffsetPctRef.current / 100, false, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
      recordingTimerRef.current = setTimeout(() => {
        void finishCapture(attempt, duration, recordingOffsetPctRef.current, keepInputRef.current);
      }, Math.ceil(duration * 1000));
    } catch (cause) {
      captureStartPendingRef.current = false;
      if (attempt !== generationRef.current) return;
      generationRef.current += 1;
      phaseRef.current = isOverdub ? 'playing' : 'standby';
      setPhase(isOverdub ? 'playing' : 'standby');
      setError(cause instanceof Error ? cause.message : 'Could not start audio capture.');
      if (layersRef.current.length > 0) void play();
    } finally {
      setIsBusy(false);
    }
  }, [abortCapture, audio.inputEnabled, finishCapture, play, startClock, studio.bpm, studio.loopzBars, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzSync]);

  const clearLayer = useCallback(async (id: string) => {
    const next = layersRef.current.filter((layer) => layer.id !== id);
    if (next.length === layersRef.current.length) return;
    setIsBusy(true);
    try {
      await persistMetadata(next);
      layersRef.current = next;
      setLayers(next);
      void deleteLoopAudio(id).catch(() => undefined);
      if (phaseRef.current === 'playing') {
        if (playingLayerIdRef.current === id || !next.some((layer) => layer.id === playingLayerIdRef.current)) {
          playingLayerIdRef.current = null;
          setPlayingLayerId(null);
        }
        if (next.length > 0) {
          await startLoopPlayback(activePlaybackLayers(next), durationSeconds, studio.loopzLevel);
          playStartRef.current = Date.now();
          startClock(playStartRef.current, durationSeconds, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
        }
        else {
          stopLoopPlayback();
          phaseRef.current = 'standby';
          setPhase('standby');
          setProgress(0);
        }
      }
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove the selected layer.');
    } finally {
      setIsBusy(false);
    }
  }, [activePlaybackLayers, durationSeconds, persistMetadata, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  const duplicateLayer = useCallback(async (id: string): Promise<string | null> => {
    const source = layersRef.current.find((layer) => layer.id === id);
    if (!source) return null;
    if (duplicateBusyRef.current || isBusy) return null;
    if (phaseRef.current === 'recording' || phaseRef.current === 'overdubbing') {
      setError('Finish the current recording before duplicating a LOOPZ layer.');
      return null;
    }
    if (layersRef.current.length >= LOOPZ_MAX_LAYERS) {
      setError(`LOOPZ supports up to ${LOOPZ_MAX_LAYERS} audio layers.`);
      return null;
    }
    const audioBytesFor = (layer: LoopzLayer) => layer.samples.length * 2 + 44;
    const usedAudioBytes = layersRef.current.reduce((total, layer) => total + audioBytesFor(layer), 0);
    if (usedAudioBytes + audioBytesFor(source) > 28 * 1024 * 1024) {
      setError('This copy would exceed the 28 MB LOOPZ audio limit for a .420 project.');
      return null;
    }

    duplicateBusyRef.current = true;
    setIsBusy(true);
    setError(null);
    const duplicateId = createLayerId();
    const copyName = `${source.name.slice(0, 43).trimEnd()} copy`;
    const copy: LoopzLayer = {
      ...source,
      id: duplicateId,
      name: copyName,
      offsetPct: (source.offsetPct + 12) % 100,
      muted: false,
      createdAt: Date.now(),
      samples: new Float32Array(source.samples),
    };

    try {
      await writeLoopAudio(duplicateId, encodeMonoPcmWav(copy.samples, copy.sampleRate));
      const current = layersRef.current;
      if (!current.some((layer) => layer.id === id)) {
        throw new Error('The original LOOPZ layer was removed before the copy finished.');
      }
      if (current.length >= LOOPZ_MAX_LAYERS) {
        throw new Error(`LOOPZ supports up to ${LOOPZ_MAX_LAYERS} audio layers.`);
      }
      const currentBytes = current.reduce((total, layer) => total + audioBytesFor(layer), 0);
      if (currentBytes + audioBytesFor(copy) > 28 * 1024 * 1024) {
        throw new Error('This copy would exceed the 28 MB LOOPZ audio limit for a .420 project.');
      }
      const next = [...current];
      next.splice(current.findIndex((layer) => layer.id === id) + 1, 0, copy);
      await persistMetadata(next);
      layersRef.current = next;
      setLayers(next);
      setError(null);

      if (phaseRef.current === 'playing') {
        try {
          await startLoopPlayback(activePlaybackLayers(next), durationSeconds, studio.loopzLevel);
          playStartRef.current = Date.now();
          startClock(playStartRef.current, durationSeconds, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'The copied layer was saved, but playback could not restart.');
        }
      }
      return duplicateId;
    } catch (cause) {
      await deleteLoopAudio(duplicateId).catch(() => undefined);
      setError(cause instanceof Error ? cause.message : 'Could not duplicate the selected LOOPZ layer.');
      return null;
    } finally {
      duplicateBusyRef.current = false;
      setIsBusy(false);
    }
  }, [activePlaybackLayers, durationSeconds, isBusy, persistMetadata, playbackLayers, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  const updateLayer = useCallback((id: string, patch: Partial<LoopzLayerMetadata>) => {
    const next = layersRef.current.map((layer) => layer.id === id ? { ...layer, ...patch, id: layer.id, samples: layer.samples } : layer);
    layersRef.current = next;
    setLayers(next);
    void persistMetadata(next).catch((cause) => {
      setError(cause instanceof Error ? cause.message : 'Could not save LOOPZ layer settings.');
    });
    const shouldRebuildPlayback = Object.keys(patch).some((key) => key !== 'offsetPct' && key !== 'name');
    if (phaseRef.current === 'playing' && shouldRebuildPlayback) {
      void startLoopPlayback(activePlaybackLayers(next), durationSeconds, studio.loopzLevel).then(() => {
        playStartRef.current = Date.now();
        startClock(playStartRef.current, durationSeconds, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
      }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not update LOOPZ playback.'));
    }
  }, [activePlaybackLayers, durationSeconds, persistMetadata, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  const exportPortableLayers = useCallback(async () => {
    const portable: LoopzPortableLayer[] = [];
    let totalBytes = 0;
    for (const layer of layersRef.current) {
      const audio = encodeMonoPcmWav(layer.samples, layer.sampleRate);
      totalBytes += audio.byteLength;
      if (totalBytes > 28 * 1024 * 1024) throw new Error('The LOOPZ audio exceeds the 28 MB audio limit for a .420 project. Remove layers or shorten the loop before exporting.');
      portable.push({ ...layerMetadata(layer), audioBase64: encodeBytesBase64(audio) });
    }
    return portable;
  }, []);

  const replacePortableLayers = useCallback(async (value: unknown) => {
    const portable = validatePortableLayers(value);
    const createdIds: string[] = [];
    const restored: LoopzLayer[] = [];
    setIsBusy(true);
    try {
      for (const entry of portable) {
        const bytes = decodeBase64Bytes(entry.audioBase64);
        const decoded = decodeMonoPcmWav(bytes);
        if (decoded.sampleRate !== entry.sampleRate) throw new Error(`Layer “${entry.name}” has mismatched audio sample-rate metadata.`);
        const localId = createLayerId();
        await writeLoopAudio(localId, bytes);
        createdIds.push(localId);
        restored.push({ ...entry, id: localId, samples: decoded.samples });
      }
      await persistMetadata(restored);
      for (const old of layersRef.current) {
        if (!createdIds.includes(old.id)) void deleteLoopAudio(old.id).catch(() => undefined);
      }
      layersRef.current = restored;
      setLayers(restored);
      playingLayerIdRef.current = null;
      setPlayingLayerId(null);
      if (phaseRef.current === 'playing') {
        if (restored.length > 0) {
          phaseRef.current = 'playing';
          await startLoopPlayback(playbackLayers(restored), durationSeconds, studio.loopzLevel);
          playStartRef.current = Date.now();
          startClock(playStartRef.current, durationSeconds, 0, true, studio.loopzClickEnabled, studio.loopzSync ? studio.bpm : studio.loopzBpm);
        } else {
          stopLoopPlayback();
          phaseRef.current = 'standby';
          setPhase('standby');
          setProgress(0);
          if (clockTimerRef.current) clearInterval(clockTimerRef.current);
          clockTimerRef.current = null;
        }
      }
      setError(null);
    } catch (cause) {
      for (const id of createdIds) {
        if (!layersRef.current.some((layer) => layer.id === id)) await deleteLoopAudio(id).catch(() => undefined);
      }
      throw cause;
    } finally {
      setIsBusy(false);
    }
  }, [durationSeconds, persistMetadata, playbackLayers, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  useEffect(() => {
    const previous = playbackSettingsRef.current;
    const current = {
      durationSeconds,
      levelPct: studio.loopzLevel,
      bpm: studio.loopzSync ? studio.bpm : studio.loopzBpm,
      clickEnabled: studio.loopzClickEnabled,
    };
    playbackSettingsRef.current = current;
    if (phaseRef.current !== 'playing'
      || (previous.durationSeconds === current.durationSeconds
        && previous.levelPct === current.levelPct
        && previous.bpm === current.bpm
        && previous.clickEnabled === current.clickEnabled)) return;
    void startLoopPlayback(activePlaybackLayers(layersRef.current), durationSeconds, studio.loopzLevel).then(() => {
      if (phaseRef.current !== 'playing') return;
      playStartRef.current = Date.now();
      startClock(playStartRef.current, durationSeconds, 0, true, current.clickEnabled, current.bpm);
    }).catch((cause) => {
      setError(cause instanceof Error ? cause.message : 'Could not update LOOPZ playback.');
    });
  }, [activePlaybackLayers, durationSeconds, startClock, studio.bpm, studio.loopzBpm, studio.loopzClickEnabled, studio.loopzLevel, studio.loopzSync]);

  useEffect(() => {
    const handleBackground = () => {
      if (captureStartPendingRef.current || phaseRef.current === 'recording' || phaseRef.current === 'overdubbing') {
        void abortCapture('Recording stopped when the app went to the background. The incomplete take was discarded.');
      }
    };
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') handleBackground();
    });
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') handleBackground();
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    return () => {
      subscription.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [abortCapture]);

  useEffect(() => () => {
    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    if (clockTimerRef.current) clearInterval(clockTimerRef.current);
    stopLoopPlayback();
  }, []);

  const value = useMemo(() => ({
    layers,
    phase,
    playingLayerId,
    progress,
    isHydrated,
    isBusy,
    error,
    durationSeconds,
    recordLayer,
    play,
    playLayer,
    stop,
    emergencyStop,
    clearLayer,
    duplicateLayer,
    updateLayer,
    exportPortableLayers,
    replacePortableLayers,
  }), [layers, phase, playingLayerId, progress, isHydrated, isBusy, error, durationSeconds, recordLayer, play, playLayer, stop, emergencyStop, clearLayer, duplicateLayer, updateLayer, exportPortableLayers, replacePortableLayers]);

  return <LoopzContext.Provider value={value}>{children}</LoopzContext.Provider>;
}

export function useLoopz() {
  const context = useContext(LoopzContext);
  if (!context) throw new Error('useLoopz must be used inside LoopzProvider.');
  return context;
}
