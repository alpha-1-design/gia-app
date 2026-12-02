# oG — Implementation Plan (v0 draft)

Supersedes the "GIA Library" working title in `docs/research/00-brief.md` and `docs/design/README.md`. The product is **oG** — a standalone local-first personal library app. GIA (this repo's app) is a different product; oG is not a module of it.

Inputs: `docs/research/00..08`, `docs/design/README.md` + prototype, and direct product decisions from the owner (auth, vault, deep discovery, audience, code rules).

---

## 1. Product snapshot

**oG** — one private home for notes, files, music, movies, photos and documents. Phone first, desktop second, LAN sync, no cloud, no telemetry, on-device AI.

Audiences (all three must feel served):
- **Nerdy power user** — command palette, keyboard shortcuts, advanced filters/sort, metadata & codec inspector, rules editor, hashes, storage stats, export/import, sync logs.
- **Introvert** — vault, calm focus mode, journal/notes, offline-everything, no social pressure, gentle empty states, private by default.
- **Visual/beauty-driven** — artwork-led grids, poster wall, faces/people, themes + accent colors, OLED dark, spring motion, ambient player.

Non-negotiables (from 00-brief, unchanged): local-first, private by default, fast (<100 ms interactions, <50 ms search @ 100k), any-format honesty, no data loss, accessible.

## 2. Locked decisions

| Decision | Choice |
|---|---|
| Name | **oG** (legacy docs say "GIA Library" — treat as oG) |
| Location | Standalone project at `/workspaces/og-app` (own git repo, own package.json). Not inside gia-app. |
| Stack | React 19 + TypeScript strict + Vite + Tailwind v4. No framework router (shell + module union, same family pattern as gia). |
| Platforms | Android via Capacitor first; Tauri 2 desktop later; one shared React codebase via `src/platform/` adapters. |
| Storage (phone/web) | IndexedDB (items + inverted index) + OPFS for content-addressed blobs (BLAKE3 hex keys). |
| Storage (desktop, later) | SQLite (FTS5 + sqlite-vec) via Tauri Rust side. Same item model. |
| AI | On-device only (CLIP / Whisper tiny / OCR), opt-in, no data leaves device unless user explicitly opts into enrichment. |
| Telemetry | None. Ever. |
| Code rules | One line beats ten. Clean, efficient, readable, human-readable, scalable. No dead code (tsconfig `noUnusedLocals`/`noUnusedParameters`), small modules, strict types, no comments unless asked. |

## 3. Architecture

```
og/
  src/
    main.tsx, App.tsx                # shell, module union, auth gate
    config/appConfig.ts              # reads config.json
    config/appModules.tsx            # Home, Notes, Files, Music, Movies, Search, Vault, Settings
    store/                           # zustand
      useOgStore.ts                  # shell/session/module/nav
      useLibraryStore.ts             # items, queries, selection
      useAuthStore.ts                # lock state, session keys (memory only)
      useVaultStore.ts               # vault unlock + vault items
      useMediaStore.ts               # player queue/progress
      useSyncStore.ts                # pairing + sync status
    platform/                        # interface + web | capacitor | tauri impls
      filesystem.ts  database.ts  crypto.ts  biometrics.ts  indexer.ts
    services/
      libraryIndex.ts                # unified index + search
      discoveryEngine.ts             # hidden files, orphans, type buckets
      dedupeService.ts               # exact + perceptual + audio fingerprint hooks
      rulesEngine.ts                 # user/smart organization rules
      thumbnails.ts  mediaMetadata.ts
      auth/ vault/ sync/ ai/         # phase-scoped
    modules/                         # one dir per surface
    components/library/              # shared UI kit
    styles/tokens.css, globals.css
```

Shared UI imports platform/services by interface only. Services are pure TS where possible so they run under Vitest.

## 4. Item model (unified index)

```ts
interface OgItem {
  id: string;                    // uuid
  kind: 'note'|'audio'|'video'|'document'|'image';
  title: string;
  mime: string;
  size: number;
  blobKey: string | null;        // BLAKE3 hex into blob store; notes → null
  sourcePath?: string;           // file origin (SAF uri / path / MediaStore id)
  sourceDevice: string;
  createdAt: number; modifiedAt: number;   // local timezone honored, never UTC-guessed
  tags: string[]; collections: string[];
  flags: { pinned: boolean; hidden: boolean; vault: boolean; duplicateOf?: string };
  progress?: { pos: number; updatedAt: number };   // media resume
  metadata: Record<string, unknown>;              // duration, codec, resolution, artist, album, poster, pages…
}
```

Index: inverted token index + tag/collection/kind indexes in IndexedDB (later FTS5 + sqlite-vec on desktop). Notes are items with a rich body — that is what makes one search reach everything.

## 5. Auth & vault

- **App lock**: password (WebCrypto PBKDF2 for web, native biometric plugin path on Android) and phone biometrics (fingerprint/face). Login **and logout**; logout wipes in-memory keys and returns to the lock screen; auto-lock after configurable idle.
- **Vault**: separate passphrase-derived key (Argon2id-class KDF where available), items encrypted at rest (AES-GCM via WebCrypto/native keystore), excluded from the normal index while locked; auto re-lock; optional decoy vault.
- Lock screen is part of the first impression: calm, on-brand, fast.

## 6. Discovery & organization engine (nerd core)

- **Hidden files**: dotfile / `.nomedia`-aware scans with honest "this location isn't fully accessible" messaging; surfaced in a Hidden view, never auto-deleted.
- **Duplicates**: exact BLAKE3 match first, then perceptual (dHash/pHash) and audio-fingerprint hooks; review-before-delete with undo; "possible duplicate" grouping, not silent removal.
- **Smart organization**: rules that route screenshots → Screenshots collection/folder, receipts/invoices → Finance, downloads cleanup, orphaned files, by-type buckets. User-editable rules; suggestions require one tap to apply.
- **Surfaces**: Duplicates view, Hidden view, Needs-attention inbox, storage insights.

## 7. Persona feature matrix ( MVP scope markers )

| Area | Nerdy | Introvert | Visual |
|---|---|---|---|
| Navigation | Command palette, shortcuts, filters/sort | Calm defaults, few taps | Artwork-led grids, gestures |
| Notes | Markdown, tags, pinning, quick capture | Focus mode, serif writing | Beautiful typography, themes |
| Files | Metadata/codec inspector, hashes, rules editor | Vault, private-by-default | Type-based icon/color language |
| Music/Movies | Track/codec info, lyrics, subtitle picker, resume | Queue without social | Poster wall, OLED dark player |
| Search | Instant, grouped, keyboard-first | No tracking | Rich result cards with art |
| Sync | Status/logs, LAN metrics | Set-and-forget | Quiet indicator |
| Privacy | Export/import, local keys | Vault, biometric lock | Trust copy in empty states |

## 8. Design system (summary — full brief pending Wave R research)

Tokens (`docs/design/tokens.css` is the seed; rename app-prefixed vars to `--og-*` at port time):
- Type: DM Sans UI, serif note bodies, mono for sizes/timecodes. Scale 10/12/14/18/24/32.
- Spacing: 4 px base grid (4/8/12/16/24/32). Radii 4/6/9/12.
- Color: work mode light `#e9e9f0` bg, violet `#a855f7` accent; play mode OLED `#07070b` with cyan (music) / amber (movies) accents.
- Motion: 140 ms micro, 300 ms standard, 320 ms sheets, springs for drag; full reduced-motion override.
- Accessibility: ≥44 px touch targets, AA contrast, focus-visible rings, landmarks/live regions.

## 9. Milestones

| When | Ship |
|---|---|
| M0 (now) | This plan, Wave R design research, scaffold `/workspaces/og-app`, tokens + item model + auth-gate skeleton |
| M1 (~2 wk) | Phone proof: MediaStore+SAF indexing, unified as-you-type search, notes CRUD, password/biometric lock+logout, grid/list |
| M2 (~6 wk) | Files deep discovery: hidden/duplicates/organize rules, vault, media preview + audio/video playback basics |
| M3 (~3 mo) | Desktop Tauri shell + SQLite FTS5/vec + mpv; LAN sync (mDNS+QR, CRDT metadata, BLAKE3 blobs) |
| M4 (~6 mo) | On-device AI (CLIP, OCR, Whisper tiny, faces opt-in), smart collections, lyrics/subtitles |
| M5 (~12 mo) | 1.0: signing/notarization, packaging, accessibility audit, phased rollout |

Every milestone ships a usable product; nothing waits on a later phase.

## 10. Build waves (subagents; 10 concurrent max per wave)

- **Wave R (running)** — 6 research agents → `docs/design/research-*.md` feeding the design system.
- **Wave F** — lead-only foundation: scaffold, tokens, `OgItem` types, platform interfaces, auth store. Frozen contracts before UI waves.
- **Wave U** — parallel UI surfaces: shared kit → Home / Notes / Files / Music / Movies / Search / Vault / Settings.
- **Wave S** — parallel services: libraryIndex / discoveryEngine / dedupeService / rulesEngine / thumbnails+metadata / sync / AI.
- **Wave Q** — integration, e2e smoke checks, perf-budget audit, visual polish pass.

Agent rules: read this plan + relevant research first; consume frozen contracts only; no new deps without approval; small files; tests for non-trivial logic; one line beats ten.

## 11. Open decisions (recommendations marked)

1. Remote repo — create locally now; GitHub remote when the owner says go. *(recommend)*
2. Password KDF — pure-JS PBKDF2 now; native scrypt/Argon2 plugin if Android ships in M1. *(recommend native for Android)*
3. Desktop shell — Tauri added at M3 scaffold, not day one. *(recommend)*
4. AI model hosting — internal CDN over TLS, opt-in download per feature. *(recommend)*
