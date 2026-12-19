# Developer Log — Synth Performance Controls and LOOPZ Workflow

**Date:** 2026-12-19
**Project:** StompFlow Synth

## Outcome

Implemented the missing reference features in the Expo app and confirmed both the live web preview and the static PWA export build.

## Work completed

### Synth controls and wheel behavior

- Added a vertical Pitch wheel and Mod wheel to the performance deck.
- Added dropdown assignment menus. Pitch targets are Pitch Bend, oscillator 2 tune, and filter cutoff. Mod targets are LFO pitch, LFO filter, filter cutoff, resonance, and delay mix.
- Pitch returns to MIDI center and the DSP baseline after release. Mod holds its last value.
- Added pitch-bend ranges of ±2, ±5, ±12, and ±24 semitones. When a MIDI destination is connected and the wheel uses pitch bend, the app sends MIDI RPN 0/0 (CC 101/100, Data Entry MSB/LSB, then RPN null) before sending wheel values.
- Applied wheel state to voices that are already sounding and to notes created after the controls move.
- Replaced the six-control subset with all 23 Synth parameter controls, grouped by oscillator, filter, envelope, modulation, and effects.

Representative hardware range-setting sequence:

```ts
const rpnMessages = [
  [0xb0, 101, 0], [0xb0, 100, 0],
  [0xb0, 6, semitones], [0xb0, 38, 0],
  [0xb0, 101, 127], [0xb0, 100, 127],
];
for (const message of rpnMessages) await midi.sendMidiMessage(message);
```

### Reference feature coverage

- Added five selectable palettes: Neon Noir, Daylight, Aurora Slate, DW-8000 Vintage, and Nocturne Brass.
- Added named layouts that save/load workspace order, collapse state, pane sizes, half-width settings, and active theme.
- Serialized optional wheel and layout data in `.420` so older project files still load with defaults.
- Added an output analyser downstream of the limiter. The Effects screen draws its waveform and peak/RMS levels from audio samples.
- Added Gate, Accent, and Slide modes for sequence steps. `.420` continues to carry gate, note, velocity, accent, slide, and probability data.
- Added LOOPZ layer rename and ordering controls. Ordering is persisted with the local layer metadata.

### LOOPZ file handling

- Added a versioned `.loopz` JSON audio pack that embeds the real portable PCM WAV audio for each LOOPZ layer and includes name, BPM, bar count, and click state.
- Import checks the supported file size, parses and validates all audio, then asks before replacing LOOPZ layers. It does not modify synth, sequence, or pedalboard settings.
- Added a WAV mix renderer that applies layer offsets, level, mute, filter, distortion, fades, and master level before encoding 16-bit PCM.
- Kept complete StompFlow `.420` project import/export in the existing Projects workspace. The LOOPZ drawer links to that file manager rather than duplicating its project-state import logic.
- Browser exports use a download; native exports use Expo FileSystem and the platform share sheet.

## Decisions and tradeoffs

1. **No new package dependency.** The project already contains Expo FileSystem, DocumentPicker, Sharing, SVG, and audio modules, so the work uses the installed stack.
2. **Keep the live canvas reference untouched.** The user selected that iframe as a visual reference; implementation went into the actual Expo app source.
3. **Keep LOOPZ packs separate from full projects.** `.loopz` files move the loop session and audio. `.420` remains the full StompFlow interchange file.
4. **Do not fake hardware or audio telemetry.** The browser preview can exercise web features, while actual native BLE, USB, and latency still need the selected Expo development builds and connected devices.
5. **Preserve existing local data.** Layouts and wheel settings are optional additions; older `.420` imports keep the existing/default behavior.

## Verification results

- Full workspace `pnpm run typecheck` — passed.
- Audio and pedalboard tests — 10 passed.
- LOOPZ and project round-trip tests — 11 passed.
- Theme and `.420` appearance tests — 3 passed.
- MIDI protocol tests — 5 passed.
- Static web export — passed; 14 static routes were produced under the excluded PWA output folder (10.57 MB).
- Expo workflow restarted and served the Synth screen. Portrait (402 × 874 and 402 × 2000) and landscape (874 × 402) previews rendered after a 15-second wait. The visible voice bank, top toolbar, performance wheels, and bend-range controls fit the phone layouts.
- Browser console showed only the standard React DevTools informational message after the final captures.

## Native verification limit

The preview and static export do not prove native BLE/USB MIDI, audio latency, microphone behavior, or screen-orientation locks. No EAS build was started and no store submission was made.

## Canvas reference refresh

**Date:** 2026-12-19  
**Scope:** Update the selected `SynthStudioRefined` design frame after the new Expo synth build landed.

### Decisions

1. Kept the existing StompFlow styling and selected frame rather than creating another canvas component.
2. Matched the new app shell: permanent Play / Stop All / Rec / Options controls, a second row of Input / Output / Save / Load menus, and Options-based quick navigation instead of the old bottom bar.
3. Kept pitch and modulation controls attached to the Performance Deck alongside the touch keyboard. This makes the deck one usable rack module instead of scattering its performance controls among unrelated panels.
4. Made deck size selectable (compact, standard, large). Detach turns the deck into a floating panel; its Move handle supports pointer dragging and arrow-key movement, and Dock returns it to the rack.
5. Used the exact 16 factory voice names and categories in the Expo source instead of the old three-preset list. Each selected voice has a distinct illustrative waveform; the preview does not synthesize audio.
6. Kept BLE/USB MIDI and LOOPZ recording explicitly marked as visual-preview-only in the canvas. The real transport and recorder remain in the app.

### Implementation

- Reordered actual rack cards from the rack layout controls using CSS grid item order.
- Consolidated the parameter controls into the grouped 23-control matrix and removed the duplicate quick matrix.
- Made pitch/mod sliders controlled by local preview state, with independent targets and selectable ±2 / ±5 / ±12 / ±24 pitch ranges.
- Retained the existing Sequence, Effects, LOOPZ, Library, Projects, orientation, theme, and detachable piano-roll views.

Representative deck controls:

```tsx
<button
  className="sf-deck-detach"
  aria-pressed={performanceDeckDetached}
  onClick={() => setPerformanceDeckDetached((detached) => !detached)}
>
  {performanceDeckDetached ? "DOCK" : "DETACH"}
</button>
```

### Verification

- `pnpm --filter @workspace/mockup-sandbox run typecheck` passed.
- Restarted the managed Component Preview Server and confirmed the preview route returned HTTP 200.
- Captured phone (450 × 910) and desktop (1024 × 768) views after waiting 15 seconds for rendering. The screenshots showed the updated compact toolbar, 16-voice indicator, one Performance Deck containing both wheels and keyboard, and the grouped synth matrix. Browser output contained only the standard React DevTools informational message.
- Code inspection confirmed the 16 voice picker entries match the Expo factory-bank data. Hardware scan, MIDI output, audio playback, and LOOPZ capture are not interactive in the canvas prototype.

## iOS interface refinement

**Date:** 2026-12-19
**Scope:** Improve the actual Expo Synth experience on narrow iPhone screens without changing the design mockup or instrument behavior.

### Decisions

1. Closed the voice picker on first entry rather than removing or filtering it. The active voice and count remain visible, and one tap opens the complete factory/user voice list with audition controls. This makes the wheels and Performance Deck discoverable before scrolling while keeping every voice available.
2. Kept the four transport actions in the permanent header and preserved the second-row Input / Output / Save / Load dropdowns. Used compact labels, responsive spacing, readable type, and visible chevrons at phone widths; accessibility names still describe each full menu.
3. Shortened the wheel track and tightened the patch summary to reduce initial vertical scrolling. Preserved the independent pitch and modulation assignments and all bend ranges.
4. Left all six routes, five themes, safe-area handling, project data, audio/MIDI behavior, and rack functions unchanged. Added stable test IDs for the keyboard octave controls.

### Representative code

```tsx
const [voicePickerOpen, setVoicePickerOpen] = useState(false);

<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
  {menu.label}
</Text>
<Ionicons name={selected ? 'chevron-up' : 'chevron-down'} size={10} />
```

The voice-picker state is a presentation default only. The full menu continues to load from the existing voice bank and each audition button remains connected to the existing synth engine.

### Verification

- `pnpm --filter @workspace/stompflow-synth run typecheck` — passed.
- `git diff --check` — passed.
- Expo preview returned HTTP 200. After waiting 15 seconds for bundling, captured 375 × 812 and 402 × 874 portrait views, an 874 × 402 landscape view, and the Sequencer route at 375 × 812.
- Portrait screenshots show all header controls without clipped labels; the Voice Bank remains one tap away and the first viewport now includes the Performance Deck wheels and assignments. The Sequencer also retains its transport and arrangement controls at 375 pt.
- Browser logs showed only the standard React DevTools information message. No runtime errors appeared.
- This verifies the browser-rendered app at iPhone-sized viewports, not a native iOS device. No EAS build or hardware test was run.

## iOS and Android target bundle exports

**Date:** 2026-12-19
**Scope:** Re-export the updated shared Expo source for iOS and Android.

### Actions and results

- Ran the Expo platform export script once for `ios` and once for `android`; left the PWA output untouched.
- Replaced the two generated target directories under the excluded `builds/stompflow-synth/` folder.
- Both exports passed the script's shared version-metadata check and used version `1.0.0(rev2)`.
- iOS export size: 11.53 MB. Android export size: 12.54 MB.

### Native build boundary

- The exported iOS/Android folders contain JavaScript bundles, metadata, and assets. They are not signed `.ipa`/`.apk` installers.
- Expo's existing build history has an older internal Android APK at build version 1 and an errored iOS internal build from the same December 13 build series.
- No new native cloud build or store submission was started. A native development build requires the updated source to be present on a GitHub ref; this workspace's current app changes are committed locally but the active `replit-agent` branch is not pushed to `origin`.
