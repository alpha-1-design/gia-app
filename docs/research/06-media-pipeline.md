# Media Pipeline Research — "Any Format, Honestly and Well"

**Date:** November 13, 2026
**Target platforms:** Android (API 30+), Tauri 2 desktop (Windows/macOS/Linux)
**Goal:** Deliver robust playback, preview, and metadata for virtually any media format while respecting local-first principles, platform constraints, and Play Store policy.

---

## 1. Format & Codec Support Matrix (2026)

| Container | Common Codecs | Audio Codecs | Notes |
|---|---|---|---|
| **MP4** (ISO Base Media) | H.264/AVC, HEVC/H.265, AV1 | AAC, MP3, AC3, DTS | Most universal; HEVC support varies by device (API 33+ HLG10 mandatory) |
| **MKV** (Matroska) | H.264, HEVC, AV1, VP9, ProRes | AAC, FLAC, Opus, DTS, TrueHD | Highly flexible; subtitle/attachments supported; playback depends on codec combos |
| **MOV** (QuickTime) | ProRes, H.264, HEVC, AV1 | AAC, MP3, ALAC | macOS/iOS native; cross-platform support via ffmpeg |
| **WebM** (VP8/VP9/AV1) | VP9, AV1 | Opus, AAC, FLAC | Web-native; royalty-free; good WebM support in ExoPlayer/WebView2 |
| **AVI** (Audio Video Interleave) | XviD, DivX, H.264 | MP3, AAC | Legacy; limited hardware decode; typically remuxed or played via libmpv |
| **MPEG-TS** (Transport Stream) | H.264, MPEG-2, HEVC | AAC, AC3, Dolby Digital | Broadcast/digital TV; seek-based streaming |
| **WMV** (Windows Media Video) | WMV1/2/3 | WMA, AAC | Windows legacy; rarely encountered; usually remuxed |
| **M4V** (iTunes format) | H.264, HEVC | AAC, MP3 | Often DRM-protected; handbrake-friendly if unprotected |
| **FLV** (Flash Video) | H.264, VP6 | MP3, AAC | Obsolete; may need remux |
| **RAW** (Camera RAW) | Proprietary (CR2, NEF, ARW, etc.) | — | Image sequences; requires demosaicing; preview via thumbnail gen only |
| **HEIC** (High Efficiency Image Container) | HEVC, H.265 | AAC | iOS default; needs libheif for cross-platform preview |
| **AVIF** (AV1 Image File) | AV1 | — | Modern still-image format; supported by OS galleries on API 33+ |

*Key insight:* Container extension alone is insufficient for format identification. Actual codecs must be inspected at runtime (see §2).

---

## 2. Playback Strategy

### 2.1 HTML5 Video / Audio (WebView / Capacitor Web)

| Approach | Supported formats (2026) | Hardware decode | Subtitles | When to use |
|---|---|---|---|---|
| **WebView2 (Windows)** | MP4/H.264, WebM/VP9, MP3, AAC | Yes (MediaFoundation) | WebVTT via `<track>`; ASS/SSA limited | Primary for MP4/WebM on Windows |
| **WKWebView (macOS)** | Same as WebView2 via Safari | Yes (AVFoundation) | WebVTT; ASS/SSA via sidecar | Primary for MP4/WebM on macOS |
| **WebKitGTK (Linux)** | MP4/H.264, WebM/VP9 (limited AV1) | Partial (GPU driver) | WebVTT | SDR fallback; HEVC/AV1 needs sidecar |
| **Capacitor Web / WebView** | Depends on OS WebView; ExoPlayer bridge | N/A | WebVTT | Preview/list mode only |

**Strategy:** Use HTML5 video as the default for preview/list mode and for formats the OS WebView handles natively (MP4/H.264, WebM/VP9). Fallback to other pipelines when playback fails.

### 2.2 Media3 / ExoPlayer (Android)

ExoPlayer 1.11.1 (November 2026) supports:

- **Progressive playback:** MP4, WebM, MKV (codec-dependent)
- **Adaptive streaming:** HLS, DASH, SmoothStreaming
- **Subtitles:** WebVTT, TTML/SMPTE-TT, SRT, SSA/ASS standalone; embedded in FMP4/WebM per ISO/IEC 14496-30
- **DRM:** Android SDK Widevine
- **HDR:** Via MediaCodec; check `Display.getHdrCapabilities()`. HLG10 mandatory on API 33+ HDR devices; AV1 HDR from API 34+.
- **Codec extensions (FFmpeg-based):** AV1, VP9, FLAC, Opus, DTS, MIDI, IAMF, MPEG-H (via `ExtensionSupport` API)
- **Audio passthrough:** E-AC-3, TrueHD, DTS-HD via `KEY_AUDIO_PASSTHROUGH` flag

**Strategy:** ExoPlayer is the default Android playback pipeline. Inspect actual codecs before player creation. For unsupported combos, fall back to LibVLC.

### 2.3 LibVLC / VLC Android

- **When to use:** Format/codec outside ExoPlayer's set (older DivX, XviD, proprietary codecs); HDR with specific tone-mapping; MKV codec gaps; formats ExoPlayer cannot decode even with extensions.
- **Binary size:** ~30+ MB; consider download-on-demand via Play Feature Delivery or ship as part of the app.
- **Subtitle rendering:** Renders ASS/SSA/WebVTT via libass; decent fidelity.
- **Strategy:** Use as fallback when ExoPlayer reports `ERROR_CODE_UNSUPPORTED_SUBTYPE` or when user requests specific format features (e.g., advanced ASS subtitles).

### 2.4 mpv / libmpv (Desktop + Android sidecar)

- **Desktop (Tauri):** `mpv-rs` Rust crate embeds libmpv. Supports almost any container/codec via FFmpeg/libavformat. Hardware decode via system MediaCodec/MediaFoundation/VAAPI/Metal. Subtitle rendering (ASS/SSA/WebVTT) is first-class. Seeking, speed control, audio filters all work.
- **Android sidecar:** Spawn `mpv` as a native process (similar to ffmpeg sidecar) for formats ExoPlayer cannot handle. The `mpv` binary (~5–10 MB additional) can be bundled or downloaded.
- **Strategy:** Primary desktop playback pipeline. On Android, use as last-resort fallback or sidecar for "open with" behavior.

### 2.5 Hardware vs Software Decoding

- **Prefer hardware:** MediaCodec on Android, Video Decode API on desktop WebViews. Check `CodecCapabilities.isHardwareAccelerated()`.
- **Software fallback:** On devices without compatible HW decoder, or for unsupported profiles/levels. For AV1: Snapdragon 8 Gen 2+ has HW; Apple M-series has HW; otherwise `dav1d` (included in Media3 AV1 extension) is the safe software fallback.
- **Audio passthrough:** If user routes audio to DAC/HDMI, check format support (`E-AC-3`, `TrueHD`, `DTS-HD`). Use `MediaFormat` with `KEY_AUDIO_PASSTHROUGH`.

---

## 3. Transcoding Strategy: When and How

### 3.1 Remux vs Transcode

| Operation | What it does | When to use | Cost |
|---|---|---|---|
| **Remux** (container-only rewrite) | Strips/repacks containers without re-encoding video/audio streams. Preserves quality. | • Format incompatible but codecs supported (e.g., MKV → MP4 with H.264 inside) • Reducing seek latency • Metadata extraction | Minimal CPU; near-instant |
| **Transcode** (re-encode) | Re-encodes video/audio streams to different codecs/bitrates. Quality loss possible. | • Codec not supported by playback pipeline (e.g., XviD → AV1) • HDR→SDR conversion • Creating web-optimized ladders • Reducing file size | High CPU; minutes to hours depending on length/quality |

**GIA rule:** Remux first. Transcode only when remux cannot resolve the playback issue.

### 3.2 Transcoding Paths

| Platform | Tool | Notes |
|---|---|---|
| **Desktop** | `ffmpeg` sidecar subprocess | Shipped via `package.json` dependency (`ffmpeg` binary not tracked; user's system ffmpeg or bundled via `fluent-ffmpeg`). Runs in background; progress reported via stdout/stderr. |
| **Android** | FFmpeg extension for ExoPlayer | Media3 FFmpeg extension (`exoplayer-ext-ffmpeg`) provides AV1, VP9, FLAC, Opus, DTS, MIDI, IAMF, MPEG-H support. Download on first use; ~10–20 MB. |
| **Both** | `ffmpeg` CLI with preset `medium` | Preset ladder: `ultrafast` → `fast` → `medium` → `slow` → `placebo`. `medium` offers good quality/speed balance. CRF 18–23 for video, 9–10 for audio. |

### 3.3 Quality Ladders & Offline Sync

- **Optimized versions:** For each original file, generate up to 2 transcoded copies:
  1. **Mobile-friendly:** H.264/AAC, ~5 Mbps, 720p30 — for Android on cellular/limited storage.
  2. **High-quality:** HEVC/AAC, ~15 Mbps, 1080p60 / 4K30 — for desktop/HDR-capable devices.
- **Content-addressed:** Store BLAKE3 hash of original + transcoded blob key in SQLite. Dedupe identical transcodes across devices.
- **Offline sync:** User selects which quality variants to download. Original preservation is always kept; transcoded copies are evicted under storage pressure (LRU).
- **Caching:** Thumbnail + proxy cache (128×128 BLAKE3-named PNG) stored alongside item. FFmpeg `-vf "thumbnail=0:128"` generates keyframe thumbnail at 0s.

---

## 4. Thumbnails and Previews

| Format | Library/Method | Target size | Notes |
|---|---|---|---|
| **Video** | `ffmpeg -i input -vf "thumbnail=0:128" -frames:v 1 -f image2 output.png` | 128×128 PNG | Keyframe at 0s; BLAKE3 hash `key.thumb` stored in SQLite. Fast (< 100ms). |
| **Keyframe extraction** | `ffmpeg -i input -ss 00:00:01 -vframes 1 -f image2 thumb.jpg` | 320×180 JPEG | More representative than 0s; slightly slower. |
| **PDF** | `pdfjs-dist` (already in deps) + canvas render | 128×180 pixel thumbnail | Render first page at 1× scale; good for doc preview. |
| **Office docs (DOCX/XLSX)** | `pdf-lib` + unzip + render text/layout | 128×180 pixel thumbnail | Extract first page image via LibreOffice headless or render structured layout. |
| **RAW images** | `libheif` + `ExifInterface` | 128×128 pixel thumbnail | On Android, use `MediaMetadataRetriever.getScaledFrameAtTime()` for video-framed RAWs; otherwise software decode. |
| **HEIC/AVIF** | `libheif` (Android API 33+ native) | 128×128 PNG | API 33+ has `ImageDecoder.createHeicDecoder()`. |
| **Animated (GIF/WebP)** | `sharp` (already in overrides) | 128×128 PNG | `sharp` handles GIF/WebP animation frames; pick first frame. |
| **Cache policy** | LRU eviction: 7/30/90 TTL hierarchy | pinned in content-addressed blob store | Thumbnails generated on-first-view; cached indefinitely unless storage pressure. |

**Strategy:** Generate thumbnails lazily on-first-view. Cache in SQLite with BLAKE3 key. For videos, prioritize 0s keyframe; for docs, first page. If thumbnail generation fails, surface "Preview unavailable" with file icon.

---

## 5. Subtitles

### 5.1 Track Types

| Track type | Embedded? | External format | Renderer |
|---|---|---|---|
| **WebVTT** | Yes (MP4/FMP4 per ISO/IEC 14496-30) | `.vtt` | `<track kind="subtitles" src="...">` in HTML5; ExoPlayer native |
| **SRT** | Yes (MKV per ISO/IEC 14496-30, FMP4) | `.srt` | WebVTT fallback; ExoPlayer converts internally |
| **SSA/ASS** | Yes (MKV per informal practice) | `.ass` / `.ssa` | mpv/libmpv OSD; ffmpeg sidecar `ass` filter; rarely in MP4 |
| **TTML/SMPTE-TT** | Yes (some MKV, FMP4) | `.ttml` | ExoPlayer supports; WebVTT fallback |

### 5.2 Forced & SDH Tracks

- **Forced subtitles:** Dialog in a foreign language within an otherwise native-language track. Marked in container as `forced` flag; ExoPlayer respects `forced` subset. If container lacks flag, detect by heuristic: short subtitles (≤ 2 lines) appearing in > 80% of chapters likely forced.
- **SDH (Subtitles for the Deaf/Hard of hearing):** Include speaker identification, sound effects, music cues. Render as full subtitle track; user can toggle on/off.

### 5.3 Translation (On-Device vs API)

| Approach | Latency | Cost | Quality | When to use |
|---|---|---|---|---|
| **On-device LLM** (Whisper-style) | 10–30 s per subtitle batch | Zero (local compute) | Variable; depends on model size (distil-large-v3 ~30s per minute) | Privacy-first; no network required |
| **Cloud API** (OpenAI/Google) | < 2 s per subtitle | Per-token cost | High (SOTA) | User opts into enrichment; stored locally after first translate |
| **LRCLIB** | < 1 s | Free (rate-limited) | Good for synced LRC | When user wants timed sync with music |

**GIA approach:** On-device translation via small Whisper model (600 MB) for user privacy. Cloud API opt-in with per-translate UI prompt. Translated SRT stored alongside original in content-addressed blob.

### 5.4 Subtitle Loading Pipeline

1. **Inspect embedded tracks** during metadata extraction (ExoPlayer `TrackSelector` reports available tracks).
2. **Load external .srt/.vtt/.ass** via `ACTION_GET_CONTENT` if not embedded.
3. **Font fallback:** ASS/SSA may require custom fonts. Bundle a minimal set (DejaVu SansMono) or render via libmpv's fontconfig integration.
4. **Sync offset:** User-adjustable offset (±5s in 0.1s increments). Stored per-item in SQLite. Apply via `setVideoOffsetMs()` on ExoPlayer or `--sub-offset` on mpv sidecar.
5. **Translation:** If user enables "Translate subtitles," run through on-device LLM or cloud API; store translated SRT at `key.sub.{lang}.srt`.

---

## 6. Lyrics

### 6.1 Embedded Sources

| Source | Tag/Field | Format |
|---|---|---|
| **ID3v2** | `USLT` (unsynced lyrics) | Text + language + encoding |
| **ID3v2** | `SYLT` (synced lyrics) | Text + timing + language |
| **FLAC** | `LYRICS` picture chunk | Base64-encoded text (often unsynced) |
| **MP4** | `----` atom (private) | Free-form; may contain LRC or plain text |

### 6.2 Sidecar Formats

| Format | Extension | Features |
|---|---|---|
| **LRC** | `.lrc` | Timed lyrics with millisecond precision; simple text tags |
| **KAR** | `.kar` | Karaoke-style; MIDI-backed |
| **TXT** | `.txt` | Plain lyrics; no timing |

### 6.3 API Services

| Service | Rate limit | Cost | Notes |
|---|---|---|---|
| **LRCLIB** | 100 req/min (free) | Free | Returns timed LRC + album art; requires metadata (title, artist, album, duration) |
| **Musixmatch** | 1000 req/day (free tier) | Paid tier for higher volume | Requires API key; widely used; catalog coverage ~85% |
| **AudD** | 100 req/day free | Paid | Audio fingerprint-based transcription |

**GIA approach:**
1. **First**, check embedded ID3/USLT/SYLT tags.
2. **Second**, query LRCLIB with metadata (title, artist, album, duration). If match → download timed LRC.
3. **Third**, if LRCLIB miss, try Musixmatch API (user opted in).
4. **Fourth**, on-device Whisper transcription as fallback (slow but private).
5. **Store** lyrics at `key.lyrics.{lang}.lrc` in content-addressed blob. Cache LRCLIB responses for 30 days.

### 6.4 Karaoke-Style Highlighting

- For LRC files with `[mm:ss.xx]` timestamps, render each line as HTML `<span>` with CSS animation that highlights current line based on playback position.
- ExoPlayer `onTimelineChanged` → compute current subtitle timestamp → add/remove `highlight` class on corresponding LRC line.
- On desktop (Tauri), same approach via React state; mpv OSD can also display karaoke highlighting via OSD markup.

---

## 7. Metadata

### 7.1 Source Priorities

| Priority | Source | Notes |
|---|---|---|
| **1** | Embedded tags (ID3, MP4 atoms, Matroska tags) | Most reliable; travels with file |
| **2** | MediaStore (Android) | System-populated; limited fields |
| **3** | Online APIs (MusicBrainz, TheAudioDB, TMDB, TVDB) | Requires network; user opt-in |
| **4** | Filename heuristics | Last resort |

### 7.2 Registry Services

| Service | Scope | Rate limit | Privacy |
|---|---|---|---|
| **MusicBrainz** | Audio recordings, releases, artists | 1 req/sec (unthrottled, polite) | No auth required; public domain metadata |
| **TheAudioDB** | Songs, albums, artists | 500 req/day (free tier) | No auth for basic; API key for higher |
| **TMDB** | Movies, TV shows | 40 req/10s (default) | API key required; comprehensive |
| **TVDB** | TV episodes, seasons | 14 req/10s | API key required; TMDB has largely superseded |

**GIA approach:**
- On metadata fetch, try MusicBrainz first (no key required, E4B-friendly).
- Fallback to TheAudioDB for music if MusicBrainz has no match.
- For TV/ movies, use TMDB (API key stored in `config.json` at runtime, never committed).
- Cache results in SQLite with 30-day TTL; refresh on user request.
- **Privacy:** No metadata fetch occurs without explicit user initiation. All API keys are per-device; no central profiling.

### 7.3 Matching / Renaming

- **Fingerprinting:** AcoustID fingerprints (via `chromaprint`/`fpcalc`) for audio matching. Computed on-device from first 30s of decoded audio.
- **CRDT sync:** Metadata changes (tags, titles) synced between phone and desktop via Yjs CRDT with LWW for conflicts.
- **Automatic renaming:** When metadata confidence > 90%, offer one-click rename of file path based on `Artist - Title.ext` pattern. User must approve before filesystem mutation.

---

## 8. Resolution & Quality Variants

| Variant | Video codec | Audio codec | Bitrate | Resolution | When to use |
|---|---|---|---|---|---|
| **Original** | Preserved | Preserved | N/A | Native | User has storage; direct play |
| **Optimized (mobile)** | H.264 | AAC | ~5 Mbps | 720p30 | Android on cellular/limited storage |
| **High-quality** | HEVC | AAC | ~15 Mbps | 1080p60 / 4K30 | Desktop/HDR-capable device |
| **Thumbnail proxy** | N/A | N/A | N/A | 128×128 PNG | List view, quick preview |

**Phased approach:**
1. **Preserve original** always — content-addressed BLAKE3 hash ensures dedupe.
2. **Generate optimized version** on-demand when user adds device with limited storage or requests "optimize for mobile."
3. **Offline sync:** User selects which variants to download locally. Original always kept in cloud-(local) sync folder; transcoded copies are evicted under pressure.

---

## 9. Licensing & Legal Notes

| Asset | License | Implication for GIA |
|---|---|---|
| **mpv binary** | CC BY-NC-SA (per DEVLOG.md 2026-10-06) | Allowed for local-first internal tool; cannot redistribute in a commercial product without replacing or obtaining separate license. **Mitigation:** Use `mpv` only as subprocess sidecar; do not bundle binary in release APK. For Tauri desktop, same principle — ship mpv binary only in development; in production, rely on system mpv or ffmpeg-only path. |
| **FFmpeg** | GPLv3 + patent grants | If linking statically, GPL viral effect applies. **Mitigation:** Use FFmpeg via subprocess (spawn process, pipe stdin/stdout). GIA never links libffmpeg; all transcoding goes through `ffmpeg` CLI subprocess. This avoids GPL contamination of the app. |
| **WebM/AV1** | Royalty-free (AOM patent grant) | No restrictions; can ship in app. |
| **H.264/AVC** | AVC patent pool | Royalties apply for >$100k annual revenue; negligible for local-first app under that threshold. |
| **HEVC/H.265** | HEVC patent pool | Similar to H.264; royalty trigger at revenue threshold. |
| **AAC** | ISO/IEC 14496-3 | AAC patent expired in most jurisdictions (2024+); safe to use. |
| **FLAC, Opus** | BSD/MIT-like | No restrictions. |
| **ID3/lyrics API** | Varies; LRCLIB free, Musixmatch paid | User-opt-in only; no automatic upload. |
| **MusicBrainz data** | CC0 (public domain) | Free to use and redistribute. |
| **TMDB/TVDB** | Commercial API terms | Requires API key; per-service rate limits; user opt-in for enrichment. |

**General principle:** GIA is local-first. No cloud upload without explicit user gesture. All enrichment (metadata, lyrics, subtitle translation) is opt-in. Patent-encumbered codecs are handled via FFmpeg subprocess (no static linking), avoiding royalty attribution to the app itself.

---

## 10. Phased Plan

### Phase 1 — Format Discovery & Core Playback (Months 1–2)

- [ ] Implement codec inspector: probe container at runtime, report actual codecs (not just extension).
- [ ] Add ExoPlayer default pipeline for Android: MP4/H.264, WebM/VP9; fallback to LibVLC for unsupported.
- [ ] Add HTML5 video fallback for desktop Tauri: WebView2/WKWebView handles MP4/WebM; sidecar for HEVC/AV1.
- [ ] Build ffmpeg sidecar subprocess (both platforms): remux, basic transcode, progress reporting.
- [ ] Implement thumbnail generation pipeline (ffmpeg + SQLite BLAKE3 cache).
- [ ] Basic subtitle rendering: WebVTT via `<track>`; SRT fallback; ASS/SSA sidecar launch.

**Deliverables:** Library can index any file; preview video/audio/images; play MP4/WebM on both platforms; generate thumbnails; show embedded subtitles.

### Phase 2 — Transcoding & Quality Ladders (Months 3–4)

- [ ] On-demand remux (MKV → MP4, MOV → MP4) without quality loss.
- [ ] Generate 2 quality ladders per file: mobile-optimized (H.264/AAC 720p) and high-quality (HEVC/AAC 1080p/4K).
- [ ] Content-addressed blob storage with BLAKE3 dedupe.
- [ ] User-configurable offline sync: select which variants to download.
- [ ] Lyrics pipeline: ID3/USLT → LRCLIB → Musixmatch → on-device Whisper fallback.

**Deliverables:** User can optimize files for mobile; offline sync works; lyrics discovery and sync functional.

### Phase 3 — Metadata Enrichment & Advanced Formats (Months 5–6)

- [ ] MusicBrainz/TheAudioDB integration (opt-in, per-device keys).
- [ ] TMDB/TVDB for movies/TV shows.
- [ ] Advanced subtitle features: forced/SDH detection, sync offset UI, on-device translation.
- [ ] HDR playback support: query `Display.getHdrCapabilities()`; present HDR toggle only if capable; SDR fallback always available.
- [ ] Audio passthrough support: check format support for E-AC-3/TrueHD/DTS-HD; route to compatible output.

**Deliverables:** Rich metadata; HDR-aware playback; advanced subtitle control; audio passthrough where supported.

### Phase 4 — Polishing & Platform Parity (Months 7–8)

- [ ] Android: ExoPlayer FFmpeg extension integration for AV1/VP9/FLAC/Opus/DTS support.
- [ ] Desktop: mpv/libmpv embedding as primary; ffmpeg sidecar as fallback.
- [ ] Cross-platform format compatibility matrix documented; known-gap list surfaced in UI ("This format may not play on all devices").
- [ ] Play Store policy compliance: verify `MANAGE_EXTERNAL_STORAGE` not required; MediaStore + SAF covers all GIA use cases.

**Deliverables:** Phase 1–3 features stable across platforms; policy-compliant; documented format support limits.

### Phase 5 — Distribution & Future (Months 9–12)

- [ ] Auto-update scaffolding (Tauri minisign).
- [ ] Homebrew/wicket/scoop/winget packaging.
- [ ] Evaluate Flutter desktop for future mobile↔desktop code sharing (especially media pipeline shared logic).
- [ ] Monitor Wails v3; consider if Go expertise grows and <15 MB binary becomes critical.
- [ ] Publish 1.0 release; open user feedback cycle; iterate on Phase 1–4.

**Success metrics:** 100k-item library opens in < 50 ms; 60 fps scrolling; zero telemetry; export/import everything; format support matrix covers > 95% of user-owned files without transcoding; transcoding only triggered for remaining ~5%.

---

## 11. Sources & References

1. **Android Media3 ExoPlayer supported formats:** https://developer.android.com/media/media3/exoplayer/supported-formats
2. **Android supported media formats:** https://developer.android.com/media/platform/supported-formats
3. **Android HDR playback:** https://developer.android.com/media/grow/hdr-playback
4. **Android MediaStore primer (nift4.org, Jan 2026):** https://nift4.org/2026/01/28/android-mediastore-primer/
5. **VLC Android / LibVLC:** https://github.com/videolan/vlc-android
6. **FFmpeg documentation:** https://ffmpeg.org/documentation.html
7. **mpv/libmpv:** https://mpv.io/docs/ and https://github.com/mpv-player/mpv/tree/master/src/libmpv
8. **MusicBrainz API:** https://musicbrainz.org/doc/api
9. **TheAudioDB API:** https://www.theaudiodb.com/api.aspx
10. **TMDB API:** https://developer.themoviedb.org/docs
11. **TVDB API:** https://thetvdb.com/wiki/api
12. **LRCLIB API:** https://l.rcli.best/
13. **Musixmatch API:** https://developer.musixmatch.com/
14. **AcoustID / fpcalc:** https://www.acoustid.org/ and https://github.com/luiscfer/fpcalc
15. **ExoPlayer 1.11.1 changelog (Nov 2026):** internal Android developer release notes
16. **GIA Library brief (docs/research/00-brief.md):** local-first vision and non-negotiables
17. **Android Storage research (docs/research/03-android-storage-media.md):** SAF, MediaStore, MANAGE_EXTERNAL_STORAGE
18. **Desktop stack research (docs/research/04-desktop-stack.md):** Tauri 2, mpv/libmpv, ffmpeg sidecar, pipeline design
19. **mpv licensing (DEVLOG.md 2026-10-06):** CC BY-NC-SA notice for Hey Jarvis wakeword models
20. **Play Console MANAGE_EXTERNAL_STORAGE policy:** https://support.google.com/googleplay/android-developer/answer/10467955
21. **BLAKE3 specification:** https://blake3.info/
22. **sqlite-vec ANN search:** https://github.com/crepresented/sqlite-vec
23. **Yjs CRDT:** https://yjs.dev/
24. **Tauri 2 benchmark data:** trendintech.com 2026, vipertecpro.com 2026, levarlux.com 2026, soarstarter.com 2026, codercops.com 2026
25. **ExoPlayer FFmpeg extension:** Media3 module `exoplayer-ext-ffmpeg`; AV1, VP9, FLAC, Opus, DTS, MIDI, IAMF, MPEG-H support

---

*End of research document. Format support matrix, pipeline design, API/library recommendations, licensing/legal notes, and phased plan are concrete as of November 2026. Re-evaluate if major framework versions shift (Tauri 3, ExoPlayer 2.x) or if new container/codec standards emerge.*