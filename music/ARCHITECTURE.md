# Muxic architecture

| File | Role |
| --- | --- |
| places.js | One song in several folders: entries, shared state, per-folder deletion memory |
| store.js, store-worker.js | Database and audio files, reconnect, legacy conversion |
| media.js, tags.js | Format detection, tags, section extraction |
| player.js | Playback, lock screen, one stall handler (`trouble`) |
| ui.js, base.js, import.js, main.js | Screens, import and sync, start-up |
| home.js | Home: Daily Mix, time-of-day card, shelves, care items |
| settings.js | All options, grouped by topic. Layout trial |
| gestures.js | One-handed swipes. Every gesture also has a button |
| ai.js, ai-worker.js | Classification, mood search, Tidy Up, backup |

| library.js | Folders, long press, multi-select, copy/move/paste, chapters |
| online.js | MusicBrainz and Cover Art Archive |
| video.js | Music videos: the audio element keeps time, a muted video element follows it; captions, full screen, thumbnails |
| drive.js, gdrive.html | Google Drive browse and download (user's own OAuth Client ID, read-only scope, 8 MB verified pieces, resume) |
| lyrics.js | Lyrics: search and matching (LRCLIB), background run, timing, review, editing, AI check queue (`Listen`) |
| listen-worker.js, ai/listen/ | Whisper base: scores known lyric lines against the sound, finds the time shift |
| radio.js | Radio tab: own stations, recent, search by region and genre (Radio Browser) |
| inspect.js | Looks inside MP4/MOV: protection, codec, damaged data. Explains why a video can't play |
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

18. Recording comparison uses an index (fingerprint value and time offset) and only looks at songs without `track.cp`. 3,000 songs take 3 s, one new song under 1 s. Verify changes against a full comparison.
19. Radio never writes the saved queue or position (`saveQ`, `savePos`).
20. A row is a plain box with a `.hit` button and a menu button beside it. Never nest buttons. axe-core (WCAG 2.2 AA) must report nothing.
21. New settings that users would miss belong in `PREFS` (backup), with a value check in `restorePrefs`.

22. WebKit bug (tested Dec 22, 2026): saving a `slice()` or a joined copy of a picked file to IndexedDB stores the original bytes instead. Always store the picked file itself. Corrections go in `track.fix` and are applied in `Files.raw`.
23. A video is refused at import only for a proven cause (DRM, unreadable data, codec the device denies). A playback error without a cause is explained but never marks the file as broken.
24. The worker measures one song at a time (`Check.lock`). A failed measurement is tried again once per app version.
25. Go deeper only with `open_(sub)`, return with `back()`, switch screens with `toTab(k)`. Never set `tab` or `sub` directly in app code, or the way back is lost.
26. Lists sort through `sorted(ts, context)`. Each context keeps its own field and direction. A row always shows the playing time in its own column; details belong in the song menu.
27. Options live in `SET` (settings.js) only. A sheet shows actions, not options.
28. iOS gives safe areas in unscaled points. Divide by `screen.width / innerWidth` (`fit()`), or Larger Text leaves a gap at the top.
29. Set `scrollTop` only after an element is visible. On a hidden element it is ignored.
30. `track.lyrics` holds the words, `track.ly` where they came from (fields are described at the top of lyrics.js). `ly.by` means the user decided: never change it automatically.
31. Lyrics are saved automatically only if title and artist both match. Timing is used only if the length agrees within 3 s; otherwise the words are shown untimed (`loose`) until the user matches a line. The same words can't prove both title and artist.
32. There is no stored work list for lyrics. `Ly.left()` works out what is left from the songs, so an interrupted run always continues. A search that fails changes nothing.
33. LRCLIB: one request at a time, 300 ms apart, `Retry-After` is respected, the `Lrclib-Client` header names the app.
34. The lyrics AI never writes words down. Free transcription of Korean singing was 61 to 109% wrong (Whisper base, 6 songs), while scoring known lines separated right from wrong lyrics in every song over 2 minutes. A match needs at least 7 lines that agree on one shift within 0.5 s, and 60% of the lines tested. Right lyrics reached 61% or more, wrong ones 41% or less (35 wrong pairs). Songs under a minute can stay undecided.
35. The AI check runs in its own worker, one song at a time, only while the app is on the screen (iOS ends apps that compute in the background). `lycur` marks the song in work, so a crash skips it. Results are kept in `ly.ai` with a version.
36. The worker uses the runtime that already works on the user's iPhone (ONNX Runtime Web 1.18). transformers.js supplies only the tokenizer and the sound features; its own runtime settings point to a CDN, so always overwrite `wasmPaths`. Build: esbuild with onnxruntime-web replaced by a stub that has a plain Tensor class.
37. Lyrics without times (and versions cut differently) get a time per line in `ly.t`; `track.lyrics` is not touched. `Ly.lines(t)` is the only place that joins the two. Test, 7 songs over 2 minutes: 78 to 97% of the lines within 1.5 s; settled lines 81% or more for right lyrics, 43% at most for 16 wrong pairs (limits in `times()`: 22%, 65%, 70%).
38. Decision by the user (2026-12-22): AI never writes lyrics. It may only find, confirm and time words that people wrote.
39. The product is named Muxic since 7.0. The storage names `xmusic` (database, caches, backup field `app`) must never change, or users lose their songs. Icons are `muxic-*.png`, source `muxic.svg`.
40. iOS fixes name, icon and status bar style when an app is added to the Home Screen, and every added icon has its own empty storage. `kv inst` tells old installs from new ones; `moveHelp()` explains the safe way to move.
41. Short window on iOS (WebKit 301108): with the translucent status bar the window lacks the height of the status bar. `html{height:100vh}` in standalone mode makes some versions grow to full height; new installs use the black status bar, which avoids the problem. `body` stays at `100dvh`, so nothing can be cut off.
42. Rows never show dates. The line under a title is `by(t)`: artist, else folder, else file type. Rows in Files show artist, type, size (since 7.2); a long artist name is cut, never the type and size.
43. PC test engine: the change to the next song was right in 118 of 118 runs, but Playwright WebKit on Linux hangs or crashes about once every 10 songs. A single random playback failure is that; a repeated one at the same step is not.
44. One song, several folders (since 7.1). The sound is stored once; every folder entry is a track of its own. `src` is the id whose sound is used, `ln:1` marks another place of the same song; `src` without `ln` is a copy the user made and is its own song. `save(t)` writes shared fields to all places; only `OWN` fields belong to one place.
45. Whether a file is already there is decided per folder, never for the whole app. Same name and size is not enough: a place is added only after the bytes are compared (Drive: 64 KB from the middle).
46. `lib()` is every song once (playback, mixes, AI, lyrics, checks); `places()` is every entry (Files). Pick the right one in new code, or songs play twice or folders look incomplete.
47. `Files.remove(s,t)` removes the sound only when no entry in the library or Recently Deleted uses it. Deletions are remembered per folder (`Gone`, "path/key"); entries without "/" come from versions before 7.1 and count for every folder.
48. Behavior the user may want differently goes into Settings and into the backup: `same`, `once`, `delin`.

## Open items
- No gapless playback. Changing the source at the end of a song leaves a short gap.
- Equalizer stops when the screen locks.
- The Linux test engine can't open video files over about 2 MB, even without this app. Use small clips in tests and check long videos on an iPhone.
