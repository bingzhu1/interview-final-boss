# Implementation plan

## Window controls

Use Electron native opacity and bounds; pure geometry helpers clamp finite values,
minimum dimensions and screen position, including negative monitor origins.
Defaults: opacity 100%, 420×480. Persist only manual successful changes in the
application user-data directory. Renderer controls use allowlisted IPC actions.

Global shortcuts (Command on macOS, Control elsewhere):
- Cmd+Alt+Up/Down: increase/decrease opacity 10%.
- Cmd+Alt+Right/Left: grow/shrink both dimensions by 40 px.
- Cmd+Alt+Shift+Right/Left: increase/decrease width by 40 px.
- Cmd+Alt+Shift+Up/Down: increase/decrease height by 40 px.
- Cmd+Alt+0: reset opacity and size; Cmd+Shift+H: existing hide/show.

Validate bounds and persistence with focused automated tests, then send real
shortcuts through Orca Computer Use and verify native state logs. Retest changes
with Chrome whole-display capture. Unsupported capture environments stay unknown.

## Subsequent product work

Keep capture/model/history behind narrow adapters. Use Codex App Server over
stdio, and gateway HTTP Chat Completions/Responses adapters; one active request
per question, explicit cancellation and stream identity. React/TypeScript/Vite UI
with electron-builder packaging follows after window-control verification.
