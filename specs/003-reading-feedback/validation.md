# Validation — 2026-11-17

- 17 automated tests passed, including bounded independent reading persistence
  and request phase identity/order/start time, late waiting suppression and
  cancellation. Existing provider/history/geometry/recorder checks passed.
- TypeScript/Vite production build and unsigned arm64 app packaging passed.
- Actual protected packaged UI: 13→16 px, computed answer/code font 16 px,
  pre-wrap enabled, copy matches unchanged original code. Preferences restored
  after renderer reload and a separate full process restart (17 px/wrap=true
  at that later checkpoint). Original native preferences restored after QA.
- Two actual full-display captures, preview fit within viewport, natural size
  2560 px with scroll, 125% zoom, next/previous reset to fit, Escape closes and
  returns focus to thumbnail. One page/native window only. Keyboard focus wrap
  handler and minimum 360×320 window layout checked. Renderer screenshots
  visually inspected. No area selector or native preview window was added.
- Live Codex phases: connecting → waiting → cancelling/cancelled, then a new
  connecting → waiting → streaming → complete request. Stop remained reachable
  within preview, completion removed timer/status bar. Manual cancellation now
  says “已停止生成”; it is distinct from the 180-second timeout message.
- Latest two-image sum_values answer completed in 8.1 seconds and passed 100
  deterministic cases with input unchanged. No test model was substituted.
- Long-wait notice exercised with a renderer-only +35-second clock offset while
  a real request waited, then clock restored. This verifies UI wording/condition,
  not actual provider latency. Full 180-second timeout was not waited out.
- Chrome monitor sharing run
  `artifacts/94bf4622-51d1-4b5f-b849-785d3a0fa575/`: 46 sampled PNGs plus WebM,
  2940×1912 monitor source. Temporarily disabled protection using the existing
  diagnostic control to obtain a visible same-window preview positive control,
  then restored protection. Positive frame-0015 and protected frame-0025 were
  visually inspected, along with the contact sheet.
- All 189 actual encoded video frames were region-analysed. All 113 frames at
  and after protection restoration had zero overlay contrast candidates;
  transition frames checked too. Positive control contrast was approximately
  117 gray levels versus at most 1.04 after protection. Native event timestamps
  and recording metadata precede/track video start slightly differently; methods
  and per-frame times are in the local analysis JSON. Tested zoom/navigation,
  close/reopen, font/wrap changes and global full-display capture closing preview.
  Protection was never disabled by a product UI flow; temporary test toggle was
  restored and the diagnostic connection closed at handoff.
- Evidence, manifests, before snapshots and QA scripts are under the Git-ignored
  `artifacts/reading-ux-qa/`; summary contains packaged ASAR SHA-256.
- Scope is this Mac/Chrome and the tested flows, not all screen-sharing software.
  Gateway runtime and prolonged timeout/error UI were not live-tested this turn.
- Spec Kit prerequisite script is absent in this minimal independent project;
  spec/plan/tasks and absence of checklist/extension gates were checked manually.
  No before/after extension hooks are registered. Original tailor-resume checkout
  was not modified. No model/network/system privacy settings changed.
