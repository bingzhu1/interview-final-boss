# Plan

Add bounded task-mode prompt construction and safe error classification helpers.
Migrate questions.mode and messages.mode/errorCode/imageCount additively in SQLite;
use explicit INSERT columns. Reuse ask pipeline with a retry entry point using the
latest user message, current in-memory screenshots and failed request's mode.

Extend existing UI with compact solve/debug controls, debug evidence guidance,
safe failure cards/retry action and explicit new-question reset notice. All UI
remains in the protected BrowserWindow. Preserve original project changes via
local ignored snapshots; minimal Spec Kit has no prerequisite script/checklist/
extension hooks, so verify artifacts manually.

Test migrations, mode payloads, retry history/images/current-model routing and
error redaction/classification. Build/package; use actual full-display screenshots
and real Codex on synthetic wrong-answer and runtime-error fixtures, validate
returned fixes; exercise deterministic failure/retry and screenshot recapture
guard. Repeat scoped Chrome whole-monitor hiding checks for new UI.
