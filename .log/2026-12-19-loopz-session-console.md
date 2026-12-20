# LOOPZ session console — 2026-12-19

- Reworked LOOPZ around the reference session card with tempo, sync, bar-length, click, and transport controls.
- Added real per-layer preview and kept the existing ring editor, mixer, file drawer, and `.420` storage.
- Made the ring and track list stack on phones and sit side-by-side on wide or landscape screens. Expo already allowed rotation.
- Kept drag controls accessible and touch-sized; no new dependency or `.420` schema change.
- Verification: typecheck passed, 7 LOOPZ tests passed, 10 audio/project tests passed, and portrait/tablet/landscape previews rendered.
