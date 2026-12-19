import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import "./SynthStudioRefined.css";

const presets = [
  { code: "A042", name: "Glass Arp", type: "DIGITAL / PLUCK" },
  { code: "A018", name: "Soft Current", type: "ANALOG / PAD" },
  { code: "B107", name: "Afterglow", type: "DIGITAL / LEAD" },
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
  const [theme, setTheme] = useState<"noir" | "daylight">(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("theme") === "daylight" ? "daylight" : "noir");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(() => {
    if (typeof window === "undefined") return "portrait";
    const requested = new URLSearchParams(window.location.search).get("orientation");
    return requested === "landscape" || requested === "portrait" ? requested : window.innerHeight >= window.innerWidth ? "portrait" : "landscape";
  });
  const [orientationPinned, setOrientationPinned] = useState(() => typeof window !== "undefined" && ["landscape", "portrait"].includes(new URLSearchParams(window.location.search).get("orientation") ?? ""));
  const [viewportIsPortrait, setViewportIsPortrait] = useState(() => typeof window === "undefined" || window.innerHeight >= window.innerWidth);
  const [arp, setArp] = useState("OFF");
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
  const [favoritePatches, setFavoritePatches] = useState(["A042"]);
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
  const preset = presets[presetIndex];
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
      showToast("Take added to LOOPZ");
    } else {
      if (loopzLayers.length >= 8) {
        showToast("LOOPZ holds up to 8 layers");
        return;
      }
      setRecording(true);
      showToast("LOOPZ is recording");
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
    Synth: { title: "Synth", subtitle: "Play, shape, save your sound.", eyebrow: "STOMPFLOW STUDIOS / DW-8000", chip: "VOICE 04" },
    Sequence: { title: "Sequence", subtitle: "Four tracks. One pocket. Your pattern.", eyebrow: "JAMFLOW AD-202 / 24 PPQN", chip: `${bpm} BPM` },
    Effects: { title: "Pedalboard", subtitle: "Shape the shared signal, then save it with the session.", eyebrow: "STOMPFLOW / SIGNAL PATH", chip: "3 PEDALS" },
    LOOPZ: { title: "LOOPZ", subtitle: "Capture, layer, and arrange audio on this device.", eyebrow: "STOMPFLOW STUDIOS / OFFLINE LOOPER", chip: `${loopzLayers.length} LAYERS` },
    Library: { title: "Library", subtitle: "Patches and patterns, ready for the next session.", eyebrow: "LOCAL STUDIO / PATCH BANK", chip: "24 ITEMS" },
    Projects: { title: "Projects", subtitle: "Keep the whole session portable in .420.", eyebrow: "STOMPFLOW STUDIOS / PROJECTS", chip: "OFFLINE" },
  };
  const copy = pageCopy[activeTab];

  const synthWorkspace = (
    <div className="sf-synth-grid">
      <div className="sf-synth-col">
        <section className="sf-voice-card">
          <div className="sf-voice-top">
            <span className="sf-label-mini">ACTIVE VOICE <span className="sf-count">01 / 24</span></span>
            <button className="sf-round sf-small-round" aria-label="Toggle voice bank" onClick={() => setVoiceOpen(!voiceOpen)}>
              {voiceOpen ? "⌃" : "⌄"}
            </button>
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
          <div className="sf-wave" aria-label="Voice waveform">
            {waveform.map((height, index) => <span key={index} style={{ "--h": `${height}px` } as CSSProperties} />)}
          </div>
          <div className="sf-voice-footer">
            <span>DW-8000 <strong>·</strong> FACTORY BANK A</span>
            <span><strong>◉</strong> READY</span>
          </div>
          {voiceOpen && (
            <div className="sf-voice-list">
              {presets.map((item, index) => (
                <button key={item.code} className={`sf-voice-option ${index === presetIndex ? "selected" : ""}`} onClick={() => { setPresetIndex(index); setVoiceOpen(false); }}>
                  <span><b>{item.code}</b>{item.name}</span>
                  <small>{item.type}</small>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="sf-panel sf-keyboard-panel">
          <div className="sf-section-head sf-tight-head">
            <span className="sf-section-title">Performance keys</span>
            <span className="sf-section-meta">TOUCH TO PLAY</span>
          </div>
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
        </section>
      </div>

      <div className="sf-synth-col">
        <section className="sf-panel">
          <div className="sf-section-head sf-panel-title">
            <span className="sf-section-title">Synthesis matrix</span>
            <span className="sf-section-meta">LIVE PARAMETERS</span>
          </div>
          <div className="sf-matrix">
            <label className="sf-dial-card">
              <span className="sf-dial-head">Cutoff <b className="sf-dial-value">{cutoff * 120} Hz</b></span>
              <input aria-label="Cutoff frequency" className="sf-slider" type="range" min="0" max="100" value={cutoff} onChange={(event) => setCutoff(Number(event.target.value))} style={{ "--pct": `${cutoff}%` } as CSSProperties} />
              <span className="sf-scale"><span>LOW</span><span>HIGH</span></span>
            </label>
            <label className="sf-dial-card">
              <span className="sf-dial-head">Resonance <b className="sf-dial-value">{(resonance / 10).toFixed(1)}</b></span>
              <input aria-label="Resonance" className="sf-slider" type="range" min="0" max="100" value={resonance} onChange={(event) => setResonance(Number(event.target.value))} style={{ "--pct": `${resonance}%` } as CSSProperties} />
              <span className="sf-scale"><span>SOFT</span><span>SHARP</span></span>
            </label>
          </div>
        </section>
        <section className="sf-panel sf-arp-card">
          <div className="sf-section-head sf-panel-title">
            <span className="sf-section-title">Arpeggiator</span>
            <span className="sf-section-meta">RATE · 1/16</span>
          </div>
          <div className="sf-arp-row">
            {["OFF", "UP", "DOWN", "UP/DN"].map((mode) => <button key={mode} className={`sf-arp-btn ${arp === mode ? "active" : ""}`} onClick={() => setArp(mode)}>{mode}</button>)}
          </div>
          <div className="sf-arp-note"><span className="sf-mint-dot" /> LATCH OFF <span>·</span> 2 OCTAVES</div>
        </section>
      </div>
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
        <button className="sf-action-button secondary" onClick={() => showToast("Piano roll opened")}>OPEN PIANO ROLL <span>↗</span></button>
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
          <button className={`sf-action-button ${recording ? "recording" : ""}`} disabled={!recording && loopzLayers.length >= 8} onClick={toggleRecording}>{recording ? "STOP & KEEP TAKE" : "RECORD LAYER"} <span>{recording ? "■" : "●"}</span></button>
          <button className="sf-action-button secondary" disabled={loopzLayers.length >= 8} onClick={addLoopzLayer}>ADD LAYER <span>＋</span></button>
        </div>
        <div className="sf-file-transfer">
          <div className="sf-transfer-heading"><span>FILE TRANSFER</span><small>OFFLINE · LOCAL</small></div>
          <div className="sf-transfer-row">
            <span className="sf-transfer-format"><b>LOOPZ</b><small>Layer metadata · .loopz</small></span>
            <button className="sf-file-button import" onClick={() => loopzImportRef.current?.click()}>IMPORT</button>
            <button className="sf-file-button export" disabled={!loopzLayers.length} onClick={exportLoopzFile}>EXPORT</button>
          </div>
          <div className="sf-transfer-row">
            <span className="sf-transfer-format"><b>STUDIO .420</b><small>Studio settings · .420</small></span>
            <button className="sf-file-button import" onClick={() => projectImportRef.current?.click()}>IMPORT</button>
            <button className="sf-file-button export" onClick={exportStudioFile}>EXPORT</button>
          </div>
          <small className="sf-transfer-note">Prototype files store edits only; recorded audio is not embedded.</small>
          <input ref={loopzImportRef} className="sf-hidden-file-input" type="file" accept=".loopz,.420,.json,application/json" aria-label="Import LOOPZ layer file" onChange={importStudioFile("loopz")} />
          <input ref={projectImportRef} className="sf-hidden-file-input" type="file" accept=".420,.json,application/json" aria-label="Import StompFlow .420 project" onChange={importStudioFile("project")} />
        </div>
        <div className="sf-local-note"><span className="sf-mint-dot" /> OFFLINE · STORED ON THIS DEVICE</div>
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
          <button className={libraryMode === "patches" ? "selected" : ""} onClick={() => setLibraryMode("patches")}>PATCHES <span>24</span></button>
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
      <button className="sf-action-button sf-library-save" onClick={() => showToast(libraryMode === "patches" ? "Current patch saved to Library" : "Current pattern saved to Library")}>SAVE CURRENT {libraryMode === "patches" ? "PATCH" : "PATTERN"} <span>＋</span></button>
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
          <button className="sf-action-button secondary" onClick={() => showToast(`${projectName || "Session"}.420 ready to share`)}>EXPORT .420 <span>↗</span></button>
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
          <button className="sf-quiet-button" onClick={() => showToast("Choose a .420 file to import")}>IMPORT .420</button>
          <span>MAX FILE SIZE · 40 MB</span>
        </div>
      </section>
    </div>
  );

  return (
    <main className={`sf-refined ${orientation === "landscape" ? "is-landscape" : ""} ${isRotated ? "is-rotated" : ""}`} data-theme={theme}>
      <div className="sf-device">
        <div className="sf-topline sf-mono">
          <span>9:41</span>
          <span className="sf-topline-center">STOMPFLOW STUDIOS <i /> SESSION 04</span>
          <div className="sf-status-icons" aria-label="Mobile network, Wi-Fi, battery">
            <span className="sf-signal"><i /><i /><i /><i /></span><span className="sf-wifi">◖</span><span className="sf-battery"><b /></span>
          </div>
        </div>

        <header className="sf-header">
          <div className="sf-brand">
            <div className="sf-mark">S</div>
            <div><div className="sf-brand-name">STOMPFLOW</div><div className="sf-brand-sub sf-mono">MOBILE STUDIO</div></div>
          </div>
          <div className="sf-header-actions">
            <button className="sf-header-chip" onClick={() => setTheme(theme === "noir" ? "daylight" : "noir")} aria-label={`Switch to ${theme === "noir" ? "daylight" : "Neon Noir"} theme`}>
              <span className="sf-theme-mark">{theme === "noir" ? "◐" : "◑"}</span>{theme === "noir" ? "NOIR" : "DAY"}
            </button>
            <button className="sf-round" aria-label="Save patch" onClick={() => showToast("Patch saved to Library")}>⌑</button>
          </div>
        </header>

        <div className="sf-mode-controls">
          <span className="sf-mode-label">SCREEN</span>
          <div className="sf-segment-control" role="group" aria-label="Screen orientation">
            <button className={orientation === "portrait" ? "selected" : ""} aria-pressed={orientation === "portrait"} onClick={() => { setOrientationPinned(true); setOrientation("portrait"); }}><span>▯</span>PORTRAIT</button>
            <button className={orientation === "landscape" ? "selected" : ""} aria-pressed={orientation === "landscape"} onClick={() => { setOrientationPinned(true); setOrientation("landscape"); }}><span>▱</span>LANDSCAPE</button>
          </div>
          <span className="sf-orientation-live">{orientation === "portrait" ? "9:19" : "19:9"}</span>
        </div>

        <section className={`sf-transport ${playing ? "is-playing" : ""}`}>
          <div className="sf-transport-state"><span className="sf-live-dot" />{playing ? "RUN" : "IDLE"}</div>
          <div className="sf-transport-controls">
            <button className="sf-transport-btn play" onClick={() => setPlaying(!playing)}><span>{playing ? "Ⅱ" : "▶"}</span>{playing ? "PAUSE" : "PLAY"}</button>
            <button className="sf-transport-btn" onClick={() => { setPlaying(false); setRecording(false); showToast("All studio transport stopped"); }}>■ <span>STOP</span></button>
            <button className={`sf-transport-btn record ${recording ? "recording" : ""}`} onClick={toggleRecording}>● <span>{recording ? "ARMED" : "REC"}</span></button>
          </div>
        </section>

        <div className="sf-workspace">
          <div className="sf-page-heading">
            <div><div className="sf-kicker">{copy.eyebrow}</div><div className="sf-page-title">{copy.title}</div><div className="sf-page-sub">{copy.subtitle}</div></div>
            <div className="sf-device-label">{copy.chip}</div>
          </div>
          <div className={`sf-page-content sf-page-${activeTab.toLowerCase()}`}>
            {activeTab === "Synth" && synthWorkspace}
            {activeTab === "Sequence" && sequenceWorkspace}
            {activeTab === "Effects" && effectsWorkspace}
            {activeTab === "LOOPZ" && loopzWorkspace}
            {activeTab === "Library" && libraryWorkspace}
            {activeTab === "Projects" && projectsWorkspace}
          </div>
        </div>

        <nav className="sf-bottom-nav" aria-label="Studio workspaces">
          {tabs.map(({ label, icon }) => (
            <button key={label} className={`sf-nav-item ${activeTab === label ? "active" : ""}`} aria-current={activeTab === label ? "page" : undefined} onClick={() => setActiveTab(label)}>
              <span className="sf-nav-icon">{icon}</span><span className="sf-nav-label">{label}</span>
            </button>
          ))}
        </nav>
        {toast && <div role="status" className="sf-toast">{toast}</div>}
      </div>
    </main>
  );
}
