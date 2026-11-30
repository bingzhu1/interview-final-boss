# Reading and request feedback

## Scope
Keep current full-display capture and manual send/copy. Add in-window image
preview, answer font size/wrapping, and truthful generation phases and elapsed
time. No area selector, new native windows, model/network changes or image persistence.

## Acceptance
1. Thumbnail opens an accessible modal inside the existing protected window.
   Fit/100%/zoom, scrolling, previous/next and Escape work; focus restores on close.
   Switching questions/removing images closes invalid previews; capture closes preview.
2. Answer font 12–22 px and code wrap toggle apply to historical and streamed
   answers. Copy retains original text. Preferences persist separately from models.
3. Connecting covers transport/setup; waiting starts only after provider acceptance;
   streaming starts on body text. Elapsed time persists across phase changes.
   Stop remains available while waiting and in preview; cancellation/completion/
   errors/new-question selection stop the timer and prevent stale state updates.
4. Long waits explain that no body text has arrived, without asserting reasoning
   or completion percentages. Existing 180-second total deadline remains.
5. Packaged Codex text/image path, preview, persistence, cancellation and actual
   Chrome whole-monitor exclusion of preview are validated and limits recorded.
