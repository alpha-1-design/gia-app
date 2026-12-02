# GIA Library — product brief (v0)

## One line

A local-first personal library for **notes, files, music, movies, photos and documents** — one private home on your phone and desktop, with the intelligence of a modern AI assistant and none of the cloud.

## The vision

- **One place for everything you own.** Notes, music, movies, documents, photos, downloads, hidden and forgotten files. Any format. Indexed, searchable, playable or previewable where technically possible.
- **Phone first, desktop next, then they become one.** The phone is the daily capture and playback device. The desktop is the deep library: indexing, transcoding, face recognition, smart collections, bulk organization.
- **They see each other.** Pair once; the desktop shows the phone's library, the phone shows the desktop's, and changes flow both ways over the local network. No account, no central server, no telemetry.
- **It finds what you forgot.** Deep discovery: hidden files, duplicates, orphaned downloads, screenshots, receipts, old documents. Smart collections, OCR, semantic search, people/faces, places, auto-albums, "everything about this".
- **It understands media.** Lyrics discovery and sync, subtitle search and translation, audio/subtitle track selection, resolution and quality variants, playback progress that follows you between devices.
- **It looks and feels premium.** Clean, quiet, fast. Fewer borders, better spacing, spring motion, gesture-first mobile, keyboard-first desktop. The kind of app you keep open.

## Non-negotiables

1. **Local-first.** Works fully offline. No mandatory account. No central backend. AI runs on-device.
2. **Private by default.** Nothing leaves the device unless the user explicitly pairs a device or opts into an enrichment provider. E2E encryption for sync. Biometric lock for private vaults.
3. **Fast.** Library opens instantly, search responds while typing, scrolling at 60/120 fps, indexing in the background without jank.
4. **Any format, honest limits.** Index anything. Preview/play what the platform can; transcode or explain when it cannot.
5. **No data loss.** Content-addressed blobs, crash-safe writes, conflict-safe sync, export everything.
6. **Accessible.** Keyboard, screen reader, contrast, reduced motion, large touch targets.

## Platform reality to respect

- **Android:** scoped storage. SAF + MediaStore for user-selected folders; `MANAGE_EXTERNAL_STORAGE` only as an explicit power-user mode (Play Store policy risk). Background indexing needs a foreground service. Codec support varies by device.
- **Desktop:** full filesystem access with user permission. Best place for indexing, OCR, face clustering, thumbnails and transcoding.
- **iOS (later):** sandboxed; document picker and photo library only; background limits.
- **Web:** OPFS/IndexedDB for the design preview; not the shipping target for the full library.

## Research questions (the 200-question matrix, grouped)

1. **Competitive UX** — Apple Photos/Files/Music/TV, Google Photos/Files, Notion, Obsidian, Bear, Spotify, Plex/Infuse/Jellyfin, Immich, PhotoPrism, Syncthing/LocalSend, TagSpaces, Eagle, DEVONthink, Everything/Recoll. What do people love, hate, pay for?
2. **Sync** — LAN discovery and pairing, delta transfer, CRDT vs last-write-wins, conflict UX, background sync on Android, E2E encryption, remote fallback via user-owned storage.
3. **Android storage and media** — SAF vs MediaStore vs all-files access, hidden files, indexing performance, Media3/ExoPlayer codec coverage, foreground services, battery.
4. **Desktop shell** — Tauri 2 vs Electron, native indexing/watchers, SQLite, ffmpeg sidecar, mpv embedding, auto-update, signing, packaging.
5. **On-device AI** — face detection/embeddings/clustering, OCR, CLIP/semantic search, duplicate detection, whisper transcription, model sizes, runtimes, licenses, privacy.
6. **Media pipeline** — containers/codecs, transcoding strategy, thumbnails, HDR, subtitles, translation, lyrics (embedded tags, LRC, LRCLIB), metadata.
7. **Design direction** — premium visual language, motion, density, gestures, desktop ergonomics, accessibility, design tokens; critique of the current prototype.
8. **Product strategy** — MVP vs premium, differentiation, risks, success metrics, privacy positioning.

## Product principles for design

- **Calm work, immersive play.** Work surfaces are quiet and neutral; media surfaces are dark, artwork-led.
- **Content first.** Chrome recedes; the file, note, album or frame is the interface.
- **One search.** Everything is an item; one index reaches notes, files, media, people and text inside documents.
- **Progressive power.** Simple by default; power features appear when asked (shortcuts, rules, vaults, developer tools).
- **Motion explains.** Transitions show where things come from and where they go; never decoration.

## What "done" looks like

- Phone app: capture, notes, library, music, movies, search, face/people, offline sync.
- Desktop app: full-disk index, smart collections, duplicates, OCR, face clustering, transcoding, phone mirror of library, auto-update.
- Pairing in under 30 seconds; changes appear on the other device in under 2 seconds on LAN.
- 100k-item library search under 50 ms; 60 fps scrolling.
- Zero telemetry; export/import everything.

## Working title

GIA Library. Rename later if the product graduates from the GIA shell.
