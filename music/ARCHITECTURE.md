# X Music architecture

| File | Role |
| --- | --- |
| store.js, store-worker.js | Database and audio files, reconnect, legacy conversion |
| media.js, tags.js | Format detection, tags, section extraction |
| player.js | Playback, lock screen, one stall handler (`trouble`) |
| ui.js, base.js, import.js, main.js | Screens, import and sync, start-up |
| ai.js, ai-worker.js | Classification, mood search, Tidy Up, backup |

| library.js | Folders, long press, multi-select, copy/move/paste, chapters |
| online.js | MusicBrainz and Cover Art Archive |
| video.js | Music videos: the audio element keeps time, a muted video element follows it; captions, full screen, thumbnails |
| drive.js, gdrive.html | Google Drive browse and download (user's own OAuth Client ID, read-only scope, 8 MB verified pieces, resume) |
| radio.js | Internet radio from Radio Browser |
| lang.js | English source text, Korean dictionary |

## Rules
1. Audio is stored as file-backed Blobs. Never load a whole song into memory.
2. iOS can drop the storage connection at any time. All access goes through `DB.run`.
3. Do not trust file names or displayed duration. Check the content.
4. Replace user data only after the new copy is verified. Destructive actions offer Undo.
5. Look for proven open source first. In use: music-metadata (MIT), ONNX Runtime Web (MIT), LAION CLAP (Apache-2.0), MusicBrainz (CC0), LRCLIB.
6. Standards first: ID3v2 / MP4 tags and chapters, ISO 8601 dates, BCP 47 language tags, Unicode NFC, WCAG 2.2 AA and Section 508 (44 px targets, labels, contrast, reduced motion).
7. English is the source language. Every string goes through `L()`; run `tests/lang.py`.
8. Run `tests/run.py` and `tests/lang.py` before release. Linux WebKit sometimes refuses m4a and webm at random.
9. The picture never makes sound and never drives playback. A video element must be in the page before it can be drawn, and loading may only start on play().
10. The Drive token lives in sessionStorage only and never leaves the page except to googleapis.com.
