import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import "./SynthStudioRefined.css";

const presets = [
  { code: "11", name: "ANALOG BRASS", type: "BRASS" },
  { code: "12", name: "DIGITAL BELL PAD", type: "PAD" },
  { code: "13", name: "FM E. PIANO", type: "PAD" },
  { code: "14", name: "RESONANT BASS", type: "BASS" },
  { code: "15", name: "SYNTH STRINGS", type: "PAD" },
  { code: "16", name: "FUNK CLAVINET", type: "LEAD" },
  { code: "17", name: "CYBER LEAD", type: "LEAD" },
  { code: "18", name: "SPACE WIND", type: "FX" },
  { code: "19", name: "WARM ORGAN", type: "KEYS" },
  { code: "20", name: "PULSE PLUCK", type: "PLUCK" },
  { code: "21", name: "GLASS KEYS", type: "KEYS" },
  { code: "22", name: "DARK SUB", type: "BASS" },
  { code: "23", name: "DETUNED SAW", type: "LEAD" },
  { code: "24", name: "VOCAL PAD", type: "PAD" },
  { code: "25", name: "BRASS STAB", type: "BRASS" },
  { code: "26", name: "LOW REED", type: "BASS" },
];

const waveform = [12, 20, 28, 15, 9, 18, 30, 22, 12, 8, 17, 25, 13, 21, 31, 16, 10, 22, 28, 14, 9, 18, 26, 15, 11, 24, 31, 17, 12, 20, 28, 16, 10, 21, 30, 15];
const blackKeyNotes = [1, 3, 6, 8, 10];

type LoopzLayer = {
  id: string;
  name: string;
  durationSeconds: number;
  muted: boolean;
  volumePct: number;
  offsetPct: number;
  filterHz: number;
  distortionPct: number;
  fadeInPct: number;
  fadePct: number;
};

const initialLoopzLayers: LoopzLayer[] = [
  { id: "loopz-glass-lead", name: "Glass / lead", durationSeconds: 8.4, muted: false, volumePct: 82, offsetPct: 0, filterHz: 14800, distortionPct: 18, fadeInPct: 4, fadePct: 8 },
  { id: "loopz-room-take", name: "Room / take 2", durationSeconds: 12, muted: false, volumePct: 68, offsetPct: 24, filterHz: 9200, distortionPct: 6, fadeInPct: 10, fadePct: 14 },
  { id: "loopz-low-pulse", name: "Low pulse", durationSeconds: 8.4, muted: true, volumePct: 74, offsetPct: 61, filterHz: 4200, distortionPct: 32, fadeInPct: 0, fadePct: 5 },
];

const clampValue = (value: unknown, min: number, max: number, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatLayerDuration(seconds: number) {
  const wholeMinutes = Math.floor(seconds / 60);
  const remainder = (seconds % 60).toFixed(1).padStart(4, "0");
  return `${wholeMinutes}:${remainder}`;
}

function normalizeLayer(value: unknown, index: number): LoopzLayer {
  const source = isRecord(value) ? value : {};
  const durationFromMs = Number(source.durationMs) / 1000;
  const durationSeconds = clampValue(source.durationSeconds ?? durationFromMs, 0.5, 240, 8.4);
  return {
    id: typeof source.id === "string" ? source.id : `imported-loopz-${index + 1}`,
    name: typeof source.name === "string" && source.name.trim() ? source.name.trim().slice(0, 36) : `Layer ${String(index + 1).padStart(2, "0")}`,
    durationSeconds,
    muted: source.muted === true,
    volumePct: clampValue(source.volumePct ?? source.volume, 0, 100, 80),
    offsetPct: clampValue(source.offsetPct ?? source.offset, 0, 100, 0),
    filterHz: clampValue(source.filterHz ?? source.filter, 80, 20000, 12000),
    distortionPct: clampValue(source.distortionPct ?? source.drive, 0, 100, 0),
    fadeInPct: clampValue(source.fadeInPct ?? source.fadeIn, 0, 100, 0),
    fadePct: clampValue(source.fadePct ?? source.fadeOut, 0, 100, 0),
  };
}

function findImportedLayers(value: unknown) {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return null;
  if (Array.isArray(value.layers)) return value.layers;
  for (const key of ["loopz", "loopzMetadata", "loopzFile"]) {
    const nested = value[key];
    if (Array.isArray(nested)) return nested;
    if (isRecord(nested)) {
      if (Array.isArray(nested.layers) && nested.layers.length) return nested.layers;
      if (Array.isArray(nested.layerEdits)) return nested.layerEdits;
      if (Array.isArray(nested.layers)) return nested.layers;
    }
  }
  return null;
}

function safeFileStem(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "stompflow_session";
}

function downloadJson(filename: string, content: unknown) {
  const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export default function SynthStudioRefined() {
  const [presetIndex, setPresetIndex] = useState(0);
  const [octave, setOctave] = useState(4);
  const [playing, setPlaying] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "Synth";
    const requested = new URLSearchParams(window.location.search).get("tab");
    return ["Synth", "Sequence", "Effects", "LOOPZ", "Library", "Projects"].includes(requested ?? "") ? requested as string : "Synth";
  });
  const themeChoices = ["neon_noir", "daylight", "aurora_slate", "dw8000_vintage", "nocturne_brass"] as const;
  type StudioTheme = typeof themeChoices[number];
  const [theme, setTheme] = useState<StudioTheme>(() => {
    if (typeof window === "undefined") return "neon_noir";
    const requested = new URLSearchParams(window.location.search).get("theme");
    return themeChoices.includes(requested as StudioTheme) ? requested as StudioTheme : "neon_noir";
  });
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(() => {
    if (typeof window === "undefined") return "portrait";
    const requested = new URLSearchParams(window.location.search).get("orientation");
    return requested === "landscape" || requested === "portrait" ? requested : window.innerHeight >= window.innerWidth ? "portrait" : "landscape";
  });
  const [orientationPinned, setOrientationPinned] = useState(() => typeof window !== "undefined" && ["landscape", "portrait"].includes(new URLSearchParams(window.location.search).get("orientation") ?? ""));
  const [viewportIsPortrait, setViewportIsPortrait] = useState(() => typeof window === "undefined" || window.innerHeight >= window.innerWidth);
  const [arp, setArp] = useState("OFF");
  const [arpOctaves, setArpOctaves] = useState(1);
  const [arpRate, setArpRate] = useState("1/16");
  const [arpLatch, setArpLatch] = useState(false);
  const [cutoff, setCutoff] = useState(68);
  const [resonance, setResonance] = useState(36);
  const [bpm, setBpm] = useState(124);
  const [sequenceTracks, setSequenceTracks] = useState([
    [true, false, false, true, false, false, true, false, true, false, false, true, false, false, true, false],
    [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
    [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
  ]);
  const [effectState, setEffectState] = useState({ drive: true, chorus: true, reverb: false });
  const [effectAmounts, setEffectAmounts] = useState({ drive: 58, chorus: 34, reverb: 42, master: 82 });
  const [recording, setRecording] = useState(false);
  const [libraryMode, setLibraryMode] = useState<"patches" | "patterns">("patches");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [favoritePatches, setFavoritePatches] = useState(["11"]);
  const [projectName, setProjectName] = useState("MIDNIGHT / PASS 01");
  const [projects, setProjects] = useState(["Glass Arp — 08:41", "Soft Current — Yesterday"]);
  const [loopzLayers, setLoopzLayers] = useState<LoopzLayer[]>(initialLoopzLayers);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(initialLoopzLayers[0].id);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loopzImportRef = useRef<HTMLInputElement>(null);
  const projectImportRef = useRef<HTMLInputElement>(null);
  const loopRingRef = useRef<HTMLDivElement>(null);
  const [heldKey, setHeldKey] = useState<number | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<"input" | "output" | "save" | "load" | null>(null);
  const [pitchTarget, setPitchTarget] = useState("PITCH BEND");
  const [modTarget, setModTarget] = useState("LFO PITCH");
  const [pitchWheelValue, setPitchWheelValue] = useState(50);
  const [modWheelValue, setModWheelValue] = useState(30);
  const [bendRange, setBendRange] = useState(2);
  const [rackCollapsed, setRackCollapsed] = useState<string[]>([]);
  const [rackOrder, setRackOrder] = useState(["Voice Bank", "Performance Deck", "Synthesis Matrix", "Arpeggiator"]);
  const [rackSize, setRackSize] = useState<"compact" | "standard" | "tall">("standard");
  const [performanceDeckSize, setPerformanceDeckSize] = useState<"compact" | "standard" | "large">("standard");
  const [performanceDeckDetached, setPerformanceDeckDetached] = useState(false);
  const [performanceDeckPosition, setPerformanceDeckPosition] = useState({ left: 50, top: 50 });
  const performanceDragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [pianoRollOpen, setPianoRollOpen] = useState(false);
  const [matrixValues, setMatrixValues] = useState<Record<string, number>>({
    osc1Wave: 8, osc2Wave: 1, osc2Interval: 0, osc2Detune: 12, oscMix: 50, noiseLevel: -36,
    filterEnv: 3, filterAttack: 0.05, filterDecay: 0.6, filterSustain: 30, filterRelease: 0.4,
    ampAttack: 0.02, ampDecay: 0.4, ampSustain: 70, ampRelease: 0.5,
    lfoRate: 4.5, pitchDepth: 8, filterDepth: 150, delayTime: 0.15, feedback: 35, wetMix: 30,
  });
  const preset = presets[presetIndex];
  const voiceWaveform = waveform.map((height, index) => {
    const voiceAccent = ((index * (presetIndex + 3) + presetIndex * 5) % 13) - 6;
    const voiceLevel = 0.72 + (presetIndex % 5) * 0.11;
    return Math.max(5, Math.min(34, Math.round(height * voiceLevel + voiceAccent)));
  });
  const selectedLayer = loopzLayers.find((layer) => layer.id === selectedLayerId) ?? null;

  useEffect(() => {
    const updateOrientation = () => {
      const isPortrait = window.innerHeight >= window.innerWidth;
      setViewportIsPortrait(isPortrait);
      if (!orientationPinned) setOrientation(isPortrait ? "portrait" : "landscape");
    };
    window.addEventListener("resize", updateOrientation);
    updateOrientation();
    return () => {
      window.removeEventListener("resize", updateOrientation);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [orientationPinned]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1450);
  };
  const toggleRackPane = (pane: string) => setRackCollapsed((items) => items.includes(pane) ? items.filter((item) => item !== pane) : [...items, pane]);
  const moveRackPane = (pane: string, direction: -1 | 1) => setRackOrder((items) => {
    const index = items.indexOf(pane);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= items.length) return items;
    const copy = [...items];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    return copy;
  });
  const startPerformanceDeckDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    performanceDragStart.current = {
      x: event.clientX,
      y: event.clientY,
      left: performanceDeckPosition.left,
      top: performanceDeckPosition.top,
    };
  };
  const movePerformanceDeck = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = performanceDragStart.current;
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const viewportWidth = typeof window === "undefined" ? 1 : window.innerWidth;
    const viewportHeight = typeof window === "undefined" ? 1 : window.innerHeight;
    setPerformanceDeckPosition({
      left: Math.min(92, Math.max(8, start.left + ((event.clientX - start.x) / viewportWidth) * 100)),
      top: Math.min(88, Math.max(12, start.top + ((event.clientY - start.y) / viewportHeight) * 100)),
    });
  };
  const endPerformanceDeckDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    performanceDragStart.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const updateLoopzLayer = (id: string, changes: Partial<LoopzLayer>) => {
    setLoopzLayers((layers) => layers.map((layer) => layer.id === id ? { ...layer, ...changes } : layer));
  };

  const updateLayerOffsetFromPointer = (id: string, pointer: { clientX: number; clientY: number }) => {
    const bounds = loopRingRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    const angle = Math.atan2(pointer.clientX - centerX, centerY - pointer.clientY);
    updateLoopzLayer(id, { offsetPct: ((angle / (Math.PI * 2) + 1) % 1) * 100 });
  };

  const addLoopzLayer = () => {
    if (loopzLayers.length >= 8) {
      showToast("LOOPZ holds up to 8 layers");
      return;
    }
    const layer = normalizeLayer({
      id: `loopz-${Date.now()}`,
      name: `Layer ${String(loopzLayers.length + 1).padStart(2, "0")}`,
      durationSeconds: 8.4,
      volumePct: 80,
      filterHz: 12000,
    }, loopzLayers.length);
    setLoopzLayers((layers) => [...layers, layer]);
    setSelectedLayerId(layer.id);
    showToast("New layer added");
  };

  const moveLoopzLayer = (id: string, direction: -1 | 1) => {
    setLoopzLayers((layers) => {
      const currentIndex = layers.findIndex((layer) => layer.id === id);
      const nextIndex = currentIndex + direction;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= layers.length) return layers;
      const reordered = [...layers];
      [reordered[currentIndex], reordered[nextIndex]] = [reordered[nextIndex], reordered[currentIndex]];
      return reordered;
    });
  };

  const removeLoopzLayer = (id: string) => {
    const layer = loopzLayers.find((item) => item.id === id);
    if (!layer || !window.confirm(`Remove “${layer.name}” from this LOOPZ session?`)) return;
    const remaining = loopzLayers.filter((item) => item.id !== id);
    setLoopzLayers(remaining);
    if (selectedLayerId === id) setSelectedLayerId(remaining[0]?.id ?? null);
    showToast("Layer removed");
  };

  const exportLoopzFile = () => {
    downloadJson(`${safeFileStem(projectName)}_loopz.loopz`, {
      format: "stompflow-loopz-file",
      version: "1.0.0",
      projectName,
      bpm,
      exportedAt: new Date().toISOString(),
      layers: loopzLayers.map((layer) => ({
        id: layer.id,
        name: layer.name,
        durationMs: Math.round(layer.durationSeconds * 1000),
        sampleRate: 48000,
        muted: layer.muted,
        volumePct: layer.volumePct,
        offsetPct: layer.offsetPct,
        filterHz: layer.filterHz,
        distortionPct: layer.distortionPct,
        fadeInPct: layer.fadeInPct,
        fadePct: layer.fadePct,
        audioIncluded: false,
      })),
    });
    showToast("LOOPZ layer file exported");
  };

  const exportStudioFile = () => {
    const fxChain = ["drive", "chorus", "reverb"].map((id) => ({
      id,
      enabled: effectState[id as keyof typeof effectState],
      amountPct: effectAmounts[id as keyof typeof effectAmounts],
    }));
    const studioBundle = {
      format: "stompflow-studios-420",
      version: "4.2.0",
      projectName,
      exportedAt: new Date().toISOString(),
      synth: {
        engine: "DW-8000",
        bankCode: preset.code,
        patchName: preset.name,
        params: { cutoff: 68, resonance: 31, ampAttack: 12, ampDecay: 48, ampSustain: 76, ampRelease: 34, masterVolPct: effectAmounts.master },
      },
      arpeggiator: { enabled: false, bpm, gatePct: 68, octaveRange: 1, direction: "up", division: "1/16", swingPct: 12 },
      sequencer: {
        bpm,
        ppqn: 24,
        swingPct: 12,
        tracks: sequenceTracks.map((steps, index) => ({
          id: `track-${index + 1}`,
          name: ["KICK", "SNARE", "HAT", "PERC"][index],
          kind: ["kick", "snare", "hat", "perc"][index],
          length: steps.length,
          muted: false,
          stepIndex: 0,
          steps: steps.map((on) => ({ on, note: "C3", velocity: 100, accent: false, slide: false, probability: 100 })),
        })),
      },
      pedalboard: {
        busMode: "SYNTH_ONLY",
        trimGainScalingPct: 80,
        softLimiterDb: -0.5,
        masterVolPct: effectAmounts.master,
        fxChain,
      },
      loopzMetadata: { bars: 4, bpm, playbackLevelPct: 80, clickEnabled: true, hasBuffer: false, state: "STANDBY", layers: [], layerEdits: loopzLayers.map((layer) => ({ ...layer })) },
      mockupLayerEdits: loopzLayers.map((layer) => ({ ...layer })),
      midiCcMap: [],
      uiConfig: { theme: "dark", studioScale: 1, orientation },
      mockupNotice: "Prototype export; captured LOOPZ audio is not embedded.",
    };
    downloadJson(`${safeFileStem(projectName)}.420`, studioBundle);
    showToast("Studio .420 file exported");
  };

  const importStudioFile = (kind: "loopz" | "project") => async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const root = isRecord(parsed) ? parsed : null;
      if (!root) throw new Error("The selected file does not contain a session object.");
      const importedLayers = findImportedLayers(parsed);
      if (kind === "project" && root.format !== "stompflow-studios-420") {
        throw new Error("Choose a StompFlow .420 studio project.");
      }
      if (kind === "loopz" && !importedLayers) {
        throw new Error("No LOOPZ layers were found in this file.");
      }
      if (importedLayers) {
        const nextLayers = importedLayers.slice(0, 8).map((layer, index) => normalizeLayer(layer, index));
        setLoopzLayers(nextLayers);
        setSelectedLayerId(nextLayers[0]?.id ?? null);
      }
      if (kind === "project") {
        if (typeof root.projectName === "string") setProjectName(root.projectName.slice(0, 36));
        const sequencer = isRecord(root.sequencer) ? root.sequencer : {};
        if (sequencer.bpm !== undefined) setBpm(clampValue(sequencer.bpm, 40, 240, bpm));
        const synth = isRecord(root.synth) ? root.synth : {};
        const importedPatch = presets.findIndex((item) => item.code === synth.bankCode || item.name === synth.patchName);
        if (importedPatch >= 0) setPresetIndex(importedPatch);
      }
      const capNote = importedLayers && importedLayers.length > 8 ? " · first 8 layers loaded" : "";
      showToast(`${kind === "loopz" ? "LOOPZ" : ".420"} imported${capNote}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not read this file");
    } finally {
      input.value = "";
    }
  };

  const changePreset = (direction: number) => {
    setPresetIndex((index) => (index + direction + presets.length) % presets.length);
  };

  const toggleRecording = () => {
    if (recording) {
      setRecording(false);
      if (loopzLayers.length < 8) {
        const layer = normalizeLayer({ id: `recorded-${Date.now()}`, name: `Layer ${String(loopzLayers.length + 1).padStart(2, "0")}`, durationSeconds: 8.4 }, loopzLayers.length);
        setLoopzLayers((layers) => [...layers, layer]);
        setSelectedLayerId(layer.id);
      }
      showToast("Demo layer added; no audio was captured");
    } else {
      if (loopzLayers.length >= 8) {
        showToast("LOOPZ holds up to 8 layers");
        return;
      }
      setRecording(true);
      showToast("Demo record state only; no audio is captured");
    }
  };

  const toggleStep = (trackIndex: number, stepIndex: number) => {
    setSequenceTracks((current) => current.map((track, index) => index === trackIndex
      ? track.map((active, step) => step === stepIndex ? !active : active)
      : track));
  };

  const toggleFavorite = (code: string) => {
    setFavoritePatches((current) => current.includes(code)
      ? current.filter((item) => item !== code)
      : [...current, code]);
  };

  const filteredPresets = presets.filter((item) => `${item.name} ${item.type} ${item.code}`.toLowerCase().includes(libraryQuery.toLowerCase()));
  const isRotated = orientation === "landscape" && viewportIsPortrait;
  const tabs = [
    { label: "Synth", icon: "⌁" },
    { label: "Sequence", icon: "▤" },
    { label: "Effects", icon: "⌘" },
    { label: "LOOPZ", icon: "◉" },
    { label: "Library", icon: "▦" },
    { label: "Projects", icon: "◫" },
  ];
  const pageCopy: Record<string, { title: string; subtitle: string; eyebrow: string; chip: string }> = {
    Synth: { title: "Synth", subtitle: "DW-8000 voice engine · touch play", eyebrow: "STOMPFLOW STUDIOS / DW-8000", chip: `${presets.length} FACTORY VOICES` },
    Sequence: { title: "Sequence", subtitle: "Four tracks. One pocket. Your pattern.", eyebrow: "JAMFLOW AD-202 / 24 PPQN", chip: `${bpm} BPM` },
    Effects: { title: "Pedalboard", subtitle: "Shape the shared signal, then save it with the session.", eyebrow: "STOMPFLOW / SIGNAL PATH", chip: "3 PEDALS" },
    LOOPZ: { title: "LOOPZ", subtitle: "Arrange session layers. Audio capture is unavailable in this visual prototype.", eyebrow: "STOMPFLOW STUDIOS / LOOPZ PREVIEW", chip: `${loopzLayers.length} LAYERS` },
    Library: { title: "Library", subtitle: "Patches and patterns, ready for the next session.", eyebrow: "LOCAL STUDIO / PATCH BANK", chip: `${presets.length} FACTORY VOICES` },
    Projects: { title: "Projects", subtitle: "Keep the whole session portable in .420.", eyebrow: "STOMPFLOW STUDIOS / PROJECTS", chip: "OFFLINE" },
  };
  const copy = pageCopy[activeTab];

  const performanceDeck = (
    <section
      className={`sf-panel sf-performance-panel deck-${performanceDeckSize} ${performanceDeckDetached ? "is-detached" : ""} ${rackCollapsed.includes("Performance Deck") ? "rack-pane-collapsed" : ""}`}
      aria-label="Performance Deck"
      style={{ order: rackOrder.indexOf("Performance Deck") }}
    >
      <div className="sf-section-head sf-panel-title sf-performance-heading">
        <div>
          <span className="sf-section-title">Performance deck</span>
          <span className="sf-section-meta">PITCH · MOD · TOUCH KEYS</span>
        </div>
        <div className="sf-performance-tools">
          <div className="sf-deck-size" role="group" aria-label="Performance deck size">
            {(["compact", "standard", "large"] as const).map((size) => (
              <button key={size} className={performanceDeckSize === size ? "selected" : ""} aria-label={`${size} performance deck size`} aria-pressed={performanceDeckSize === size} onClick={() => setPerformanceDeckSize(size)}>{size === "compact" ? "S" : size === "standard" ? "M" : "L"}</button>
            ))}
          </div>
          {performanceDeckDetached && (
            <button
              className="sf-deck-move"
              aria-label="Move detached performance deck"
              onPointerDown={startPerformanceDeckDrag}
              onPointerMove={movePerformanceDeck}
              onPointerUp={endPerformanceDeckDrag}
              onPointerCancel={endPerformanceDeckDrag}
              onKeyDown={(event) => {
                const delta = event.shiftKey ? 5 : 2;
                if (event.key === "ArrowLeft") setPerformanceDeckPosition((position) => ({ ...position, left: Math.max(8, position.left - delta) }));
                if (event.key === "ArrowRight") setPerformanceDeckPosition((position) => ({ ...position, left: Math.min(92, position.left + delta) }));
                if (event.key === "ArrowUp") setPerformanceDeckPosition((position) => ({ ...position, top: Math.max(12, position.top - delta) }));
                if (event.key === "ArrowDown") setPerformanceDeckPosition((position) => ({ ...position, top: Math.min(88, position.top + delta) }));
              }}
            >MOVE</button>
          )}
          <button className="sf-deck-detach" aria-pressed={performanceDeckDetached} onClick={() => setPerformanceDeckDetached((detached) => !detached)}>{performanceDeckDetached ? "DOCK" : "DETACH"}</button>
        </div>
      </div>
      <div className="sf-wheel-deck">
        {[
          { label: "PITCH", target: pitchTarget, setTarget: setPitchTarget, value: pitchWheelValue, setValue: setPitchWheelValue, options: ["PITCH BEND", "OSC 2 TUNE", "FILTER CUTOFF"] },
          { label: "MOD", target: modTarget, setTarget: setModTarget, value: modWheelValue, setValue: setModWheelValue, options: ["LFO PITCH", "LFO FILTER", "FILTER CUTOFF", "RESONANCE", "DELAY MIX"] },
        ].map((wheel) => (
          <div className="sf-wheel-unit" key={wheel.label}>
            <div className="sf-wheel-title"><b>{wheel.label}</b><span>{wheel.value}%</span></div>
            <div className="sf-wheel-body">
              <div className={`sf-wheel-track ${wheel.label === "PITCH" ? "pitch" : "mod"}`}>
                <input className="sf-wheel-range" aria-label={`${wheel.label} performance wheel value`} aria-valuetext={`${wheel.value} percent`} type="range" min="0" max="100" step="1" value={wheel.value} style={{ "--pct": `${wheel.value}%` } as CSSProperties} onChange={(event) => wheel.setValue(Number(event.target.value))} />
              </div>
              <label className="sf-wheel-label">ASSIGN TO
                <select aria-label={`${wheel.label} wheel assignment`} value={wheel.target} onChange={(event) => wheel.setTarget(event.target.value)}>
                  {wheel.options.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            </div>
          </div>
        ))}
        <div className="sf-bend-ranges" role="group" aria-label="Pitch bend range">
          <span>PITCH BEND RANGE</span>{[2, 5, 12, 24].map((range) => <button key={range} className={bendRange === range ? "selected" : ""} aria-pressed={bendRange === range} onClick={() => setBendRange(range)}>±{range}</button>)}
        </div>
      </div>
      <div className="sf-performance-keys sf-keyboard-panel">
        <div className="sf-keyboard-top">
          <div className="sf-octave-control">
            <span>OCTAVE</span>
            <button aria-label="Lower octave" onClick={() => setOctave(Math.max(1, octave - 1))}>−</button>
            <b>C{octave}</b>
            <button aria-label="Raise octave" onClick={() => setOctave(Math.min(7, octave + 1))}>+</button>
          </div>
          <span className="sf-hold-hint">HOLD A KEY</span>
        </div>
        <div className="sf-keybed">
          {["C", "D", "E", "F", "G", "A", "B"].map((note, index) => (
            <button key={note} className={`sf-white-key ${heldKey === index * 2 ? "is-held" : ""}`} onPointerDown={() => setHeldKey(index * 2)} onPointerUp={() => setHeldKey(null)} onPointerLeave={() => setHeldKey(null)} aria-label={`Play ${note}${octave}`}>{note}</button>
          ))}
          {blackKeyNotes.map((note, index) => (
            <button key={note} className={`sf-black-key ${heldKey === note ? "is-held" : ""}`} style={{ left: ["9.15%", "23.45%", "51.95%", "66.25%", "80.55%"][index] }} onPointerDown={() => setHeldKey(note)} onPointerUp={() => setHeldKey(null)} onPointerLeave={() => setHeldKey(null)} aria-label={`Play black key ${note}`} />
          ))}
        </div>
      </div>
    </section>
  );

  const synthWorkspace = (
    <div className={`sf-synth-grid rack-${rackSize}`}>
      <section className={`sf-voice-card ${rackCollapsed.includes("Voice Bank") ? "rack-pane-collapsed" : ""}`} style={{ order: rackOrder.indexOf("Voice Bank") }}>
        <div className="sf-voice-top">
          <span className="sf-label-mini">ACTIVE VOICE <span className="sf-count">{String(presetIndex + 1).padStart(2, "0")} / {presets.length}</span></span>
          <button className="sf-round sf-small-round" aria-label={voiceOpen ? "Close factory voice picker" : "Open factory voice picker"} aria-expanded={voiceOpen} onClick={() => setVoiceOpen(!voiceOpen)}>{voiceOpen ? "⌃" : "⌄"}</button>
        </div>
        <div className="sf-voice-main">
          <div className="sf-patch-ident">
            <span className="sf-patch-code">{preset.code}</span>
            <span className="sf-patch-name">{preset.name}</span>
            <span className="sf-patch-type">{preset.type}</span>
          </div>
          <div className="sf-patch-arrows">
            <button className="sf-arrow" aria-label="Previous voice" onClick={() => changePreset(-1)}>‹</button>
            <button className="sf-arrow" aria-label="Next voice" onClick={() => changePreset(1)}>›</button>
          </div>
        </div>
        <div className="sf-wave" aria-label={`${preset.name} illustrative waveform preview`}>
          {voiceWaveform.map((height, index) => <span key={index} style={{ "--h": `${height}px` } as CSSProperties} />)}
        </div>
        <div className="sf-voice-footer">
          <span>DW-8000 <strong>·</strong> FACTORY BANK · {presets.length} VOICES</span>
          <span><strong>◉</strong> PREVIEW</span>
        </div>
        {voiceOpen && (
          <div className="sf-voice-list" role="listbox" aria-label="Factory voice bank">
            {presets.map((item, index) => (
              <button key={item.code} role="option" aria-selected={index === presetIndex} className={`sf-voice-option ${index === presetIndex ? "selected" : ""}`} onClick={() => { setPresetIndex(index); setVoiceOpen(false); }}>
                <span><b>{item.code}</b>{item.name}</span>
                <small>{item.type}</small>
              </button>
            ))}
          </div>
        )}
      </section>

      {!performanceDeckDetached && performanceDeck}

      <section className={`sf-panel sf-matrix-full ${rackCollapsed.includes("Synthesis Matrix") ? "rack-pane-collapsed" : ""}`} style={{ order: rackOrder.indexOf("Synthesis Matrix") }}>
        <div className="sf-section-head sf-panel-title"><span className="sf-section-title">Synthesis matrix · 23 parameters</span><span className="sf-section-meta">EDITABLE PREVIEW PARAMETERS</span></div>
        {[
          { title: "OSCILLATORS · DWGS", controls: [["OSC 1 WAVE", "osc1Wave", 1, 16], ["OSC 2 WAVE", "osc2Wave", 1, 16], ["OSC 2 INTERVAL", "osc2Interval", -24, 24], ["OSC 2 DETUNE", "osc2Detune", -50, 50], ["OSC BLEND", "oscMix", 0, 100], ["NOISE", "noiseLevel", -60, 0]] },
          { title: "FILTER · ENVELOPE", controls: [["CUTOFF", "cutoff", 40, 12000], ["RESONANCE", "resonance", 0, 15], ["FILTER ENV", "filterEnv", -12, 12], ["FILTER ATTACK", "filterAttack", 0, 3], ["FILTER DECAY", "filterDecay", 0, 4], ["FILTER SUSTAIN", "filterSustain", 0, 100], ["FILTER RELEASE", "filterRelease", 0, 4]] },
          { title: "AMPLIFIER ENVELOPE", controls: [["AMP ATTACK", "ampAttack", 0, 3], ["AMP DECAY", "ampDecay", 0, 4], ["AMP SUSTAIN", "ampSustain", 0, 100], ["AMP RELEASE", "ampRelease", 0, 4]] },
          { title: "MODULATION GENERATOR", controls: [["LFO RATE", "lfoRate", 0, 20], ["PITCH DEPTH", "pitchDepth", 0, 100], ["FILTER DEPTH", "filterDepth", 0, 4000]] },
          { title: "VOICE DELAY", controls: [["TIME", "delayTime", 0, 1.2], ["FEEDBACK", "feedback", 0, 80], ["WET MIX", "wetMix", 0, 100]] },
        ].map((section) => (
          <div className="sf-matrix-section" key={section.title}>
            <h3>{section.title}</h3><div className="sf-matrix-controls">
              {section.controls.map(([label, key, min, max]) => {
                const id = String(key);
                const value = id === "cutoff" ? cutoff * 120 : id === "resonance" ? resonance / 10 : matrixValues[id] ?? 0;
                const pct = ((value - Number(min)) / (Number(max) - Number(min))) * 100;
                return <label className="sf-matrix-control" key={id}><span>{label}<b>{Number(value.toFixed(2))}</b></span><input aria-label={String(label)} type="range" min={min} max={max} step={id.toLowerCase().includes("attack") || id.toLowerCase().includes("decay") || id === "delayTime" ? 0.01 : 1} value={value} style={{ "--pct": `${pct}%` } as CSSProperties} onChange={(event) => {
                  const next = Number(event.target.value);
                  if (id === "cutoff") setCutoff(Math.round(next / 120));
                  else if (id === "resonance") setResonance(Math.round(next * 10));
                  else setMatrixValues((values) => ({ ...values, [id]: next }));
                }} /></label>;
              })}
            </div>
          </div>
        ))}
      </section>

      <section className={`sf-panel sf-arp-card ${rackCollapsed.includes("Arpeggiator") ? "rack-pane-collapsed" : ""}`} style={{ order: rackOrder.indexOf("Arpeggiator") }}>
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Arpeggiator</span>
          <span className="sf-section-meta">CLOCK · {bpm} BPM</span>
        </div>
        <div className="sf-arp-row">
          {["OFF", "UP", "DOWN", "UP/DOWN"].map((mode) => <button key={mode} className={`sf-arp-btn ${arp === mode ? "active" : ""}`} aria-pressed={arp === mode} onClick={() => setArp(mode)}>{mode}</button>)}
        </div>
        <div className="sf-arp-settings">
          <label>RATE<select aria-label="Arpeggiator rate" value={arpRate} onChange={(event) => setArpRate(event.target.value)}>{["1/4", "1/8", "1/16", "1/32"].map((rate) => <option key={rate}>{rate}</option>)}</select></label>
          <label>OCTAVES<select aria-label="Arpeggiator octave range" value={arpOctaves} onChange={(event) => setArpOctaves(Number(event.target.value))}>{[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
          <button className={`sf-arp-latch ${arpLatch ? "active" : ""}`} aria-pressed={arpLatch} onClick={() => setArpLatch(!arpLatch)}>LATCH {arpLatch ? "ON" : "OFF"}</button>
        </div>
        <div className="sf-arp-note"><span className="sf-mint-dot" /> {arpLatch ? "LATCH ON" : "LATCH OFF"} <span>·</span> {arpOctaves} OCTAVE{arpOctaves > 1 ? "S" : ""} <span>·</span> {arpRate}</div>
      </section>
      <section className="sf-panel sf-rack-tools" style={{ order: 4 }}>
        <div className="sf-section-head sf-panel-title"><span className="sf-section-title">Rack layout</span><span className="sf-section-meta">MOVABLE PANELS · LOCAL PREVIEW</span></div>
        <div className="sf-rack-tool-actions"><button onClick={() => setRackSize(rackSize === "compact" ? "standard" : rackSize === "standard" ? "tall" : "compact")}>RACK SIZE · {rackSize.toUpperCase()}</button><span>MOVE · COLLAPSE · RESET</span></div>
        <div className="sf-rack-order">{rackOrder.map((pane, index) => <div key={pane} className={rackCollapsed.includes(pane) ? "collapsed" : ""}><b>{String(index + 1).padStart(2, "0")} / {pane}</b><span>{rackCollapsed.includes(pane) ? "COLLAPSED" : "OPEN"}</span><button aria-label={`Move ${pane} earlier`} disabled={!index} onClick={() => moveRackPane(pane, -1)}>↑</button><button aria-label={`Move ${pane} later`} disabled={index === rackOrder.length - 1} onClick={() => moveRackPane(pane, 1)}>↓</button><button aria-expanded={!rackCollapsed.includes(pane)} onClick={() => toggleRackPane(pane)}>{rackCollapsed.includes(pane) ? "EXPAND" : "COLLAPSE"}</button></div>)}</div>
      </section>
    </div>
  );

  const sequenceWorkspace = (
    <div className="sf-sequence-grid">
      <section className="sf-panel sf-sequence-main">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Pattern · Glass Arp</span>
          <span className="sf-section-meta">16 STEPS</span>
        </div>
        <div className="sf-seq-controls">
          <div className="sf-tempo-display"><span>TEMPO</span><b>{bpm}<small> BPM</small></b></div>
          <input aria-label="Tempo" className="sf-slider" type="range" min="40" max="240" value={bpm} onChange={(event) => setBpm(Number(event.target.value))} style={{ "--pct": `${((bpm - 40) / 200) * 100}%` } as CSSProperties} />
          <button className="sf-quiet-button" onClick={() => showToast("Pattern saved to Library")}>SAVE PATTERN</button>
        </div>
        <div className="sf-track-list">
          {["LEAD", "KICK", "PAD", "BASS"].map((track, trackIndex) => (
            <div className="sf-track-row" key={track}>
              <span className={`sf-track-tag track-${trackIndex}`}>{track}</span>
              <div className="sf-step-grid">
                {sequenceTracks[trackIndex].map((enabled, stepIndex) => (
                  <button key={stepIndex} className={`sf-step ${enabled ? `active track-${trackIndex}` : ""} ${stepIndex % 4 === 0 ? "beat" : ""}`} aria-label={`${track}, step ${stepIndex + 1}, ${enabled ? "on" : "off"}`} aria-pressed={enabled} onClick={() => toggleStep(trackIndex, stepIndex)}>
                    <span>{String(stepIndex + 1).padStart(2, "0")}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <aside className="sf-panel sf-pattern-card">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Arrangement</span>
          <span className="sf-section-meta">04 TRACKS</span>
        </div>
        <div className="sf-pattern-summary">
          <div><span>SWING</span><b>12%</b></div>
          <div><span>OUTPUT</span><b>STEREO</b></div>
          <div><span>CLOCK</span><b>24 PPQN</b></div>
        </div>
        <button className="sf-action-button secondary" aria-expanded={pianoRollOpen} onClick={() => setPianoRollOpen(!pianoRollOpen)}>OPEN DETACHED PIANO ROLL <span>↗</span></button>
      </aside>
    </div>
  );

  const effectsWorkspace = (
    <div className="sf-effects-layout">
      <section className="sf-panel sf-bus-card">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Input bus</span>
          <span className="sf-section-meta">SIGNAL ROUTE</span>
        </div>
        <div className="sf-bus-options">
          {["SYNTH ONLY", "GUITAR LINE", "HYBRID MIX"].map((mode, index) => (
            <button key={mode} className={`sf-bus-option ${index === 0 ? "selected" : ""}`} onClick={() => showToast(`${mode} selected`)}>{mode}</button>
          ))}
        </div>
        <div className="sf-signal-path">
          <span>TRIM</span><i>›</i><span className={effectState.drive ? "lit" : ""}>DRIVE</span><i>›</i><span className={effectState.chorus ? "lit" : ""}>CHORUS</span><i>›</i><span className={effectState.reverb ? "lit" : ""}>REVERB</span><i>›</i><span>MASTER</span>
        </div>
        <label className="sf-dial-card sf-master-control">
          <span className="sf-dial-head">Master level <b className="sf-dial-value">{effectAmounts.master}%</b></span>
          <input aria-label="Master level" className="sf-slider" type="range" min="0" max="100" value={effectAmounts.master} onChange={(event) => setEffectAmounts({ ...effectAmounts, master: Number(event.target.value) })} style={{ "--pct": `${effectAmounts.master}%` } as CSSProperties} />
        </label>
      </section>
      <div className="sf-pedal-grid">
        {[
          { key: "drive", name: "OVERDRIVE", note: "WARM CLIP", value: effectAmounts.drive, suffix: "%", tint: "pink" },
          { key: "chorus", name: "STEREO CHORUS", note: "WIDE / SLOW", value: effectAmounts.chorus, suffix: "%", tint: "mint" },
          { key: "reverb", name: "REVERB", note: "ROOM TAIL", value: effectAmounts.reverb, suffix: "%", tint: "pink" },
        ].map((pedal) => (
          <section className={`sf-panel sf-pedal ${effectState[pedal.key as keyof typeof effectState] ? "engaged" : ""}`} key={pedal.key}>
            <div className="sf-pedal-top">
              <div className={`sf-pedal-mark ${pedal.tint}`}>{pedal.key === "drive" ? "OD" : pedal.key === "chorus" ? "CH" : "RV"}</div>
              <span className={`sf-pedal-state ${effectState[pedal.key as keyof typeof effectState] ? "on" : ""}`}>{effectState[pedal.key as keyof typeof effectState] ? "ACTIVE" : "BYPASS"}</span>
            </div>
            <div className="sf-pedal-name">{pedal.name}</div>
            <div className="sf-pedal-note">{pedal.note}</div>
            <label className="sf-dial-card sf-pedal-control">
              <span className="sf-dial-head">Mix <b className="sf-dial-value">{pedal.value}{pedal.suffix}</b></span>
              <input aria-label={`${pedal.name} mix`} className="sf-slider" type="range" min="0" max="100" value={pedal.value} onChange={(event) => setEffectAmounts({ ...effectAmounts, [pedal.key]: Number(event.target.value) })} style={{ "--pct": `${pedal.value}%` } as CSSProperties} />
            </label>
            <button className={`sf-quiet-button ${effectState[pedal.key as keyof typeof effectState] ? "active" : ""}`} onClick={() => setEffectState({ ...effectState, [pedal.key]: !effectState[pedal.key as keyof typeof effectState] })}>
              {effectState[pedal.key as keyof typeof effectState] ? "BYPASS PEDAL" : "ENGAGE PEDAL"}
            </button>
          </section>
        ))}
      </div>
    </div>
  );

  const loopzWorkspace = (
    <div className="sf-loopz-layout">
      <section className="sf-panel sf-loopz-console">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Session rings</span>
          <span className="sf-section-meta">LOCAL AUDIO</span>
        </div>
        <div ref={loopRingRef} className={`sf-loop-ring ${recording ? "recording" : ""}`}>
          <div className="sf-ring-outer"><div className="sf-ring-middle"><div className="sf-ring-core"><span>{recording ? "REC" : "READY"}</span><b>{loopzLayers.length}<small> / 8</small></b><i>LAYERS</i></div></div></div>
          <div className="sf-loop-orbit orbit-one" />
          <div className="sf-loop-orbit orbit-two" />
          {loopzLayers.map((layer, index) => {
            const angle = (layer.offsetPct / 100) * Math.PI * 2;
            const radius = (orientation === "landscape" ? 43 : 54) - index * 10;
            const accent = index % 2 === 0 ? "var(--sf-pink)" : "var(--sf-mint)";
            return (
              <button
                key={layer.id}
                className={`sf-ring-handle ${selectedLayerId === layer.id ? "selected" : ""} ${layer.muted ? "muted" : ""}`}
                style={{ left: `calc(50% + ${Math.sin(angle) * radius}px)`, top: `calc(50% - ${Math.cos(angle) * radius}px)`, "--handle-accent": accent } as CSSProperties}
                role="slider"
                aria-label={`${layer.name} start offset`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(layer.offsetPct)}
                aria-valuetext={`${Math.round(layer.offsetPct)} percent`}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setSelectedLayerId(layer.id);
                  updateLayerOffsetFromPointer(layer.id, event);
                }}
                onPointerMove={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) updateLayerOffsetFromPointer(layer.id, event);
                }}
                onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowUp") updateLoopzLayer(layer.id, { offsetPct: (layer.offsetPct + 1) % 100 });
                  if (event.key === "ArrowLeft" || event.key === "ArrowDown") updateLoopzLayer(layer.id, { offsetPct: (layer.offsetPct + 99) % 100 });
                }}
              >{index + 1}</button>
            );
          })}
        </div>
        <div className="sf-loop-actions">
          <button className={`sf-action-button ${recording ? "recording" : ""}`} disabled={!recording && loopzLayers.length >= 8} onClick={toggleRecording}>{recording ? "STOP DEMO TAKE" : "RECORD DEMO LAYER"} <span>{recording ? "■" : "●"}</span></button>
          <button className="sf-action-button secondary" disabled={loopzLayers.length >= 8} onClick={addLoopzLayer}>ADD LAYER <span>＋</span></button>
        </div>
        <div className="sf-file-transfer">
          <div className="sf-transfer-heading"><span>FILE TRANSFER</span><small>OFFLINE · LOCAL</small></div>
          <div className="sf-transfer-row">
            <span className="sf-transfer-format"><b>LOOPZ PACK</b><small>.loopz · metadata only here</small></span>
            <button className="sf-file-button import" aria-label="Import .loopz pack" onClick={() => loopzImportRef.current?.click()}>IMPORT</button>
            <button className="sf-file-button export" disabled={!loopzLayers.length} onClick={exportLoopzFile}>EXPORT</button>
          </div>
          <div className="sf-transfer-row">
            <span className="sf-transfer-format"><b>WAV MIX</b><small>Audio render unavailable in prototype</small></span>
            <button className="sf-file-button import" disabled>WAV MIX</button>
            <button className="sf-file-button export" onClick={() => showToast("WAV mix export needs real captured audio; unavailable in this prototype")}>EXPORT</button>
          </div>
          <div className="sf-transfer-row">
            <span className="sf-transfer-format"><b>FULL STUDIO SESSION</b><small>StompFlow v4.2.0 · .420</small></span>
            <button className="sf-file-button import" onClick={() => projectImportRef.current?.click()}>IMPORT</button>
            <button className="sf-file-button export" onClick={exportStudioFile}>EXPORT</button>
          </div>
          <small className="sf-transfer-note">Prototype notice: LOOPZ exports contain editable layer metadata only. No recorded audio is captured or embedded; WAV mix is not rendered.</small>
          <input ref={loopzImportRef} className="sf-hidden-file-input" type="file" accept=".loopz,.420,.json,application/json" aria-label="Import LOOPZ layer file" onChange={importStudioFile("loopz")} />
        </div>
        <div className="sf-local-note"><span className="sf-mint-dot" /> DEMO SESSION · AUDIO CAPTURE UNAVAILABLE</div>
      </section>
      <section className="sf-panel sf-layer-panel">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Layer stack</span>
          <button className="sf-quiet-button" disabled={!loopzLayers.length} onClick={() => {
            if (loopzLayers.length && window.confirm("Clear every layer in this LOOPZ session?")) {
              setLoopzLayers([]);
              setSelectedLayerId(null);
              setRecording(false);
              showToast("Session cleared");
            }
          }}>CLEAR</button>
        </div>
        {loopzLayers.length === 0 ? (
          <div className="sf-empty-state"><span>◌</span><b>No layers yet</b><small>Record a take to start the loop.</small></div>
        ) : loopzLayers.map((layer, index) => (
          <div className={`sf-layer-row ${selectedLayerId === layer.id ? "selected" : ""}`} key={layer.id}>
            <button className="sf-layer-select" aria-pressed={selectedLayerId === layer.id} aria-label={`Edit ${layer.name}`} onClick={() => setSelectedLayerId(layer.id)}>
              <span className="sf-layer-info"><b>{String(index + 1).padStart(2, "0")} · {layer.name}</b><span className="sf-layer-wave">{waveform.slice(index * 5, index * 5 + 18).map((height, bar) => <i key={bar} style={{ height: `${Math.max(4, height * 0.7)}px` }} />)}</span></span>
              <span className="sf-layer-time">{formatLayerDuration(layer.durationSeconds)}<small>{Math.round(layer.offsetPct)}% START</small></span>
            </button>
            <button className={`sf-layer-mute ${layer.muted ? "muted" : ""}`} aria-label={layer.muted ? `Unmute ${layer.name}` : `Mute ${layer.name}`} aria-pressed={layer.muted} onClick={() => updateLoopzLayer(layer.id, { muted: !layer.muted })}>{layer.muted ? "×" : "◖"}</button>
            <button className="sf-layer-delete" aria-label={`Remove ${layer.name}`} onClick={() => removeLoopzLayer(layer.id)}>×</button>
          </div>
        ))}
        {selectedLayer && (
          <div className="sf-layer-editor">
            <div className="sf-layer-editor-heading"><span>EDIT LAYER {String(loopzLayers.findIndex((layer) => layer.id === selectedLayer.id) + 1).padStart(2, "0")}</span><small>LOOPZ MIXER</small></div>
            <label className="sf-layer-name-field">NAME<input aria-label="Layer name" maxLength={36} value={selectedLayer.name} onChange={(event) => updateLoopzLayer(selectedLayer.id, { name: event.target.value })} /></label>
            <div className="sf-layer-control-grid">
              <label className="sf-layer-control"><span>LEVEL <b>{selectedLayer.volumePct}%</b></span><input aria-label="Layer volume" type="range" min="0" max="100" step="1" value={selectedLayer.volumePct} onChange={(event) => updateLoopzLayer(selectedLayer.id, { volumePct: Number(event.target.value) })} /></label>
              <label className="sf-layer-control"><span>START OFFSET <b>{Math.round(selectedLayer.offsetPct)}%</b></span><input aria-label="Layer start offset" type="range" min="0" max="100" step="1" value={selectedLayer.offsetPct} onChange={(event) => updateLoopzLayer(selectedLayer.id, { offsetPct: Number(event.target.value) })} /></label>
              <label className="sf-layer-control"><span>FILTER <b>{selectedLayer.filterHz >= 1000 ? `${(selectedLayer.filterHz / 1000).toFixed(1)}k` : selectedLayer.filterHz} Hz</b></span><input aria-label="Layer filter" type="range" min="80" max="20000" step="80" value={selectedLayer.filterHz} onChange={(event) => updateLoopzLayer(selectedLayer.id, { filterHz: Number(event.target.value) })} /></label>
              <label className="sf-layer-control"><span>DRIVE <b>{selectedLayer.distortionPct}%</b></span><input aria-label="Layer drive" type="range" min="0" max="100" step="1" value={selectedLayer.distortionPct} onChange={(event) => updateLoopzLayer(selectedLayer.id, { distortionPct: Number(event.target.value) })} /></label>
              <label className="sf-layer-control"><span>FADE IN <b>{selectedLayer.fadeInPct}%</b></span><input aria-label="Layer fade in" type="range" min="0" max="100" step="1" value={selectedLayer.fadeInPct} onChange={(event) => updateLoopzLayer(selectedLayer.id, { fadeInPct: Number(event.target.value) })} /></label>
              <label className="sf-layer-control"><span>FADE OUT <b>{selectedLayer.fadePct}%</b></span><input aria-label="Layer fade out" type="range" min="0" max="100" step="1" value={selectedLayer.fadePct} onChange={(event) => updateLoopzLayer(selectedLayer.id, { fadePct: Number(event.target.value) })} /></label>
            </div>
            <div className="sf-layer-order-actions">
              <button disabled={loopzLayers.findIndex((layer) => layer.id === selectedLayer.id) === 0} onClick={() => moveLoopzLayer(selectedLayer.id, -1)}>MOVE EARLIER</button>
              <button disabled={loopzLayers.findIndex((layer) => layer.id === selectedLayer.id) === loopzLayers.length - 1} onClick={() => moveLoopzLayer(selectedLayer.id, 1)}>MOVE LATER</button>
            </div>
          </div>
        )}
        <div className="sf-loop-footer"><span>4 BARS</span><span>SYNC {bpm} BPM</span><span>.420 READY</span></div>
      </section>
    </div>
  );

  const libraryWorkspace = (
    <div className="sf-library-layout">
      <section className="sf-panel sf-library-tools">
        <div className="sf-library-switch">
          <button className={libraryMode === "patches" ? "selected" : ""} onClick={() => setLibraryMode("patches")}>PATCHES <span>{presets.length}</span></button>
          <button className={libraryMode === "patterns" ? "selected" : ""} onClick={() => setLibraryMode("patterns")}>PATTERNS <span>08</span></button>
        </div>
        <label className="sf-search"><span>⌕</span><input aria-label="Search library" placeholder="Search this library" value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} /></label>
      </section>
      {libraryMode === "patches" ? (
        <div className="sf-library-list">
          {filteredPresets.map((item, index) => (
            <article className={`sf-library-item ${index === presetIndex ? "loaded" : ""}`} key={item.code}>
              <button className="sf-library-load" onClick={() => { setPresetIndex(presets.findIndex((patch) => patch.code === item.code)); showToast(`${item.name} loaded`); }}>
                <span className="sf-library-code">{item.code}</span>
                <span className="sf-library-copy"><b>{item.name}</b><small>{item.type}</small></span>
                <span className={`sf-loaded-tag ${index === presetIndex ? "on" : ""}`}>{index === presetIndex ? "LOADED" : "FACTORY"}</span>
              </button>
              <button className={`sf-favorite ${favoritePatches.includes(item.code) ? "active" : ""}`} aria-label={favoritePatches.includes(item.code) ? `Unfavorite ${item.name}` : `Favorite ${item.name}`} onClick={() => toggleFavorite(item.code)}>{favoritePatches.includes(item.code) ? "★" : "☆"}</button>
            </article>
          ))}
          {filteredPresets.length === 0 && <div className="sf-empty-state"><span>⌕</span><b>No matching patches</b><small>Try a different name or category.</small></div>}
        </div>
      ) : (
        <div className="sf-pattern-list">
          {["Glass Arp", "Chrome Drums", "Slow Halo"].filter((name) => name.toLowerCase().includes(libraryQuery.toLowerCase())).map((name, index) => (
            <button className="sf-pattern-library-item" key={name} onClick={() => { setBpm([124, 108, 92][index]); showToast(`${name} pattern loaded`); }}>
              <span className="sf-pattern-icon">▤</span><span><b>{name}</b><small>{[124, 108, 92][index]} BPM · 4 TRACKS · 16 STEPS</small></span><span className="sf-arrow">›</span>
            </button>
          ))}
        </div>
      )}
      <button className="sf-action-button sf-library-save" onClick={() => showToast(libraryMode === "patches" ? "Current patch saved to Library" : "Current pattern saved to Library")}>SAVE CURRENT {libraryMode === "patches" ? "PATCH" : "PATTERN"} <span>+</span></button>
    </div>
  );

  const projectsWorkspace = (
    <div className="sf-projects-layout">
      <section className="sf-panel sf-project-current">
        <div className="sf-section-head sf-panel-title">
          <span className="sf-section-title">Active session</span>
          <span className="sf-local-tag"><span className="sf-mint-dot" /> OFFLINE</span>
        </div>
        <label className="sf-project-label" htmlFor="sf-project-name">PROJECT TITLE</label>
        <input id="sf-project-name" className="sf-project-input" value={projectName} maxLength={36} onChange={(event) => setProjectName(event.target.value)} />
        <div className="sf-project-actions">
          <button className="sf-action-button" onClick={() => { const name = projectName.trim() || `Session ${projects.length + 1}`; setProjects((items) => [`${name} — just now`, ...items]); showToast("Snapshot saved on this device"); }}>SAVE SNAPSHOT <span>⌑</span></button>
          <button className="sf-action-button secondary" onClick={exportStudioFile}>EXPORT .420 <span>↗</span></button>
        </div>
        <div className="sf-format-card"><span className="sf-format-mark">.420</span><div><b>STOMPFLOW STUDIOS · V4.2.0</b><small>Patch · sequence · pedalboard · LOOPZ audio</small></div></div>
      </section>
      <section className="sf-panel sf-saved-projects">
        <div className="sf-section-head sf-panel-title"><span className="sf-section-title">On this device</span><span className="sf-section-meta">{projects.length} SAVED</span></div>
        <div className="sf-project-list">
          {projects.map((project, index) => (
            <div className="sf-project-row" key={`${project}-${index}`}>
              <button onClick={() => { setProjectName(project.split(" — ")[0]); showToast(`Loaded ${project.split(" — ")[0]}`); }}>
                <span className="sf-project-mark">◫</span><span><b>{project.split(" — ")[0]}</b><small>{project.split(" — ")[1]}</small></span>
              </button>
              <button className="sf-delete-project" aria-label={`Remove ${project}`} onClick={() => { setProjects((items) => items.filter((_, itemIndex) => itemIndex !== index)); showToast("Snapshot removed"); }}>×</button>
            </div>
          ))}
          {projects.length === 0 && <div className="sf-empty-state"><span>◫</span><b>No snapshots yet</b><small>Save the active session to keep a local version.</small></div>}
        </div>
        <div className="sf-project-transfer">
          <button className="sf-quiet-button" onClick={() => projectImportRef.current?.click()}>IMPORT .420</button>
          <span>MAX FILE SIZE · 40 MB</span>
        </div>
      </section>
    </div>
  );

  return (
    <main className={`sf-refined ${orientation === "landscape" ? "is-landscape" : ""} ${isRotated ? "is-rotated" : ""}`} data-theme={theme}>
      <div className="sf-device">
        <header className="sf-permanent-header">
          <div className={`sf-transport ${playing ? "is-playing" : ""}`}>
            <div className="sf-transport-state"><span className="sf-live-dot" />{playing ? "RUN" : "IDLE"}</div>
            <div className="sf-transport-controls">
              <button className="sf-transport-btn play" aria-label={playing ? "Pause studio preview" : "Play all studio preview tracks"} onClick={() => setPlaying(!playing)}><span>{playing ? "Ⅱ" : "▶"}</span>PLAY ALL</button>
              <button className="sf-transport-btn stop-all" aria-label="Stop all studio preview activity" onClick={() => { setPlaying(false); setRecording(false); setHeldKey(null); showToast("Studio preview stopped"); }}>■ <span>STOP ALL</span></button>
              <button className={`sf-transport-btn record ${recording ? "recording" : ""}`} aria-label={recording ? "Stop simulated LOOPZ demo layer; audio capture is unavailable" : "Start simulated LOOPZ demo layer; audio capture is unavailable"} onClick={toggleRecording}>● <span>{recording ? "REC…" : "REC"}</span></button>
              <button className="sf-transport-btn option" aria-expanded={optionsOpen} onClick={() => { setOptionsOpen(!optionsOpen); setActiveMenu(null); }}>OPTIONS</button>
            </div>
          </div>
          <div className="sf-utility-menus" role="group" aria-label="Studio controls">
            {(["input", "output", "save", "load"] as const).map((menu) => (
              <button
                key={menu}
                className={activeMenu === menu ? "selected" : ""}
                aria-label={`${menu} menu`}
                aria-expanded={activeMenu === menu}
                onClick={() => setActiveMenu(activeMenu === menu ? null : menu)}
              >
                <span>{menu.toUpperCase()}</span>
                <span className="sf-menu-chevron" aria-hidden="true">{activeMenu === menu ? "⌃" : "⌄"}</span>
              </button>
            ))}
          </div>
          {activeMenu && <div className="sf-menu-popover" role="region" aria-label={`${activeMenu} menu`}>
            {activeMenu === "input" && <><b>INPUT PREVIEW</b><span>On-device audio input is not available in this visual prototype.</span><button onClick={() => showToast("Input routing is a prototype preview")}>SYNTH ONLY · PREVIEW</button></>}
            {activeMenu === "output" && <><b>OUTPUT PREVIEW</b><span>Hardware output is disconnected. No external MIDI or audio device is active.</span><span className="sf-disconnected-tag">DISCONNECTED · PREVIEW</span></>}
            {activeMenu === "save" && <><b>SAVE SESSION</b><button onClick={exportStudioFile}>EXPORT FULL .420 SESSION</button><button onClick={() => showToast("Patch saved in this prototype session")}>SAVE PATCH TO LIBRARY</button></>}
            {activeMenu === "load" && <><b>LOAD SESSION</b><button onClick={() => projectImportRef.current?.click()}>IMPORT .420 SESSION</button><button onClick={() => { setActiveTab("Library"); setActiveMenu(null); }}>OPEN PATCH LIBRARY</button></>}
            <button className="sf-menu-close" aria-label="Close menu" onClick={() => setActiveMenu(null)}>CLOSE</button>
          </div>}
        </header>

        <div className="sf-workspace">
          <div className="sf-page-heading">
            <div><div className="sf-kicker">{copy.eyebrow}</div><div className="sf-page-title">{copy.title}</div><div className="sf-page-sub">{copy.subtitle}</div></div>
            <div className="sf-device-label">{copy.chip}</div>
          </div>
          <div className={`sf-page-content sf-page-${activeTab.toLowerCase()}`}>
             {activeTab === "Synth" && synthWorkspace}
            {activeTab === "Sequence" && <>{sequenceWorkspace}{pianoRollOpen && <section className="sf-panel sf-detached-roll"><div className="sf-section-head sf-panel-title"><span className="sf-section-title">Detached piano roll · Glass Arp</span><button className="sf-quiet-button" onClick={() => setPianoRollOpen(false)}>CLOSE</button></div><div className="sf-roll-grid">{sequenceTracks[0].map((on, step) => <button key={step} aria-pressed={on} className={on ? "on" : ""} onClick={() => toggleStep(0, step)}><span>{String(step + 1).padStart(2, "0")}</span></button>)}</div></section>}</>}
            {activeTab === "Effects" && effectsWorkspace}
            {activeTab === "LOOPZ" && loopzWorkspace}
            {activeTab === "Library" && libraryWorkspace}
            {activeTab === "Projects" && projectsWorkspace}
          </div>
        </div>

        {performanceDeckDetached && (
          <div
            className="sf-detached-performance-layer"
            style={{ left: `${performanceDeckPosition.left}%`, top: `${performanceDeckPosition.top}%` }}
            aria-label="Detached performance deck"
          >
            {performanceDeck}
          </div>
        )}

        {optionsOpen && <div className="sf-options-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOptionsOpen(false); }}>
          <section className="sf-options-panel" role="dialog" aria-modal="true" aria-labelledby="sf-options-title">
            <div className="sf-options-heading"><div><span className="sf-kicker">STOMPFLOW STUDIOS</span><h2 id="sf-options-title">Options</h2></div><button aria-label="Close options" onClick={() => setOptionsOpen(false)}>×</button></div>
            <h3>QUICK NAVIGATION</h3><nav className="sf-quick-nav" aria-label="Studio workspaces">{tabs.map(({ label, icon }) => <button key={label} className={activeTab === label ? "active" : ""} aria-current={activeTab === label ? "page" : undefined} onClick={() => { setActiveTab(label); setOptionsOpen(false); }}><span>{icon}</span>{label}</button>)}</nav>
            <h3>THEME</h3><div className="sf-theme-options">{themeChoices.map((choice) => <button key={choice} className={theme === choice ? "active" : ""} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>{choice.replaceAll("_", " ")}</button>)}</div>
            <h3>ORIENTATION</h3><div className="sf-option-row"><button className={orientation === "portrait" ? "active" : ""} onClick={() => { setOrientationPinned(true); setOrientation("portrait"); }}>PORTRAIT</button><button className={orientation === "landscape" ? "active" : ""} onClick={() => { setOrientationPinned(true); setOrientation("landscape"); }}>LANDSCAPE</button><button onClick={() => setOrientationPinned(false)}>AUTO</button></div>
            <h3>BLE / USB MIDI · HARDWARE PREVIEW</h3><div className="sf-midi-preview"><b>DISCONNECTED · PREVIEW ONLY</b><span>No MIDI hardware is connected in this mockup. Actions below are illustrative and will not scan, connect, or send data.</span><div><button onClick={() => showToast("BLE-MIDI scanning is not available in this visual prototype")}>SCAN BLE-MIDI</button><button onClick={() => showToast("USB MIDI connection is not available in this visual prototype")}>CONNECT USB MIDI</button></div></div>
          </section>
        </div>}
        <input ref={projectImportRef} className="sf-hidden-file-input" type="file" accept=".420,.json,application/json" aria-label="Import StompFlow .420 project" onChange={importStudioFile("project")} />
        {toast && <div role="status" className="sf-toast">{toast}</div>}
      </div>
    </main>
  );
}
