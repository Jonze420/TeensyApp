# Synth Voice Menu and Patch Playback

Date: 2026-12-12

## Decisions

- Replace the modal-only preset picker with an expanded inline Voice Bank dropdown so voice options are visible on the Synth screen.
- Keep one selectable row per patch and add a separate play control that auditions the patch without hiding the menu.
- Give the factory bank 16 distinct patches and apply custom oscillator spectra, filter envelopes, modulation, noise, and patch delay in the shared audio engine.
- Calculate the amplitude envelope level at note release instead of using the stale `AudioParam.value`, which can cut off short notes.

## Actions

- Added eight factory voices and visible select/audition bars for factory and saved patches.
- Added custom periodic waves for the numbered oscillator shapes, plus filter-envelope, LFO, noise, and delay routing.
- Added graph tests that cover patch variation, voice routing, noise/modulation/delay controls, and release automation.

## Code reference

```ts
const periodicWave = createVoiceWave(context, wave);
if (periodicWave && oscillator.setPeriodicWave) oscillator.setPeriodicWave(periodicWave);
else oscillator.type = oscillatorType(wave);
```

```ts
const envelopeLevel = estimateEnvelopeLevel(voice, now);
voice.envelope.gain.setValueAtTime?.(envelopeLevel, now);
voice.envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + releaseDuration);
```

## Verification

- `pnpm run typecheck` passed.
- `pnpm --filter @workspace/stompflow-synth run test:audio` passed (8 tests).
- After a 15-second render wait, the mobile preview showed the expanded Voice Bank, selected state, and per-patch audition buttons.
- Native device audio was not physically auditioned; the preview and fake audio-graph tests verified the browser UI and routing logic.
