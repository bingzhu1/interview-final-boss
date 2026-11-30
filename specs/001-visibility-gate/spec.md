# Feature Specification: Whole-display overlay visibility gate

**Feature Branch**: `001-visibility-gate`
**Created**: 2026-11-17
**Status**: Accepted for M0 implementation
**Input**: Personal code-question assistant; first prove that a locally readable
overlay is absent from Chrome whole-display screen sharing on the current Mac.

## User Scenarios & Testing

### User Story 1 — Verify the hard prerequisite (P1)

The user sees synthetic answer text in an overlay while Chrome shares the entire
display to a local recorder. The recorded stream establishes whether the overlay
and its interactions are visible to a viewer.

**Independent Test**: Record the whole display with a visible overlay, protection
disabled (positive control), then enabled; inspect captured frames and metadata.

**Acceptance Scenarios**:
1. Given the positive control, the captured stream contains the distinctive overlay.
2. Given protection enabled and the overlay locally visible, inspect steady state,
   move, scroll, update, focus change, hide and restore. None may expose overlay
   pixels for M0 to pass.
3. Given any visible protected frame, the gate is failed and downstream work stops.
4. Given no reliable browser recording, mark unverified; never infer a pass.

### User Story 2 — Reproduce and review the decision (P2)

The user can rerun the test and retain local evidence, capture-source metadata,
version information, action timestamps and an explicit gate verdict.

**Independent Test**: Start the documented commands, record a run, and inspect
its local report and recording without any external service.

### Edge Cases

- Permission denied, screen-picker cancelled, no display selected: unverified.
- A window or tab was shared rather than an entire monitor: invalid for M0.
- A hidden or closed overlay does not count as successful protection.
- Recorder tracks ended or positive control absent: unverified, not passed.
- A new OS/browser/app version invalidates assumptions; rerun the gate.

## Requirements

- FR-001: Display clearly recognizable synthetic answer text and a live counter.
- FR-002: Support protection on/off, show/hide, movement, scrolling and text refresh.
- FR-003: Record the actual Chrome display-share stream locally, without audio.
- FR-004: Retain source selection and test-action timestamps with each run.
- FR-005: Capture failure, cancellation and missing evidence must be distinguished.
- FR-006: Never automatically declare a pass based on a protection setting.
- FR-007: Start no model integration or complete product development before a pass.
- FR-008: Do not upload captures, use credentials, or change privacy permissions.

### Key Entities

- Run: versions, recording, captured frames, display-source metadata and timestamps.
- Observation: action, local window state, captured evidence and result.
- Gate: unverified, failed or passed; pass requires reviewed complete evidence.

## Success Criteria

- SC-001: An unprotected positive control is recognizable in a saved Chrome frame.
- SC-002: Every required protected scenario has a local-state observation and
  corresponding captured frames before a pass may be recorded.
- SC-003: A single protected-window exposure produces a failed gate result.
- SC-004: An incomplete run remains unverified and downstream stages remain gated.

## Assumptions

- Current Apple Silicon Mac and Chrome, whole-display sharing, no external viewer.
- Public supported window APIs only; no private API or sharing-program patching.
- Full later product: Python 3 by default, multi-image questions, Codex and gateway
  adapters, manual copying, local text history. Audio is deferred. These are not M0.
