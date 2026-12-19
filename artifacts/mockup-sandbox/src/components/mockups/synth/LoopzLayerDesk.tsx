import { useState } from "react";
import "./LoopzLayerDesk.css";

type Layer = { name: string; color: string; bars: number; start: number; muted: boolean; solo: boolean };

const initialLayers: Layer[] = [
  { name: "Glass lead", color: "mint", bars: 4, start: 0, muted: false, solo: false },
  { name: "Room take 02", color: "coral", bars: 3, start: 1, muted: false, solo: false },
  { name: "Low pulse", color: "blue", bars: 4, start: 0, muted: true, solo: false },
];

const bars = Array.from({ length: 16 }, (_, i) => i + 1);

export default function LoopzLayerDesk() {
  const [layers, setLayers] = useState(initialLayers);
  const [selected, setSelected] = useState("Glass lead");
  const [playing, setPlaying] = useState(false);
  const [dialog, setDialog] = useState<"loopz" | "wav" | "project" | null>(null);
  const [toast, setToast] = useState("");

  const ping = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  };

  const updateLayer = (name: string, updates: Partial<Layer>) => {
    setLayers((current) => current.map((layer) => layer.name === name ? { ...layer, ...updates } : layer));
  };

  const moveLayer = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= layers.length) return;
    setLayers((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const addLayer = () => {
    if (layers.length >= 8) {
      ping("Eight layers is the session limit.");
      return;
    }
    const name = `New layer ${String(layers.length + 1).padStart(2, "0")}`;
    setLayers((current) => [...current, { name, color: ["gold", "mint", "coral", "blue"][current.length % 4], bars: 2, start: current.length, muted: false, solo: false }]);
    setSelected(name);
  };

  const downloadProject = (extension: ".loopz" | ".420") => {
    const payload = {
      format: extension === ".loopz" ? "stompflow-loopz" : "stompflow-studios-420",
      version: extension === ".loopz" ? "1.0" : "4.2.0",
      session: "Midnight / Pass 01",
      tempo: 124,
      ...(extension === ".420" ? { synth: { bankCode: "11", patchName: "Analog Brass" }, sequencer: { ppqn: 24 } } : {}),
      layers: layers.map(({ name, color, bars: length, start, muted, solo }) => ({ name, color, bars: length, start, muted, solo })),
      audio: "No audio data is included. This file stores arrangement metadata only.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `midnight-pass-01${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setDialog(null);
    ping(`${extension} arrangement file downloaded.`);
  };

  const totalBars = Math.max(16, ...layers.map((layer) => layer.start + layer.bars));

  return (
    <main className="loopz-desk">
      <header className="ld-topbar">
        <div className="ld-brand">
          <span className="ld-mark">S<span>F</span></span>
          <div><b>STOMPFLOW <i>STUDIOS</i></b><small>SESSION / LOOPZ WORKSPACE</small></div>
        </div>
        <div className="ld-session"><span className="ld-dot" /> LOCAL SESSION <b>Midnight / Pass 01</b><span className="ld-divider" /> 124 BPM</div>
        <button className="ld-save" onClick={() => setDialog("project")}>SAVE FULL PROJECT <span>.420 ↗</span></button>
      </header>

      <section className="ld-intro">
        <div>
          <div className="ld-kicker"><span>02</span> / ARRANGEMENT DESK</div>
          <h1>Shape the <em>take.</em></h1>
          <p>Arrange LOOPZ layers into a session. Audio capture and rendering are not active in this preview.</p>
        </div>
        <div className="ld-transport">
          <button className={`ld-play ${playing ? "is-playing" : ""}`} onClick={() => setPlaying((value) => !value)} aria-pressed={playing}>
            <span>{playing ? "Ⅱ" : "▶"}</span>{playing ? "PAUSE PREVIEW" : "PLAY ARRANGEMENT"}
          </button>
          <div className="ld-transport-meta"><i className={playing ? "active" : ""} />{playing ? "VISUAL PREVIEW" : "TRANSPORT STOPPED"}</div>
        </div>
      </section>

      <section className="ld-arrangement">
        <div className="ld-section-head">
          <div><span className="ld-kicker">SESSION TIMELINE</span><h2>Layer arrangement <small>{layers.length} tracks</small></h2></div>
          <div className="ld-timeline-tools">
            <button onClick={addLayer}>＋ ADD LAYER</button>
            <span className="ld-snap">SNAP <b>1 BAR</b></span>
          </div>
        </div>

        <div className="ld-timeline">
          <div className="ld-ruler">
            <div className="ld-track-label">TRACK / SOURCE</div>
            <div className="ld-ruler-grid">{bars.slice(0, totalBars).map((bar) => <span key={bar}>{String(bar).padStart(2, "0")}</span>)}</div>
          </div>
          {layers.map((layer, index) => (
            <div className={`ld-track ${selected === layer.name ? "selected" : ""}`} key={layer.name} onClick={() => setSelected(layer.name)}>
              <div className="ld-track-info">
                <span className={`ld-track-icon ${layer.color}`}>{String(index + 1).padStart(2, "0")}</span>
                <div className="ld-track-name"><b>{layer.name}</b><small>{layer.bars} BARS <i>·</i> {layer.start ? `START ${String(layer.start + 1).padStart(2, "0")}` : "BAR 01"}</small></div>
                <button className={`ld-mini ${layer.muted ? "on" : ""}`} aria-label={`${layer.muted ? "Unmute" : "Mute"} ${layer.name}`} onClick={(event) => { event.stopPropagation(); updateLayer(layer.name, { muted: !layer.muted }); }}>M</button>
                <button className={`ld-mini ${layer.solo ? "solo-on" : ""}`} aria-label={`${layer.solo ? "Unsolo" : "Solo"} ${layer.name}`} onClick={(event) => { event.stopPropagation(); updateLayer(layer.name, { solo: !layer.solo }); }}>S</button>
                <div className="ld-order"><button aria-label={`Move ${layer.name} up`} disabled={index === 0} onClick={(event) => { event.stopPropagation(); moveLayer(index, -1); }}>↑</button><button aria-label={`Move ${layer.name} down`} disabled={index === layers.length - 1} onClick={(event) => { event.stopPropagation(); moveLayer(index, 1); }}>↓</button></div>
              </div>
              <div className="ld-clip-grid">
                {bars.slice(0, totalBars).map((bar) => <span key={bar} />)}
                <button
                  className={`ld-clip ${layer.color} ${layer.muted ? "muted" : ""}`}
                  style={{ left: `${(layer.start / totalBars) * 100}%`, width: `${(layer.bars / totalBars) * 100}%` }}
                  onClick={(event) => { event.stopPropagation(); setSelected(layer.name); }}
                  aria-label={`${layer.name}, starts at bar ${layer.start + 1}, ${layer.bars} bars`}
                >
                  <span className="ld-waveform" aria-hidden="true">{Array.from({ length: 54 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 19 + index * 11) % 47)}%` }} />)}</span>
                  <b>{layer.name}</b>
                  <small>{String(layer.start + 1).padStart(2, "0")}—{String(layer.start + layer.bars + 1).padStart(2, "0")}</small>
                </button>
              </div>
            </div>
          ))}
          <div className="ld-add-row"><span>＋</span><button onClick={addLayer}>Add a layer to this arrangement</button><small>UP TO 8 LAYERS</small></div>
        </div>
        <div className="ld-timeline-foot"><span><i /> SELECTED: <b>{selected}</b></span><span>BAR GRID · {totalBars} BARS</span></div>
      </section>

      <section className="ld-bottom">
        <div className="ld-inspector">
          <div className="ld-inspector-top"><div><span className="ld-kicker">LAYER INSPECTOR</span><h2>{selected}</h2></div><span className="ld-status">ARRANGEMENT ONLY</span></div>
          <div className="ld-inspector-fields">
            <label>START BAR<select value={layers.find((item) => item.name === selected)?.start ?? 0} onChange={(event) => updateLayer(selected, { start: Number(event.target.value) })}>{Array.from({ length: 9 }, (_, i) => <option key={i} value={i}>{String(i + 1).padStart(2, "0")}</option>)}</select></label>
            <label>LENGTH<select value={layers.find((item) => item.name === selected)?.bars ?? 2} onChange={(event) => updateLayer(selected, { bars: Number(event.target.value) })}>{[1, 2, 3, 4, 6, 8].map((length) => <option key={length} value={length}>{length} BARS</option>)}</select></label>
            <div className="ld-layer-state"><span>TRACK STATE</span><b>{layers.find((item) => item.name === selected)?.muted ? "MUTED" : "READY"}</b></div>
          </div>
        </div>
        <aside className="ld-export">
          <div><span className="ld-kicker">TAKE IT WITH YOU</span><h2>Export session</h2><p>Project files keep the arrangement. A WAV needs a rendered audio mix.</p></div>
          <div className="ld-export-actions">
            <button className="ld-export-primary" onClick={() => setDialog("loopz")}><span className="ld-filetype">.LOOPZ</span><span>Save LOOPZ session<small>Arrangement data</small></span><b>↗</b></button>
            <button onClick={() => setDialog("wav")}><span className="ld-filetype wav">WAV</span><span>Export WAV mix<small>Render requirement</small></span><b>↗</b></button>
            <button onClick={() => setDialog("project")}><span className="ld-filetype project">.420</span><span>Full StompFlow project<small>Session + synth settings</small></span><b>↗</b></button>
          </div>
        </aside>
      </section>

      <footer className="ld-footnote"><span>STOMPFLOW / LOOPZ</span><span>NO AUDIO IS BEING CAPTURED OR RENDERED IN THIS VISUAL PREVIEW</span><span>LOCAL DRAFT · 01</span></footer>

      {dialog && <div className="ld-modal-shade" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="ld-modal" role="dialog" aria-modal="true" aria-labelledby="ld-modal-title">
          <button className="ld-modal-close" aria-label="Close dialog" onClick={() => setDialog(null)}>×</button>
          <span className="ld-kicker">{dialog === "wav" ? "AUDIO EXPORT" : "SESSION FILE"}</span>
          <h2 id="ld-modal-title">{dialog === "wav" ? "WAV mix unavailable here." : dialog === "loopz" ? "Save this LOOPZ arrangement?" : "Save the full .420 project?"}</h2>
          <p>{dialog === "wav"
            ? "This preview has no audio capture or render engine. No WAV will be created. In a supported audio build, render the mix before exporting."
            : "This downloads a portable project file with layer positions and session metadata. It does not contain recorded audio."}</p>
          <div className="ld-modal-actions"><button onClick={() => setDialog(null)}>CANCEL</button>{dialog !== "wav" && <button className="confirm" onClick={() => downloadProject(dialog === "loopz" ? ".loopz" : ".420")}>DOWNLOAD {dialog === "loopz" ? ".LOOPZ" : ".420"}</button>}</div>
        </section>
      </div>}
      {toast && <div className="ld-toast" role="status">{toast}</div>}
    </main>
  );
}
