# Fixed Global Transport Toolbar

Date: 2026-12-12

## Decisions

- Keep the shared transport toolbar above page scrolling so it stays visible on every studio workspace.
- Make Play All start the sequencer and any saved LOOPZ layers; make Stop All stop transport notes and LOOPZ playback.
- Make Record start a LOOPZ take from any tab. If Stop All is pressed during a take, ask before discarding the unfinished recording; existing layers remain saved.
- Use the Options button for quick links to Synth, Sequence, LOOPZ, Effects, Library, and Projects.
- Use compact icon-and-label buttons that shrink to the available width rather than pushing off the screen.

## Actions

- Moved the common transport controls out of each page's scroll area and into the fixed shared header.
- Added global LOOPZ record status and a discard confirmation for an active take.
- Added a quick-navigation modal reachable from the Options button.

## Code reference

```ts
const playAll = () => {
  transport.play();
  if (loopz.layers.length > 0 && !captureActive) void loopz.play();
};
```

```tsx
<View style={styles.masterTransport}>
  <View style={styles.masterTransportActions}>
    {/* Play All, Stop All, Record, and Options share the available width. */}
  </View>
</View>
```

## Verification

- `pnpm run typecheck` passed after the shared header and recording-confirmation changes.
- Audio/DSP tests passed (8), MIDI tests passed (5), and LOOPZ tests passed (7).
- Previews showed the fixed controls on Synth, Sequence, and LOOPZ; the 320px Synth view and 402px views kept all four controls within the screen width.
- The top bar is outside the scrolling content in the shared `StudioScreen`, so it remains visible while page content scrolls.
