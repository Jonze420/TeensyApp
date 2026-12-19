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
