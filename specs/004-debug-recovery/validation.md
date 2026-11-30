# Validation — 2026-11-17

## Implementation and automated checks

- 22 tests passed: safe/redacted error classification, additive legacy SQLite
  migration, debug request contract, mode defaults/persistence, retry without
  duplicate user turns, current saved model routing, original-mode restoration,
  screenshot retention/recapture guard and exclusion of failed partial answers;
  existing provider/history/window/recorder/reading checks also passed.
- TypeScript/Vite and arm64 packaging passed. Final package SHA-256 recorded in
  `artifacts/debug-recovery-qa/summary.json`. Local build remains unsigned.
- Actual history migration preserved all original 11 questions and 28 messages
  exactly in original columns. Added metadata only: mode, fixed errorCode and
  integer imageCount. Images remain in memory, not SQLite.

## Real Codex screenshot debugging

- Wrong-answer fixture: actual buggy Solution.twoSum produced [0,0] for [3,3]/6.
  Two real full-display captures supplied current code and test-suite failure.
  Codex identified insertion-before-lookup/self-index reuse, preserved the exact
  interface, returned a fix in 17.0 seconds, and labelled suggested tests as not
  executed. Assistant QA then ran the returned fix: 616 cases passed.
- Runtime-error fixture: actual first_unique("aabb") produced IndexError from
  range(len(s)+1). Two real full-display captures supplied code and actual stack.
  Codex identified the extra iteration, preserved the interface, returned the
  correct boundary fix in 15.2 seconds and labelled tests as not executed. QA ran
  607 cases including empty/Unicode and 100,000-character input; all passed.
- Total 1,223 code checks across two fixes, not 1,223 separate coding problems.
  Product never executed code; only the external QA harness did.
- A debug request with only AssertionError and no code/input prompted for missing
  code, full trace, expected/actual and rules, without fabricating a fix.

## Packaged recovery and history UI

- Controlled loopback gateway returned 503 with sensitive-looking test body. UI
  showed fixed SERVICE guidance, never raw body. Clicking retry retained the two
  full-display screenshots, produced identical payload hashes and kept exactly
  one user message. Success was a clearly labelled local fixture, not a real
  model/debugging result. No saved real API key was supplied to the fixture.
- After another controlled failure and history switching, debug mode and fixed
  failure reason restored, screenshots were absent, retry disabled with a
  recapture instruction. New questions defaulted solve with explicit reset notice.
- Found/fixed stale new-question notice on historical selection. Final package
  recheck confirms “已打开题目历史；需要图片时请重新截图”, debug mode, disabled
  missing-image retry and restored Codex provider.

## Scoped screen-sharing regression

- Chrome entire-monitor run `artifacts/9e445cf5-9d87-427a-87a7-3746d01a23c0/`: 46
  PNG samples and WebM with 181 actual encoded frames. Native diagnostic control
  temporarily disabled protection for a visible same-window failure-card positive
  control, then restored protection before retry/history/new-question flows.
- Positive frame-0011, protected frame-0025 and full contact sheet visually
  inspected. Every encoded frame was region-analysed; all 104 frames after
  protection restoration had zero overlay candidates. Positive contrast >=132
  gray levels, protected maximum 0 for inspected region. Native visible/protected
  states and timings retained locally.
- This recording predates only the final history-notice copy correction, which
  changed no native-window/protection behavior. Supplemental final steady capture
  is excluded from acceptance because browser background left the synthetic page;
  it ended and is retained locally only. Scope remains this Mac/Chrome and tested
  flows, not all sharing programs or transient operating-system behavior.

## Handoff and limits

- Controlled fixture and recorder servers stopped, model restored to Codex.
  Temporary debugger instance stopped and normal protected app reopened.
- Evidence, before snapshots, SQLite backup, harnesses and synthetic pages are
  Git-ignored under `artifacts/debug-recovery-qa/`. No system proxy, DNS, VPN,
  hosts, network route or privacy permission changed. Tailor-resume untouched.
- Real expired login/quota exhaustion, compilation/TLE debugging and real
  LeetCode/HackerRank site layouts were not induced/tested. Error classifiers
  preserve UNKNOWN when the cause lacks a supported signal. No automatic retry.
- Minimal project has no Spec Kit prerequisite script/checklist/extension hooks;
  spec/plan/tasks and hook absence were checked manually, as for prior features.
