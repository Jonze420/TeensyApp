import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  applyProjectBundle,
  DEFAULT_FX,
  DEFAULT_PARAMS,
  FACTORY_PATCHES,
  FACTORY_PATTERNS,
  makeInitialState,
  makeProjectBundle,
  normalizeSavedStudioLayouts,
  normalizeWorkspaceLayouts,
  normalizeWheelAssignments,
  parsePatchBackup,
  type SavedPatch,
  type SavedPattern,
  type SavedStudioLayout,
  type SynthParams,
  type StudioState,
  type StoredProject,
} from '@/constants/studio';
import { isStudioTheme, type StudioTheme } from '@/constants/colors';
import { useStudioAppearance } from '@/contexts/StudioAppearanceContext';

const STORAGE_KEY = 'stompflow-mobile-state-v1';

function themeFromProject(input: unknown): StudioTheme | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null;
  const uiConfig = (input as { uiConfig?: unknown }).uiConfig;
  if (typeof uiConfig !== 'object' || uiConfig === null || Array.isArray(uiConfig)) return null;
  const theme = (uiConfig as { theme?: unknown }).theme;
  return isStudioTheme(theme) ? theme : null;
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
  saveStudioLayout: (name: string) => SavedStudioLayout;
  loadStudioLayout: (id: string) => void;
  deleteStudioLayout: (id: string) => void;
  importText: (json: string) => { kind: 'project' | 'patches'; count: number };
  factoryPatches: SavedPatch[];
  factoryPatterns: SavedPattern[];
};

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useStudioAppearance();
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
                params: { ...DEFAULT_PARAMS, ...(saved.activePatch?.params ?? {}) },
              },
              fx: { ...DEFAULT_FX, ...(saved.fx ?? {}) },
              tracks: Array.isArray(saved.tracks) ? saved.tracks : defaults.tracks,
              userPatches: Array.isArray(saved.userPatches) ? saved.userPatches : [],
              userPatterns: Array.isArray(saved.userPatterns) ? saved.userPatterns : [],
              savedProjects: Array.isArray(saved.savedProjects) ? saved.savedProjects : [],
              bendRange: Number.isFinite(saved.bendRange) ? Math.min(24, Math.max(1, Number(saved.bendRange))) : defaults.bendRange,
              wheelAssignments: normalizeWheelAssignments(saved.wheelAssignments, defaults.wheelAssignments),
              workspaceLayouts: normalizeWorkspaceLayouts(saved.workspaceLayouts),
              savedLayouts: normalizeSavedStudioLayouts(saved.savedLayouts),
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
    setState((current) => ({
      ...current,
      activePatch: {
        id: patch.id,
        bankCode: patch.bankCode,
        name: patch.name,
        params: { ...DEFAULT_PARAMS, ...patch.params },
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
        params: { ...current.activePatch.params },
        updatedAt: Date.now(),
      };
      return {
        ...current,
        userPatches: [patch, ...current.userPatches],
        activePatch: { id: patch.id, bankCode: patch.bankCode, name: patch.name, params: patch.params },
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
      bundle: makeProjectBundle(state, projectName, [], theme),
    };
    setState((current) => ({
      ...current,
      projectName,
      savedProjects: [saved, ...current.savedProjects],
    }));
    return saved;
  }, [state, theme]);

  const loadProject = useCallback((project: StoredProject) => {
    setState((current) => applyProjectBundle(current, project.bundle));
    const importedTheme = themeFromProject(project.bundle);
    if (importedTheme) setTheme(importedTheme);
  }, [setTheme]);

  const deleteProject = useCallback((id: string) => {
    setState((current) => ({ ...current, savedProjects: current.savedProjects.filter((project) => project.id !== id) }));
  }, []);

  const saveStudioLayout = useCallback((name: string) => {
    const trimmed = name.trim().slice(0, 32);
    if (!trimmed) throw new Error('Enter a name for this studio layout.');
    const existing = state.savedLayouts.find((layout) => layout.name.toLowerCase() === trimmed.toLowerCase());
    const saved: SavedStudioLayout = {
      id: existing?.id ?? `layout-${Date.now()}`,
      name: trimmed,
      workspaceLayouts: JSON.parse(JSON.stringify(state.workspaceLayouts)) as StudioState['workspaceLayouts'],
      theme,
      updatedAt: Date.now(),
    };
    setState((current) => ({
      ...current,
      savedLayouts: [saved, ...current.savedLayouts.filter((layout) => layout.id !== saved.id)],
    }));
    return saved;
  }, [state.savedLayouts, state.workspaceLayouts, theme]);

  const loadStudioLayout = useCallback((id: string) => {
    const layout = state.savedLayouts.find((item) => item.id === id);
    if (!layout) return;
    setState((current) => ({
      ...current,
      workspaceLayouts: normalizeWorkspaceLayouts(layout.workspaceLayouts),
    }));
    setTheme(layout.theme);
  }, [setTheme, state.savedLayouts]);

  const deleteStudioLayout = useCallback((id: string) => {
    setState((current) => ({ ...current, savedLayouts: current.savedLayouts.filter((layout) => layout.id !== id) }));
  }, []);

  const importText = useCallback((json: string) => {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === 'object' && parsed !== null && 'format' in parsed) {
      setState((current) => applyProjectBundle(current, parsed));
      const importedTheme = themeFromProject(parsed);
      if (importedTheme) setTheme(importedTheme);
      return { kind: 'project' as const, count: 1 };
    }
    const patches = parsePatchBackup(parsed);
    if (patches.length === 0) throw new Error('No valid StompFlow patches were found in this file.');
    setState((current) => ({ ...current, userPatches: [...patches, ...current.userPatches] }));
    return { kind: 'patches' as const, count: patches.length };
  }, [setTheme]);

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
    saveStudioLayout,
    loadStudioLayout,
    deleteStudioLayout,
    importText,
    factoryPatches: FACTORY_PATCHES,
    factoryPatterns: FACTORY_PATTERNS,
  }), [state, isHydrated, storageError, update, setActivePatchParam, selectPatch, saveCurrentPatch, deleteUserPatch, saveCurrentPattern, selectPattern, saveProject, loadProject, deleteProject, saveStudioLayout, loadStudioLayout, deleteStudioLayout, importText]);

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const context = useContext(StudioContext);
  if (!context) throw new Error('useStudio must be used inside StudioProvider.');
  return context;
}
