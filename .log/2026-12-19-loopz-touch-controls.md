# LOOPZ touch controls — 2026-12-19

- Used the supplied StompFlow concentric-ring editor as the interaction reference.
- Enlarged ring grab targets and added a visible grip mark, selected-layer styling, and touch-offset preservation to prevent drag jumps.
- Added an accessible start-offset slider to each layer card. It previews while dragging, saves once on release, and reads the offset in both percent and milliseconds/seconds.
- Kept offset data in the existing `.420` metadata; no audio samples or project-format fields changed.
- Verification: app typecheck, 10 audio tests, 5 MIDI tests, 7 LOOPZ tests, and portrait/landscape web previews passed.
