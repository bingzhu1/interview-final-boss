# M0 validation — 2026-11-17

## Current verdict: PASSED for the tested development environment

The initial startup-only attempt below has now been followed by actual Chrome
whole-display recordings using Orca Computer Use. Refreshing the helper's
Accessibility permission restored desktop access. No input was injected into any
existing application form; a new local recorder tab was created in Chrome.

The recorder-side observations support exclusion of this synthetic overlay in the
tested Chrome environment. The user subsequently confirmed “可以看到” in response
to the explicit question about seeing the protected pink marker and code locally.
This completes the local-readability witness for the recorded development build.
M0 passes for macOS 27.0 + Chrome 157.0.8103.79 + Electron 45.3.3 only. It does not
establish universal invisibility; packaging and new window behavior require retests.

## Actual Chrome recordings (follow-up)

- First positive control: `artifacts/340e7a87-7d07-41ee-9627-a6628685135e/`.
  Whole-monitor source, 46 PNG frames and a WebM; unprotected overlay is clearly
  visible in `frame-0010.png`.
- Protected sequence: `artifacts/301ed1df-2240-45e7-9395-7ec4165b526d/`.
  46 frames and WebM; 34 protected frames had no pink marker in the logged window
  bounds. The unprotected maximum was 85,480 marker pixels.
- Complete sequence including protected focus/blur:
  `artifacts/00091052-79a5-4b54-a241-68b8492ef606/`.
  46 frames and WebM; 20 unprotected frames and 26 protected frames. Unprotected
  marker maximum 89,080 pixels; protected maximum zero. Visual review of protected
  `frame-0033.png` and `frame-0040.png` shows the browser background without overlay.
- Native action log: `artifacts/overlay-1794895062527.jsonl` records visible=true
  during protected steady, move, scroll, refresh, focus/blur and restore; the hide
  interval records visible=false. These state flags supplement evidence but do not
  replace the user's local visual witness, now confirmed in this conversation.
- Each reviewed run has `displaySurface: monitor`, 2940×1912 pixels, nominal 10 fps.
  `marker-analysis.json` and `review-summary.json` retain the frame/time analysis.
  Marker absence is a supporting diagnostic, not a general protection guarantee.
- No screenshot/video was uploaded or added to Git. The test window and loopback
  service remain running temporarily so the user can provide the local witness.

## Earlier startup-only attempt

## Environment observed

- macOS 27.0, arm64.
- Installed Google Chrome 157.0.8103.79.
- Pinned Electron 45.3.3, embedded Chromium 156.0.8078.100.
- Shell Node 22.21.1; npm 10.9.4.

## Passed

- `npm install`: completed, package lock created; reported zero vulnerabilities.
- `npm test`: 6 tests passed. Includes whole-monitor source requirement, positive
  control requirement, protected exposure failure, incomplete evidence, no pass
  from the protection flag alone, loopback authentication and local evidence writes.
- `node --check src/main.cjs` and `node --check harness/recorder.js`: passed.
- Live `npm start` through the owned Orca terminal: Electron downloaded, started,
  loaded the renderer and preload, and logged native ready state with visibility
  true, protection enabled and renderer `state-request` event.
- The ready log is at ignored `artifacts/overlay-1794885790566.jsonl`.
  This proves startup/state only; it is not a visual witness or capture exclusion test.

## Earlier blocker and remaining checks

- Computer Use inventory failed twice with the same observation:
  `Native apps: Error: Sky Computer Use native pipe startup failed`.
- That was the alternate desktop channel. Orca Computer Use subsequently worked
  after the user refreshed its existing Accessibility permission. Chrome capture
  was selected through its normal screen-sharing picker.
- Local physical-screen visibility/readability witness: passed by explicit user confirmation.
- Packaged app, Codex/gateway integration and full product M1–M3 were not executed.

## Resume

Proceed to M1 after preserving this scoped result. If future changes expose the
window in shared frames or make it locally unreadable, reopen the gate.
Any pass applies only to this exact tested environment; rerun after packaging and
when system/browser changes. It does not establish behavior in other share tools.

The original startup-only test window was closed; follow-up fixture is live for witness.
No content from the Cluely binary or private user files was copied into this repo.

## 2026-11-23 large-image fix candidate

- Status: **unverified** for the newly packaged candidate at
  `/private/tmp/sca-fixed-candidate/mac-arm64/Screen Code Assistant.app`.
- The candidate changes the Codex event size limit; it has not yet been checked
  against a real Chrome whole-display capture with a locally readable overlay.
- Prior recordings apply to the previously tested packaged build, not this candidate.
  Do not replace the tested application until the candidate passes the M0 check.

### Candidate Chrome whole-display result (corrected)

- Verdict: **passed for the observed scenarios** on this Mac and Chrome 158.
  The user clarified that they could see and read the app locally while the
  shared screen did not show it; the earlier failure report misunderstood
  which screen the user meant.
- Unprotected positive control: `artifacts/489697c3-dad8-4d18-a96b-a4bbe850af0f/`.
  Protected run: `artifacts/fde76f6f-f8dd-4210-ad73-8c4fac67cf40/`. Both use
  monitor capture; the control visibly shows the window. The protected recording
  was inspected with a one-second contact sheet and every encoded frame was
  measured in a fixed region within the control window: 145/145 control frames
  exceeded 50% dark pixels there, 0/241 protected frames did. The protected log
  records visibility and opacity/size changes during recording. This verifies
  only the observed scenarios and environment, not every sharing service.
- Evidence and recordings remain local and excluded from Git.

## 2026-11-23 unlimited screenshots and style candidate

- Status: **passed for the observed scenarios** on this Mac and Chrome 158.
  The user confirmed local readability while the shared screen did not show the app.
- Positive control `artifacts/4e17c34f-b076-430a-b893-684918680082/` showed
  the unprotected app. Protected run `artifacts/0af25c3a-713d-4990-85dd-4195b5e3767e/`
  was visually reviewed via sampled contact sheet; a fixed region contained over
  50% dark pixels in 292/300 control frames and 0/173 protected frames. Both
  captures were whole-monitor. Scope is the tested setup and observed actions.
- Evidence is local and excluded from Git. Candidate package was copied unchanged.

## 2026-11-23 keyboard movement candidate

- Status: **unverified** until real Chrome monitor recordings, movement and
  local readability are reviewed. Candidate: `/private/tmp/sca-movement-candidate/`.

- Review result: **unverified**. The positive-control recording
  `artifacts/b7b89692-d269-46bf-bb5d-ca079c54a28e/` shows the Orca desktop,
  without the unprotected candidate window; the protected recording
  `artifacts/48e3563a-11bf-4d24-bdd7-0b56bfb18dc8/` likewise shows that
  desktop. Thus the positive control did not establish that the display being
  recorded contained the candidate. Actual keyboard movement was observed in
  native logs, but these recordings do not establish its capture exclusion.
  Stop and keep the candidate out of the release until the gate is verified.

### Retest on the window's display

- Result: **passed for observed keyboard movement** on this Mac and Chrome 158.
  The user confirmed local visibility, movement, and absence from the shared view.
- Whole-monitor positive control `artifacts/9ed4b2da-ff47-4f31-9d30-8ef3d954d96a/`
  visibly includes the unprotected candidate after it was placed on that display.
  Protected run `artifacts/bb89e42b-476e-4a3a-af9a-fb6d2ed7d49b/` contains 22
  sampled frames and a WebM. A one-second contact sheet was reviewed with no
  visible candidate; native events record all four keyboard movement directions
  while protected and visible during that recording. This is scoped evidence,
  not a guarantee for other screen-sharing tools or configurations.
- This retest supersedes the earlier unverified result for the same candidate.

## 2026-11-24 syntax highlighting candidate

- M0 status: **unverified**. The new arm64 build is staged separately at
  `/private/tmp/sca-code-ui-candidate/mac-arm64/Screen Code Assistant.app`.
  The browser fixture verified rendering, wrapping, copy payloads and streaming
  syntax highlighting. This build still needs a Chrome whole-display recording
  with a visible positive control and a local readability witness. Keep it out
  of the release until the gate is verified.

### Retest with English comments enabled

- Result: **passed for the observed scenarios** on this Mac and Chrome 158.
  The packaged candidate rendered highlighted Python and an English comment
  from an isolated synthetic history. The user confirmed local readability
  after content protection was enabled.
- The Chrome monitor recording `artifacts/d1fdb2a5-ab7c-47a6-abf1-2a6a4cfd9dbc/`
  shows the candidate in the positive control and its absence in the protected
  frames. The measured window region was over 50% dark in 103/103 steady
  positive-control frames and 0/89 protected frames. Native logs confirm the
  window remained visible during the protection transition.
- The verified candidate replaced the package under `release/mac-arm64/` after
  the witness. The installed `app.asar` matches the tested candidate. Evidence
  and the previous package are excluded from Git.
