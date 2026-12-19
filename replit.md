# StompFlow Synth

StompFlow Synth is a mobile DW-8000-inspired instrument and `.420` project companion for StompFlow Studios.

## Run & Operate

- `pnpm --filter @workspace/stompflow-synth run dev` — run the mobile Expo app
- `pnpm --filter @workspace/stompflow-synth run export:platforms` — export iOS, Android, and web bundles into the excluded `builds/` folder
- `pnpm --filter @workspace/stompflow-synth run export:web` — build the static web folder used by publishing
- `pnpm --filter @workspace/stompflow-synth run version:next` — increment the shared build revision for a coordinated platform build
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- The mobile synth works without an API or database. `DATABASE_URL` is required only when running database-backed API services.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo, React Native, Expo Router
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/stompflow-synth/app/(tabs)/` — Synth, Sequence, Effects, Library, LOOPZ, and Projects screens
- `artifacts/stompflow-synth/constants/studio.ts` — synth parameters and `.420` import/export model
- `artifacts/stompflow-synth/contexts/StudioContext.tsx` — persisted studio state, patches, and project snapshots
- `artifacts/stompflow-synth/contexts/StudioAppearanceContext.tsx` — persistent studio themes and native orientation preferences
- `artifacts/stompflow-synth/contexts/LoopzContext.tsx` — offline audio-layer capture, playback, local persistence, and `.420` audio import/export
- `artifacts/stompflow-synth/lib/synth-audio.ts` — shared real-time synth, pedalboard, and live-input control
- `artifacts/stompflow-synth/lib/pedalboard-graph.ts` — shared DSP graph used by the web and native audio runtimes
- `artifacts/stompflow-synth/contexts/TransportContext.tsx` — global sequencer transport and MIDI-clock synchronization
- `artifacts/stompflow-synth/platforms/` — iOS, Android, and PWA/web device-development notes and shared build-version source
- `artifacts/stompflow-synth/platforms/store/` — store asset map and submission-field draft
- `builds/stompflow-synth/{ios,android,pwa}/` — ignored local platform export outputs
- Static publishing runs `export:web` before build and serves `builds/stompflow-synth/pwa/`
- `.dev/` — rolling dated project notes; `.log/` — detailed dated developer logs; `.skills/` — downloaded/generated skill collection
- `.agent-guides/MULTI-LLM-HANDOFF.md` — agent role, handoff, and verification guide
- `artifacts/api-server/` and `lib/db/` — existing workspace API and database packages

## Architecture decisions

- Keep patches, patterns, settings, and project snapshots on-device with AsyncStorage; the mobile app does not require the API server.
- Treat the `.420` JSON bundle as the StompFlow Studios interchange format; update its versioned normalizer and exporter together if the format changes.
- Define feature modules as `RackPaneDefinition` entries; the shared rack owns ordering, collapse, sizing, and local layout persistence. Named layouts preserve those settings with the selected theme.
- Use live Web Audio in the web preview and `react-native-audio-api` in custom iOS/Android builds. Synth and live input share the local trim → overdrive → stereo chorus → reverb → master → limiter graph.
- Keep LOOPZ audio local by default: use browser IndexedDB on web and app documents on native, and embed portable PCM WAV layers in `.420` exports. Convert legacy StompFlow preset ZIPs into the current layer model on import.
- Ask for microphone permission only after the user enables live input. Keep input monitoring off by default, stop capture when the app backgrounds, and do not enable background microphone access.
- Route `SYNTH_ONLY`, `GUITAR_LINE`, and `HYBRID_MIX` through the same signal graph; keep their `.420` serialization and live DSP configuration in sync.
- Keep master Play/Stop in the shared studio header and route it through the same global sequencer transport shown on the Sequence screen.
- Use Web MIDI and Web Bluetooth in supported browsers; native USB/BLE-MIDI transport requires a custom Expo native build. Expo Go cannot connect phone MIDI hardware.
- Keep project import/export within the existing `.420` format. Direct Teensy-compatible MIDI transport and LOOPZ audio capture are implemented; legacy LOOPZ preset ZIPs are accepted as an import source and converted to `.420` layers.
- Keep one shared Expo Router source for iOS, Android, and web; place platform-specific development notes under `artifacts/stompflow-synth/platforms/`.
- Preserve the root workspace lockfile and shared packages. `.easignore` and `.replitignore` exclude caches, uploads, logs, skills, guides, and generated build output without deleting workspace files.
- Use one global revision for coordinated platform releases: `x.y.z(rev#)`. `version:next` updates iOS `buildNumber`, Android `versionCode`, Expo metadata, and the web export together; build all targets from the same source commit.
- Keep all six studio screens reachable through the permanent header's Options menu; do not add a redundant bottom navigation bar. The appearance menu persists five studio themes, named layouts, and `.420` project UI metadata; native portrait/landscape locks use `expo-screen-orientation`, while web follows the device/browser viewport.
- Treat the web export as a static browser target, not an installable/offline PWA until a manifest and service-worker behavior are implemented and verified.

## Product

- Play an eight-voice DW-8000-inspired patch set from a touch keyboard, choose factory or saved voices from the Synth preset picker, use assignable pitch/modulation wheels, and adjust the full synth parameter matrix and arpeggiator.
- Connect the touch keyboard and 24-PPQN sequencer to Teensy-compatible MIDI over BLE or USB.
- Edit four sequence tracks with gate, accent, and slide modes; set tempo and swing; and shape a saved StompFlow-style pedalboard with live synth, input, and output-meter monitoring.
- Reorder, collapse, and resize rack modules, then detach the piano roll into a movable editor.
- Record and overdub offline LOOPZ layers, mix and reorder up to eight tracks, rename them, move their start offsets, and export/import `.loopz` packs or WAV mixes; `.420` projects can still bundle their PCM audio.
- Store local patches and projects, then import or export `.420` project files, patch-backup JSON, and legacy LOOPZ preset ZIPs.

## User preferences

- Maintain a rolling `.dev/` folder of dated Markdown developer logs; include decisions, actions, and relevant code snippets, and preserve the folder and its logs.
- Keep `.skills/` as the rolling collection of skills used, generated, or downloaded. Keep `.dev/`, `.log/`, `.skills/`, and `.agent-guides/` out of app build archives while preserving their files in the workspace.

## Gotchas

- Native real-time audio requires a custom iOS/Android build; Expo Go does not include the native audio module. The Replit browser preview uses Web Audio and cannot verify device-specific latency or external-interface routing.
- Native LOOPZ recording uses the app's audio input path. Browser preview verifies the web recorder but not platform-specific microphone permissions or native audio buffering.
- Microphone capture is local and opt-in. Input monitoring stays off unless the user turns it on; use headphones to reduce feedback.
- Use `pnpm run typecheck` after changes across the workspace.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
