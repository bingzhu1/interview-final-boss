# Implementation plan

Reuse React/Electron and the existing protected BrowserWindow. ImagePreview is
a renderer component with focus trapping, keyboard close, fit/natural-size zoom
and scroll; it never opens a native window or saves image bytes.

Keep reading-preferences.json in app userData using bounded values and atomic
writes; narrow reading.save IPC is independent of active model settings.

Provider adapters report waiting after accepted transport/turn start. Assistant
emits request-scoped progress events and guards late callbacks. Renderer tracks
request identity, native start time, phase and a disposable elapsed timer.

Validate normalization/persistence and event ordering/cancel with focused tests;
run existing suite, TypeScript build and arm64 pack. Then exercise actual packaged
UI and live Codex using synthetic content, and Chrome monitor-share preview
regression with positive control. Existing project has no initial Git commit or
Spec Kit prerequisite scripts; preserve current untracked files, snapshot touched
files locally, and keep work in this dedicated project without altering tailor-resume.
