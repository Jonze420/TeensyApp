import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./SynthStudioRefined.css";

const presets = [
  { code: "A042", name: "Glass Arp", type: "DIGITAL / PLUCK" },
  { code: "A018", name: "Soft Current", type: "ANALOG / PAD" },
  { code: "B107", name: "Afterglow", type: "DIGITAL / LEAD" },
];

const waveform = [12, 20, 28, 15, 9, 18, 30, 22, 12, 8, 17, 25, 13, 21, 31, 16, 10, 22, 28, 14, 9, 18, 26, 15, 11, 24, 31, 17, 12, 20, 28, 16, 10, 21, 30, 15];
const blackKeyNotes = [1, 3, 6, 8, 10];

export default function SynthStudioRefined() {
  const [presetIndex, setPresetIndex] = useState(0);
  const [octave, setOctave] = useState(4);
  const [playing, setPlaying] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("Synth");
  const [arp, setArp] = useState("OFF");
  const [cutoff, setCutoff] = useState(68);
  const [resonance, setResonance] = useState(36);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [heldKey, setHeldKey] = useState<number | null>(null);
  const preset = presets[presetIndex];

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1450);
  };

  const changePreset = (direction: number) => {
    setPresetIndex((index) => (index + direction + presets.length) % presets.length);
  };

  return (
    <main className="sf-refined">
      <div className="sf-topline sf-mono">
        <span>9:41</span>
        <div className="sf-status-icons" aria-label="Mobile network, Wi-Fi, battery">
          <span className="sf-signal"><i /><i /><i /><i /></span>
          <span style={{ fontSize: 10, lineHeight: 1 }}>◖</span>
          <span className="sf-battery"><b /></span>
        </div>
      </div>

      <header className="sf-header">
        <div className="sf-brand">
          <div className="sf-mark">S</div>
          <div>
            <div className="sf-brand-name">STOMPFLOW</div>
            <div className="sf-brand-sub sf-mono">MOBILE STUDIO</div>
          </div>
        </div>
        <div className="sf-header-actions">
          <button className="sf-round" aria-label="Save patch" onClick={() => showToast("Patch saved to Library")}>⌑</button>
          <button className="sf-round" aria-label="Open settings" onClick={() => showToast("Studio settings")}>•••</button>
        </div>
      </header>

      <section className={`sf-transport ${playing ? "is-playing" : ""}`}>
        <div className="sf-transport-state"><span className="sf-live-dot" />{playing ? "RUN" : "IDLE"}</div>
        <div className="sf-transport-controls">
          <button className="sf-transport-btn play" onClick={() => setPlaying(!playing)}>
            <span>{playing ? "Ⅱ" : "▶"}</span>{playing ? "PAUSE" : "PLAY"}
          </button>
          <button className="sf-transport-btn" onClick={() => { setPlaying(false); showToast("Transport stopped"); }}>■ <span>STOP</span></button>
          <button className="sf-transport-btn" onClick={() => showToast("LOOPZ capture ready")}>◉ <span>REC</span></button>
        </div>
      </section>

      <div className="sf-page-heading">
        <div>
          <div className="sf-kicker">STOMPFLOW STUDIOS / DW-8000</div>
          <div className="sf-page-title">Synth</div>
          <div className="sf-page-sub">Play, shape, save your sound.</div>
        </div>
        <div className="sf-device-label">VOICE 04</div>
      </div>

      <div className="sf-content">
        <section className="sf-voice-card">
          <div className="sf-voice-top">
            <span className="sf-label-mini">ACTIVE VOICE</span>
            <button className="sf-round" style={{ width: 27, height: 27, fontSize: 13 }} aria-label="Toggle voice bank" onClick={() => setVoiceOpen(!voiceOpen)}>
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
            <div style={{ padding: "8px 10px 10px", display: "grid", gap: 5, borderTop: "1px solid rgba(255,255,255,.07)" }}>
              {presets.map((item, index) => (
                <button key={item.code} onClick={() => { setPresetIndex(index); setVoiceOpen(false); }} style={{ background: index === presetIndex ? "rgba(114,230,192,.09)" : "#202329", border: `1px solid ${index === presetIndex ? "rgba(114,230,192,.45)" : "#383d43"}`, borderRadius: 6, padding: "8px 9px", color: "#eeece5", display: "flex", justifyContent: "space-between", font: '10px "DM Mono", monospace', cursor: "pointer" }}>
                  <span><span style={{ color: "#72e6c0", marginRight: 8 }}>{item.code}</span>{item.name}</span>
                  <span style={{ color: "#858c8d", fontSize: 8 }}>{item.type}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="sf-section-head">
          <span className="sf-section-title">Performance keys</span>
          <span className="sf-section-meta">TOUCH TO PLAY</span>
        </div>
        <section className="sf-keyboard-panel">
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

        <div className="sf-section-head">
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

        <div className="sf-section-head">
          <span className="sf-section-title">Arpeggiator</span>
          <span className="sf-section-meta">RATE · 1/16</span>
        </div>
        <div className="sf-arp-row">
          {["OFF", "UP", "DOWN", "UP/DN"].map((mode) => <button key={mode} className={`sf-arp-btn ${arp === mode ? "active" : ""}`} onClick={() => setArp(mode)}>{mode}</button>)}
        </div>
      </div>

      <nav className="sf-bottom-nav" aria-label="Studio workspaces">
        {[
          ["Synth", "⌁"],
          ["Sequence", "▤"],
          ["LOOPZ", "◉"],
          ["Library", "▦"],
        ].map(([label, icon]) => (
          <button key={label} className={`sf-nav-item ${activeTab === label ? "active" : ""}`} onClick={() => { setActiveTab(label); if (label !== "Synth") showToast(`${label} workspace`); }}>
            <span className="sf-nav-icon">{icon}</span>{label}
          </button>
        ))}
      </nav>
      {toast && <div role="status" className="sf-toast">{toast}</div>}
    </main>
  );
}
