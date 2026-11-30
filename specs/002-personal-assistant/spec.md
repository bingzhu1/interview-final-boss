# Personal screenshot coding assistant

Created: 2026-11-17. M0 is passed for the recorded development environment.

## Accepted behavior

- Screenshot LeetCode/HackerRank question text, examples, constraints and editor
  signature; append ordered images to a question and manually trigger an answer.
- Choose Codex (existing CLI login) or an OpenAI-compatible gateway; support text,
  images, streaming, follow-up, cancellation and explicit errors.
- Default Python 3, preserve the observed signature; no browser filling, code
  execution, automatic submission, recording or transcription in this version.
- Display readable code with copy controls; preserve local text history only.
- User addition: adjust whole-window opacity and window dimensions with global
  shortcuts and visible controls. Never make the window fully transparent; keep
  it within the current display's work area. Persist successful manual choices.
- Content protection remains enabled through opacity/size changes. Retest those
  changes in the actual Chrome monitor-share stream.

## Acceptance

1. Opacity decreases/increases in 10-point increments, within 20–100%; reset restores 100%.
2. Window can grow/shrink in both dimensions and adjust width/height separately;
   minimum 360×320, maximum the current work area, always reachable on-screen.
3. Shortcuts work while the browser has focus. Conflicting registrations are shown.
4. Text/image questions stream answers through each adapter; cancel prevents late
   output from changing a new question. Unsupported image models fail explicitly.
5. Screenshots are transient; persisted app history contains text, not raw images.
6. Secrets do not enter renderer state, logs, Git or plaintext preferences.

## Scope and defaults

Single user, current Apple Silicon Mac; no hosted service, Cluely account or assets.
Opacity/size controls are implemented and validated before model integration.
