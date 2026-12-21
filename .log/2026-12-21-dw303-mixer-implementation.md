# Developer log — 2026-12-21

## Request

Simplify the referenced 303 sequencer and add a Mixer tab for source levels, effects, and general routing.

## Implementation

### Sequencer

- Added a responsive 16-step acid editor using the existing `acid` sequence track and `.420` step fields.
- The selected 303 step supports note pitch, note/rest, accent, and slide-to-next. Pattern length remains adjustable from 4–16 steps.
- Removed the acid track from the generic grid so it appears once, in its dedicated editor. The other existing tracks retain their step controls.
- The transport now dispatches acid notes to a separate mono 303 engine. Slide steps glide the active voice; accents alter the envelope and filter response.
- Kick, snare, closed hat, and open hat use dedicated drum voices and distinct destinations rather than the DW-8000 polyphonic voice pool.

### Mixer and project persistence

- Added a `Mixer` quick-navigation route built on `RackWorkspace`.
- Channel strips expose level sliders, mute, and FX-bus/direct-master routing for DW-8000, DW-303, kick, snare, hats, live input, and LOOPZ.
- Added input-mode selection, overdrive/chorus/reverb enable and parameter controls, master level, and FX trim.
- Added typed mixer state and normalization. Local state persists mixer settings; `.420` exports include them, while older `.420` files import with default values.
- Kept direct-master routing after the channel gain and before master output/limiter. The FX path continues through shared trim, overdrive, chorus, and reverb. Existing MIDI-device selection is unchanged.
- Added a stacked `ParameterSlider` layout for channel strips to avoid excessive vertical empty space on phones.

### Representative implementation

```ts
channelLevels[channelId].gain.value =
  channel.muted ? 0 : clamp(channel.levelPct / 100, 0, 1);
fxSends[channelId].gain.value =
  channel.route === 'FX_BUS' ? 1 : 0;
masterSends[channelId].gain.value =
  channel.route === 'MASTER' ? 1 : 0;
```

```ts
if (track.kind === 'kick') {
  triggerDrumSequenceHit(note >= 26 ? 'snare' : 'kick', velocity / 127);
} else if (track.kind === 'hat') {
  triggerDrumSequenceHit(note >= 82 ? 'openHat' : 'closedHat', velocity / 127);
}
```

The graph module keeps runtime imports independent from TypeScript path aliases so the native Node test runner can import the signal graph directly.

## Verification record

- `pnpm run typecheck` — passed.
- `pnpm --filter @workspace/stompflow-synth run test:audio` — 14 passed.
- `pnpm --filter @workspace/stompflow-synth run test:midi` — 5 passed.
- `pnpm --filter @workspace/stompflow-synth run test:loopz` — 7 passed.
- Expo JS bundle exports for iOS, Android, and web/PWA — passed in temporary verification directories.
- Preview screenshots checked Mixer at phone/tablet widths and Sequence at phone width. The initial parallel phone capture was blank while the first route was loading; a serial capture after the preview settled rendered correctly.
- `git diff --check` — passed.

## Decisions and scope boundaries

- Retained the existing four-track `.420` model instead of changing the project schema or adding tracks.
- Kept the new Mixer in the current top Quick Nav so it uses the same workspace navigation and collapsible rack patterns.
- Did not run the repository export script because it clears `builds/stompflow-synth/{ios,android,pwa}`, which currently contains existing store metadata and upload-pack artifacts. The successful validation exports were written under `/tmp`.
- Did not run an Expo Launch/App Store build or claim device-level audio verification. Native iOS/Android audio and physical MIDI still require a custom development build and connected-device test.

## Follow-up

- Test native 303/drum audio, routing, and BLE/USB MIDI on iOS and Android hardware.
