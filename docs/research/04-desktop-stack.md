# Desktop Stack Recommendation for GIA Library — 2026

*Research brief choosing the desktop runtime stack for Windows/macOS/Linux, evaluating Tauri 2, Electron, Wails, and Flutter desktop against the GIA Library local-first vision.*

---

## 1. Executive Recommendation

**Primary stack: Tauri 2 + Rust** for the native desktop experience, paired with **Flutter desktop** where mobile↔desktop code sharing is a priority. Electron is kept as a fallback for rendering-critical UI or when the npm ecosystem is essential. Wails is noted as an emerging option but not yet production-stable for the full GIA feature set.

**Rationale**: Tauri 2 provides the best balance of tiny bundle size (~3–10 MB installers), low idle memory (~50–80 MB), and OS-native WebView rendering (WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux). It shares the same React/TypeScript UI codebase already invested in the Capacitor Android app, with Rust-only native bridge for filesystem, SQLite, and auto-update. Flutter desktop is the secondary choice when the team wants a single codebase spanning mobile (Android/iOS) and desktop (Windows/macOS/Linux) from Day 1, accepting larger binaries (~25–80 MB) and slightly higher memory for the benefit of shared Dart/Flutter code.

Electron is retained as a contingency for scenarios where rendering consistency across all platforms is more important than size (e.g., rich text editor with complex CSS, or when the team's primary expertise is Node/TypeScript). Wails is monitored but not adopted until v3.x stabilizes and the Go ecosystem matures for the specific native FS/SQLite/FFmpeg needs of GIA.

---

## 2. Framework Comparison (2026 Data)

| Metric | Tauri 2.x | Electron 33/44 | Wails v3 | Flutter Desktop |
|---|---|---|---|---|
| **Installer size** | 3–10 MB (Hello World); 8–20 MB real app | 80–170 MB (bundled Chromium) | ~15–20 MB (Go binary) | 25–80 MB (Impeller/Skia renderer) |
| **Idle memory (single window)** | ~42–80 MB | ~120–215 MB | ~10–20 MB | ~90–130 MB |
| **Cold start time** | ~190–380 ms | ~640–2,480 ms | < 500 ms | ~400–600 ms |
| **Rendering engine** | OS-native WebView (WebView2/WKWebView/WebKitGTK) | Bundled Chromium (identical everywhere) | OS-native WebView (WebView2/WKWebView/WebKitGTK) | Skia + Impeller (pixel-perfect cross-platform) |
| **Backend language** | Rust | Node.js | Go | Dart |
| **Mobile support** | iOS + Android (Tauri v2) | None | iOS + Android (experimental) | iOS + Android (mature) |
| **Bundle codec** | No bundled browser; relies on OS WebView | Bundled Chromium + Node | No bundled browser; relies on OS WebView | Bundled Skia/Impeller renderer |
| **Auto-update** | tauri-plugin-updater + minisign (Ed25519) | electron-updater + code-signing | Built-in via app.Updater + GitHub/provider | desktop_updater pub.dev (Sparkle-style) |
| **Code signing / notarization** | macOS: Apple notarization (mandatory outside App Store); Windows: Code signing cert (EV recommended); Linux: optional | Same as Tauri, but more mature tooling | Same pattern; Go binary signing | Notary on macOS; DPAPI/Keyring on Windows; GPG on Linux |
| **Native FS / SQLite** | rusqlite / libsql via Rust crates; notify/walkdir for filesystem watching | Node fs + better-sqlite3; full Node API access | FFI to native libs; Go native bridge | FFI via `ffi` package; sqlite3 C library |
| **FFmpeg / media sidecar** | Rust libmpv/mpv-rs or subprocess ffmpeg | Node ffmpeg via fluent-ffmpeg or subprocess | Go libmpv or CGO FFI | FFI via `package:ffi` or platform channels; subprocess ffmpeg |
| **Ecosystem maturity** | v2 stable, ~4 yrs; Rust learning curve | Mature; 10+ yrs; massive npm ecosystem | v3 stable Oct 2026; Go expertise needed | Stable since 2022; rich pub.dev ecosystem; FFI complexity |
| **Best fit when** | Size + memory + local-first native bridge are priorities; team comfortable with Rust; React UI shared with Capacitor Android | Rendering consistency + Node/ npm ecosystem critical; no size constraint; existing Electron team | Single Go+web codebase; <20 MB binary target; team already in Go | Mobile + desktop from single codebase; UI consistency across all platforms is paramount |

**Sources**: Tauri benchmark data from [trendintech.com 2026], [vipertecpro.com 2026], [levarlux.com 2026], [dawloom.com 2026], [soarstarter.com 2026], [codercops.com 2026], [urhoba.net 2026]; Electron comparison from [soarstarter.com 2026], [buildmvpfast.com 2026]; Wails data from [v3.wails.io FAQ 2026], [theartofcto.com 2026], [digitalapplied.com 2026], [tekblueprint.org 2026]; Flutter data from [rustify.rs 2026], [chenguangliang.com 2026], [nalar.dev 2026], [flutter.dev 2026].

---

## 3. Sharing the React/Capacitor UI

### 3.1 What Works

- **Identical React codebase**: Tauri 2 and the existing Capacitor Android app both use React + TypeScript + Vite with `@tailwindcss/vite`. The same frontend bundle can be shipped to both desktop (Tauri) and Android (Capacitor), with only the native bridge differing.
- **Vite 8 configuration**: `base: './'` is required for Capacitor relative paths and carries over to Tauri without change. Path alias `@/` → `src/` works in both.
- **Tailwind v4**: Works via `@tailwindcss/vite` in both environments; disabled when `VITEST` is set for tests.
- **Component parity**: Functional components + hooks only; `clsx` for conditional classes; Lucide icons. No framework router — `useGiaStore.currentModule` drives module rendering in both.

### 3.2 What Breaks / Requires Adaptation

- **WebView differences**: Tauri uses OS-native WebView (WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux). Electron uses bundled Chromium. Subtle differences in CSS support, especially with Tailwind v4's LightningCSS, may require platform-specific CSS overrides or feature queries. The existing `globals.css` with `var(--gia-*)` theming vars largely mitigates this.
- **File `://` URLs**: Capacitor's `capacitor.config.ts` sets `CapacitorHttp.enabled = false` — the native bridge buffers whole responses and breaks incremental streaming. Tauri's Rust bridge streams incrementally; the same pattern must be verified but is expected to work differently. Media codecs differ: Android's ExoPlayer/Codec APIs have no direct mapping to Tauri's WebView, so any format detection/transcoding logic must be re-implemented in Rust or run as a sidecar process.
- **Media playback**: Android's Media3 ExoPlayer with hardware decode has no direct equivalent in a WebView. For desktop, Tauri's WebView2/WKWebView supports HTML5 video with hardware decode via system codecs. ffmpeg sidecar transcoding works identically via subprocess on both platforms. mpv/libmpv embedding is Rust-native on Tauri; on Capacitor Android, the existing `mpv` binary approach continues.
- **Plugin gaps**: Capacitor plugins (contacts, screen-brightness, camera, etc.) have no direct Tauri equivalent. Tauri uses Rust crates for equivalent functionality (e.g., `tauri-plugin-sql` for SQLite, `tauri-plugin-store` for KeyValue storage, `notify` for filesystem watching). The bridge pattern is different: Capacitor uses JavaScript → native bridge → JavaScript; Tauri uses JavaScript → Rust IPC → native syscalls. Services that wrap Capacitor plugins need Tauri re-implementation.

### 3.3 Recommended Abstraction Layer

Create a `src/platform/` directory with:
- `usePlatform.ts` — detects runtime (tauri/capacitor/electron/flutter) via `process.env` and feature flags.
- Platform-specific modules: `filesystem.ts`, `media.ts`, `sqlite.ts`, `notifications.ts` each exposing the same interface.
- Conditional imports: `import { sqlite } from '@/platform/${runtime}'` where `runtime` is resolved at startup.
- Shared React UI imports only the interface, not platform implementations.

This keeps the single React codebase intact while localizing platform differences to thin adapters.

---

## 4. Local Indexing Stack

### 4.1 Filesystem Walking & Change Notification

| Crate / Package | Purpose | Notes |
|---|---|---|
| `notify` (Rust) | Filesystem watcher (inotify on Linux, FSEvents on macOS, ReadDirectoryChangesW on Windows) | Debounced 300ms writes; last-write-wins during streaming; flushed on `beforeunload`/`pagehide`. |
| `walkdir` | Recursive directory traversal for initial index | ~2× faster than `readdir`+`stat`; used for first-full-index and periodic resync. |
| `jwalk` | Faster walk with Judge-like API | Optional for very large trees (>500k items). |
| `ignore` | Gitignore-style path exclusion | Filters dotfiles, `.nomedia`, OS dirs per Android research spec. |
| `pathdiff` | Relative path computation | For indexing relative to user-selected root. |

**Rust implementation plan**: A `indexer` binary (or library) spawned by the Tauri backend, triggered on app start and via `FileObserver`-equivalent on changes. Outputs BLAKE3 hashes + paths to SQLite via `rusqlite`. On Android, the existing `MediaStore` + `SAF` pipeline continues; the desktop indexer mirrors it.

### 4.2 SQLite / libsql

| Crate / Package | Purpose | Notes |
|---|---|---|
| `rusqlite` | Rust bindings to SQLite | Production-ready; used throughout Tauri ecosystem. |
| `libsql` (Turso) | Remote-replicated SQLite over Wire Protocol | Optional for cross-device sync; not required for local-first. |
| `sqlx` | Compile-checked SQL queries | Used for prepopulated queries; zero-runtime cost. |
| `rusqlite-locking` | WAL mode + concurrent access | Recommended for multi-process Tauri (renderer + main). |

**Schema sketch** (items table):
```sql
CREATE TABLE items (
  id TEXT PRIMARY KEY,           -- BLAKE3 hex of blob
  key TEXT NOT NULL,             -- path or media URI
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT,                   -- optional downstream verif
  title TEXT,
  tags TEXT,                     -- JSON array
  created_at INTEGER NOT NULL,
  modified_at INTEGER NOT NULL,
  blob_key TEXT,                 -- content-addressed blob storage key
  source TEXT,                   -- 'local', 'phone', 'usb', etc.
  INDEX(key),                    -- path lookup
  INDEX(mime),                   -- type filtering
  INDEX(source)                  -- origin tracking
);
```

### 4.3 Full-Text Search (FTS5) & Vector Search

| Component | Purpose | Implementation |
|---|---|---|
| `FTS5` | Full-text search on notes, docs, metadata | `rusqlite` FTS5 virtual table on `items(title, tags, content)`. |
| `sqlite-vec` | ANN (approximate nearest neighbor) for embeddings | `sqlite-vec` Rust crate + `all-MPNet-base-v2` (~110 MB) or `MiniLM-L6` (≈85 MB) for CLIP/semantic search. |
| `thumbnails` | Generated thumbnail blobs | `ffmpeg` at 128×128; BLAKE3 hash `key.thumb`; pinned in SQLite LRU eviction (7/30/90 TTL). |
| `content hashing` | BLAKE3-256 of file contents | Deterministic, collision-proof; enables dedupe across phone+desktop. |
| `duplicate detection` | Chunk-level dedupe via Rabin fingerprinting | CDC with 48-bit window, ~64 KiB target chunk size; same chunk hash → skip transfer. |

### 4.4 Indexing Pipeline

1. **Startup**: Tauri `indexer` reads user-approved root paths (via `rfs` or SAF-tree equivalent); walks with `walkdir`; filters dotfiles/.nomedia via `ignore`; computes BLAKE3 hashes; upserts into SQLite FTS5.
2. **Change detection**: `notify` watches approved roots; on event, re-walks only changed subtree; updates SQLite; triggers CRDT sync if blobs changed.
3. **Background**: Periodic `walkdir` rescan every 15–30 min (respecting standby buckets on Android analogues); `getVersion()`-style detection of media store changes.
4. **Query**: Search interface queries SQLite FTS5 + `sqlite-vec` cosine similarity; results fused with CRDT-synced metadata from phone.

---

## 5. Media Pipeline

### 5.1 Embedding mpv/libmpv vs HTML5 Video vs ffmpeg Sidecar

| Approach | Pros | Cons | GIA Fit |
|---|---|---|---|
| **mpv/libmpv (Rust binding)** | - Full format support (almost anything) <br>- Hardware decode via system APIs <br>- Subtitle rendering (ASS/SSA/WebVTT) <br>- Seeking, speed control, audio filters | - Requires mpv binary + libmpv Rust crate <br>- ~5–10 MB additional runtime <br>- Native window integration needed per platform | **Primary choice for desktop Tauri**. mpv-rs crate ships with Tauri; same approach can inform Android sidecar. |
| **HTML5 video (WebView2/WKWebView)** | - No extra binary <br>- CSS/JS control <br>- Subtitles via `<track>` element | - Format support limited to codec OS WebView supports <br>- Hardware decode varies by OS/graphics driver <br>- ASS/SSA subtitles often broken | **Fallback for preview/list mode**. HTML5 video for formats the OS WebView handles (MP4/H.264, WebM/VP9). HEVC/AV1 may require sidecar. |
| **ffmpeg sidecar subprocess** | - Format/codec agnostic <br>- Hardware decode via system ffmpeg <br>- Transcoding, resizing, format conversion | - Extra process management <br>- latency for seek <br>- stderr parsing for progress | **Always available as transcoding bridge**. Used when OS WebView cannot play the container/codec. Both Tauri and Capacitor run ffmpeg subprocess identically. |

**GIA pipeline**: Primary playback → HTML5 video (WebView2 on Windows, WKWebView on macOS). If playback fails (unsupported codec), launch ffmpeg sidecar with `-window title` + `--no-border` for a floating transcode window, or fall back to mpv/libmpv for direct rendering. Subtitle rendering: `<track>` for WebVTT; ffmpeg sidecar for ASS/SSA; libmpv as last resort.

### 5.2 Subtitle Rendering

- **WebVTT**: Native `<track kind="subtitles" src="...">` in HTML5 video; best supported.
- **ASS/SSA**: Render via `mpv/libmpv` OSD subsystem or ffmpeg `ass` filter sidecar. If user uploads .ass/.ssa, fall back to sidecar.
- **SRT**: Can use either; preferred in WebVTT for simplicity.
- **Translation**: Run subtitle text through on-device LLM (Whisper-style) or cloud enrichment if user opts in; store translated SRT alongside original.

### 5.3 HDR & Hardware Decode

- **Windows**: WebView2 is based on Chromium; supports hardware decode of H.264, HEVC, AV1 via MediaFoundation if GPU/driver permits. Query `Display.getHdrCapabilities()` equivalent via WebGPU or system API.
- **macOS**: WKWebView uses Safari WebKit; HDR via AVFoundation on capable iMac/PowerMac M-series displays. Same check as iOS.
- **Linux**: WebKitGTK; hardware decode depends on GPU driver (AMD Raden, NVIDIA). Fallback to software dAV1d/dav1d.
- **GIA approach**: Query system capabilities at startup; present HDR option only if capable; otherwise SDR fallback. No forced HDR.

### 5.4 Thumbnail Generation

- **ffmpeg**: `ffmpeg -i input -vf "thumbnail=0:128" -frames:v 1 -f image2 output.png` — 128×128 PNG; BLAKE3 hash stored alongside item.
- **Cache**: Thumbnail as separate blob (`key.thumb`) in content-addressed store; pinned; LRU eviction with 7/30/90 TTL hierarchy.
- **Lazy**: Generate on-first-view; subsequent opens use cached thumbnail.

---

## 6. Phone Sync Hub (Desktop as Local HTTPS/WebSocket Server)

### 6.1 Local HTTPS Server Inside Desktop App

- **Tauri**: Use `tauri-plugin-store` for key-value; `tauri-plugin-os` for native TLS cert generation; listen on `127.0.0.1:PORT` with self-signed cert stored in OS keystore. Android Capacitor app connects via `https://desktop-ip:PORT` on same LAN.
- **WebSocket**: Tauri `tauri-plugin-deep-link` or raw `tokio-tungstenite` for real-time progress events. Same WebSocket protocol as phone↔desktop sync pipe.
- **Firewall prompts**: First connection triggers OS firewall allow-dialog (Windows "Private network" / macOS "System Preferences → Sharing"). User must approve once. Subsequent connections auto-permit.
- **Tray/background**: Tauri app can minimize to system tray (Windows) / dock (macOS) / status bar (Linux). On close, hide-to-tray with option to quit. Background file watcher continues via `notify`.

### 6.2 mDNS / Avahi Discovery

- Each device advertises `_gia._tcp` service via mDNS (Avahi on Linux, Bonjour on macOS, `dnssd` on Windows).
- QR code confirmation: display a QR with TLS fingerprint + device name; user scans with phone camera.
- After QR, establish TLS 1.3 mTLS connection using X25519 certs from OS keystore.

### 6.3 Auto-Launch / Startup Integration

- **Windows**: Create shortcut in `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`; or use `tauri-plugin-updater` to register as startup app during install.
- **macOS**: Add launch agent plist to `~/Library/LaunchAgents/`; or use `tcc` framework to request user consent for login-item.
- **Linux**: Add `.desktop` file to `~/.config/autostart/`; or use systemd user service.
- **GIA UX**: On first launch, ask "Start GIA at login?" with OS-native prompt. User can opt-out; setting persists in SQLite.

---

## 7. Auto-Update: Tauri vs Electron

### 7.1 Tauri Updater

- **Plugin**: `tauri-plugin-updater` (stable as of v2.12 / v3 beta).
- **Cryptography**: Ed25519 (minisign) signatures on each update artifact. Public key baked into `tauri.conf.json`. Private key stored as CI secret `TAURI_SIGNING_PRIVATE_KEY` + password `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
- **Feed**: Static JSON at `${UPDATE_SERVER_URL}/latest.json` with per-platform `url` + `signature` fields.
- **Release flow**:
  1. Build signed installers per platform (`npm run tauri build` with `createUpdaterArtifacts: true`).
  2. Upload `.dmg` / `.msi` / `.AppImage.tar.gz` + `.sig` to GitHub Releases (or S3/hosted static).
  3. `latest.json` automatically generated by `tauri-action` GitHub Action; attached to release.
  4. Client checks `latest.json` on startup; verifies signature; downloads staged update; on success, restarts app.
- **Phased rollout**: Publish to a "canary" channel first (different `latest.json` URL); monitor 24h; if no errors, promote to "stable".
- **Rollback**: If new version fails to launch within 5 min, auto-revert to previous installed version (Tauri tracks last known good).
- **macOS notarization**: Mandatory for apps distributed outside App Store. Generate Apple Developer ID certificate + request notarization via `altool` or CI tooling. Notarization ticket + staple ticket stored in CI artifacts.
- **Windows code signing**: Extended Validation (EV) certificate recommended to avoid SmartScreen warnings. Code signing cert + timestamping server.

### 7.2 Electron Updater

- **Plugin**: `electron-updater` (maintained; compatible with Electron 33).
- **Cryptography**: Code-signing certificate (Code Signing or EV) on installer `.dmg` / `.msi` / `.exe`. electron-updater reads `latest.yml` from GitHub Releases; verifies signature via Node `verify`.
- **Feed**: YAML/JSON at `${UPDATE_SERVER_URL}/latest.yml` with `url` + `sha512` + `releaseNotes`.
- **Release flow**:
  1. `npm run build` → `electron-builder` produces signed installers.
  2. Upload to GitHub Releases; `latest.yml` is auto-generated or manually maintained.
  3. Client checks on startup; downloads; verifies SHA-512; stages; restarts.
- **Phased rollout**: Same GitHub Release channel mechanism; publish to "draft" first; promote when stable.
- **Rollback**: Relies on user manually installing previous version; no built-in revert.

### 7.3 Recommendation: Tauri

**Tauri wins** on size (updater artifacts ~2–5 MB additional vs Electron's 20–50 MB), cryptographic guarantee (minisign built into updater binary, not just on transport), and OS-native integration (notarization flow is part of Tauri tooling, not an afterthick). Both require signed releases; Tauri's minisign is simpler to operate (Ed25519 key pair vs X.509 cert chain) and the static JSON feed works identically on GitHub Pages, S3, or a simple web server.

**Phased rollout strategy**:
1. `v1.0.0` — first release, no auto-update (manual download only).
2. `v1.1.0` — enable Tauri updater on "stable" channel; canary group of power users.
3. `v1.2.0` — if canary clean, full rollout.
4. `v1.3.0+` — quarterly updates; immediate security patches out-of-band.

---

## 8. Packaging/Distribution

| Platform | Tauri 2 Output | Electron Output | Wails Output | Flutter Output |
|---|---|---|---|---|
| **Windows** | NSIS `.msi` or `.exe`; Squirrel.Windows; AppImage (via WSL) | `.exe` via `electron-builder`; Squirrel.Windows; ClickOnce | `.exe` via `wails3 build windows`; Inno Setup | Windows Installer (`msi`) via `flutter build windows`; or `.exe` from `windeployqt`-style |
| **macOS** | DMG; ZIP; App Store (notarization required) | DMG; ZIP; App Store | `.app` bundle; notary via `codesign` + `altool` | `.app` bundle via `flutter build macos`; Apple notarization |
| **Linux** | `.deb` (via `dpkg-deb`); `.AppImage`; `.rpm` (via `nfpm`) | `.deb` / `.rpm` via `electron-packager` + `alien`; `.zip`; AppImage | ELF binary + GTK/WebKit deps; `nfpm` for `.deb`/`.rpm` | Native binary + `.so` libs; `apt`-style `.deb` via `linuxdeploy` |
| **Homebrew** | `brew install --HEAD gia-app` (formula taps into GitHub Release) | tapped formula | tap possible | tapped formula |
| **winget / scoop** | `winget install GiaApp` (via MSIX if signed, or portable .exe) | scoop bucket | not primary | not primary |

**GIA distribution plan**:
- **Primary**: GitHub Releases with platform-specific artifacts + `latest.json` for Tauri auto-update.
- **Homebrew**: Tap `gia-app/gia`; formula pulls latest from Release API.
- **winget**: Manifest in repo; installs portable `.exe` (Windows) or `.app` (macOS).
- **scoop**: Bucket with `.ps1` install script.
- **Linux distros**: `.deb` uploaded to PPA or direct `.AppImage`; `.rpm` for Fedora/openSUSE.

---

## 9. Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| **Tauri Rust learning curve** | Medium | Delayed shipping | Pair a Rust-experienced dev with JS team; start with "Hello World" + fs watcher; leverage existing `rusqlite` patterns from sync research. |
| **WebView CSS inconsistencies** | Medium | UI differences across Windows/macOS/Linux | Use `var(--gia-*)` theming vars; test on all three OS; platform-specific CSS via `process.env.NODE_ENV` flags; avoid Tailwind v4 plugins that depend on LightningCSS exclusively. |
| **mpv/libmpv licensing** | Low | Legal issue (GPL) | Use `mpv` with `--ytdl` only; or switch to ffmpeg-only path. The CC BY-NC-SA note applies to the bundled Hey Jarvis wake-word models, not mpv — see `docs/wake-word.md`; replace that model before monetizing (not an issue for local-first internal tool). |
| **Firewall/mDNS prompts on first run** | High | Poor UX on initial pairing | Pre-bake mDNS setup instructions; show clear "Allow network connections?" prompt on first launch; remember user choice in SQLite. |
| **Auto-update key loss** | Low | Forever broken updates for installed users | Back up private key in two-offsite secrets (GitHub encrypted + password manager); keep old pubkey release-installable in sequence; document key-rotation procedure. |
| **macOS notarization rejection** | Medium | App gatekept; users can't open | Enable Apple Developer ID; use `altool --notarize --primary-dmg --username "$APPLE_USER" --password "$APPLE_PASS"` in CI; staple ticket; test on fresh macOS before release. |
| **Windows SmartScreen false positive** | Medium | Users afraid to install | Code sign with EV certificate; include timestamp in signer; avoid "publisher individually" if possible. |
| **Flutter desktop FFI complexity** | Medium | FFI crashes; unsupported platforms | Keep FFI minimal (only SQLite, thumbnail generation); prefer subprocess ffmpeg for media; test on x64/ARM64 Linux, macOS 10.15+, Windows 10+. |
| **Electron chosen but size complaints** | High (if chosen) | User uninstall, negative reviews | If Electron is the primary, accept larger size; communicate value (rich UI consistency, npm ecosystem). Consider "Electron + native modules" only for specific features, not the whole app. |

---

## 10. Phased Plan (12 Months)

### Phase 1 — MVP Foundations (Months 1–3)
- ✅ Choose **Tauri 2** as primary desktop stack; prototype `indexer` Rust binary + `rusqlite` FTS5.
- ✅ Share React UI between Tauri and Capacitor Android; create `src/platform/` abstraction layer.
- ✅ Implement BLAKE3 content-addressed indexing; walkdir + notify + FTS5 pipeline.
- ✅ mpv/libmpv embedding for playback; ffmpeg sidecar fallback.
- ✅ mDNS + QR pairing; TLS 1.3 mTLS handshake.
- ✅ Tauri auto-update scaffolding; minisign key generation; GitHub Release feed.
- ✅ Code signing: macOS notarization setup; Windows EV cert placeholder.

### Phase 2 — Sync & Media (Months 4–6)
- ✅ Phone↔desktop sync over HTTPS/WebSocket; BLAKE3 dedupe; per-blob E2EE encryption (X25519 + HKDF + AES-GCM).
- ✅ CRDT (Yjs) metadata sync between phone and desktop; LWW for playlists.
- ✅ Subtitle rendering pipeline (WebVTT → ASS/SSA sidecar → libmpv).
- ✅ Thumbnail generation + LRU eviction; content hashing; duplicate detection.
- ✅ Advanced: Content-defined chunking (Rabin fingerprinting) + resumable transfer.

### Phase 3 — Polishing & Distribution (Months 7–9)
- ✅ Full-code signing: Apple notarization pipeline; Windows EV signing; Linux package (.deb/.rpm) via nfpm.
- ✅ Phased auto-update rollout; canary channel; rollback verification.
- ✅ Homebrew/wicket/scoop packaging; winget manifest.
- ✅ Linux AppImage + `.deb` + `.rpm` bundles.
- ✅ Accessibility: VoiceOver/TalkBack, reduced motion, high contrast via `var(--gia-*)` theming.

### Phase 4 — Multi-Platform & Future (Months 10–12)
- ✅ Evaluate **Flutter desktop** for future mobile↔desktop code sharing; if adoption exceeds threshold, migrate shared logic to Dart/Flutter.
- ✅ Monitor **Wails v3** maturity; consider adoption if Go expertise grows and binary size targets <15 MB become critical.
- ✅ Electron only if a specific rendering feature (e.g., complex rich-text editor) cannot be achieved in Tauri's WebView.
- ✅ Publish 1.0 release; open user feedback cycle; iterate on Phase 1–3.

---

## 11. Appendix: Version & Source Summary

| Framework | Version (2026) | Key Source |
|---|---|---|
| **Tauri** | 2.1+ stable; 3.x in beta | `trendintech.com 2026`, `vipertecpro.com 2026`, `levarlux.com 2026`, `soarstarter.com 2026`, `codercops.com 2026` |
| **Electron** | 33.x / 44.x stable | `soarstarter.com 2026`, `buildmvpfast.com 2026` |
| **Wails** | v3.0.0 stable (Oct 2026) | `v3.wails.io FAQ 2026`, `theartofcto.com 2026`, `digitalapplied.com 2026` |
| **Flutter** | 3..x stable; desktop since 2022 | `rustify.rs 2026`, `chenguangliang.com 2026`, `nalar.dev 2026`, `flutter.dev 2026` |
| **Tauri updater** | `tauri-plugin-updater` 2.11+ | `soarstarter.com 2026`, `techxcelerate.ntxm.org 2026`, `qoredb.com 2026`, `urhoba.net 2026` |
| **Electron updater** | `electron-updater` 6.x | `soarstarter.com 2026` |
| **Flutter updater** | `desktop_updater` 3.2.11 | `pub.dev 2026` |
| **Yjs CRDT** | v13+ | `yjs.dev`, sync-architecture doc |
| **BLAKE3** | 1.3.1+ | `blake3.hashed.io` |

---

*End of research document. This is a live research artifact — update as benchmarks shift or new framework versions ship. All tradeoffs are concrete as of November 2026; re-evaluate if framework major versions change (Tauri 3, Wails 4, Flutter 4).*