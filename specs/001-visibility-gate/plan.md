# Implementation Plan: M0 visibility gate

**Branch**: `001-visibility-gate` | **Date**: 2026-11-17 | **Spec**: [spec.md](spec.md)

## Summary

Build only a minimal Electron overlay and a Chrome recorder served on loopback.
Use a positive control and inspect actual browser video frames before deciding.
Full React/TypeScript product scaffolding and model integration are gated on M0.

## Technical Context

- Node 22; pinned Electron 45.3.3; minimal CommonJS entry/preload for the disposable
  feasibility slice. No React or build system is necessary to test native windows.
- Overlay: context-isolated sandbox, local assets only, allowlisted IPC, public
  setContentProtection, always-on-top and configurable visibility.
- Local Node HTTP server: loopback only, random per-process CSRF token, fixed routes,
  bounded capture uploads; artifacts outside Git. No external service or audio.
- Chrome page: getDisplayMedia with a user-selected whole monitor, MediaRecorder,
  periodic PNG frames and track settings. The source picker is not bypassed.
- Native/GUI test must show locally visible text while the shared stream is saved.
- Unit/integration checks cover source-scope validation, verdict invariants and
  loopback evidence writes. They cannot establish invisibility.

## Constitution Check

No existing constitution in this independent repo. Accepted constraints: preserve
original app/evidence, synthetic fixtures only, no credentials, M0 is a hard gate.

## Project Structure

`src/` contains the overlay; `harness/` contains the recorder, loopback service and
gate evaluator; `tests/` checks the harness; `artifacts/` is ignored test evidence.

## Decision and Stop Rule

Electron documents that ScreenCaptureKit can capture protected macOS windows:
https://www.electronjs.org/docs/latest/api/browser-window#winsetcontentprotectionenable-macos-windows
Therefore a false result from Chrome cannot be fixed merely by asserting the flag.
Record failed on first confirmed protected exposure. Unavailable GUI or missing
permissions are unverified, not a reason to continue M1.
