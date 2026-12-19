# Synth Performance Controls and LOOPZ Files

**Date:** 2026-12-19  
**App:** StompFlow Synth  
**Scope:** Implement the missing prototype features in the Expo app while preserving the live canvas reference and existing `.420` projects.

## Decisions and actions

- Kept the existing rack and permanent header. Added the controls to the current Synth, Sequence, Effects, Options, and LOOPZ workspaces rather than introducing another screen or dependency.
- Added two touch wheels. Pitch bend recenters on release; both wheels can target local DSP parameters and send matching MIDI. Bend range is selectable at ±2, ±5, ±12, or ±24 semitones and is sent to connected devices with MIDI RPN 0/0.
- Expanded the Synth rack from six displayed controls to the complete 23-parameter matrix. Kept waveform selection in the editable patch parameters.
- Added five appearance themes and persistent named rack layouts. Theme, rack layout, wheel assignments, and bend range remain backwards-compatible additions to `.420` project UI/synth data.
- Added a real output analyser after the limiter. The Effects page displays measured waveform, peak, and RMS data; no simulated levels are used.
- Added Gate, Accent, and Slide step-edit modes. Accent and Slide edits also enable that step, while Gate mode toggles only the gate.
- Added LOOPZ layer rename/reorder actions, portable `.loopz` import/export with replacement confirmation, and a WAV mix export. LOOPZ import changes only its clock and layers; synth, sequence, and pedalboard state remain unchanged.
- Kept full-session `.420` import/export in the existing Projects manager. New wheel settings are optional in older files and default to pitch bend/LFO pitch.
- Left `SynthStudioRefined` on the canvas unchanged. Captured the app from its root route after waiting for the web bundle to finish.

## Code sketch

The live voice update applies wheel assignments to active oscillators, filter modulation, resonance, and delay:

```ts
setSynthVoicePerformanceControls(context, voice, {
  pitchValue,
  modulationValue,
  bendRange,
  assignments: wheelAssignments,
});
```

The LOOPZ pack is distinct from a whole-studio `.420` project and carries its own clock and audio layers:

```ts
const bundle = createLoopzBundle({ name, bpm, bars, clickEnabled, layers });
const contents = serializeLoopzBundle(bundle);
```

## Verification

- `pnpm run typecheck` passed.
- `test:audio`: 10 passed; `test:loopz`: 11 passed; `test:studio`: 3 passed; `test:midi`: 5 passed.
- `pnpm --filter @workspace/stompflow-synth run export:web` passed; generated the static PWA bundle in the excluded `builds/` folder (10.57 MB).
- Restarted the Expo preview and verified portrait and landscape layouts after the requested 15-second bundle wait. The app loaded on both sizes with no application errors in the browser console.
- Native MIDI transport and audio behavior still require the user's custom Expo development builds and connected hardware for device verification. No EAS build or store submission was started.

## Canvas design update · 2026-12-19

- Updated the selected `SynthStudioRefined` frame in place to match the current Expo build's permanent transport row, compact Input / Output / Save / Load menus, and Options-based quick navigation. Removed the redundant bottom navigation from the prototype.
- Grouped the pitch wheel, modulation wheel, bend-range selector, and touch keyboard into one Performance Deck. Added compact / standard / large sizing, detach / dock controls, and pointer/keyboard movement while detached.
- Replaced the stale three-item picker with all 16 factory voices from `FACTORY_PATCHES`; each selection changes its name, code, category, and illustrative waveform. The full 23-parameter matrix remains grouped by synth section.
- Kept MIDI and LOOPZ capture status explicitly preview-only in the canvas; device access and audio capture stay in the native/web app, not this visual prototype.

Representative panel state:

```tsx
<section
  className={`sf-panel sf-performance-panel deck-${performanceDeckSize}`}
  style={{ order: rackOrder.indexOf("Performance Deck") }}
>
  <input
    type="range"
    value={wheel.value}
    onChange={(event) => wheel.setValue(Number(event.target.value))}
  />
  <div className="sf-performance-keys">…</div>
</section>
```

- Verification: mockup package typecheck passed; Vite restarted; route returned HTTP 200; phone (450 × 910) and desktop (1024 × 768) previews rendered after the required 15-second wait.

## iOS interface refinement · 2026-12-19

- Made the Synth voice picker closed on first entry so the Performance Deck appears in the first iPhone viewport. Tapping the voice selector still exposes every factory and user voice with its audition control.
- Kept the permanent Play All / Stop All / Rec / Options row, and kept the Input / Output / Save / Load menus directly below it. Added compact dropdown chevrons and tightened menu spacing so labels fit at 375–402 pt widths.
- Increased transport-label readability while preserving the four-control row. Reduced the pitch/mod wheel footprint and tightened Synth spacing so the live assignments and bend-range controls appear sooner.
- Preserved the five themes, native safe areas, route behavior, audio, MIDI, persistence, and the existing rack controls.

Representative first-use state:

```tsx
const [voicePickerOpen, setVoicePickerOpen] = useState(false);
```

The closed state changes only how the voice menu is first presented; it does not filter or remove voices.
- Verification: app typecheck passed; the Expo preview returned HTTP 200; portrait 375 × 812 and 402 × 874, landscape 874 × 402, and Sequencer at 375 × 812 rendered after the required 15-second wait. Browser output showed only the standard React DevTools information message.
- Native iOS hardware and audio behavior were not tested in this browser preview.

## iOS and Android target exports · 2026-12-19

- Exported iOS and Android JavaScript bundles from the shared Expo source into the excluded `builds/stompflow-synth/ios/` and `builds/stompflow-synth/android/` directories.
- Both exports passed the shared build-version check and used `1.0.0(rev2)`. The iOS folder is 11.53 MB and Android is 12.54 MB.
- These exports contain platform JavaScript, assets, and metadata; they are not installable `.ipa` or `.apk` files. No store submission was made.
- The Expo build history shows the prior internal Android APK finished at build version 1, while the prior iOS internal build failed. A new native build needs the updated source on a GitHub ref.
