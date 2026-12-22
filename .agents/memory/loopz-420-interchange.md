---
name: LOOPZ .420 interoperability
description: Durable rules for importing other StompFlow `.420` project schemas into Synth.
---

Keep Synth's `.420` bundle as the canonical save/export format. Accept alternate StompFlow `.420` schemas through explicit import adapters that map supported LOOPZ data into Synth's local layer model. Treat legacy preset ZIPs as migration-only, not as a replacement for `.420` save/load.

Do not silently claim full cross-app round-trip compatibility when source fields do not map. External imports should replace LOOPZ layers and their clock settings only, preserve the user's Synth patch, sequencer, and pedalboard, and ask before replacing local LOOPZ audio.

**Why:** The linked StompFlow project uses a different versioned `.420` envelope and LOOPZ payload shape, while the user wants `.420` to remain the primary LOOPZ save/load format.

**How to apply:** When another StompFlow `.420` variant is introduced, add a dedicated adapter and fixture tests for its source schema; keep export in the canonical Synth schema unless the user asks for a source-compatible exporter.
