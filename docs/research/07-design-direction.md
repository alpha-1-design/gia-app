# Design Direction — GIA Library (2026)

*Premium local-first library app for notes, files, music, movies, and photos.*

---

## 1. Principles — "Clean, Premium, Smooth" in 2026

| Principle | Concrete meaning |
|---|---|
| **Clean** | Minimal borders (1–2 px, low opacity). Hierarchy via typography and shadow, not lines. Informative empty states. |
| **Premium** | DM Sans UI typeface, rich light/dark palettes, deliberate accent (violet #a855f7), consistent 4/6/9/12 px radii, real shadows with Y-offset. |
| **Smooth** | 300 ms base transition, 140 ms button hover, 500 ms page transitions. Easing: `cubic-bezier(.22, .61, .36, 1)`. Reduced-motion: 1 ms override. Springs: `spring(.3, .35, 0, .5)`. Motion explains movement, never decorative. |

*Sources: Apple HI 2024, Material 3 Motion, Linear 6.0, Raycast.*

---

## 2. Visual Tokens

### 2.1 Type Scale

| Scale | Size | Line-Ht | Usage |
|---|---|---|---|
| `--type-xs` | 10 px | 13 px | Captions, meta |
| `--type-sm` | 12 px | 15 px | Chip text, labels |
| `--type-base` | 14 px | 20 px | Body text, lists |
| `--type-lg` | 18 px | 24 px | Section headers, card titles |
| `--type-h4` | 24 px | 32 px | Page headers |
| `--type-h2` | 32 px | 40 px | Section heads |
| `--type-mono` | 12 px | 16 px | Timestamps, durations |
| `--type-serif` | 16 px | 1.74× | Note editor body |

*Why DM Sans? Geometric, legible at small sizes, variable font. Paired with Iowan Old Style for "writing feels like writing."*

### 2.2 Spacing Scale

| Scale | Size | Usage |
|---|---|---|
| `--space-2` | 4 px | Micro-gutters, icon padding |
| `--space-4` | 8 px | Default touch target margin |
| `--space-6` | 12 px | Card padding, list gap |
| `--space-8` | 16 px | Section margin, grid gap |
| `--space-12` | 24 px | Page padding, rail gap |
| `--space-16` | 32 px | Drum gap between columns |
| `--space-20` | 40 px | Section spacer |
| `--space-24` | 48 px | Empty state center margin |
| `--space-32` | 64 px | Major section divider |

*Vertical rhythm: 4 px base.*

### 2.3 Corner Radius

| Scale | Size | Usage |
|---|---|---|
| `--r-xs` | 2 px | Pill, chip corner |
| `--r-sm` | 4 px | Button corner, small card |
| `--r-md` | 6 px | Default card, list item |
| `--r-lg` | 9 px | Card, inspector |
| `--r-xl` | 12 px | Hero, album poster, dock art |
| `--r-full` | 999 px | Avatars, pill buttons |

### 2.4 Color Roles

**Work mode (light, calm):**
- `--bg: #e9e9f0`, `--surface: #f6f6fa`, `--text: #1b1b2a`, `--muted: #616179`, `--accent: #a855f7`, `--shadow: 0 18px 50px -24px rgba(20,20,45,.35)`

**Play mode (dark, immersive):**
- `--bg: #07070b`, `--surface: #0d0d13`, `--text: #f2f2f7`, `--muted: #8b8b99`, `--accent: #a855f7` (work) / `#22d3ee` (music) / `#f59e0b` (movies), `--shadow: 0 24px 70px -30px rgba(0,0,0,.9)`

---

## 3. Mobile-First Patterns

### 3.1 Navigation

- **Bottom navigation** (5 tabs: Home, Notes, Files, Music, Movies). Thumb-reachable, standard on iOS/Android.
- **Large-title headers:** `clamp(24px, 3.2vw, 32px)` with tracking `-0.035em`.
- **Search entry:** `Ctrl/Cmd+K` focus → fullscreen overlay, results grouped by kind.

### 3.2 Gestures

| Gesture | Action |
|---|---|
| Swipe left on list | Reveal actions (pin, delete, share) |
| Long-press | Enter selection mode after 500 ms, visual ripple |
| Pull-to-refresh | Skeleton loader during fetch |
| Drag reorder | Outline placeholder + `var(--fast)` transition |
| Swipe-to-dismiss | 20% width triggers spring dismissal |

### 3.3 Sheets & Modals

- **Bottom sheet** (mobile): `max-height: 74%`, `translateY(110%) → 0`, `--slow` (320ms) ease.
- **Side sheet** (desktop inspector): slide in from right, `--fast` ease.
- **Fullscreen modal** (player, search): fade+in with scrim.

### 3.4 Empty States

- Illustrative CSS-gradient art + title + subtitle + single primary CTA.
- Example: "No albums yet. Add some music to get started." with `+` floating CTA.

### 3.5 Loading & Skeleton

- Skeleton: pulsing opacity at 1.3 s period, `var(--fast)` timing.
- Placeholder grid: 2–3 shimmer rows.
- Skeleton shape matches the component it represents.

---

## 4. Desktop Patterns

### 4.1 Three-Pane Layout

- **Rail** (232 px): navigation, tags, storage meter.
- **Content** (1fr): main list/grid, responsive to resize.
- **Inspector** (310 px, sticky right): details on select, drag target. Collapses below 1024 px.

### 4.2 Command Palette

- **Invoke:** `Ctrl/Cmd + P`. Fuzzy search across all sections.
- **Results:** Item kind + title, jump-to with `Enter`.

### 4.3 Keyboard Shortcuts

- `Cmd/Ctrl + K` — focus search
- `Cmd/Ctrl + N` — new note
- `Space` — play/pause
- `Escape` — close modals
- `Cmd/Ctrl + Shift + P` — command palette
- `F2` — rename inline
- `Cmd/Ctrl + A` — select all

### 4.4 Multi-Select

- `Ctrl/Cmd + click` to toggle. Toolbar reveals actions (delete, share, move).
- Selected items get `--selected` overlay with checkmark.

### 4.5 Context Menus

- Right-click or `Shift+F10`. Items: Open, Play, Add to collection, Share, Delete, Get info.
- Keyboard: `Cmd/Ctrl + I` for "Get info."

### 4.6 Inspector

- Sticky right, 310 px wide. Artwork header, metadata grid, action bar.
- Drag & drop from inspector to content area or OS target.
- Collapse to mini header on double-click.

### 4.7 Window Management

- **Density modes:** `Cmd/Cmd + [` / `]` toggle compact/comfortable spacing.
- **Snapshot/restore:** Last section + scroll position in IndexedDB.

---

## 5. Motion System

| Duration | Easing | Usage |
|---|---|---|
| `--fast` | `140ms var(--ease)` | Button hover, icon toggle |
| `--standard` | `300ms var(--ease)` | Surface transitions, tab switches |
| `--slow` | `320ms var(--ease)` | Drawer slide, sheet entry, page transition |
| `--spring` | `spring(.3, .35, 0, .5)` | Drag reorder, programmatic spring |

- **Reduced motion:** All transitions → `0.001 ms`; skip shared-element animations.
- **Page transitions:** Current page fades/slides out `--slow`; new page in `--slow`.
- **Micro-interactions:** Button hover scale 102%, toggle thumb slide 36px, icon rotate on toggle, progress bar width animate, toast slide-up 2.4 s.
- **Sound/haptics:** System haptics on iOS/macOS; `HapticFeedback.selectionClick()` on button press, `lightImpact()` on destructive. Optional UI sounds (tap, toggle, success, error) with global toggle. Respect device silent switch.

---

## 6. Accessibility

| Concern | Specification |
|---|---|
| **Contrast** | 4.5:1 AA minimum for normal text, 3:1 for large. Work mode meets this; play mode needs testing. |
| **Focus ring** | `2px solid var(--accent)` with `outline-offset: 2px`. `focus-visible` only, not `:focus`. |
| **Touch targets** | Minimum 44×44 dp (iOS) / 48×48 dp (Android). Upgrade all from current 30×30. |
| **Screen readers** | Accessible names on all interactive elements. Live regions `aria-live="polite"` for toast. Landmarks: `role="navigation"` on rail, `role="main"` on content. |
| **Reduced motion** | Disable auto-animating skeletons; single pulse allowed. Instant state changes as fallback. |
| **Localization/RTL** | Mirror flex direction, number formatting with `Intl.NumberFormat`. |
| **Focus order** | Logical: navigation → search → content → interactive → dock. `Tab` cycles forward, `Shift+Tab` reverse. |
| **Keyboard navigation** | `Enter` activates, `Space` toggles play, `Escape` dismisses. Focus returns after modal close. |

---

## 7. Design Tokens & Component Inventory

### 7.1 Token Summary

| Category | Values |
|---|---|
| **Font** | `--font-ui: "DM Sans"`, `--font-serif: "Iowan Old Style"`, `--font-mono: "JetBrains Mono"` |
| **Type scale** | XS 10/13 · SM 12/15 · BASE 14/20 · LG 18/24 · H4 24/32 · H2 32/40 |
| **Spacing** | 2→4→6→8→12→16→20→24→32 px |
| **Radius** | XS 2 · SM 4 · MD 6 · LG 9 · XL 12 · Full 999 |
| **Easing** | `--ease: cubic-bezier(.22, .61, .36, 1)` |
| **Accent** | `#a855f7` default, `#22d3ee` music, `#f59e0b` movies |

### 7.2 Component Inventory

| Component | Mobile | Desktop | States |
|---|---|---|---|
| **App shell** | Bottom nav + content | Rail + content + inspector | Light/dark, reduced motion |
| **Bottom navigation** | 5 icons + badge | Hidden (rail) | Active/inactive |
| **Top bar** | Search + avatar | Search + breadcrumbs + avatar | Collapsed/expanded |
| **Card** | Padding 16 px, radius `var(--r-lg)` | Padding 20 px, radius `var(--r-lg)` | Default/hover/selected |
| **List item** | Height 56 px, tap 48×48 | Height 40 px, padding 12×8 | Default/hover/selected |
| **Grid item** | Aspect-ratio constrained | Same | Hover/selected |
| **Empty state** | Centered, illustrative, CTA | Compact, inline | With/without CTA |
| **Loader/skeleton** | Pulsing shape matching component | Same, smaller | Paused on reduced motion |
| **Search overlay** | Fullscreen, grouped | Panel 400×500 px with focus trap | Open/closed |
| **Bottom sheet** | `max-height: 74%`, slide up | Drawer right 310 px | Open/closed |
| **Modal/fullscreen** | `inset: 0`, fade | Same | Open/closed |
| **Progress bar** | Horizontal under dock | Same | Playing/paused/finished |
| **Toast/snackbar** | Top, auto 2.4 s | Bottom-right, manual | Success/error/info |
| **Context menu** | Bottom popover | Right-click anchored | Open/closed |
| **Command palette** | Modal overlay | Modal with keyboard nav | Open/closed |
| **Avatar** | 44×44 px, radius full | Same | Online/away/status |
| **Chip/filter** | Height 28 px, radius `var(--r-full)` | Same | Active/inactive |
| **Toggle switch** | Height 32 px, thumb slides | Same | On/off |

---

## 8. Current Prototype Critique

| Issue | Severity | Recommendation |
|---|---|---|
| Touch targets too small (avatar 30×30, icon-btn 30×30) | High | Upgrade to minimum 44×44 px |
| Play-mode contrast: `#8b8b99` on `#0d0d13` ≈ 4.3:1 (fails AA) | High | Darken text or lighten surface |
| No empty/loading states | High | Design empties for each section; add skeletons |
| Motion rudimentary: only `var(--ease)` fades | Add springs, shared-element transitions |
| No command palette | Medium | Implement `Ctrl/Cmd+P` across all sections |
| No density modes | Medium | `Cmd/Cmd + [` / `]` toggle spacing |
| Inspector fixed, no drag handle | Medium | Add drag region, keyboard focus |
| No offline indicator | Medium | Connectivity badge in header |
| Work/play mode switch coarse | Low | Allow per-section mode adaptation |
| Hardcoded `art-1` through `art-12` gradient classes | Low | Replace with generative art component |

### What to Keep

- DM Sans + Iowan Old Style pairing
- Work/play color dichotomy (light/violet vs dark/artwork-led)
- CSS-only gradients for art (offline, zero runtime)
- Rail + content + inspector desktop layout
- Bottom navigation on mobile
- Dock + now-playing persist player state
- Search overlay with grouping

### What to Remove

- `stage`/`preview-phone` demo frame
- Hardcoded `art-1` through `art-12` classes
- `stage-bar` segment buttons
- Double-nesting of `.view` + `.section` animation
- `inset: 0` scrim without `backdrop-filter`

### Redesign Priorities (P1 → P3)

| Priority | Area |
|---|---|
| **P1** | Touch target accessibility (44×44 min) |
| **P1** | Empty & loading states (illustrative + skeletons) |
| **P1** | Motion system (springs, transition tokens, reduced motion) |
| **P1** | Desktop three-pane layout polish + keyboard shortcuts |
| **P2** | Command palette (`Cmd/P`) across all sections |
| **P2** | Per-section theming & mode adaptation |
| **P2** | Drag & drop reordering with spring feedback |
| **P2** | Offline/sync indicators in header |
| **P3** | Density modes (`Cmd + [/]`) |
| **P3** | Avatar personalization (initials + custom upload) |
| **P3** | Sound/haptics system with global toggle |
| **P3** | Localization/RTL foundation (mirror flex, number formatting) |
| **P4** | Shared-element transitions (album cover → detail) |
| **P4** | Advanced gestures (pull-to-refresh, swipe-actions) |

---

## 9. Sources & Inspiration

| Source | Adopted Detail |
|---|---|
| **Linear 6.0** | Minimal rail, generous spacing, `cubic-bezier(.22, .61, .36, 1)`, purple accent, empty state with CTA |
| **Raycast** | Command palette (`Cmd+P`), fuzzy search, keyboard-first, spring-loaded drawer |
| **Things 3** | iOS bottom navigation, card elevation, album-grid with aspect-ratio, play/pause micro-interaction |
| **Bear** | Note editing, serif body text, tag chips, smooth section transitions |
| **Craft** | Dark/light mode, media-first layout, generous whitespace, focus-visible outlines |
| **Spotify** | Now-playing dock, progress bar semantics, album grid hover outline, bottom navigation |
| **Plex/Infuse** | Poster wall grid, resume progress, genre tags, movie detail sheet |
| **Immich** | Photo grid, face/tag UI, offline indicator, shared-element thumbnail → detail |
| **Apple Photos** | Large-title headers, sheet modals, memory transitions, reduced-motion respect |
| **Notion** | Inline editing, toggle blocks, command palette, page transition fade |
| **Material 3** | Elevation scale, color roles, motion durations |
| **Fluent Design** | Three-pane layout, command palette, keyboard shortcuts, density modes |

---

*End of document.*