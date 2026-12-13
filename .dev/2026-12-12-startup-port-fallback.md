# Startup port fallback

## Problem

The Expo `dev` command exited before starting Metro when `PORT` was unset. The script passed an empty value to `expo start --port`, which failed with `option requires an argument`.

## Change

Use port `8081` when `PORT` is unset or empty, while preserving Replit's supplied port:

```json
"--port \"${PORT:-8081}\""
```

## Verification

- Reproduced the original failure with `PORT` unset.
- Confirmed Metro starts when `PORT=8081`.
- Ran the app typecheck and all 20 audio, LOOPZ, and MIDI tests successfully.
- Confirmed the web export bundles successfully.
