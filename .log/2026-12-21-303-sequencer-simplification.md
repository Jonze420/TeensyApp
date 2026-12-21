# Developer log: 303 sequencer simplification

Date: 2026-12-21

## Scope

The selected canvas frame was `SynthStudioRefined`. Updated that mockup only; did not change `artifacts/stompflow-synth/app/(tabs)/sequence.tsx` or the mobile app's audio routing.

## Reference review and decision

The first DW-303 reference uses a 16-step 303 pattern but also includes a 64-slot bank, pitch/time entry modes, track chaining, and broader arrangement controls. The second DW-303 reference uses Pattern A–H, algorithmic transformations, and a song chain. Those files describe the 303 monophonic pattern voice; they do not show independent drum voices.

The related JamFlow/Teensy HTML separates the eight DW-8000 polyphonic voices from its 303 `MonoSynth`, then defines dedicated `MembraneSynth` kick, `NoiseSynth` snare, and `MetalSynth` hat engines. `Interface_1` adds six drum lanes (kick, snare, closed hat, open hat, clap, FM percussion) and stores independent gain, pitch, decay, accent, and steps per lane. Its drum-trigger function creates hit-specific oscillator/noise nodes rather than using the DW-8000 voice allocator.

The example routes drums directly to the master gain while the synth signal passes through trim and effects first. That is an important routing distinction for a later production change: separate drum voices can share the master output without consuming the DW-8000 polyphony or inheriting the synth FX chain.

To simplify the selected view, the mockup now presents one 303 Pattern A with 16 steps and a selected-step editor. It exposes pitch, note/rest, accent, and slide, while omitting pattern-bank management, algorithmic transforms, song chaining, and the four-track polymetric controls. Drum voices remain outside that 303 lane.

## Code shape

The sequencer state keeps the 303 note and performance flags together per step:

```ts
type AcidStep = {
  midi: number;
  gate: boolean;
  accent: boolean;
  slide: boolean;
};
```

Selecting a step opens its pitch and performance controls. Clearing the pattern removes note gates and their accent/slide flags while retaining step pitches. The mockup serializes the updated 16-step pattern in its `.420` preview export.

## Verification

- `pnpm run typecheck` passed for workspace packages, including the mockup sandbox.
- `PORT=8081 BASE_PATH=/__mockup pnpm --filter @workspace/mockup-sandbox run build` passed.
- Screenshot preview loaded at 675×1125 with no browser errors. The captured initial viewport is the Synth page; the Sequence view is reached through the mockup navigation.
- `git diff --check` passed.

The changes remain in the selected canvas mockup. Apply them to the Expo app only as a separate integration step.
