# Tasks

- [x] W001 Add clamped opacity/geometry helpers and manual preference persistence.
- [x] W002 Add global shortcuts, conflict reporting and visible window controls.
- [x] W003 Test bounds/persistence, verify actual shortcuts, and retest shared frames. User physical keys confirmed; opacity/resize capture checked. Final packaged retest tracked in M301.
- [x] M101 Implement Codex and gateway adapters, connection checks and cancellation. Real Codex checks passed; gateway fixture passed, remote credentials not provided.
- [x] M201 Implement multi-image questions, streaming code UI and manual copying. Packaged screenshot-to-code E2E and clipboard checked after OS authorization.
- [x] M301 Finish packaged app validation for the accepted flows. History/settings, arm64 packaging, screenshot-to-code UI/clipboard and default protected capture/send hotkeys passed. Final Chrome monitor-share regression passed for screenshot, answer updates, opacity, resizing, reset, scroll and hide/show; movement/focus cases and other capture environments are outside this final repeat.

- [x] Q001 Complex Codex E2E: three-screen problem, exact interface, constraint correction, streamed cancellation/new-question isolation and text-only history restore. Returned answers passed 1,833 code checks; long-output latency limitation recorded.
