# Change log — 2026-12-20

- Applied the selected dark StompFlow rack visual to the mobile synth screen using the existing shared theme.
- Added selectable and auditionable AD-202 Mono Lead, Sub Acid 303, and Teensy Morph factory patches alongside the 16 DW-8000 voices.
- Added a persisted Voice Architecture selector; the three added engines use mono allocation and DW-8000 stays eight-voice polyphonic.
- Added an AD-202 panel for LFO, oscillator/source mix, filter, and amp-envelope tuning. Added LFO waveform and delayed-start behavior to the shared audio graph.
- Converted the DW-8000 parameter matrix controls to touch sliders with accessible labels and values.
- Preserved `.420` compatibility: exported projects record the engine; older projects default to DW-8000 Poly.
- Validation passed: workspace typecheck; 10 audio/pedalboard, 7 LOOPZ, and 5 MIDI tests; engine `.420` round-trip checks; phone portrait and landscape preview.
