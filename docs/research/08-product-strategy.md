# Product Strategy — GIA Library

*Strategy, wedges, feature matrix, risks, metrics, roadmap. November 2026.*

---

## 1. Market Landscape & Gaps

The personal library space is domain-locked: Apple Photos/Google Photos index photos only; Apple Music/Spotify handle music; Notion/Obsidian manage notes; Plex/Jellyfin stream video. None unify notes + files + music + movies + photos under one index. Users are frustrated by forced UI redesigns (Apple Photos iOS 18), sync unreliability (Obsidian Sync, Syncthing), and subscription models that feel nickel-and-dimed (Spotify's 3 price hikes in 2 years, Plex remote access paywall).

**People are paying for in 2025-2026:** Notion Personal ($8/mo or $80 lifetime), Obsidian Sync ($8/mo or $80 lifetime), Plex Pass ($6.99/mo / $69.99/yr / $749 lifetime), Infuse Pro ($1.99/mo / $16.99/yr / $99.99 lifetime). Users pay despite reliability or format complaints because the core workflow is valuable.

**The opportunity:** A local-first personal library that indexes everything (notes, files, music, movies, photos, documents), runs AI discovery on-device, and syncs between phone and desktop without a central cloud. The wedge is **"your files, finally findable"** — not a cloud replacement, but a tool that makes local content discoverable.

**Sources:** Competitive teardown (01-competitive-ux.md), sync architecture (02-sync-architecture.md), Android storage (03-android-storage-media.md), desktop stack (04-desktop-stack.md).

---

## 2. Positioning & Wedge

**Positioning statement:** *GIA Library — your files, finally findable. A local-first personal library for notes, files, music, movies, photos and documents. AI discovery runs on-device. Sync between phone and desktop over LAN, no central server, no telemetry.*

**The sharp wedge:** A unified index across all formats from day one. No competitor indexes notes + files + music + movies + photos from a single index. PhotoPrism indexes photos; Immich indexes photos; Notion indexes notes; DEVONthink indexes documents. GIA combines all.

This wedge is defensible because it requires solving three hard technical problems simultaneously: (a) unified indexing across formats, (b) on-device AI, (c) local-first sync with conflict resolution. Incumbents are domain-locked — extending them across domains would require a rewrite. The local-first constraint is a differentiator only if it works; if sync is unreliable, users abandon it (Obsidian Sync, Syncthing patterns).

**Alternative wedge rejected:** "Personal cloud replacement." Why rejected: (a) Play Store policy risks with MANAGE_EXTERNAL_STORAGE, (b) sync burden too high for v1, (c) users already have cloud solutions (iCloud, Google One), (d) the AI discovery value prop is diluted by "another cloud repo." The wedge is *discovery*, not *storage*.

**Sources:** Competitive teardown (01-competitive-ux.md), sync architecture (02-sync-architecture.md), Android/desktop research (03, 04).

---

## 3. Feature Matrix

| Feature | MVP (Phone + Desktop) | v1 | Premium / Later |
|---|---|---|---|
| **Unified index** | ✅ Core index, search across all types | ✅ FTS5 + vector search fusion | 🔶 Advanced semantic filters |
| **On-device AI** | ✅ CLIP embeddings; basic OCR | ✅ Whisper transcription; face grouping (opt-in) | 🔶 Multi-modal LLM descriptions |
| **Smart collections** | ✅ People grouping; folder-based | ✅ Place clustering; auto-albums | 🔶 Deep learning album suggestions |
| **Search** | ✅ One index, as-you-type | ✅ Hybrid keyword+semantic; recent-first | 🔶 Conversational search |
| **Sync** | ✅ mDNS + QR; CRDT ops; blob transfer | ✅ Per-blob E2EE; conflict UX | 🔶 Remote fallback (WebDAV/S3) |
| **Media playback** | ✅ HTML5 video; image preview | ✅ mpv/libmpv; WebVTT subtitles | 🔶 Audio passthrough; HDR |
| **Duplicate detection** | ✅ BLAKE3 hash dedupe | ✅ Content-defined chunking (Rabin) | 🔶 Near-duplicate visual search |
| **OCR / text extraction** | ✅ Basic on-device OCR | ✅ Full text extraction; search inside docs | 🔶 LLM summarization of long docs |
| **Smart albums** | ✅ Basic folder auto-organization | ✅ People/place/date auto-albums | 🔶 AI-generated themed albums |
| **Format honesty** | ✅ Core principle | ✅ Thumbnail generation; playback fallback | 🔶 Automated transcoding queue |
| **Accessibility** | ✅ System respect | ✅ Full VoiceOver/TalkBack | 🔶 AI image descriptions |
| **Vault / private notes** | ✅ Biometric lock on phone | ✅ Passphrase-encrypted vault | 🔶 Shamir secret sharing |

**Explicit cuts (demos, not products):** Face recognition ships with "review before accepting" UI (Immich complaint: face search doesn't work on shared photos). Full-length audio transcription is a v2 feature with cloud opt-in. Handwriting recognition is not in MVP. In-app video transcoding is a resource drain; moves to background queue v1.

**Sources:** Competitive gaps (01-competitive-ux.md), technical constraints (03, 04), sync architecture (02).

---

## 4. Differentiation

| Differentiator | GIA Approach | Incumbent |
|---|---|---|
| **Sync without cloud** | LAN-first mDNS + QR; CRDT metadata; per-blob E2EE optional; remote fallback is user-owned WebDAV/S3 only. | Apple/Google: iCloud/Google Drive mandated. Plex/Infuse: remote access paywall. Obsidian: cloud sync or manual export. Syncthing: unreliable Android performance. |
| **On-device AI** | CLIP (~6.9 MB); Whisper tiny; face detection on-device. No data leaves unless user opts into cloud enrichment. | Apple Photos: ecosystem AI, data may upload. Google Photos: central AI tracking. Notion/Obsidian: no on-device AI. |
| **Deep discovery** | Hidden files, duplicates, orphaned downloads, OCR, semantic search across all formats from one index. | Domain-specific: photos only (Immich/Prism), notes only (Notion/Obsidian), files only (TagSpaces). |
| **Media enrichment** | Lyrics discovery (opt-in), subtitle search/translation, format honesty. | Music: Spotify local file support is clunky. Video: Plex/Jellyfin server required for rich metadata. |
| **Format honesty** | Index anything. Preview what you can, explain what you can't. No forced UI. | Apple Music: plays protected files with bugs. Google Photos: editing UI regressions. Plex: 30-second fast-forward hardcoded. |

**The sync moat:** Pair once over LAN; changes appear on the other device in under 2 seconds. No competitor achieves this. Obsidian Sync takes minutes; Syncthing gets stuck at 99%; PhotoPrism reindexes; Immich has upload bugs. The combination of mDNS discovery, CRDT metadata sync, and content-addressed blob transfer with BLAKE3 dedupe is the technical foundation.

**Sources:** Differentiation points from 01-competitive-ux.md, 02-sync-architecture.md, 03, 04.

---

## 5. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Play Store — MANAGE_EXTERNAL_STORAGE** | High | High | Only declare if core functionality cannot achieve via MediaStore + SAF. Remove permission (`tools:node="remove"`) if app can function without it. Play Console declaration with video evidence only if absolutely necessary. |
| **iOS background limitations** (later) | Medium | Medium | Defer iOS until after Android+Desktop launch. iOS will be document-picker + photo-library only; no background indexing. |
| **Codec licensing / format support** | Medium | High | Honest format handling: preview what we can, explain what we can't. Use ExoPlayer on Android, mpv/libmpv on desktop, ffmpeg sidecar as fallback. No in-app transcoding in MVP. |
| **AI accuracy / false positives** | High | Medium | ForceJSON for AI features; user-controlled temperature (0.25–0.45); all AI opt-in; clear "this is AI-generated" labeling. Model output tolerated but not trusted implicitly. |
| **Sync support burden** | Medium | High | LAN-only sync for MVP. Remote fallback deferred. CRDT reduces conflict UX. If sync is unreliable, users abandon the app (Obsidian Sync pattern). |
| **Scope explosion** | High | High | Brutal prioritization: MVP = unified index + search + basic sync + media preview. Anything not in MVP is v1 or later. Quarterly strategy reviews. |
| **Trust / security** | Medium | High | E2EE optional but documented. Per-blob encryption if enabled. No telemetry. Export/import everything. Biometric lock on phone. Privacy policy: "Nothing leaves the device unless you explicitly opt in." |
| **Android fragmentation** | High | Medium | Target API 24+ (Android 7.0+) minimum. Use MediaStore as primary pipeline; SAF for user-selected paths. Test on 3+ device families (Snapdragon, Google Tensor, MediaTek). |
| **Desktop native bridge gaps** | Medium | Medium | Tauri 2 + Rust abstraction layer (`src/platform/`). WebView differences mitigated via `var(--gia-*)` theming vars and platform-specific CSS overrides. |
| **No telemetry commitment** | Low | Medium | Internal team only. If any telemetry is considered, it must be opt-in, anonymized, and removable via export. CONTRIBUTING.md explicitly forbids it. |

**Sources:** Play Store policy (03-android-storage-media.md); competitive UX patterns (01-competitive-ux.md); sync architecture constraints (02-sync-architecture.md); desktop stack realities (04-desktop-stack.md).

---

## 6. Business Model — Local-First Compatible

The model must align with local-first principles: no mandatory cloud, no telemetry, user-owned data.

| Model | Compatibility | Rationale |
|---|---|---|
| **One-time purchase (mobile + desktop)** | ✅ Fully compatible | Users pay once; no recurring pressure. Aligns with Obsidian's $80 lifetime, DEVONthink's $50–$150 perpetual. "Buy once, use forever on your devices." |
| **Optional hosted relay** | ✅ Compatible (opt-in) | Paid relay service for remote access without self-hosting. Base app works fully offline. Revenue: $2–$5/mo per device or $20/yr per user. |
| **Marketplace for third-party models** | ✅ Compatible (opt-in) | Users import their own on-device models (Whisper, CLIP). App takes no cut; marketplace is a connector, not a gate. |
| **Support / consulting** | ✅ Compatible | Email/Forum support; enterprise deployment consulting (e.g., sync across 50+ devices). |
| **No telemetry** | ✅ Core principle | CONTRIBUTING.md forbids it. Any future analytics would be opt-in, anonymized, and removable. |

**Why no telemetry matters:** The local-first value proposition is privacy. Telemetry erodes trust immediately. Without it, we rely on direct user feedback, which is slower but builds deeper loyalty. The market rewards privacy: apps that respect user data (Obsidian local mode, Signal) retain users better.

**Pricing hypothesis:**
- Mobile app: Free (funded by desktop purchase). Rationale: The phone is the daily capture device; making it free lowers the barrier to adoption.
- Desktop: $29 one-time (introductory) → $49 after launch. Below Obsidian's $80 lifetime, above TagSpaces Pro's $14.
- Optional relay: $20/yr per user (or $5/mo). Rationale: Costs of maintaining relay infrastructure; user-owned storage is the primary path.

**Sources:** Pricing patterns from 01-competitive-ux.md; local-first business model principles from CONTRIBUTING.md; Obsidian/DEVONthink pricing as comparables.

---

## 7. Success Metrics & Validation Plan (10 Users)

**Core metrics (opt-in feedback surveys; no telemetry):**

| Metric | Target (10-user beta) | Rationale |
|---|---|---|
| **Time to first search result** | < 3 seconds from cold start with 500 items | Validates "library opens instantly" non-negotiable. |
| **Search responds while typing** | < 50 ms latency per keystroke under 5k items | Validates 50 ms under 100k items target from non-negotiables. |
| **Pairing time (phone ↔ desktop)** | < 30 seconds from open app to synced state | Validates "under 30 seconds" pairing non-negotiable. |
| **Changes appear on other device** | < 2 seconds on LAN | Validates "changes appear in under 2 seconds" sync non-negotiable. |
| **Format playability** | ≥ 80% of user's media files preview/play without error | Validates format honesty; below 80% means more codec work needed. |
| **AI feature opt-in / satisfaction** | ≥ 60% of users try on-device AI; NPS ≥ 7 for AI features | Validates AI is a value-add, not a turnoff. |
| **No data loss** | 0 reported loss events across 10 users / 30 days | Validates "no data loss" non-negotiable (content-addressed blobs, crash-safe writes). |
| **Export/import** | 100% of test library exports and re-imports without missing items | Validates "export everything" non-negotiable. |

**Validation plan (4-week sprint):**

| Week | Activity | Success Threshold |
|---|---|---|
| **W1** | Onboard 10 users (5 Android, 5 desktop). App with unified index, search, basic sync (LAN only, unencrypted). | All 10 can import their library; search works on day one. |
| **W2** | Use app daily; track time-to-search, pairing, format playability. Collect qualitative feedback (5 questions). | Identify top 3 friction points; fix critical bugs. |
| **W3** | Enable sync between phone+desktop for each user pair. Track pairing time, sync conflicts, "changes appear" latency. | ≥ 7/10 pairs pair in < 30s; ≥ 7/10 see changes in < 5s on LAN. |
| **W4** | Final survey: NPS, feature satisfaction, "would pay" price point. Export/import validation. | NPS ≥ 60; ≥ 6/10 would pay $29+ for desktop; export/import 100% successful. |

**Go/no-go criteria:**
- ✅ Go: All core metrics met; ≥ 7/10 users would pay; no data loss; export/import 100%.
- ❌ No-go: Pairing > 60s for > 3 users; search > 5s with < 2k items; format playability < 50%; any data loss event.

**Sources:** Non-negotiables from 00-brief.md; latency targets from 01-competitive-ux.md; sync timing from 02-sync-architecture.md; validation pattern from standard pre-launch beta practice.

---

## 8. Build Sequence — What Ships When

**Key insight: phone-first proof, then desktop hub, then sync, then AI enrichment.** Each stage ships a usable product, not a platform.

### 2 Weeks — "Phone Proof"
- **Goal:** Unified index on Android + basic search.
- **What ships:** Capacitor app with SAF + MediaStore hybrid indexing; unified item model (notes + files + media + docs in one index); as-you-type search across all item types; basic media preview (image thumbnails, PDF preview, audio waveform); on-device CLIP embeddings for photo semantic search (bundled model).
- **Not shipping:** Sync, AI chat, media playback, v1 features.
- **Validation:** Can a user import 500 mixed items and search across them all?

### 6 Weeks — "Desktop Hub"
- **Goal:** Same React UI on Tauri desktop + local indexing pipeline.
- **What ships (in addition to phone proof):** Tauri 2 desktop app (Windows/macOS/Linux) with same React codebase; SQLite + FTS5 + vector search (sqlite-vec); mpv/libmpv embedding for playback; ffmpeg sidecar fallback; filesystem watcher + change detection (notify + walkdir); auto-update scaffolding (Tauri minisign); code signing setup (macOS notarization, Windows EV cert placeholder).
- **Not shipping:** Phone↔desktop sync, on-device Whisper, smart collections, E2EE.
- **Validation:** Can a user launch the desktop app, see the same library, search, and play media files?

### 3 Months — "Sync & Media"
- **Goal:** Phone ↔ desktop sync over LAN; media pipeline complete.
- **What ships (in addition to desktop hub):** mDNS + QR pairing; CRDT metadata sync (Yjs) between phone and desktop; per-blob HTTP transfer with BLAKE3 content-addressed keys; media playback pipeline (HTML5 video → mpv/libmpv fallback; subtitle rendering WebVTT → ASS/SSA sidecar); thumbnail generation + LRU eviction (128×128 PNG; BLAKE3 key.thumb); duplicate detection via content-defined chunking (Rabin fingerprinting); per-blob E2EE (X25519 + HKDF + AES-GCM) — optional, user-opt-in; remote fallback: WebDAV/S3 support; Tailscale SOCKS5 as transparent WAN link.
- **Not shipping:** Advanced AI (Whisper full-length), smart albums, conversational search, marketplace.
- **Validation:** Can a user pair phone+desktop, make changes on one, see them on the other within 2 seconds? Can they play back most of their media library?

### 6 Months — "AI Enrichment & Premium"
- **Goal:** AI features + premium tier foundation.
- **What ships (in addition to sync & media):** Whisper tiny transcription (on-device, opt-in; ~10 min segments); full-text OCR for PDFs/images (basic, user-reviewable); smart collections: people grouping (opt-in with review UI), place clustering, date auto-albums; conversational search prototype ("show me photos from Japan"); custom rule engine for smart collections (user-defined); vault / private notes with passphrase encryption (Argon2id); premium tier: optional relay server, advanced analytics (opt-in), priority support.
- **Not shipping:** Cross-provider failover, LLM-based format conversion, multi-tenant cloud features.
- **Validation:** Do users find AI features valuable enough to opt-in? Is the premium tier pricing acceptable?

### 12 Months — "1.0 Release"
- **Goal:** Stable, polished, distributed.
- **What ships:** All above + full code-signing pipeline; phased auto-update rollout; Homebrew/winget/scoop packaging; accessibility (VoiceOver/TalkBack, reduced motion, high contrast); full documentation; 1.0 release.

**The sequence is cumulative — each stage builds on the previous, but each ships a usable product. A user could start at any stage and have a functional app.**

**Sources:** Roadmap phases from 04-desktop-stack.md §10; sync phases from 02-sync-architecture.md §9; Android pipeline from 03-android-storage-media.md; desktop stack from 04-desktop-stack.md.

---

## 9. Competitive Moat & Naming/Brand

**Competitive moat (defensible over 2–3 years):**

1. **Unified index across all formats** — No competitor can simply "add" this without a rebuild. This is the strongest moat.
2. **On-device AI pipeline** — Bundled models (CLIP, Whisper tiny) with privacy-first UX (ForceJSON, user-controlled temperature, opt-in only). "Import your own model" workflow is an extension moat.
3. **Sync that feels like magic** — mDNS + QR pairing + CRDT metadata + content-addressed blob transfer with BLAKE3 dedupe + per-blob E2EE. If pairing < 30s and changes < 2s, competitors cannot easily replicate without rebuilding sync from scratch.
4. **Format honesty as policy** — "Index anything, preview what you can, explain what you can't" becomes a brand promise. Captures users burnt by other apps.
5. **Local-first trust model** — No telemetry, E2EE optional, export/import everything, biometric/vault controls. In an era of increasing privacy concern, this builds a loyal user base that evangelizes the app.

**Naming & brand:**
- **GIA** (current working title): Short, pronounceable, no inherent meaning. The brief says "Rename later if the product graduates from the GIA shell."
- **Alternative names:** Locali (hard to spell/pronounce), Vault (too generic, conflicts with password managers), Prism (taken by PhotoPrism), Mirri (no semantic meaning), Echo (taken by Amazon).
- **Brand direction:** Calm, quiet, premium. Visual language: `var(--gia-*)` theming vars, Lucide icons, spring motion, whitespace-rich layouts. Conveys "your files, finally findable" — not "your cloud replacement" (corporate/institutional).

**Moat sustainability:** Strongest in years 1–3 while we establish the unified index and sync UX. After that, competitors could copy the approach, but user trust and library investment (years of indexed content) create switching costs. The brand + export/import freedom mitigates lock-in risk.

**Sources:** Brand considerations from AGENTS.md conventions; moat analysis from competitive strategy patterns in 01-competitive-ux.md; naming draft inspired by working title and brand conventions.

---

## References

1. Competitive UX teardown 2024-2026 — `docs/research/01-competitive-ux.md` (15 competitors, 10 anti-patterns, 20+ URLs cited).
2. Sync architecture 2026 — `docs/research/02-sync-architecture.md` (mDNS/QR pairing, CRDT/Yjs, BLAKE3, E2EE, remote fallback).
3. Android storage & media 2026 — `docs/research/03-android-storage-media.md` (SAF/MediaStore/MANAGE_EXTERNAL_STORAGE hierarchy, ExoPlayer, FileObserver, Play policy).
4. Desktop stack 2026 — `docs/research/04-desktop-stack.md` (Tauri 2 recommendation, mpv/libmpv, SQLite/FTS5, platform abstraction).
5. Product brief (v0) — `docs/research/00-brief.md` (non-negotiables, vision, one-line, platform reality).
6. GIA App Agent Guide — `AGENTS.md` (architecture, conventions, CI, local-first rule, no telemetry).
7. Competitive pricing 2025-2026 — Obsidian $80 lifetime, Plex Pass $6.99/mo, Infuse $1.99/mo, Notion $8/mo personal.
8. Business model constraints — `AGENTS.md` CONTRIBUTING.md: "Local-first rule: no new deps/flows that require a central cloud backend, no telemetry."
9. Benchmark sources — Tauri 2 size/memory from `trendintech.com 2026`, `vipertecpro.com 2026`, `levarlux.com 2026`, `soarstarter.com 2026`, `codercops.com 2026`; Electron from `soarstarter.com 2026`, `buildmvpfast.com 2026`; Flutter from `rustify.rs 2026`, `chenguangliang.com 2026`, `nalar.dev 2026`, `flutter.dev 2026`.

---
*Strategy wedges, feature matrix, risks, metrics, roadmap, and business model for a local-first personal library app. Brutally realistic about scope, latency, and user adoption patterns.*