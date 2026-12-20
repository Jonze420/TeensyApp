# LOOPZ track menus — 2026-12-19

- Used `https://looper.stomp-flow.org/` as the functional reference after `loopz.stomp-flow.org` displayed only the Expo QR landing page.
- Added per-track editing actions to the selected SynthStudioRefined canvas mockup: rename, start offset, duplicate, and delete. Mute and selection remain visible on each row.
- Kept the existing dark StompFlow styling and labeled audio capture as unavailable in the visual prototype.
- The selected canvas frame is live; its mobile LOOPZ menu and default Synth view were checked.
- Wired the same track actions into the Expo layer editor. Rename and duplicate persist locally and in `.420`; duplicate audio is stored under its own ID and respects track/audio-size limits.
- Replaced track-level plus/minus parameter controls with accessible sliders for offset, volume, filter, drive, and fades. Session tempo and bars remain session-level steppers.
- Verification: typecheck passed, LOOPZ tests passed (7), audio/project tests passed (10), and the web preview rendered. Native phone interaction remains unverified.
