import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import "./SynthStudioRefined.css";

const voices = [
  ["11", "Analog Brass", "BRASS"],
  ["12", "Digital Bell Pad", "PAD"],
  ["13", "FM Electric Piano", "KEYS"],
  ["14", "Resonant Bass", "BASS"],
  ["15", "Synth Strings", "PAD"],
  ["16", "Funk Clavinet", "KEYS"],
  ["17", "Cyber Lead", "LEAD"],
  ["18", "Space Wind", "FX"],
  ["19", "Warm Organ", "KEYS"],
  ["20", "Pulse Pluck", "PLUCK"],
  ["21", "Glass Keys", "KEYS"],
  ["22", "Dark Sub", "BASS"],
  ["23", "Detuned Saw", "LEAD"],
  ["24", "Vocal Pad", "PAD"],
  ["25", "Brass Stab", "BRASS"],
  ["26", "Low Reed", "BASS"],
] as const;

const sections = ["Synth", "Sequence", "Effects", "LOOPZ", "Library", "Projects"] as const;
type Section = typeof sections[number];
type MenuName = "Input" | "Output" | "Save" | "Load" | null;
type WheelSize = "compact" | "standard" | "large";
type LoopLayer = {
  id: string;
  name: string;
  durationMs: number;
  muted: boolean;
  offsetPct: number;
  volumePct: number;
  filterHz: number;
  drivePct: number;
  fadeInPct: number;
  fadeOutPct: number;
};
type LoopzPhase = "idle" | "recording" | "overdubbing" | "playing";
const formatLoopDuration = (durationMs: number) => `0:${(durationMs / 1000).toFixed(1).padStart(4, "0")}`;

type AcidStep = { midi: number; gate: boolean; accent: boolean; slide: boolean };
const initial303Pattern: AcidStep[] = [
  { midi: 36, gate: true, accent: true, slide: false },
  { midi: 36, gate: true, accent: false, slide: true },
  { midi: 48, gate: true, accent: true, slide: false },
  { midi: 36, gate: false, accent: false, slide: false },
  { midi: 39, gate: true, accent: false, slide: true },
  { midi: 43, gate: true, accent: true, slide: false },
  { midi: 36, gate: true, accent: false, slide: false },
  { midi: 48, gate: true, accent: false, slide: true },
  { midi: 36, gate: true, accent: true, slide: false },
  { midi: 46, gate: true, accent: false, slide: true },
  { midi: 48, gate: true, accent: true, slide: false },
  { midi: 36, gate: false, accent: false, slide: false },
  { midi: 43, gate: true, accent: false, slide: true },
  { midi: 41, gate: true, accent: false, slide: true },
  { midi: 39, gate: true, accent: true, slide: false },
  { midi: 36, gate: true, accent: false, slide: false },
];
const midiNoteLabel = (midi: number) => {
  const pitchNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  return `${pitchNames[midi % 12]}${Math.floor(midi / 12) - 1}`;
};
const noteOptions = Array.from({ length: 25 }, (_, index) => 36 + index);

export default function SynthStudioRefined() {
  const [section, setSection] = useState<Section>("Synth");
  const [voiceIndex, setVoiceIndex] = useState(0);
  const [voiceBankOpen, setVoiceBankOpen] = useState(false);
  const [menu, setMenu] = useState<MenuName>(null);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [deckDetached, setDeckDetached] = useState(false);
  const [deckSize, setDeckSize] = useState<WheelSize>("standard");
  const [pitchTarget, setPitchTarget] = useState("Pitch bend");
  const [modTarget, setModTarget] = useState("LFO depth");
  const [pitch, setPitch] = useState(50);
  const [mod, setMod] = useState(28);
  const [pianoRollOpen, setPianoRollOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<number | null>(null);
  const [sequenceSteps, setSequenceSteps] = useState(() => initial303Pattern.map((step) => ({ ...step })));
  const [selectedSequenceStep, setSelectedSequenceStep] = useState(0);
  const [sequenceBpm, setSequenceBpm] = useState(124);
  const [sequencePlaying, setSequencePlaying] = useState(false);
  const [toast, setToast] = useState("");
  const [layers, setLayers] = useState<LoopLayer[]>([
    { id: "glass-lead", name: "Glass lead", durationMs: 8400, muted: false, offsetPct: 6, volumePct: 82, filterHz: 12800, drivePct: 14, fadeInPct: 0, fadeOutPct: 12 },
    { id: "room-take-02", name: "Room take 02", durationMs: 12000, muted: false, offsetPct: 39, volumePct: 68, filterHz: 7400, drivePct: 8, fadeInPct: 5, fadeOutPct: 18 },
    { id: "low-pulse", name: "Low pulse", durationMs: 8400, muted: true, offsetPct: 72, volumePct: 54, filterHz: 3200, drivePct: 32, fadeInPct: 0, fadeOutPct: 8 },
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>("glass-lead");
  const [layerMenuId, setLayerMenuId] = useState<string | null>(null);
  const [offsetLayerId, setOffsetLayerId] = useState<string | null>(null);
  const [confirmDeleteLayerId, setConfirmDeleteLayerId] = useState<string | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [draftLayerName, setDraftLayerName] = useState("");
  const [loopzPhase, setLoopzPhase] = useState<LoopzPhase>("idle");
  const [loopzBpm, setLoopzBpm] = useState(124);
  const [loopzBars, setLoopzBars] = useState(2);
  const [loopzClick, setLoopzClick] = useState(false);
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const loopRingRef = useRef<HTMLDivElement | null>(null);
  const ringDragRef = useRef<{ id: string; angleDelta: number } | null>(null);
  const [deckPosition, setDeckPosition] = useState({ left: 50, top: 54 });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voice = voices[voiceIndex];
  const activeSequenceStep = sequenceSteps[selectedSequenceStep];

  const updateSelectedSequenceStep = (patch: Partial<AcidStep>) => {
    setSequenceSteps((current) => current.map((step, index) => (
      index === selectedSequenceStep ? { ...step, ...patch } : step
    )));
  };

  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1800);
  };

  const saveProject = () => {
    const project = {
      format: "stompflow-studios-420",
      version: "4.2.0",
      projectName: "Midnight / Pass 01",
      synth: { bankCode: voice[0], patchName: voice[1] },
      sequencer: {
        bpm: sequenceBpm,
        ppqn: 24,
        voice: "DW-303",
        pattern: sequenceSteps,
      },
      loopz: {
        bpm: loopzBpm,
        bars: loopzBars,
        clickEnabled: loopzClick,
        layers: layers.map(({ name, muted, offsetPct, durationMs, volumePct, filterHz, drivePct, fadeInPct, fadeOutPct }) => ({ name, muted, offsetPct, durationMs, volumePct, filterHz, drivePct, fadeInPct, fadeOutPct })),
      },
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "midnight-pass-01.420";
    link.click();
    URL.revokeObjectURL(link.href);
    setMenu(null);
    notify("StompFlow .420 project saved");
  };

  const toggleLayerMute = (id: string) => setLayers((current) => current.map((layer) => layer.id === id ? { ...layer, muted: !layer.muted } : layer));
  const updateLayer = (id: string, patch: Partial<LoopLayer>) => setLayers((current) => current.map((layer) => layer.id === id ? { ...layer, ...patch } : layer));
  const renameLayer = (id: string) => {
    const name = draftLayerName.trim();
    if (!name) {
      notify("Track name cannot be empty");
      return;
    }
    updateLayer(id, { name });
    setEditingLayerId(null);
    notify("LOOPZ track renamed");
  };
  const duplicateLayer = (id: string) => {
    const source = layers.find((layer) => layer.id === id);
    if (!source || layers.length >= 8) {
      notify("LOOPZ supports up to 8 layers");
      return;
    }
    const copy = { ...source, id: `${source.id}-copy-${layers.length + 1}`, name: `${source.name.slice(0, 43).trimEnd()} copy`, muted: false, offsetPct: (source.offsetPct + 12) % 100 };
    setLayers((current) => {
      const sourceIndex = current.findIndex((layer) => layer.id === id);
      const next = [...current];
      next.splice(sourceIndex + 1, 0, copy);
      return next;
    });
    setSelectedLayerId(copy.id);
    setLayerMenuId(null);
    notify(`${copy.name} added`);
  };
  const addLayer = () => {
    if (layers.length >= 8) {
      notify("LOOPZ supports up to 8 layers");
      return;
    }
    const layer = {
      id: `loop-layer-${Date.now()}`,
      name: `Layer ${String(layers.length + 1).padStart(2, "0")}`,
      durationMs: 8400,
      muted: false,
      offsetPct: 0,
      volumePct: 78,
      filterHz: 12000,
      drivePct: 10,
      fadeInPct: 0,
      fadeOutPct: 10,
    };
    setLayers((current) => [...current, layer]);
    setSelectedLayerId(layer.id);
    notify("New LOOPZ layer added");
  };
  const deleteLayer = (id: string) => {
    const remaining = layers.filter((layer) => layer.id !== id);
    setLayers(remaining);
    if (selectedLayerId === id) setSelectedLayerId(remaining[0]?.id ?? null);
    if (offsetLayerId === id) setOffsetLayerId(null);
    if (confirmDeleteLayerId === id) setConfirmDeleteLayerId(null);
    setLayerMenuId(null);
    notify("LOOPZ layer removed");
  };
  const openLayerRename = (layer: LoopLayer) => {
    setDraftLayerName(layer.name);
    setEditingLayerId(layer.id);
    setLayerMenuId(null);
  };
  const getRingAngle = (event: ReactPointerEvent<HTMLElement>) => {
    const rect = loopRingRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const angle = Math.atan2(event.clientX - centerX, centerY - event.clientY) / (Math.PI * 2);
    return (angle + 1) % 1;
  };
  const startRingDrag = (layer: LoopLayer, event: ReactPointerEvent<HTMLElement>) => {
    event.preventDefault();
    const pointerAngle = getRingAngle(event);
    if (pointerAngle === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    let angleDelta = layer.offsetPct / 100 - pointerAngle;
    if (angleDelta > 0.5) angleDelta -= 1;
    if (angleDelta < -0.5) angleDelta += 1;
    ringDragRef.current = { id: layer.id, angleDelta };
    setSelectedLayerId(layer.id);
  };
  const moveRingDrag = (layerId: string, event: ReactPointerEvent<HTMLElement>) => {
    const drag = ringDragRef.current;
    if (!drag || drag.id !== layerId || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const pointerAngle = getRingAngle(event);
    if (pointerAngle === null) return;
    const offsetPct = Math.round((((pointerAngle + drag.angleDelta) % 1 + 1) % 1) * 100);
    updateLayer(layerId, { offsetPct });
  };
  const finishRingDrag = (event: ReactPointerEvent<HTMLElement>) => {
    ringDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const startLoopzRecord = () => {
    if (loopzPhase === "recording") {
      setLoopzPhase("idle");
      setRecording(false);
      notify("Demo take stopped; preview captures no audio");
      return;
    }
    setLoopzPhase("recording");
    setRecording(true);
    setPlaying(false);
    notify("Demo record state; preview captures no audio");
  };
  const startLoopzOverdub = () => {
    if (!layers.length) {
      notify("Record a loop before overdubbing");
      return;
    }
    if (loopzPhase === "overdubbing") {
      setLoopzPhase("idle");
      setRecording(false);
      notify("Demo overdub stopped; preview captures no audio");
      return;
    }
    setLoopzPhase("overdubbing");
    setRecording(true);
    setPlaying(false);
    notify("Demo overdub state; preview captures no audio");
  };
  const playLoopz = () => {
    if (!layers.length) {
      notify("Add a loop layer before playback");
      return;
    }
    setLoopzPhase("playing");
    setPlaying(true);
    setRecording(false);
    notify("LOOPZ playback started");
  };
  const stopLoopz = () => {
    setLoopzPhase("idle");
    setPlaying(false);
    setRecording(false);
    notify("LOOPZ stopped");
  };

  const startDeckDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { x: event.clientX, y: event.clientY, ...deckPosition };
  };
  const dragDeck = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const origin = dragOrigin.current;
    if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    setDeckPosition({
      left: Math.min(86, Math.max(14, origin.left + ((event.clientX - origin.x) / window.innerWidth) * 100)),
      top: Math.min(84, Math.max(16, origin.top + ((event.clientY - origin.y) / window.innerHeight) * 100)),
    });
  };
  const finishDeckDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragOrigin.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const keybed = (
    <div className="sf-keybed" aria-label="Touch keyboard">
      {Array.from({ length: 24 }, (_, index) => (
        <button
          key={index}
          className={`sf-key ${index % 12 === 1 || index % 12 === 3 || index % 12 === 6 || index % 12 === 8 || index % 12 === 10 ? "black" : ""} ${selectedKey === index ? "pressed" : ""}`}
          aria-label={`Play key ${index + 1}`}
          aria-pressed={selectedKey === index}
          onPointerDown={() => setSelectedKey(index)}
          onPointerUp={() => setSelectedKey(null)}
          onPointerLeave={() => setSelectedKey(null)}
        />
      ))}
    </div>
  );

  const performanceDeck = (
    <section className={`sf-panel sf-performance deck-${deckSize} ${deckDetached ? "detached" : ""}`} aria-label="Performance Deck">
      <div className="sf-panel-heading sf-performance-heading">
        <div>
          <span className="sf-eyebrow">LIVE CONTROL</span>
          <h2>Performance Deck</h2>
        </div>
        <div className="sf-deck-tools">
          <div className="sf-size-control" role="group" aria-label="Performance deck size">
            {(["compact", "standard", "large"] as const).map((size) => (
              <button key={size} className={deckSize === size ? "selected" : ""} aria-label={`${size} size`} aria-pressed={deckSize === size} onClick={() => setDeckSize(size)}>
                {size === "compact" ? "S" : size === "standard" ? "M" : "L"}
              </button>
            ))}
          </div>
          {deckDetached && <button className="sf-move-handle" aria-label="Move performance deck" onPointerDown={startDeckDrag} onPointerMove={dragDeck} onPointerUp={finishDeckDrag} onPointerCancel={finishDeckDrag}>MOVE</button>}
          <button className="sf-tool-button" aria-pressed={deckDetached} onClick={() => setDeckDetached((current) => !current)}>{deckDetached ? "ATTACH" : "DETACH"}</button>
          <button className={`sf-tool-button ${pianoRollOpen ? "active" : ""}`} aria-expanded={pianoRollOpen} onClick={() => setPianoRollOpen((open) => !open)}>PIANO ROLL</button>
        </div>
      </div>
      <div className="sf-wheel-grid">
        <div className="sf-wheel-card">
          <div className="sf-wheel-card-title"><b>PITCH</b><span>{pitch === 50 ? "CENTER" : `${pitch > 50 ? "+" : "−"}${Math.abs(pitch - 50) * 2}`}</span></div>
          <div className="sf-wheel-control">
            <div className="sf-wheel-visual pitch-visual"><span style={{ bottom: `${pitch}%` }} /></div>
            <label>ASSIGN TO
              <select value={pitchTarget} onChange={(event) => setPitchTarget(event.target.value)}>
                <option>Pitch bend</option><option>Oscillator 1 pitch</option><option>Filter cutoff</option><option>Vibrato depth</option>
              </select>
            </label>
          </div>
          <input className="sf-wheel-range" type="range" aria-label="Pitch wheel" min="0" max="100" value={pitch} onChange={(event) => setPitch(Number(event.target.value))} />
        </div>
        <div className="sf-wheel-card">
          <div className="sf-wheel-card-title"><b>MOD</b><span>{mod}%</span></div>
          <div className="sf-wheel-control">
            <div className="sf-wheel-visual"><span style={{ bottom: `${mod}%` }} /></div>
            <label>ASSIGN TO
              <select value={modTarget} onChange={(event) => setModTarget(event.target.value)}>
                <option>LFO depth</option><option>Filter cutoff</option><option>Oscillator mix</option><option>Reverb send</option><option>Expression CC11</option>
              </select>
            </label>
          </div>
          <input className="sf-wheel-range" type="range" aria-label="Modulation wheel" min="0" max="100" value={mod} onChange={(event) => setMod(Number(event.target.value))} />
        </div>
        <div className="sf-bend-row"><span>Pitch range</span>{[2, 7, 12].map((range) => <button key={range} className={range === 2 ? "selected" : ""} aria-label={`${range} semitone pitch range`} onClick={(event) => { event.currentTarget.parentElement?.querySelectorAll("button").forEach((button) => button.classList.remove("selected")); event.currentTarget.classList.add("selected"); }}>{range}</button>)}</div>
      </div>
      <div className="sf-performance-keys">{keybed}</div>
    </section>
  );

  const menuContent: Record<Exclude<MenuName, null>, { heading: string; choices: string[] }> = {
    Input: { heading: "AUDIO INPUT", choices: ["Built-in microphone", "USB audio interface", "Input monitoring off"] },
    Output: { heading: "AUDIO OUTPUT", choices: ["Phone speakers", "USB audio interface", "Bluetooth output"] },
    Save: { heading: "SAVE SESSION", choices: ["Save StompFlow .420", "Export patch backup", "Save LOOPZ session"] },
    Load: { heading: "LOAD SESSION", choices: ["Open .420 project", "Load patch backup", "Import LOOPZ .420"] },
  };

  const renderMenu = () => {
    if (!menu) return null;
    const content = menuContent[menu];
    return (
      <div className="sf-menu-popover" role="region" aria-label={`${menu} options`}>
        <div className="sf-menu-title"><span>{content.heading}</span><button aria-label={`Close ${menu} menu`} onClick={() => setMenu(null)}>×</button></div>
        {content.choices.map((choice) => <button key={choice} onClick={() => {
          if (choice === "Save StompFlow .420") saveProject();
          else if (choice === "Open .420 project" || choice === "Import LOOPZ .420") document.getElementById("sf-project-file")?.click();
          else { setMenu(null); notify(`${choice} selected`); }
        }}>{choice}<span aria-hidden="true">›</span></button>)}
      </div>
    );
  };

  const synthWorkspace = (
    <div className="sf-studio-grid">
      <div className="sf-left-rail">
        <section className="sf-panel sf-voice-panel">
          <button className="sf-panel-heading sf-voice-heading" aria-expanded={voiceBankOpen} onClick={() => setVoiceBankOpen((open) => !open)}>
            <span><span className="sf-eyebrow">DW-8000 BANK</span><b>Voice selection</b></span>
            <span className="sf-voice-meta">{voices.length} VOICES <i>{voiceBankOpen ? "−" : "+"}</i></span>
          </button>
          <div className="sf-current-voice">
            <div className="sf-voice-number">{voice[0]}</div>
            <div className="sf-current-voice-copy"><span className="sf-eyebrow">CURRENT PATCH</span><b>{voice[1]}</b><small>{voice[2]} · FACTORY BANK A</small></div>
            <div className="sf-voice-nav"><button aria-label="Previous voice" onClick={() => setVoiceIndex((index) => (index + voices.length - 1) % voices.length)}>‹</button><button aria-label="Next voice" onClick={() => setVoiceIndex((index) => (index + 1) % voices.length)}>›</button></div>
          </div>
          {voiceBankOpen && <div className="sf-voice-list">{voices.map(([code, name, type], index) => <button key={code} className={index === voiceIndex ? "selected" : ""} onClick={() => setVoiceIndex(index)}><span>{code}</span><b>{name}</b><small>{type}</small></button>)}</div>}
        </section>
        <section className="sf-panel sf-matrix">
          <div className="sf-panel-heading"><div><span className="sf-eyebrow">VOICE ENGINE</span><h2>Synthesis matrix</h2></div><span className="sf-live-tag">READY</span></div>
          <div className="sf-matrix-grid">
            {[["OSC 1 WAVE", "SAW"], ["OSC 2 WAVE", "SQUARE"], ["OSC MIX", "52"], ["FILTER CUTOFF", "68"], ["RESONANCE", "36"], ["AMP RELEASE", "0.5s"]].map(([label, value], index) => <label className="sf-matrix-control" key={label}><span>{label}<b>{value}</b></span><input aria-label={label} type="range" min="0" max="100" defaultValue={[74, 42, 52, 68, 36, 48][index]} /></label>)}
          </div>
          <div className="sf-engine-footer"><span>POLY MODE <b>8 VOICE</b></span><span>GLIDE <b>OFF</b></span><button onClick={() => notify("Patch controls ready")}>EDIT PATCH</button></div>
        </section>
        <section className="sf-panel sf-rack-panel">
          <div className="sf-panel-heading"><div><span className="sf-eyebrow">MODULAR RACK</span><h2>Studio modules</h2></div><button className="sf-add-module" onClick={() => notify("Module browser opened")}>+ ADD</button></div>
          <div className="sf-rack-modules">{[["Voice Bank", "16 patches"], ["Performance Deck", "2 assignable wheels"], ["Synthesis Matrix", "6 parameters"], ["Arpeggiator", "1/16 · UP"]].map(([name, detail], index) => <div key={name} className="sf-rack-module"><i>{String(index + 1).padStart(2, "0")}</i><div><b>{name}</b><small>{detail}</small></div><button aria-label={`Move ${name} up`} onClick={(event) => { const row = event.currentTarget.closest(".sf-rack-module"); row?.parentElement?.insertBefore(row, row.previousElementSibling); }}>↕</button></div>)}</div>
        </section>
      </div>
      <div className="sf-right-rail">
        {!deckDetached && performanceDeck}
        <section className="sf-panel sf-arp-panel">
          <div className="sf-panel-heading"><div><span className="sf-eyebrow">MOTION</span><h2>Arpeggiator</h2></div><button className="sf-switch" aria-pressed={playing} onClick={() => setPlaying((current) => !current)}>{playing ? "ON" : "OFF"}</button></div>
          <div className="sf-arp-controls"><label>MODE<select defaultValue="UP"><option>UP</option><option>DOWN</option><option>UP / DOWN</option><option>RANDOM</option></select></label><label>RATE<select defaultValue="1/16"><option>1/8</option><option>1/16</option><option>1/32</option></select></label><label>OCTAVES<select defaultValue="1"><option>1</option><option>2</option><option>3</option></select></label><label>GATE<input type="range" min="10" max="100" defaultValue="68" /></label></div>
        </section>
        {pianoRollOpen && <section className="sf-panel sf-piano-roll"><div className="sf-panel-heading"><div><span className="sf-eyebrow">DETACHABLE EDITOR</span><h2>Piano roll</h2></div><button className="sf-tool-button" onClick={() => setPianoRollOpen(false)}>CLOSE</button></div><div className="sf-roll-grid">{Array.from({ length: 32 }, (_, index) => <button key={index} className={index % 7 === 0 || index % 11 === 4 ? "on" : ""} aria-label={`Piano roll step ${index + 1}`} />)}</div></section>}
      </div>
    </div>
  );

  const otherWorkspace = () => {
    if (section === "Sequence") return (
      <section className="sf-panel sf-sequencer">
        <div className="sf-panel-heading">
          <div><span className="sf-eyebrow">DW-303 · PATTERN A</span><h2>16-step sequencer</h2></div>
          <label className="sf-sequence-tempo">
            <span>TEMPO</span>
            <input aria-label="Sequencer tempo" type="range" min="40" max="240" value={sequenceBpm} onChange={(event) => setSequenceBpm(Number(event.target.value))} />
            <b>{sequenceBpm}<small>BPM</small></b>
          </label>
        </div>
        <div className="sf-sequence-grid" role="group" aria-label="DW-303 pattern steps">
          {sequenceSteps.map((step, index) => (
            <button
              key={`303-step-${index}`}
              type="button"
              className={`sf-sequence-step${step.gate ? " active" : ""}${selectedSequenceStep === index ? " selected" : ""}${index % 4 === 0 ? " beat" : ""}`}
              aria-label={`Step ${index + 1}: ${step.gate ? midiNoteLabel(step.midi) : "rest"}${step.accent ? ", accent" : ""}${step.slide ? ", slide" : ""}`}
              aria-pressed={selectedSequenceStep === index}
              onClick={() => setSelectedSequenceStep(index)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <small>{step.gate ? midiNoteLabel(step.midi) : "REST"}</small>
              <i>{step.gate ? `${step.accent ? "A" : ""}${step.slide ? "S" : ""}` || "·" : "—"}</i>
            </button>
          ))}
        </div>
        <div className="sf-sequence-step-editor">
          <span className="sf-sequence-edit-label">EDIT STEP {String(selectedSequenceStep + 1).padStart(2, "0")}</span>
          <label className="sf-sequence-note">
            <span>PITCH</span>
            <select
              aria-label="Selected step pitch"
              value={activeSequenceStep.midi}
              disabled={!activeSequenceStep.gate}
              onChange={(event) => updateSelectedSequenceStep({ midi: Number(event.target.value) })}
            >
              {noteOptions.map((midi) => <option key={midi} value={midi}>{midiNoteLabel(midi)}</option>)}
            </select>
          </label>
          <button
            type="button"
            className={`sf-sequence-modifier${activeSequenceStep.gate ? " enabled" : ""}`}
            aria-pressed={activeSequenceStep.gate}
            onClick={() => updateSelectedSequenceStep({ gate: !activeSequenceStep.gate, accent: activeSequenceStep.gate ? false : activeSequenceStep.accent, slide: activeSequenceStep.gate ? false : activeSequenceStep.slide })}
          >
            {activeSequenceStep.gate ? "NOTE ON" : "REST"}
          </button>
          <button
            type="button"
            className={`sf-sequence-modifier${activeSequenceStep.accent ? " enabled" : ""}`}
            aria-pressed={activeSequenceStep.accent}
            disabled={!activeSequenceStep.gate}
            onClick={() => updateSelectedSequenceStep({ accent: !activeSequenceStep.accent })}
          >
            ACCENT
          </button>
          <button
            type="button"
            className={`sf-sequence-modifier${activeSequenceStep.slide ? " enabled" : ""}`}
            aria-pressed={activeSequenceStep.slide}
            disabled={!activeSequenceStep.gate}
            onClick={() => updateSelectedSequenceStep({ slide: !activeSequenceStep.slide })}
          >
            SLIDE
          </button>
        </div>
        <div className="sf-sequence-footer">
          <span>ONE MONO VOICE · PATTERN A · 16 STEPS</span>
          <div>
            <button type="button" className="sf-sequence-clear" onClick={() => setSequenceSteps((current) => current.map((step) => ({ ...step, gate: false, accent: false, slide: false })))}>CLEAR</button>
            <button type="button" className="sf-sequence-play" aria-pressed={sequencePlaying} onClick={() => setSequencePlaying((current) => !current)}>{sequencePlaying ? "■ STOP" : "▶ PLAY"}</button>
          </div>
        </div>
      </section>
    );
    if (section === "Effects") return <section className="sf-panel"><div className="sf-panel-heading"><div><span className="sf-eyebrow">SHARED SIGNAL PATH</span><h2>Pedalboard</h2></div><span className="sf-live-tag">SYNTH → FX → MASTER</span></div><div className="sf-effects-grid">{["Overdrive", "Stereo chorus", "Reverb", "Master limiter"].map((name, index) => <div className="sf-effect" key={name}><span>0{index + 1} / STOMPFLOW</span><b>{name}</b><input type="range" min="0" max="100" defaultValue={[58, 34, 42, 82][index]} /></div>)}</div></section>;
    if (section === "LOOPZ") return (
      <section className="sf-panel sf-loopz">
        <div className="sf-panel-heading">
          <div><span className="sf-eyebrow">LOCAL SESSION · .420 PROJECT</span><h2>LOOPZ layers</h2></div>
          <div className="sf-loopz-actions">
            <span className="sf-track-count">{layers.length} / 8 TRACKS</span>
            <button className="sf-session-toggle" aria-expanded={sessionDrawerOpen} onClick={() => setSessionDrawerOpen((open) => !open)}>▤ SESSION</button>
          </div>
        </div>
        <div className="sf-loopz-toolbar">
          <div className="sf-loopz-settings">
            <label className="sf-loopz-tempo"><span>TEMPO</span><input aria-label="LOOPZ tempo" type="range" min="40" max="240" value={loopzBpm} onChange={(event) => setLoopzBpm(Number(event.target.value))} /><b>{loopzBpm}<small>BPM</small></b></label>
            <div className="sf-loopz-bars" role="group" aria-label="Loop length in bars"><span>BARS</span>{[1, 2, 4, 8].map((bars) => <button key={bars} aria-pressed={loopzBars === bars} className={loopzBars === bars ? "selected" : ""} onClick={() => setLoopzBars(bars)}>{bars}</button>)}</div>
            <button className={`sf-click-toggle ${loopzClick ? "selected" : ""}`} aria-pressed={loopzClick} onClick={() => setLoopzClick((enabled) => !enabled)}>◉ CLICK {loopzClick ? "ON" : "OFF"}</button>
          </div>
          <div className="sf-loopz-transport">
            <button className={`record ${loopzPhase === "recording" ? "active" : ""}`} aria-pressed={loopzPhase === "recording"} onClick={startLoopzRecord}>● {loopzPhase === "recording" ? "STOP REC" : "RECORD"}</button>
            <button className={`overdub ${loopzPhase === "overdubbing" ? "active" : ""}`} aria-pressed={loopzPhase === "overdubbing"} disabled={!layers.length} onClick={startLoopzOverdub}>◉ {loopzPhase === "overdubbing" ? "STOP OVERDUB" : "OVERDUB"}</button>
            <button className={`play ${loopzPhase === "playing" ? "active" : ""}`} aria-pressed={loopzPhase === "playing"} disabled={!layers.length} onClick={playLoopz}>▶ {loopzPhase === "playing" ? "PLAYING" : "PLAY"}</button>
            <button className="stop" onClick={stopLoopz}>■ STOP</button>
          </div>
        </div>
        {sessionDrawerOpen && (
          <div className="sf-loopz-session-drawer">
            <div><span className="sf-eyebrow">LOCAL .420 SESSION</span><b>Midnight / Pass 01</b><small>{loopzBpm} BPM · {loopzBars} bars · {layers.length} layers</small></div>
            <button onClick={saveProject}>SAVE .420</button>
            <button className="close" aria-label="Close session drawer" onClick={() => setSessionDrawerOpen(false)}>×</button>
          </div>
        )}
        <div className="sf-loopz-body">
          <div className="sf-loop-ring" ref={loopRingRef}>
            <div className="sf-ring-center"><b>{loopzPhase === "recording" || loopzPhase === "overdubbing" ? "REC" : loopzPhase === "playing" ? "RUN" : loopzBpm}</b><span>{loopzPhase === "overdubbing" ? "OVERDUB" : loopzPhase === "recording" ? "TAKE" : loopzPhase === "playing" ? "PLAYING" : "BPM"}</span></div>
            {layers.map((layer, index) => (
              <i
                key={layer.id}
                className={`sf-ring-handle ${selectedLayerId === layer.id ? "selected" : ""} ${layer.muted ? "muted" : ""}`}
                role="slider"
                tabIndex={0}
                aria-label={`${layer.name} start offset`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={layer.offsetPct}
                aria-valuetext={`${layer.offsetPct}% of loop`}
                onPointerDown={(event) => startRingDrag(layer, event)}
                onPointerMove={(event) => moveRingDrag(layer.id, event)}
                onPointerUp={finishRingDrag}
                onPointerCancel={finishRingDrag}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowUp" && event.key !== "ArrowLeft" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  setSelectedLayerId(layer.id);
                  const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : -1;
                  updateLayer(layer.id, { offsetPct: (layer.offsetPct + step + 100) % 100 });
                }}
                title={`Drag ${layer.name} to change its start offset`}
                style={{ transform: `rotate(${layer.offsetPct * 3.6}deg) translateY(-74px)` }}
              ><span>{String(index + 1).padStart(2, "0")}</span></i>
            ))}
          </div>
          <div className="sf-layer-list">
            {layers.map((layer, index) => (
              <div className="sf-layer-item" key={layer.id}>
                <div className={`sf-layer-row ${selectedLayerId === layer.id ? "selected" : ""}`}>
                  <button className="sf-layer-play" aria-label={`Select ${layer.name}`} aria-pressed={selectedLayerId === layer.id} onClick={() => { setSelectedLayerId(layer.id); notify(`${layer.name} selected`); }}>▶</button>
                  <div className="sf-layer-copy">
                    {editingLayerId === layer.id ? (
                      <form className="sf-layer-rename" onSubmit={(event) => { event.preventDefault(); renameLayer(layer.id); }}>
                         <input autoFocus maxLength={48} aria-label={`Rename ${layer.name}`} value={draftLayerName} onChange={(event) => setDraftLayerName(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setEditingLayerId(null); }} />
                        <button type="submit">SAVE</button>
                        <button type="button" onClick={() => setEditingLayerId(null)}>CANCEL</button>
                      </form>
                    ) : (
                      <><b>{layer.name}</b><small>{formatLoopDuration(layer.durationMs)} · {layer.muted ? "MUTED" : "READY"}</small></>
                    )}
                  </div>
                  <button className={`sf-layer-mute ${layer.muted ? "muted" : ""}`} aria-label={`${layer.muted ? "Unmute" : "Mute"} ${layer.name}`} aria-pressed={layer.muted} onClick={() => toggleLayerMute(layer.id)}>M</button>
                  <button className="sf-layer-menu-toggle" aria-label={`Edit ${layer.name}`} aria-haspopup="true" aria-expanded={layerMenuId === layer.id} aria-controls={`sf-loopz-menu-${layer.id}`} onClick={() => { setConfirmDeleteLayerId(null); setLayerMenuId((current) => current === layer.id ? null : layer.id); }}>•••</button>
                </div>
                {layerMenuId === layer.id && (
                  <div id={`sf-loopz-menu-${layer.id}`} className="sf-layer-menu" role="group" aria-label={`${layer.name} editing controls`}>
                    <div className="sf-layer-menu-actions">
                      <button onClick={() => openLayerRename(layer)}>RENAME</button>
                      <button onClick={() => { setSelectedLayerId(layer.id); setOffsetLayerId((current) => current === layer.id ? null : layer.id); }}>START OFFSET</button>
                      <button disabled={layers.length >= 8} onClick={() => duplicateLayer(layer.id)}>DUPLICATE</button>
                      {confirmDeleteLayerId === layer.id ? (
                        <div className="sf-delete-confirm" role="group" aria-label={`Confirm deleting ${layer.name}`}>
                          <span>DELETE THIS TRACK?</span>
                          <button onClick={() => setConfirmDeleteLayerId(null)}>KEEP</button>
                          <button className="danger" onClick={() => deleteLayer(layer.id)}>DELETE</button>
                        </div>
                      ) : (
                        <button className="danger" onClick={() => setConfirmDeleteLayerId(layer.id)}>DELETE</button>
                      )}
                    </div>
                    <div className="sf-track-slider-grid" aria-label={`${layer.name} mix controls`}>
                      <label className="sf-track-slider">
                        <span><i>LEVEL</i><b>{layer.volumePct}%</b></span>
                        <input type="range" min="0" max="100" step="1" value={layer.volumePct} aria-label={`${layer.name} level`} onChange={(event) => updateLayer(layer.id, { volumePct: Number(event.target.value) })} />
                      </label>
                      <label className="sf-track-slider">
                        <span><i>LOW-PASS</i><b>{layer.filterHz >= 1000 ? `${(layer.filterHz / 1000).toFixed(1)} kHz` : `${layer.filterHz} Hz`}</b></span>
                        <input type="range" min="80" max="18000" step="20" value={layer.filterHz} aria-label={`${layer.name} low-pass filter`} onChange={(event) => updateLayer(layer.id, { filterHz: Number(event.target.value) })} />
                      </label>
                      <label className="sf-track-slider">
                        <span><i>DRIVE</i><b>{layer.drivePct}%</b></span>
                        <input type="range" min="0" max="100" step="1" value={layer.drivePct} aria-label={`${layer.name} drive`} onChange={(event) => updateLayer(layer.id, { drivePct: Number(event.target.value) })} />
                      </label>
                      <label className="sf-track-slider">
                        <span><i>FADE IN</i><b>{layer.fadeInPct}%</b></span>
                        <input type="range" min="0" max="50" step="1" value={layer.fadeInPct} aria-label={`${layer.name} fade in`} onChange={(event) => updateLayer(layer.id, { fadeInPct: Number(event.target.value) })} />
                      </label>
                      <label className="sf-track-slider">
                        <span><i>FADE OUT</i><b>{layer.fadeOutPct}%</b></span>
                        <input type="range" min="0" max="50" step="1" value={layer.fadeOutPct} aria-label={`${layer.name} fade out`} onChange={(event) => updateLayer(layer.id, { fadeOutPct: Number(event.target.value) })} />
                      </label>
                    </div>
                  </div>
                )}
                {offsetLayerId === layer.id && (
                  <div className="sf-offset-editor">
                    <div className="sf-offset-heading"><span><i>START OFFSET</i><b>{Math.round(layer.offsetPct)}% LOOP</b></span><button aria-label={`Close ${layer.name} offset control`} onClick={() => setOffsetLayerId(null)}>×</button></div>
                    <input aria-label={`${layer.name} start offset`} type="range" min="0" max="100" step="1" value={layer.offsetPct} onChange={(event) => updateLayer(layer.id, { offsetPct: Number(event.target.value) })} />
                    <small>Move this loop around the session cycle.</small>
                  </div>
                )}
              </div>
            ))}
            <button className="sf-add-layer" disabled={layers.length >= 8} onClick={addLayer}>+ ADD LAYER <span>{layers.length >= 8 ? "LIMIT REACHED" : `${8 - layers.length} SLOTS FREE`}</span></button>
          </div>
        </div>
        <p className="sf-prototype-note">Audio capture is not active in this visual preview. Track settings are stored with the StompFlow .420 project.</p>
      </section>
    );
    if (section === "Library") return <section className="sf-panel"><div className="sf-panel-heading"><div><span className="sf-eyebrow">PATCH BROWSER</span><h2>Factory voices</h2></div><span className="sf-live-tag">16 VOICES</span></div><div className="sf-library-grid">{voices.map(([code, name, type], index) => <button className={index === voiceIndex ? "selected" : ""} key={code} onClick={() => { setVoiceIndex(index); setSection("Synth"); }}><span>{code} / {type}</span><b>{name}</b><i>SELECT PATCH →</i></button>)}</div></section>;
    return <section className="sf-panel sf-projects"><div className="sf-panel-heading"><div><span className="sf-eyebrow">STOMPFLOW STUDIOS FORMAT</span><h2>Project library</h2></div><span className="sf-live-tag">DEVICE STORAGE</span></div><div className="sf-project-card"><div><span className="sf-eyebrow">CURRENT SESSION</span><b>Midnight / Pass 01</b><small>124 BPM · {voice[1]} · {layers.length} LOOPZ layers</small></div><button onClick={saveProject}>SAVE .420</button></div><div className="sf-project-card"><div><span className="sf-eyebrow">RECENT PROJECT</span><b>Soft Current</b><small>Yesterday · 4 tracks · 3 layers</small></div><button onClick={() => notify("Project ready to load")}>OPEN</button></div></section>;
  };

  return (
    <main className="sf-refined">
      <header className="sf-header">
        <div className="sf-brand"><span className="sf-brand-mark">SF</span><div><b>STOMPFLOW <i>STUDIOS</i></b><small>DW-8000 PERFORMANCE SYSTEM</small></div></div>
        <div className="sf-transport">
          <span className={`sf-transport-state ${playing ? "playing" : ""}`}><i />{playing ? "PLAYING" : "STOPPED"}</span>
          <button className="sf-play-all" aria-label="Play all" onClick={() => { setPlaying(true); if (section === "LOOPZ" && layers.length) setLoopzPhase("playing"); }}><i>▶</i><span>PLAY ALL</span></button>
          <button aria-label="Stop all" onClick={() => { setPlaying(false); setRecording(false); setLoopzPhase("idle"); }}><i>■</i><span>STOP ALL</span></button>
          <button className={recording ? "recording" : ""} aria-label={recording ? "Stop recording" : "Record"} onClick={() => { setRecording((current) => !current); if (section === "LOOPZ") setLoopzPhase(recording ? "idle" : "recording"); notify(recording ? "Recording stopped" : "Recording ready"); }}><i>●</i><span>{recording ? "REC ON" : "REC"}</span></button>
          <button className="sf-options-button" aria-expanded={optionsOpen} onClick={() => setOptionsOpen(true)}><i>☷</i><span>OPTIONS</span></button>
        </div>
        <div className="sf-project-chip"><span>SESSION</span><b>MIDNIGHT / 01</b><i>124 BPM</i></div>
        <nav className="sf-utility-nav" aria-label="Audio and project menus">
          {(["Input", "Output", "Save", "Load"] as const).map((item) => <button key={item} className={menu === item ? "selected" : ""} aria-expanded={menu === item} onClick={() => setMenu((current) => current === item ? null : item)}>{item.toUpperCase()}<span>⌄</span></button>)}
        </nav>
        {renderMenu()}
      </header>
      <nav className="sf-section-nav" aria-label="Studio pages">{sections.map((item, index) => <button key={item} className={section === item ? "selected" : ""} aria-current={section === item ? "page" : undefined} onClick={() => setSection(item)}><i>{["⌁", "▤", "⌘", "◉", "▦", "◫"][index]}</i>{item}</button>)}</nav>
      <section className="sf-page-heading"><div><span className="sf-eyebrow">STOMPFLOW STUDIOS / {section.toUpperCase()}</span><h1>{section === "Synth" ? "Play the room." : section === "Effects" ? "Shape the signal." : section === "LOOPZ" ? "Build the take." : section === "Sequence" ? "Find the pocket." : section === "Library" ? "Choose a voice." : "Keep it portable."}</h1></div><div className="sf-connection"><span className="sf-disconnected-dot" /><div><b>MIDI DISCONNECTED</b><small>BLE / USB MIDI READY</small></div><button onClick={() => setOptionsOpen(true)}>CONNECT</button></div></section>
      <main className="sf-page-content">{section === "Synth" ? synthWorkspace : otherWorkspace()}</main>
      {deckDetached && <div className="sf-detached-deck" style={{ left: `${deckPosition.left}%`, top: `${deckPosition.top}%` }}>{performanceDeck}</div>}
      {optionsOpen && <div className="sf-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOptionsOpen(false); }}><section className="sf-options-modal" role="dialog" aria-modal="true" aria-labelledby="sf-options-title"><div className="sf-modal-heading"><div><span className="sf-eyebrow">STUDIO SETTINGS</span><h2 id="sf-options-title">Options</h2></div><button aria-label="Close options" onClick={() => setOptionsOpen(false)}>×</button></div><div className="sf-option-row"><span>Quick navigation</span><div>{sections.map((item) => <button key={item} onClick={() => { setSection(item); setOptionsOpen(false); }}>{item}</button>)}</div></div><div className="sf-option-row"><span>MIDI transport</span><p>BLE-MIDI and USB-MIDI are available in a native device build.</p><button onClick={() => notify("MIDI device chooser opened")}>CHOOSE DEVICE</button></div><div className="sf-option-row"><span>Screen orientation</span><p>Portrait and landscape follow your device settings.</p></div></section></div>}
      <input id="sf-project-file" className="sf-hidden-file" type="file" accept=".420,.json" aria-label="Choose a StompFlow .420 project" onChange={() => { setMenu(null); notify("Project file selected"); }} />
      {toast && <div className="sf-toast" role="status">{toast}</div>}
    </main>
  );
}
