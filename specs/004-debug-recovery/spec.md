# Debugging and request recovery

Keep full-display capture, protected single window, manual model invocation/copy
and text-only history. Add per-question solve/debug modes. Debug uses supplied
code and test-suite failure screenshots/text to identify visible evidence, cause,
minimal fix, full interface-compatible code and suggested regression cases. It
asks for missing input/expected/actual/trace, never invents hidden tests or claims
code was executed. This is analysis; no editor automation/test execution is added.

Acceptance: mode persists per question; new questions default solve and visibly
clear context/images. Mode cannot change during generation. Errors distinguish
authentication, quota, rate limiting, network, timeout and unknown causes using
observed provider signals; no raw error/credential payload is persisted/displayed.
Manual retry of latest failed/stopped request preserves question/current images,
uses current saved model and original task mode, excludes failed partial answers,
and adds no duplicate user message. Missing transient screenshot after restart
requires recapture. No automatic retry or retry loop. Existing databases migrate
without losing messages; existing solve/cancel/preview flows remain functional.
