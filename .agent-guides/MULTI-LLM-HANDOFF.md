# Multi-LLM Build Handoff Guide

This guide coordinates agents working on StompFlow Synth without losing project
decisions or creating conflicting edits.

## Roles

- **Planner:** restates the requested outcome, reads project instructions and
  current task plan, identifies risks, and assigns isolated work.
- **Implementer:** owns a defined file area, follows project architecture, adds
  focused tests, and records decisions in `.dev/`.
- **Verifier:** checks the complete request against the code, runs the declared
  checks, and reports failures without silently changing scope.
- **Integrator:** reviews diffs across agents, resolves conflicts, runs
  workspace-level validation, and records the final handoff.

One agent owns a file at a time. Split work by independent areas (for example,
build configuration versus developer documentation), not by editing the same
screen or shared context in parallel.

## Handoff packet

Every handoff should include:

```text
Request:
Current task and acceptance criteria:
Decisions already made:
Files changed and file ownership:
Checks run and their exact results:
Known limitations or blockers:
Next concrete action:
```

Include only the context needed for the next agent. Link to the dated `.dev/`
note and relevant project task rather than copying a long chat history.

## Build and platform constraints

- Keep one shared Expo Router app. Platform notes and outputs live under
  `artifacts/stompflow-synth/platforms/`; do not duplicate shared synth,
  transport, or project-format code by platform.
- Preserve the root `pnpm-lock.yaml`, workspace manifests, and shared packages
  required by the app.
- `.easignore` and `.replitignore` exclude workspace caches, dependencies,
  uploaded references, logs, skills, guides, and generated outputs. Never
  remove those files from the workspace to reduce an archive.
- `export:platforms` creates JavaScript/static exports only. It does not create
  signed native binaries or prove that an export is an installable PWA.
- Run `version:next` once before a coordinated release. Build iOS, Android, and
  PWA/web from the same source commit so the shared `x.y.z(rev#)` stays aligned.
- A browser export does not validate physical-device audio, MIDI, BLE, USB, or
  microphone behavior.

## Safety and merge rules

- Never put credentials, signing keys, private account data, or secret values
  in handoff notes, logs, skills, or commits.
- Do not change Expo ownership, EAS project IDs, bundle identifiers, signing,
  or device permissions unless the user explicitly requests that change.
- Do not start metered cloud builds or publish a release without authorization.
- Before merging, inspect the full diff, run typecheck and relevant tests, and
  record verification results in the current dated `.dev/` note.
- The integrator resolves conflicts against the current source of truth; do not
  blindly overwrite another agent's changes.
