# Tasks: M0 visibility gate

- [x] T001 Write accepted spec, checklist and implementation plan.
- [x] T002 Implement isolated synthetic overlay in src/ with protection controls.
- [x] T003 Implement local Chrome recorder and bounded evidence service in harness/.
- [x] T004 Test gate invariants, invalid sources and evidence service in tests/.
- [x] T005 Run overlay and actual Chrome whole-monitor capture with positive control. Orca Computer Use succeeded after user permission refresh; positive, protected and full focus/blur runs are saved locally.
- [x] T006 Finish evidence review and record M0 verdict in validation.md. User confirmed local readability after the protected recordings; scoped M0 pass recorded.
- [ ] T007 Only after passed M0, specify M1–M3 and implement model/product features.

T002–T004 precede T005. T006 must never treat T004 as visibility proof. T007 is
conditional and intentionally remains unstarted if T005 fails or is unverified.
