# Validation — 2026-11-17

## Window controls

- User physically tested opacity-down, size-up and reset while using the prototype
  and confirmed: “三个快捷键都生效”. Native events also record the callbacks.
- All global shortcut registrations succeeded in the observed development builds.
- Automated geometry tests cover opacity clamping, invalid saved values, negative
  monitor origins, oversized/disconnected bounds and stable minimum dimensions.
- Native actions changed opacity to 90% and dimensions to 500×560; preferences
  were saved. Restart restored those exact values in ready event
  `artifacts/overlay-1794897109231.jsonl`.
- New capture run `artifacts/bbcdccbb-f921-4537-99c6-971d038e7f9e/` contains 46
  Chrome whole-monitor PNGs and a WebM. Native log
  `artifacts/overlay-1794896879333.jsonl` records protected 460×520 bounds and 60%
  opacity. Visual review of `frame-0032.png` shows the browser without overlay.
- An observed delayed native getOpacity update was corrected: rapid adjustments
  use the requested opacity state, and preference writes wait for native geometry
  settlement. Local witness and real-key tests predate the full React packaging;
  the full packaged build registers the same shortcuts and needs final retest.

## Model and application checks

- Real Codex App Server handshake and model catalog succeeded using existing
  ChatGPT login in an isolated application runtime directory.
- Live synthetic checks: TEXT_OK (7.7s), SCA_PROBE_17 image recognition (5.66s),
  interrupt after first streamed text (4.0s). Evidence:
  `artifacts/live-codex-checks.json`. No personal material was used.
- Gateway Chat Completions and Responses were tested with a real loopback HTTP
  fixture: image request shapes, split UTF-8 SSE, endpoint composition, HTTP 401,
  interrupted streams, cancellation and text-only image rejection. Actual remote
  gateway credentials/endpoint have not been supplied, so real gateway checks
  remain not executed.
- App history tests cover persistence, per-question isolation, explicit cascade
  deletion, text-only schema and rejection of late output after cancellation.
- Gateway credential test verifies that keys are passed to protected storage,
  are absent from public settings/plaintext settings, and round-trip through the
  storage interface. Native Keychain storage with a real gateway key is untested.
- React/TypeScript production build passed. Native arm64 .app packaging passed,
  using default Electron icon and no Developer ID signing/notarization.
- Actual packaged GUI was read and operated with Orca Computer Use in the explicit
  `--qa-visible` test mode: persisted history restored, synthetic `add(a,b)` prompt
  streamed a Python code block, complexity text and copy control in 6.2s.
  This mode intentionally disables content protection for UI inspection; it is
  never evidence for default-mode screen-sharing exclusion.
- Pre-final packaged default-mode whole-display regression:
  `artifacts/88ac53d0-11d9-40b9-b899-2739e0f757f2/` contains 46 frames and a WebM.
  Visual review of `frame-0005.png` excludes the answer window; native default-mode
  log `~/Library/Application Support/Screen Code Assistant/diagnostics/overlay-1794899341296.jsonl`
  records protection=true, visible=true and 50% opacity at 500×600. This is a steady
  default-mode observation, not a complete repeat of all earlier interaction cases.
- Custom screenshot/send/hide bindings support atomic replacement and conflict
  rollback. Unit test verifies old registrations survive failed updates. Answer
  routing labels use saved config, so unsaved settings cannot mislabel a request.
- Final automated suite: 15 tests passed; npm audit reported zero vulnerabilities.
- Final custom-binding save-button GUI check was not completed: Orca returned
  `permission_denied` for Accessibility reads. No successful UI save is claimed.
- QA-visible instance was terminated and the final packaged application reopened
  without test flags. Native diagnostic `overlay-1794900262178.jsonl` records
  protection=true, visible=true, opacity=50%, bounds=500×600 and no shortcut
  registration failures. This verifies startup state, not shared-frame exclusion.

## Remaining acceptance

- Screen-recording authorization and the packaged screenshot → model → code path
  passed in the follow-up below.
- Final packaged Chrome whole-monitor sharing passed for the explicitly tested
  screenshot, streamed-answer, opacity, resizing, reset, scrolling and hide/show
  scenarios below. Original M0 movement/focus cases were not repeated this time.
- Real gateway endpoint/API-key connection is not executed. Settings provide
  separate text, image and cancellation checks for the user's selected gateway.

These limitations are not represented as passes. Original Cluely and the
tailor-resume checkout were not changed. Evidence, application data and binaries
are excluded from Git.

## Follow-up real E2E attempt — 2026-11-17

- Restarted the same packaged binary in explicit QA-visible mode and used Orca
  native UI to create a fresh question. Opened a local synthetic Pair Sum Indices
  question (`artifacts/e2e-problem.html`, marker SCA_E2E_29) in Chrome.
- Clicked the actual capture button. The application displayed the macOS screen
  recording permission error. No screenshot was acquired and no question image
  was sent to Codex. Full screenshot-to-code E2E remains blocked, not passed.
- Synthesized screenshot hotkey input did not prove global shortcut dispatch;
  the capture button was used for the observed attempt. Prior user physical
  window-key confirmation remains separate evidence.
- QA-visible test instance was closed; application relaunched without test flags.

## Real screenshot-to-code E2E after authorization — 2026-11-17

- User enabled the app's own screen-recording permission. Restarted the packaged
  binary, used actual capture/send UI with a local synthetic Pair Sum Indices
  question, without pasting problem text. Screenshot thumbnail was inspected.
- Initial foreground setup was wrong: one retry captured the Orca log rather than
  the intended Chrome page; Codex correctly requested a readable problem. This
  attempt is not a successful solving result. Explicitly foregrounding Chrome
  fixed the test setup; no application code changes were needed.
- QA-visible UI chain passed: actual screenshot → Codex gpt-6.1-sol → streamed
  Python function `pair_indices` → completion in 13.2 seconds → copy button.
  Clipboard text exactly matched the returned code. Evidence:
  `artifacts/e2e-after-permission.json`. Returned code passed 6 fixed cases and
  281 deterministic random cases with unique solutions (seed 29).
- Closed QA-visible mode and reopened normally. Native startup diagnostic
  `overlay-1794902909532.jsonl` reports protection=true and no registration
  failures. Created a fresh question before this restart; Chrome showed the
  synthetic page in the foreground. Foreground Orca native synthesized
  Cmd+Shift+1 and Cmd+Shift+2 then triggered capture and submission.
- Default protected-mode screenshot-to-code chain passed: the new question had
  no pasted problem text, and Codex returned the exact screenshot function
  signature and a complete Python answer. History persisted complete status with
  model gpt-6.1-sol. Code exactly matches the separately validated QA result.
  Evidence: `artifacts/e2e-protected-hotkeys.json`.
- App remains running normally with content protection enabled. These functional
  E2E passes do not constitute a new Chrome sharing recording; earlier scoped
  visibility evidence and pending final interaction regression remain separate.

## Final packaged Chrome sharing regression — 2026-11-17

Result: **passed for the tested scenarios on this Mac and Chrome**, with no
application code or packaged binary changes. Broader environments remain unknown.

- Positive control used the same packaged application with `--qa-visible`:
  `artifacts/9995be01-a0b9-4774-a4f6-43c2b02dfe80/`. Its 33 sampled PNGs and WebM
  show the answer window; `frame-0004.png` was visually inspected. All 60 actual
  encoded video frames contain the expected dark overlay region.
- Clean protected run: `artifacts/9a11e267-eb9a-45e3-8c5d-7da610aea299/`. Chrome
  reports `displaySurface=monitor`, 2940×1912, configured maximum 10 fps. The
  approximately 45.8-second run saved 46 PNGs and a WebM with 223 actual encoded
  frames (variable capture cadence; analysis used passthrough, not duplicated
  constant-rate output frames).
- Within that recording: new question → actual screenshot of the local synthetic
  Pair Sum Indices page → real Codex answer completed in 11.7 seconds; then opacity
  100→90→80→90%, whole-window grow/shrink, independent width/height grow/shrink,
  reset, panel scrolling, hide and restore. `ui-actions.json` and
  `scenario-matrix.json` correlate actions, visible UI values and shared frames.
- `native-window-events.jsonl` confirms content protection remained true for all
  native events during the run and records actual opacity/geometry/visibility
  changes. `local-renderer.png` shows rendered UI, not a physical compositor photo;
  previous user physical visibility confirmation remains distinct evidence.
- Orca operated Chrome's real entire-screen chooser. Its synthesized arrow chords
  did not trigger the expected native app callbacks and changed browser tabs in an
  initial attempt, so that attempt is excluded from clean acceptance. Actual app
  buttons were driven through a temporary localhost Electron debugging session
  for the clean run. `--qa-visible` was absent and protection stayed enabled.
- Region contrast analysis examined every encoded frame, calibrated by the visible
  positive control. Protected run: zero overlay contrast candidates. One raw
  darkness candidate was individually inspected: it is the full Chrome page's
  gray navigation transition, not the app. The one-second contact sheet and
  selected full-size shared frames were also visually inspected with no overlay.
  This is scoped observational evidence, not proof against every capture method.
- `review-summary.json` records the package SHA-256, methods, evidence and limits.
  The raw recorder metadata remains `unverified` by design; the scoped review is
  separate. Original M0 movement/focus cases were not repeated on this binary.
- Temporary debug instance and recorder server were stopped. Original saved
  opacity/dimensions were restored and app reopened without test/debug flags.
  No model credentials, recordings or personal data were added to Git.

## Existing OpenCode gateway discovery — 2026-11-17

- Located the user's handoff document and local OpenCode configuration; both
  identify the same gateway and Qwen model. Endpoint/model need not be supplied
  again. Redacted local results: `artifacts/gateway-discovery.json`.
- Handoff uses interactive secret input and an exported credential variable, not
  a literal API key. Credential is absent from the current process environment
  and the assistant app's encrypted gateway-key file is absent.
- Current connection probes fail before authentication: TLS termination through
  the current proxy route; direct route (consistent with the existing macOS
  company-domain exception) fails DNS resolution. Root cause remains unconfirmed.
- No system proxy, VPN, routing, DNS or OpenCode configuration was changed.
  Real model authentication and image capability tests remain not executed.

## Mac company-network verification after Windows evidence — 2026-11-17

- User supplied a Windows-verified internal CNAME/private IPv4 address; the gateway
  is private-DNS-only, so earlier hostname-accuracy uncertainty is resolved by
  that evidence, not by a successful Mac lookup.
- System Settings confirms Mac is connected to company guest Wi-Fi. DHCP supplies
  public DNS only and there is no company scoped resolver. Required dscacheutil
  lookup returns no host record for either name. Route to the supplied private
  address uses the ordinary en0 default gateway; direct TCP 443 returns refused.
  Rejecting host/device is unknown. HTTPS by name fails DNS before TLS.
- CorpLink background services are running; the configured desktop agent path
  points to a missing application. Running services do not prove an authenticated
  corporate tunnel. An employee Wi-Fi name is visible but was not joined.
- No hosts, DNS, proxy, routing, Wi-Fi association or VPN connection was changed.
  Local redacted evidence: `artifacts/gateway-company-network-check.json`.
  Authenticated company connectivity and successful Mac system-resolution/HTTPS
  checks remain pending; real gateway model tests remain not executed.

## Complex Codex functional E2E — 2026-11-17

Result: **passed for the tested functional scenarios**, with a separate long-output
latency limitation. The packaged binary was unchanged (SHA-256 recorded), and all
observed native window events had content protection enabled.

- Three actual desktop captures of separate local synthetic HTML pages supplied
  the weighted-interval scheduling statement, examples/constraints and exact
  `Solution.maxProfit(self, jobs, k)` signature. UI displayed all 3 screenshots in
  order; no statement text was pasted for the initial request. Real Codex
  gpt-6.1-sol streamed a completed answer in 25.2 seconds. Code passed 10 fixed
  cases, 600 deterministic small random brute-force-oracle cases, and 2 large
  cases including n=2000/k=30. Interface and input immutability passed.
- In the same question, a text follow-up changed endpoint compatibility from
  `end <= start` to strict `end < start`, while retaining the 3 old screenshots.
  Codex correctly replaced bisect_right with bisect_left and updated the example
  answer in 15.6 seconds. Corrected code independently passed another 10 fixed,
  600 random-oracle and 2 large cases; interface and input immutability passed.
- Long-output cancellation test: the harness's initial 90-second partial-stream
  observation deadline expired. A subsequent real UI inspection found active
  output (6,946 conversation characters), then the Stop button was clicked and
  the stored status became cancelled. Exact first-token timing and root cause of
  the long wait are not established; fast response is not claimed for this case.
- After cancellation, a fresh question had no screenshots/messages. A standalone
  `count_runs(s)` question completed in 5.8 seconds, without previous sorting or
  interval content. Returned code passed 609 cases including empty, Unicode,
  random and a 100,000-character input. The cancelled request did not overwrite
  the new answer during the observed follow-up window.
- Reopened the interval question through actual history UI: all 4 text messages
  restored; transient screenshots were absent. Returned to the new question.
  SQLite schema has no image columns, and these test messages contain no raw
  image data URLs.
- Total returned-code checks: 1,833 across the three answers. These are test cases,
  not 1,833 distinct coding problems. Evidence and reproducible local harness:
  `artifacts/complex-codex-e2e/summary.json`, `driver.cjs`, `validate.py`, per-stage
  results, renderer screenshots and synthetic HTML pages (all Git-ignored).
- UI actions used a temporary localhost debug session on the protected packaged
  application. Actual screenshots/model calls were used; no mock model or
  pre-rendered image injection. The debug instance was stopped, original window
  preferences restored and app reopened normally. No network settings changed.
- Scope: synthetic practice problems and current Codex integration. Actual
  LeetCode/HackerRank page layouts, arbitrary long problems and other models were
  not validated by these tests. No application source changes were required.
