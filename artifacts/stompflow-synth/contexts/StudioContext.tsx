import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  applyProjectBundle,
  DEFAULT_FX,
  normalizeMixerState,
  FACTORY_PATCHES,
  FACTORY_PATTERNS,
  makeInitialState,
  makeProjectBundle,
  normalizeSynthParams,
  parsePatchBackup,
  type SavedPatch,
  type SavedPattern,
  type RackLayout,
  type RackPaneSize,
  type SynthParams,
  type StudioState,
  type StoredProject,
} from '@/constants/studio';
import { setSynthVoiceMode } from '@/lib/synth-audio';

const STORAGE_KEY = 'stompflow-mobile-state-v1';

function normalizeWorkspaceLayouts(input: unknown): StudioState['workspaceLayouts'] {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return {};
  const layouts: StudioState['workspaceLayouts'] = {};
  for (const [workspaceId, value] of Object.entries(input)) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
    const candidate = value as Partial<RackLayout>;
    const sizes: Record<string, RackPaneSize> = {};
    if (candidate.sizes && typeof candidate.sizes === 'object') {
      for (const [paneId, size] of Object.entries(candidate.sizes)) {
        if (size === 'standard' || size === 'compact' || size === 'tall') sizes[paneId] = size;
      }
    }
    layouts[workspaceId] = {
      order: Array.isArray(candidate.order) ? candidate.order.filter((id): id is string => typeof id === 'string') : [],
      collapsed: Array.isArray(candidate.collapsed) ? candidate.collapsed.filter((id): id is string => typeof id === 'string') : [],
      sizes,
      halfWidth: Array.isArray(candidate.halfWidth) ? candidate.halfWidth.filter((id): id is string => typeof id === 'string') : [],
    };
  }
  return layouts;
}

type StudioContextValue = {
  state: StudioState;
  isHydrated: boolean;
  storageError: string | null;
  update: (partial: Partial<StudioState>) => void;
  setActivePatchParam: (key: keyof SynthParams, value: number) => void;
  selectPatch: (patch: SavedPatch) => void;
  saveCurrentPatch: (name: string) => void;
  deleteUserPatch: (id: string) => void;
  saveCurrentPattern: (name: string) => void;
  selectPattern: (pattern: SavedPattern) => void;
  saveProject: (name?: string) => StoredProject;
  loadProject: (project: StoredProject) => void;
  deleteProject: (id: string) => void;
  importText: (json: string) => { kind: 'project' | 'patches'; count: number };
  factoryPatches: SavedPatch[];
  factoryPatterns: SavedPattern[];
};

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StudioState>(() => makeInitialState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored) {
          const parsed: unknown = JSON.parse(stored);
          if (typeof parsed === 'object' && parsed !== null) {
            const saved = parsed as Partial<StudioState>;
            const defaults = makeInitialState();
            setState({
              ...defaults,
              ...saved,
              activePatch: {
                ...defaults.activePatch,
                ...(saved.activePatch ?? {}),
                params: normalizeSynthParams(saved.activePatch?.params),
              },
              voiceMode: saved.voiceMode === 'AD202_MONO' || saved.voiceMode === 'SUB_ACID_303' || saved.voiceMode === 'TEENSY_MORPH'
                ? saved.voiceMode
                : 'DW8000_POLY',
              fx: { ...DEFAULT_FX, ...(saved.fx ?? {}) },
              mixer: normalizeMixerState(saved.mixer, defaults.mixer),
              tracks: Array.isArray(saved.tracks) ? saved.tracks : defaults.tracks,
              userPatches: Array.isArray(saved.userPatches)
                ? saved.userPatches.map((patch) => ({
                  ...patch,
                  engineMode: patch.engineMode === 'AD202_MONO' || patch.engineMode === 'SUB_ACID_303' || patch.engineMode === 'TEENSY_MORPH'
                    ? patch.engineMode
                    : 'DW8000_POLY',
                  params: normalizeSynthParams(patch.params),
                }))
                : [],
              userPatterns: Array.isArray(saved.userPatterns) ? saved.userPatterns : [],
              savedProjects: Array.isArray(saved.savedProjects) ? saved.savedProjects : [],
              workspaceLayouts: normalizeWorkspaceLayouts(saved.workspaceLayouts),
            });
          }
        }
      })
      .catch(() => {
        if (active) setStorageError('Local storage could not be opened. Your current session can still be edited.');
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state))
        .then(() => setStorageError(null))
        .catch(() => setStorageError('Could not save locally. Export a project file to keep a backup.'));
    }, 300);
    return () => clearTimeout(timer);
  }, [isHydrated, state]);

  useEffect(() => {
    setSynthVoiceMode(state.voiceMode);
  }, [state.voiceMode]);

  const update = useCallback((partial: Partial<StudioState>) => {
    setState((current) => ({ ...current, ...partial }));
  }, []);

  const setActivePatchParam = useCallback((key: keyof SynthParams, value: number) => {
    setState((current) => ({
      ...current,
      activePatch: {
        ...current.activePatch,
        params: { ...current.activePatch.params, [key]: value },
      },
    }));
  }, []);

  const selectPatch = useCallback((patch: SavedPatch) => {
    const voiceMode = patch.engineMode ?? 'DW8000_POLY';
    setState((current) => ({
      ...current,
      voiceMode,
      activePatch: {
        id: patch.id,
        bankCode: patch.bankCode,
        name: patch.name,
        engineMode: voiceMode,
        params: normalizeSynthParams(patch.params),
      },
    }));
  }, []);

  const saveCurrentPatch = useCallback((name: string) => {
    const trimmed = name.trim().toUpperCase().slice(0, 36);
    if (!trimmed) throw new Error('Enter a name for this patch.');
    setState((current) => {
      const nextNumber = current.userPatches.length + 1;
      const patch: SavedPatch = {
        id: `user-${Date.now()}`,
        bankCode: `U${String(nextNumber).padStart(2, '0')}`,
        name: trimmed,
        category: 'USER',
        engineMode: current.voiceMode,
        params: { ...current.activePatch.params },
        updatedAt: Date.now(),
      };
      return {
        ...current,
        userPatches: [patch, ...current.userPatches],
        activePatch: { id: patch.id, bankCode: patch.bankCode, name: patch.name, engineMode: patch.engineMode, params: patch.params },
      };
    });
  }, []);

  const deleteUserPatch = useCallback((id: string) => {
    setState((current) => ({ ...current, userPatches: current.userPatches.filter((patch) => patch.id !== id) }));
  }, []);

  const saveCurrentPattern = useCallback((name: string) => {
    const trimmed = name.trim().toUpperCase().slice(0, 36);
    if (!trimmed) throw new Error('Enter a name for this pattern.');
    setState((current) => {
      const pattern: SavedPattern = {
        id: `user-pattern-${Date.now()}`,
        name: trimmed,
        bpm: current.bpm,
        swing: current.swing,
        tracks: current.tracks.map((track) => ({ ...track, steps: track.steps.map((step) => ({ ...step })) })),
        updatedAt: Date.now(),
      };
      return {
        ...current,
        userPatterns: [pattern, ...current.userPatterns],
        activePatternId: pattern.id,
        activePatternName: pattern.name,
      };
    });
  }, []);

  const selectPattern = useCallback((pattern: SavedPattern) => {
    setState((current) => ({
      ...current,
      activePatternId: pattern.id,
      activePatternName: pattern.name,
      bpm: pattern.bpm,
      swing: pattern.swing,
      tracks: pattern.tracks.map((track) => ({ ...track, steps: track.steps.map((step) => ({ ...step })) })),
    }));
  }, []);

  const saveProject = useCallback((name?: string) => {
    const projectName = (name ?? state.projectName).trim().slice(0, 36) || 'STOMPFLOW_SESSION';
    const saved: StoredProject = {
      id: `project-${Date.now()}`,
      projectName,
      updatedAt: Date.now(),
      bundle: makeProjectBundle(state, projectName),
    };
    setState((current) => ({
      ...current,
      projectName,
      savedProjects: [saved, ...current.savedProjects],
    }));
    return saved;
  }, [state]);

  const loadProject = useCallback((project: StoredProject) => {
    setState((current) => applyProjectBundle(current, project.bundle));
  }, []);

  const deleteProject = useCallback((id: string) => {
    setState((current) => ({ ...current, savedProjects: current.savedProjects.filter((project) => project.id !== id) }));
  }, []);

  const importText = useCallback((json: string) => {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === 'object' && parsed !== null && 'format' in parsed) {
      setState((current) => applyProjectBundle(current, parsed));
      return { kind: 'project' as const, count: 1 };
    }
    const patches = parsePatchBackup(parsed);
    if (patches.length === 0) throw new Error('No valid StompFlow patches were found in this file.');
    setState((current) => ({ ...current, userPatches: [...patches, ...current.userPatches] }));
    return { kind: 'patches' as const, count: patches.length };
  }, []);

  const value = useMemo(() => ({
    state,
    isHydrated,
    storageError,
    update,
    setActivePatchParam,
    selectPatch,
    saveCurrentPatch,
    deleteUserPatch,
    saveCurrentPattern,
    selectPattern,
    saveProject,
    loadProject,
    deleteProject,
    importText,
    factoryPatches: FACTORY_PATCHES,
    factoryPatterns: FACTORY_PATTERNS,
  }), [state, isHydrated, storageError, update, setActivePatchParam, selectPatch, saveCurrentPatch, deleteUserPatch, saveCurrentPattern, selectPattern, saveProject, loadProject, deleteProject, importText]);

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used inside StudioProvider.');
  return context;
}
