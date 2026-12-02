# Android Storage, Media & Background Capabilities — 2026 Research Brief

*For the GIA Library Android platform team. API-level references are to the Android platform version. Play Policy references are current as of November 2026.*

---
## 1. Capability Matrix

| Feature | SAF (ACTION_OPEN_DOCUMENT_TREE) | MediaStore | MANAGE_EXTERNAL_STORAGE ("All files access") |
|---|---|---|---|
| **Internal storage root (API ≥ 30)** | ❌ Blocked [Android 11 SAF restrictions] | ✅ Via `getExternalVolumeNames()` + content URIs | ✅ Direct path, except `/Android/data/`, `/sdcard/Android/` and most `/sdcard/Android/` subdirs |
| **SD card / USB OTG** | ✅ User selects via tree picker | ⚠️ `getExternalVolumeNames()` queryable; `insert()` crashes API 31+ [Issuetracker 246857526], fixed API 32+. Direct `File` API works if mounted. | ✅ Access to USB OTG root dir [Android docs: MANAGE_EXTERNAL_STORAGE ops] |
| **Download dir (API ≥ 30)** | ❌ Blocked [Android 11 SAF restrictions] | ✅ `MediaStore.Downloads` collection (API 30+) | ✅ Write access permitted |
| **Android/data/ and Android/obb/** | ❌ Blocked API ≥ 30 (both SAF and tree) | ✅ Only indexes matching media collections; app-specific data excluded | ❌ Own app's `getExternalFilesDirs()` works; other apps' dirs inaccessible |
| **Hidden files (dotfiles, .nomedia)** | ✅ Filter client-side (dirs starting `.` or containing `.nomedia`) | ✅ `MediaStore.Files` filters `.nomedia`; dirs starting `.` need client-side filter | ✅ Full read/write with permission |
| **Deep file discovery** | ✅ Tree crawl possible; degrades with depth | ✅ `MediaStore.Files` broad indexed view across all MIME types; best for media. Does not index arbitrary text/PDF. | ✅ Full read/write access |
| **Persistent URI grants** | ✅ `takePersistableUriPermission()` — 512 cap API 31+ (was 128 pre-Android 11) [Commonsware 2020] | ✅ MediaStore content URIs persistable | ✅ Persists across reboots once granted via settings |
| **Thumbnail generation** | ✅ `DocumentFile.getUri()` + `ContentResolver.loadThumbnail()` (API 29+) | ✅ `MediaStore.Images.Thumbnails` deprecated API 29 → `ContentResolver.loadThumbnail()`; `MediaMetadataRetriever.getScaledFrameAtTime()` | ✅ `BitmapFactory.decodeFile()` direct path |
| **Metadata extraction** | ⚠️ Via direct file path or SAF URI; limited | ✅ `MediaStore` columns: `DISPLAY_NAME`, `DATE_TAKEN`, `ARTIST`, `ALBUM`, `GENRE`, `XMP` (location redacted API 29+). `MediaMetadataRetriever` for arbitrary files. | ✅ Direct file path access |
| **Face detection / ML on media** | ❌ Not applicable | ✅ Extract bitmaps via `MediaStore.Images.Media.EXTERNAL_CONTENT_URI`; ML Kit / MediaPipe / TFLite. Model sizes: bundled ~6.9 MB, unbundled ~800 KB via Play Services. NNAPI/GPU on most devices Android 8.1+. | ✅ Full access to bitfiles |
| **Background indexing / change detection** | ❌ Not designed for continuous monitoring | ⚠️ MediaStore is update-indexed; `getVersion()` changes on substantial media store changes. Requires `ContentObserver` or periodic rescan. | ✅ Direct file system access |
| **HDR video playback** | ❌ Not applicable | ✅ ExoPlayer supports HDR via MediaCodec; check `Display.getHdrCapabilities()`. HDR requires device-level decoder + HDR-capable display. HLG10 mandatory API 33+ HDR devices. AV1 HDR from API 34+. | ✅ Direct file path |
| **Subtitle rendering (MKV, SSA/ASS, WebVTT)** | ❌ Not applicable | ✅ Media3 ExoPlayer 1.11.1 (Nov 2026): WebVTT, TTML/SMPTE-TT, SubRip (SRT), SSA/ASS (standalone). Embedded in FMP4/WebM per ISO/IEC 14496-30. MKV support depends on codecs. | ✅ Direct file path |
| **USB OTG storage write** | ✅ Via SAF tree if user grants tree access to OTG volume | ❌ `ContentResolver.insert()` / `query()` crashes API 31+ [Issuetracker 246857526]. | ✅ MANAGE_EXTERNAL_STORAGE grants access to USB OTG root dir. Direct `File` API most reliable API 31+ |

---
## 2. Recommended Architecture

### 2.1. Primary Indexing Pipeline

1. **Media-first**: Use `MediaStore` as the primary index for audio, video, and image files. Optimized, indexed view that survives reboots, updated by system MediaProvider.
   - Query `MediaStore.Images`, `MediaStore.Video`, `MediaStore.Audio` for respective types.
   - Use `MediaStore.Files` for a broad view across all file types (available when scoped storage not enforced, or for non-media files).
   - Call `getVersion()` at app startup to detect media store changes and trigger a resync if the version string has changed [Android docs: media store versioning].

2. **SAF tree crawl for non-media / user-selected files**: Launch `ACTION_OPEN_DOCUMENT_TREE` and crawl the resulting tree using `DocumentFile.fromTreeUri()` + `listFiles()`. Filter dot-directories and `.nomedia` directories client-side.

3. **Hybrid "deep discovery"**:
   - Start with `MediaStore` for media files (fast, indexed, no permissions needed).
   - For files outside `MediaStore` coverage (dotfiles, obb, Android/data, Download dir API 30+, custom formats), fall back to SAF tree crawl.
   - For absolute filesystem access (USB OTG, reliable direct paths), use direct `File` API paths. Request `MANAGE_EXTERNAL_STORAGE` only if absolutely necessary and qualified for Play policy.

### 2.2. Background Change Detection

| Approach | When to use | Constraints | Impact |
|---|---|---|---|
| **WorkManager periodic scan** | Periodic full-library rescan (every 6–12 hours). | API 14+; API 34+ requires `foregroundServiceType` on long-running workers [Android 14+]. | Low: deferred to doze/standby; limited by standby bucket (10 min/24h on "Rare"). |
| **Foreground service with FileObserver** | Real-time change detection. | API 19+; API 31+ cannot start foreground service from background except documented exemptions [background-start restrictions]. Must show notification; API 13+ requires notification permission. | Moderate: service keeps process alive; notification shown. Use `shortService` if work < 3 min. |
| **FileObserver + WorkManager hybrid** | Best of both: low-latency trigger + deferred processing. | Same API constraints. | Low: `FileObserver` wakes briefly; enqueues a `WorkRequest`; can be stopped after enqueue. |
| **FCM + WorkManager** | Notify-on-change model (preferred for battery). | Any API. | Minimal: device wakes only when FCM message arrives; then schedules WorkManager job. |

**Recommended**: Use `FileObserver` inside a foreground service for real-time detection (with notification), but enqueue heavy indexing to `WorkManager`. On app start, run a one-shot `WorkManager` scan to sync state. Use `getVersion()` to detect if a full rescan is needed.

### 2.3. Playback Pipeline

1. **Format discovery**: Inspect container extension (`.mp4`, `.mkv`, `.webm`) but **must** inspect actual codecs inside. An `.mp4` can contain H.264, HEVC, or AV1; a `.mkv` can contain any of the above plus DTS, AAC, FLAC, etc.

2. **ExoPlayer as default**: Media3 ExoPlayer 1.11.1 (Nov 2026) supports progressive playback (MP4, WebM, MKV codec-dependent), adaptive streaming (HLS, DASH, SmoothStreaming), subtitles (WebVTT, TTML/SMPTE-TT, SRT, SSA/ASS standalone; embedded in FMP4/WebM per ISO/IEC 14496-30), DRM via Android SDK, HDR via MediaCodec (check `Display.getHdrCapabilities()`), and codec extensions (FFmpeg-based: AV1, VP9, FLAC, Opus, DTS, MIDI, IAMF, MPEG-H).

3. **Fallback to libVLC**: Use LibVLC (VLC Android) when format/codec is outside ExoPlayer's set (older DivX, XviD, proprietary codecs), for HDR with specific tone-mapping requirements, or for format support gaps (certain MKV codec combos). *Note*: LibVLC binary ~30+ MB; consider download-on-demand.

4. **Hardware vs software decoding**: Prefer hardware (MediaCodec) for power efficiency. Check `CodecCapabilities.isHardwareAccelerated()`. Fall back to software (FFmpeg extension) on devices without compatible HW decoder or for unsupported profiles/levels. For AV1: HW on flagship devices (Snapdragon 8 Gen 2+, Apple M-series); software fallback via `dav1d` (included in Media3 AV1 extension) is the safe fallback.

5. **Audio passthrough**: If supporting audio-only output (e.g., to DAC/HDMI), check if decoder supports `AudioTrack` passthrough formats (E-AC-3, TrueHD, DTS-HD). Use `MediaFormat` with `KEY_AUDIO_PASSTHROUGH` flag.

### 2.4. Thumbnail & Metadata Pipeline

- **Thumbnails**: `ContentResolver.loadThumbnail(uri, width, height)` (API 29+). Handles correct rotation (Q+), cancellation, in-memory caching. Fall back to `BitmapFactory.decodeFile()` for API < 29.
- **Metadata**: Query `MediaStore` columns: `DISPLAY_NAME`, `DATE_TAKEN`, `MODIFIED_DATE`, `ARTIST`, `ALBUM`, `GENRE`, `XMP` (location redacted). For formats not indexed by `MediaStore`, use `MediaMetadataRetriever` (setDataSource from content URI or direct file path). For XMP, extract via `ExifInterface` for images; for video/audio, inspect container-level metadata.
- **Face detection on thumbnails**: Load thumbnail bitmap via `loadThumbnail()`, then run ML Kit/FaceDetector if user-facing face grouping is needed.

---
## 3. Permission UX

### 3.1. Permission Hierarchy (2026)

| Permission | When required | Play Store policy | User-facing prompt |
|---|---|---|---|
| `READ_EXTERNAL_STORAGE` | Accessing other apps' media on API ≤ 29; legacy mode API 30+ (`maxSdkVersion≤28`). | Allowed API ≤ 29; API 30+ must declare `maxSdkVersion≤28` or request via runtime with justified purpose. | Standard runtime system dialog (since Android 6.0). |
| `WRITE_EXTERNAL_STORAGE` | Writing media API ≤ 29. | `maxSdkVersion="29"` only. Removed API 30+. | Standard runtime system dialog. |
| `MANAGE_EXTERNAL_STORAGE` ("All files access") | Only when core functionality cannot achieve via `MediaStore`/`SAF`. Must declare in manifest; request via `ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION`. | **Highly restricted**. Only for: file managers, backup/restore, anti-virus, document management, on-device file search, disk/folder encryption, device migration. App must submit Play Console declaration [Play Console Help]. | System settings redirect: Settings → Apps → Your app → "Allow access to manage all files". No in-app dialog. |
| `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` / `READ_MEDIA_AUDIO` | Accessing other apps' media API 33+. | Allowed API 33+ but must declare/justify in Play Console; single dialog mentioning all three. | Single runtime dialog (can be combined). |
| **No permission needed** | Own app files (`getExternalFilesDirs()`, `getFilesDir()`), own `MediaStore` media (attributed to app). | N/A. | N/A. |

### 3.2. Permission UX Flow for GIA Library

- **Scenario A (browse/import non-media)**: Attempt `MediaStore` query first. If files not found (dotfiles, Download dir API 30+, custom locations), show Storage picker via `ACTION_OPEN_DOCUMENT_TREE`. User selects directory → receives tree URI → wraps in `DocumentFile.fromTreeUri()`. No system permissions required.

- **Scenario B (all-files access for deep scan)**: App declares `MANAGE_EXTERNAL_STORAGE` in manifest but **does not** request at install time. When user enables "Deep scan" in settings, open `ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION` to redirect to system settings. User grants "Allow access to manage all files" → app calls `Environment.isExternalStorageManager()` to verify. **Play policy note**: Only include if GIA's core functionality genuinely requires broad file access (file manager, search, encryption). If it can function with `MediaStore` + `SAF`, do NOT declare this permission.

- **Scenario C (play a specific media file)**: Try `MediaStore` content URI first (no permission needed if app's own media, or if `READ_MEDIA_*` applies). If not in `MediaStore`, show `ACTION_OPEN_DOCUMENT` picker. If user needs files outside SAF/`MediaStore` coverage, request `MANAGE_EXTERNAL_STORAGE` via the settings redirect flow (see B).

### 3.3. Persisted URI Grant Management

- Use `takePersistableUriPermission(uri, intent)` for persistent access across reboots.
- Cap: 512 grants API 31+ (was 128 older). Monitor via `contentResolver.getPersistedUriPermissions()`.
- If near cap, release LRU grants via `releasePersistableUriPermission(uri)` and re-prompt user.
- Prefer tree-level persistence (`ACTION_OPEN_DOCUMENT_TREE`) over individual documents to minimize grant consumption.

---
## 4. Performance Budgets

| Operation | Target | Worst-case | Notes |
|---|---|---|---|
| **MediaStore query** | < 50 ms for ~10k items mid-range | ~200 ms for ~50k items with deep nesting. | Use `limit`/`offset` or paging Cursor. `getVersion()` check avoids full resync. |
| **SAF tree crawl** | < 200 ms for 500 files in tree | O(n) with depth; blocks main thread if not background. | Always background thread; consider `ContentResolver.query()` on tree URI vs recursive `listFiles()`. |
| **Thumbnail gen** | < 30 ms per image | ~100 ms large RAW photos; depends on decoder. | `ContentResolver.loadThumbnail()` with target dims; cache Bitmaps in LruCache. |
| **ML Kit face detection** | < 50 ms mid-range (XNNPACK CPU) | ~150 ms low-end; ~20 ms flagship with GPU/NNAPI. | Throttle < 30 fps; use `PERFORMANCE_MODE_FAST`. Compiled model for 2-3x speedup. |
| **WorkManager periodic** | 10-15 min window per standby bucket | May defer to next doze cycle if idle. | `setPersisted(true)` for resilience; `setExpedited(true)` only when user-initiated. |
| **Foreground service + FileObserver** | Event latency < 200 ms | Observer batches events; misses on doze. | Treat as low-latency hint; supplement with reconciliation scan at app resume/startup. |

### 4.1. Standby Bucket Limits (Android 14 API 34)

| Bucket | Regular (24h) | Expedited (24h) | Foreground service |
|---|---|---|---|
| **Active** | Up to 20 min | Up to 30 min | Unlimited (notice required). |
| **Working set** | Up to 10 min / 4 hr | Up to 15 min / 24 hr | Allowed with notification. |
| **Rare** | Up to 10 min / 24 hr | Up to 10 min / 24 hr | Allowed with notification + user override possible. |

**Budget planning**: Design for "Rare" bucket (10 min / 24 hr regular jobs). Use `setPeriodicWorkDelay()` and `setBackoffCriteria()` to spread work.

### 4.2. Thermal Throttling

- System can stop jobs in thermal throttling state [AOSP internal book §30]. Monitor `JobInfo.getPendingJobReasons()` or `WorkInfo.getStopReason()` to detect `INTERNAL_STOP_REASON_DEVICE_THERMAL` and pause/resume accordingly.
- Foreground services also subject to thermal restrictions; notification may be removed if thermal state critical.

---
## 5. Risks & Policy Risks

### 5.1. Play Store Policy Risks

| Risk | Description | Mitigation |
|---|---|---|
| **MANAGE_EXTERNAL_STORAGE rejection** | Play review determines core functionality does not qualify (e.g., "on-device file search" without justification, or using it for media access when `MediaStore` suffices). | ✅ Only declare if absolutely necessary. ✅ Play Console declaration with video evidence justifying why `MediaStore`/`SAF` cannot satisfy the use case. ✅ If app can function without it, remove permission (`tools:node="remove"` in merged manifest). |
| **SAF tree access to blocked dirs** | Using `ACTION_OPEN_DOCUMENT_TREE` to access internal storage root, SD card root (unreliable), or Download dir API 30+. | ✅ Test on API 30+ devices. ✅ Fall back to `ACTION_CREATE_DOCUMENT`/`ACTION_GET_CONTENT`. ✅ Accept Download dir is blocked; use `ACTION_OPEN_DOCUMENT` with `EXTRA_ALLOW_MULTIPLE` or direct `ACTION_CREATE_DOCUMENT`. |
| **Persisted URI grant cap** | App accumulates grants beyond OS cap, causing new SAF requests to fail silently. | ✅ Monitor via `getPersistedUriPermissions()`. ✅ LRU-based release. ✅ Prefer tree-level persistence over individual documents. ✅ Provide UX to let users revoke grants. |
| **USB OTG MediaStore crashes** | `ContentResolver.insert()` / `query()` on USB OTG URI crashes API 11-31 [Issuetracker 246857526]. | ✅ Use direct `File` API for USB OTG access. ✅ Test on target devices. ✅ Fall back to SAF tree if user selects OTG volume through system picker. |

### 5.2. Technical Risks

| Risk | Description | Mitigation |
|---|---|---|
| **MediaStore not reflecting recent changes** | MediaProvider scan delayed (minutes to hours). `getVersion()` helps detect changes. | ✅ Always call `getVersion()` at app startup. ✅ If changed, trigger rescan via `ContentResolver.registerContentObserver()` or `WorkManager` job. ✅ Supplement with direct file system checks for critical operations. |
| **Dotfile/.nomedia inconsistencies** | `MediaProvider` behavior varies by device/vendor. Some index hidden dirs; others don't. `.nomedia` respected variably. | ✅ Client-side filtering: exclude dirs starting `.` and containing `.nomedia`. ✅ If hidden access is core, fall back to direct `File` API traversal. ✅ Test on 3+ device families (Snapdragon, Google Tensor, MediaTek). |
| **Foreground service restrictions API 31+** | Cannot start foreground service from background except documented exemptions (phone call, foreground audio, foreground service type location, etc.). | ✅ Start foreground service only from visible user action (e.g., tap "Start deep scan"). ✅ Use `Dialog` with start button pattern. ✅ If work can be deferred, use `WorkManager` instead. |
| **FileObserver missed events during doze** | May not receive events in Doze / App Standby. | ✅ Persist state (last-seen files) in SQLite/Room. ✅ Run reconciliation scan at app resume/startup. ✅ Do not rely on `FileObserver` as sole truth for persistent indexing. |
| **HDR playback compatibility** | Requires capable decoder and HDR-capable display. | ✅ Query `Display.getHdrCapabilities()` before HDR playback. ✅ Provide SDR fallback. ✅ Use ExoPlayer default handling; it auto-detects and falls back. |

---
## 6. Honest Fallbacks

- **Index what the platform indexes well (`MediaStore`).** Use `SAF` for user-selected content. Use direct file paths only when absolutely necessary and qualified for Play policy. If a file format or location cannot be accessed, surface: "This file type or location is not fully supported on your device. You can still import it via the file picker."

- **Never guess codec support.** Inspect actual codecs inside containers. An `.mp4` is not always H.264; `.mkv` may not play. Verify before playback.

- **Battery is a first-class constraint.** Foreground services with notifications acceptable for user-initiated tasks; continuous monitoring deferred to `WorkManager` or FCM jobs. Background indexing must be periodic, not real-time.

- **Play Store policy is not optional.** `MANAGE_EXTERNAL_STORAGE` requires genuine core functionality unachievable via `MediaStore` + `SAF`. Declaration needs a Play Console form; when in doubt, **do not declare**.

---
## References & Sources

1. Android Developers — Storage topics: https://developer.android.com/training/data-storage
2. Android Developers — MANAGE_EXTERNAL_STORAGE policy: https://support.google.com/googleplay/android-developer/answer/10467955
3. Android Developers — Media3 / ExoPlayer supported formats: https://developer.android.com/media/media3/exoplayer/supported-formats
4. Android Developers — Supported media formats: https://developer.android.com/media/platform/supported-formats
5. Android Developers — FileObserver: https://developer.android.com/reference/android/graphics/FileObserver
6. Android Developers — Background work: https://developer.android.com/develop/background-work
7. Android Developers — Storage Access Framework: https://developer.android.com/guide/topics/providers/document-provider
8. Android Developers — HDR playback: https://developer.android.com/media/grow/hdr-playback
9. AOSP — Scoped storage: https://source.android.com/docs/core/storage/scoped
10. AOSP — MediaProvider module: https://source.android.com/docs/core/media/media-provider
11. Play Console Help — All files access: https://support.google.com/googleplay/android-developer/answer/16558241
12. Commonsware — SAF URI grants: https://commonsware.com/blog/2020/06/13/count-your-saf-uri-permission-grants.html
13. AOSP Internal — Background tasks: https://aospbooks.github.io/aosp-internal-book/30-background-tasks/
14. ML Kit Face Detection docs: https://developers.google.com/ml-kit/vision/face-detection/android
15. ExoPlayer Nov 2026 (1.11.1) changelog
16. IssueTracker — USB OTG MediaStore bug: https://issuetracker.google.com/u/0/issues/246857526
17. Qualcomm HDR docs: https://docs.qualcomm.com/bundle/publicresource/topics/80-56386-10/hdr_playback.html
18. nift4.org — Android MediaStore primer (Jan 2026): https://nift4.org/2026/01/28/android-mediastore-primer/
19. WindSekirun/NaraeImagePicker — Hidden files / .nomedia: https://github.com/WindSekirun/NaraeImagePicker/issues/25
20. VLC Android / LibVLC: https://github.com/videolan/vlc-android
---
*End of document. Research-generated — do not hand-edit for production code changes.*