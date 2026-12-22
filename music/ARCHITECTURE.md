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
| check.js, check-worker.js | File check: content hashes, container walk, damage, silence, loudness, Chromaprint matching |
| files.js | Import chooser, check results, Set Aside, Quick Launch |
| studio.js | Sound Studio (Web Audio), meters, waveform, A-B repeat, audio details, picture settings |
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
11. Verdicts about files come from their content only. Exact copies need equal audio hashes, same recordings need under 15% differing fingerprint bits; 15 to 25% is shown as "may be another version". The check never changes anything by itself.
12. Set Aside is the flag `track.aside`. Every list uses `lib()`, which leaves those songs out. Use `T` only for storage work.
13. The Studio graph is an extra listener, never the player: `au` keeps the clock and the lock screen, and is muted only while the graph is proven to run. On lock it is unmuted at once.
14. Loudness follows ITU-R BS.1770-4 and EBU R128 (mono counted as two speakers). Checked against ffmpeg ebur128 dualmono: within 0.1 LU on 72 of 73 files.
15. Every delete or change goes through `gate("del"|"chg", ...)` in base.js, which follows the two switches in Settings. Permanent deletion calls `sure()` and always asks.
16. Before every release run: `node tests/lint.cjs` (undefined names), `tests/lang.py`, `tests/features.py`, `tests/run.py`. Bulk text replacement once turned `return [...T.values()]` into `returnlib()`; it was valid syntax and only the lint and feature tests catch that.
17. HTML turns U+0000 into U+FFFD. Never put it in keys that go through `data-` attributes.

## Open items (audit of 5.1, Dec 21, 2026)
- Backup leaves out Set Aside, radio favorites and Studio settings.
- Playing radio replaces the song queue, so the queue is gone after a restart.
- Comparing recordings takes n x n time: 25 s for 1,000 songs, over 200 s for 3,000 (2 CPU cores). It also repeats for every new song.
- Song rows contain a button inside a button role (axe: nested-interactive).
- The album from MusicBrainz can be a compilation instead of the original album.
