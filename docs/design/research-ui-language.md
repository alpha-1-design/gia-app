# oG — UI / Visual-Language Brief

*Actionable design brief for the oG personal library (notes, files, music, movies, photos, documents). Local-first, phone-first via Capacitor/Android, desktop later via Tauri. Audience: nerdy power users, introverts, visual/beauty-driven users.*

*Status: design research, not production code. Supersedes/extends `docs/research/07-design-direction.md` with 2025–2026 sources and concrete specs.*

---

## 0. The one-line thesis

**A quiet, type-led shell that recedes; content and artwork that glow.**

oG should feel like a private, well-made object — a Leica, a Nicehouse, a Things 3 — not a dashboard. The UI chrome (rail, bottom nav, toolbars) is deliberately dimmer and quieter than the content. Color is used sparingly: one accent per section, artwork does the decorating. Motion is physical and interruptible. Nothing competes for attention it hasn't earned. (Linear's March 2026 refresh is the clearest public statement of this principle: dim the sidebar, reduce icon usage, make borders "felt not seen.")

Three words, made concrete:

| Word | Concrete meaning in oG |
|---|---|
| **Clean** | Hierarchy from type, spacing, and surface lightness — not borders. 1–2 px hairlines at ≤10% opacity. Nav chrome dimmer than content. No decorative noise. |
| **Premium** | DM Sans with optical sizing, a real type scale, restrained radii, elevation via tonal steps, one high-chroma accent per section, artwork-led media surfaces. |
| **Smooth** | Spring-based motion (M3 Expressive physics), 150–500 ms, interruptible gestures, matched-geometry artwork transitions, full reduced-motion support. |

---

## 1. Reference map — named apps and what to steal

Use this as the standing "taste board." Every item names the app and the specific behavior worth copying.

| App | Steal this | Where it lands in oG |
|---|---|---|
| **Linear** | Dim navigation relative to content; compact rounded tabs; fewer icons; borders that are felt, not seen; density that stays scannable | Desktop rail, top bar, list rows, settings |
| **Raycast** | 640 px command palette over a blurred desktop; keyboard-first; kbd hints on every row; glass used surgically | ⌘K palette, search overlay |
| **Things 3** | The animation/typography benchmark: calm, physical, never decorative; card elevation | Global motion, note cards, empty states |
| **Bear** | Writing feels like writing: serif body, inline tag chips, quiet editor chrome; ⌘⌥←/→ line moves; one icon family with one stroke language | Notes editor, tag system |
| **Craft** | Media-first layout, generous whitespace, documents that look designed | Notes/files mixed views, detail panes |
| **Spotify / Apple Music** | Persistent mini-player dock; artwork-dominated now-playing; queue sheet; draggable progress; lyrics; matched-geometry artwork transition | Dock, player, music/movies |
| **Plex / Infuse** | Poster wall (2:3), resume progress bars, genre chips, detail sheet | Movies |
| **Immich** | Photo grid with natural aspect ratios, thumbnail→detail shared-element transition, offline indicator | Photos, connectivity badge |
| **Apple Photos** | Large-title headers, sheet modals, memory-style transitions, reduced-motion respect | Page headers, sheets |
| **Notion** | Inline editing, toggle blocks, palette as navigation, quick capture | Notes, palette |
| **Material 3 Expressive (2025)** | Spring motion tokens, spatial vs effects springs, expressive vs standard schemes, 35-shape library, pressed-state shape morph | Motion system |
| **Apple Liquid Glass (iOS 26)** | Controls float above content; scroll-edge legibility; glass is a functional cue, never decoration; no glass-on-glass | Now-playing overlay, palette, sheets, tab bar |
| **Obsidian / Bear themes** | Near-black surfaces, off-white text, accent that survives dark mode | Theme tokens |

Explicit anti-references (do **not** imitate): generic SaaS card grids with identical hover lifts (`translateY(-4px) scale(1.02)` + gray shadow on every tile), neon glassmorphism everywhere, dashboard chrome that outshines content, bottom nav with 6+ tabs or icon-only labels.

---

## 2. Design principles (2026)

1. **Content is the interface.** Media surfaces are artwork-first; work surfaces are type-first. UI chrome recedes (Linear).
2. **Type-led hierarchy.** Fewer icons, bigger/clearer type. Type survives dark mode without a redesign and localizes better (2026 mobile trend research).
3. **Depth is quiet.** Soft shadows in light mode; tonal surface steps (not shadows) in dark mode. Blur only where it earns legibility.
4. **Motion explains, never decorates.** If an animation can't be justified in one sentence, cut it. Every transition answers "where did this come from, where does it go?" (Dots Mobile rule of thumb; Material motion).
5. **One accent, one voice.** A single high-chroma accent per section; everything else neutral. Accent is for actions and active states, not fills.
6. **Thumb-first.** Primary actions and primary nav live in the bottom third. Bottom sheets are the default container for secondary content (2026 consensus).
7. **State completeness.** Every data-bearing view ships as a four-state machine: loading, empty, error, populated. Skeletons match final layout.
8. **Accessible by default.** Contrast, 44/48 dp targets, dynamic type, and reduced motion shape the layout from the first wireframe — not a QA pass.
9. **Local-first is a feature, visibly.** "On this device," storage meter, offline badge. Privacy is part of the premium feel.

---

## 3. Layout system

### 3.1 Shell anatomy

One shell, five surfaces. The shell never changes; the surface inside changes density, palette, and art.

```
Mobile (<600 dp)                     Desktop (≥840 dp)
┌─────────────────────────┐          ┌──────┬──────────────┬──────────┐
│ status bar (safe area)  │          │      │ top bar      │          │
│ top bar: search + avatar│          │ rail ├──────────────┤          │
├─────────────────────────┤          │      │              │          │
│                         │          │ 232  │   content    │ inspector│
│       content           │          │  px  │   (1fr)      │  310 px  │
│                         │          │      │              │          │
├─────────────────────────┤          │      │              │          │
│ dock (when playing)     │          │      ├──────────────┤          │
├─────────────────────────┤          │      │ dock (opt.)  │          │
│ bottom nav (5 tabs)     │          └──────┴──────────────┴──────────┘
└─────────────────────────┘
```

- **Mobile:** bottom nav is the primary navigation. Top bar is compact (search + avatar + offline dot). Content is one pane; detail is a pushed screen or a bottom sheet.
- **Desktop:** left rail (navigation + tags + storage) → top bar (breadcrumbs + global search + avatar) → content → right inspector (310 px, sticky, collapses below 1024 px). Dock is optional bottom-anchored.
- **Tablet / foldable:** rail appears at ≥600 dp; inspector appears at ≥1024 dp; two-pane list-detail at ≥840 dp. Use Material window size classes as the vocabulary (§3.3).

### 3.2 Breakpoints (window size classes)

Use these semantic breakpoints, not device names. They can change at runtime (rotation, fold, split-screen) — never cache.

| Class | Width | oG layout |
|---|---|---|
| Compact | < 600 dp | Bottom nav, single pane, sheets for detail |
| Medium | 600–840 dp | Bottom nav or rail (rail preferred if height allows), single pane, inspector becomes a sheet |
| Expanded | 840–1200 dp | Rail + content + optional inspector; list-detail two-pane |
| Large | 1200–1600 dp | Rail + content + inspector; three-pane for Files/Notes |
| Extra-large | ≥ 1600 dp | Cap the content column (`max-width` ~1200–1400 px) and center; chrome stays full-bleed |

**Rule:** cap the *page*, not the app. `html`, `body`, shell, rail, and bars are `width: 100%`; only `main` gets `max-width`. On narrow screens the rail disappears and the same destinations are reachable from a menu — never hide primary navigation on wide layouts.

### 3.3 Panes & navigation behavior

- **List ↔ detail:** compact = push detail; expanded = side-by-side with shared selection state. Selection survives the breakpoint change.
- **Inspector:** right pane on desktop; bottom sheet on mobile; closes on `Esc`; focus returns to the triggering row.
- **Deep focus modes** (player, editor, fullscreen viewer): hide the bottom nav/rail entirely. Hide intentionally, restore on exit.
- **Scroll:** each pane scrolls independently; sticky headers with scroll-edge blur/hairline.

### 3.4 Safe areas (Capacitor/Android)

- `index.html` already has `viewport-fit=cover` — keep it.
- Read safe-area insets with a fallback chain, applied once at the shell, not per component:
  ```css
  padding-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
  ```
- Capacitor 8+ injects `--safe-area-inset-*` (default `insetsHandling: 'css'`); Android WebView < 140 reports `env()` as 0. Always use the fallback chain.
- Insets change at runtime (rotation, fold, split-screen, keyboard). Use CSS; never cache at startup.
- Bottom nav height = 56–64 px content + safe-area inset. The home indicator/gesture bar must never overlap labels.

---

## 4. Navigation

### 4.1 Mobile bottom navigation

**Five tabs, always.** oG has exactly five top-level destinations, which is the upper bound of the 3–5 rule (Material, UX Patterns Guide, 2026 mobile research). Do not add a sixth.

| Spec | Value |
|---|---|
| Tabs | Home, Notes, Files, Music, Movies (order = frequency; Home left, Movies right) |
| Height | 56–64 px content + `safe-area-inset-bottom` |
| Icon | 24 px, one family (Lucide), active state = accent color **and** weight/fill, not color alone |
| Label | 11–13 px, always visible (icon-only nav is hostile to new users) |
| Touch target | Full-width fifths × full bar height; ≥44×44 pt (iOS) / ≥48×48 dp (Android) |
| Active state | Accent icon + label, optional soft accent pill behind the icon; inactive = muted |
| Badges | Right-aligned counts, capped at "99+" |
| Behavior | Persistent on primary views; hide only in intentional focus modes (player, editor, viewer) |
| Center action | No crowded center menu. If a create action is centered, it must be singular (e.g. "+ New") and open one obvious thing. |

**Do not:** use more than 5 tabs; use icon-only tabs; hide the bar on ordinary vertical scroll; fight the OS edge-swipe-back; bind unique actions to gestures with no visible fallback; put destructive actions in the thumb zone (destructive = top/hard-to-reach, intentional friction).

### 4.2 Desktop rail

| Spec | Value |
|---|---|
| Width | 232 px expanded; 56–72 px collapsed icon rail (Material rail: 72 dp default, 56 dp compact) |
| Contents | Brand → primary destinations (Home, Notes, Files, Music, Movies) → scrollable tags/collections → pinned Settings/Help at bottom → storage meter + avatar |
| Active item | Filled accent-soft pill + accent icon, not just a text color change |
| Section labels | Small-caps 10–11 px muted, required past ~10 items |
| Ordering rule | Sidebar holds *nouns* (places to go); the top bar holds *verbs* (actions to take) |
| Visual weight | Dimmer than content (Linear refresh). Surface `var(--surface)`, text `var(--muted)` for inactive, `var(--text)` for active |

Rail ↔ content transitions: rail is always visible at ≥840 dp; at 600–840 dp it can collapse to icons; below 600 dp it becomes a drawer/bottom sheet.

### 4.3 Top bar

- Mobile: menu button (opens nav drawer), brand/module chip, offline dot, avatar. Height ~48–56 px + safe-area top.
- Desktop: breadcrumbs (Library / Section) left; global search trigger with `⌘K` kbd; right: offline/provider status, avatar.
- The top bar is for verbs: search, new, sort, view toggle, upload.

### 4.4 Command palette (`⌘K` / `Ctrl+K`)

Already exists in the repo (`src/components/CommandPalette.tsx`) — hold it to this spec:

| Spec | Value |
|---|---|
| Width | 640 px (fixed; Raycast/Linear convention), 90% on mobile |
| Input | 54 px, 22 px type, autofocus, borderless, large placeholder |
| Result rows | 44 px, icon + label + kbd hint right-aligned |
| Groups | Section headers: Actions, Notes, Files, Albums, Movies, Settings |
| Matching | Fuzzy (substring + acronym, e.g. "tdm" → Toggle Dark Mode), matched characters highlighted |
| Empty query | Recents + frequent actions first |
| Keyboard | ↑/↓ move, Enter commit, Esc dismiss, focus trapped, `aria-activedescendant`, focus returns to trigger |
| Async | Results stream in with a small inline affordance, never a blocking spinner |
| No results | "No matches for 'xyz'" + "Clear search / Browse all" — never a blank surface |

### 4.5 Gestures

| Gesture | Action | Requirement |
|---|---|---|
| Swipe left on row | Reveal actions (pin, delete, share) | Visible affordance + accessible button alternative |
| Long-press (500 ms) | Selection mode | Ripple + haptic |
| Pull-to-refresh | Reload | Skeleton, not spinner |
| Drag reorder | Move item | Outline placeholder, spring settle |
| Swipe to dismiss | Sheet/player | 20% width threshold |
| Horizontal swipe in player | Previous/next track | Also visible prev/next buttons |
| Swipe down on player | Dismiss | Also a close button |

Every unique gesture needs a visible, non-gesture fallback. Keep ~20 px clear of screen edges for custom horizontal gestures; never fight OS back-swipe.

---

## 5. Density

Three densities, user-selectable, persisted per device. Default: **comfortable**.

| Token | Compact | Comfortable (default) | Spacious |
|---|---|---|---|
| List row height | 40 px | 56 px | 64 px |
| Grid gap | 8 px | 12 px | 16 px |
| Card padding | 12 px | 16 px (mobile) / 20 px (desktop) | 24 px |
| Section gap | 16 px | 24 px | 32 px |
| Icon-to-label gap | 6 px | 8 px | 12 px |
| Page horizontal padding | 12 px | 20 px | 32 px |

- Density toggle: `Cmd/Ctrl + [` / `]` cycles compact ↔ comfortable ↔ spacious (Fluent/Linear convention). Show current density in Settings.
- Media grids are density-sensitive but artwork-first: compact shows more tiles, spacious shows larger tiles with metadata beneath.
- Type does not shrink below the floor when density changes — only spacing and row height change. (Type-led interfaces: density is spacing, not font size.)

---

## 6. Typography

**Keep DM Sans.** It is already the repo's UI face, it has a genuine variable optical-size axis (9–40), weight 100–1000, and reads well at 13–16 px. It is a correct 2026 choice for "clean geometric with a friendly feel." Do not swap to Inter unless oG pivots to a data-dense dashboard personality; DM Sans's optical sizing is the premium detail that most similarly-priced apps skip.

| Role | Font | Size / line-height | Notes |
|---|---|---|---|
| Display / hero | DM Sans variable, opsz 40, wght 600–700 | `clamp(28px, 4vw, 44px)` / 1.1 | Large-title page headers, tracking −0.035em |
| H2 section | DM Sans, wght 600 | 24 / 32 | Section heads, tracking −0.03em |
| H3 card title | DM Sans, wght 500–600 | 18 / 24 | Cards, album titles |
| Body | DM Sans, wght 400 | 14–16 / 20–24 | Lists, metadata |
| Label / chip | DM Sans, wght 500 | 11–12 / 16 | Uppercase optional, tracking +0.02em |
| Meta / timestamp | JetBrains Mono | 11–12 / 16 | Sizes, durations, counts, storage |
| Note body | Serif stack (Iowan Old Style → Palatino → Georgia) | 17–19 / 1.7 | Writing feels like writing; Bear/Craft pattern |
| Code / filenames | JetBrains Mono | 12–13 / 1.6 | File browser, technical meta |

Rules:
- Optical size on for display; weight 600 max for headings; never use 300-weight light text on dark for body (halation).
- `letter-spacing: -0.015em` base (already in repo), tighter on large display, positive on small caps labels.
- Tabular numbers (`font-variant-numeric: tabular-nums`) for all counts, sizes, durations, progress.
- Dynamic type: honor system font-scale settings; clamp sizes so nothing wraps or clips at 200%.
- Line length for notes: 60–75 characters; note body max-width ~680 px centered.

---

## 7. Color, dark mode, and OLED

### 7.1 Semantic tokens (role-based, never raw hex in components)

Map oG onto the repo's existing `--gia-*` roles. Light and dark are two value sets of the same roles — never invert by hand.

| Role | Light | Dark (default) | OLED ("pure black") |
|---|---|---|---|
| `--bg` | `#e8e8ef` | `#0a0a0f` (near-black) | `#000000` |
| `--surface` | `#f5f5f9` | `#101016` | `#050507` |
| `--surface-2` | `#e0e0e8` | `#17171f` | `#0b0b0e` |
| `--surface-3` | `#d4d4dd` | `#1f1f29` | `#121218` |
| `--text` | `#1b1b2a` | `#f0f0f5` | `#e8eaef` |
| `--muted` | `#5a5a70` | `#9a9aad` | `#9a9aad` |
| `--border` | `rgba(0,0,0,.10)` | `rgba(255,255,255,.09)` | `rgba(255,255,255,.08)` |
| `--accent` | `#a855f7` | `#a855f7` | `#a855f7` |

**Important — the repo's dark theme currently uses `#000000` as `--gia-bg`.** That is the OLED value, not the recommended default. Ship dark mode as near-black (`#0a0a0f` family) and offer true black as a separate explicit "OLED / battery saver" theme. Rationale: pure black eliminates the elevation range, causes OLED black smearing on fast scroll, and produces halation for users with astigmatism. The exception is media surfaces (fullscreen viewer, now-playing) where true black is correct and saves power.

### 7.2 Elevation

- **Light mode:** depth from soft, Y-offset shadows (`0 18px 50px -24px rgba(20,20,45,.35)`), plus hairline borders.
- **Dark mode:** shadows are invisible. Depth comes from *surface lightness*: higher surfaces are lighter. Step surfaces by ~4–8% lightness (`surface → surface-2 → surface-3`). Use a 1 px border on floating cards so layers survive without shadow.
- **True black:** every surface gets a hairline border; shadows do nothing.

### 7.3 Accent system

One accent per section, from the existing `--mod-*` RGB tokens:

| Section | Accent | Rationale |
|---|---|---|
| Home / global | Violet `#a855f7` | Brand |
| Notes | Pink `#ec4899` or violet | Writing, warmth |
| Files | Blue `#3b82f6` | Utility, trust |
| Music | Cyan `#22d3ee` | Play mode, energy |
| Movies | Amber `#f59e0b` | Cinema, warmth |
| Photos | Teal/green `#14b8a6` | Natural, gallery |

Rules: accent appears on active nav, primary buttons, focus rings, selection, progress, and playback. Accent is never used as a large fill except the primary CTA. Dark mode keeps the same hue but may lighten/darken for contrast; test against the lightest surface.

### 7.4 Contrast

- Text: ≥ 4.5:1 (WCAG AA). Large text (≥18 pt / 14 pt bold): ≥ 3:1.
- UI components and focus rings: ≥ 3:1.
- **Test muted/secondary text against `--surface-3` (the lightest tier), not the page background.** Opacity-based muted text silently fails on elevated surfaces.
- Dark text on dark accent and white text on light accent must both pass; pick `--accent-ink` per theme accordingly.
- Never rely on color alone: pair state with icon, label, or text.

### 7.5 Media surfaces

- Music/Movies are dark-first, artwork-led. Light mode is allowed but the artwork carries the color; surfaces stay neutral.
- Fullscreen viewer and now-playing: true black background, chrome auto-hides, artwork is the only color.
- Scrims over artwork: tint from the artwork's dominant color or use a fixed `rgba(0,0,0,.55–.75)`; never pure black at 100%.
- Images with white backgrounds (scans, documents) get a subtle border/mat in dark mode so they don't glow.

### 7.6 Glass / translucency (Liquid Glass, disciplined)

Use glass **surgically**, not as a system. Apple's own guidance: glass is a functional layer for controls/navigation, never in the content layer; no glass-on-glass; legibility wins; limit to the most important elements.

Allowed in oG:
- Command palette / search overlay: `blur(20–24px) saturate(160–180%)`, alpha 10–20%, 1 px light border.
- Now-playing dock and mini-player: utility glass over content.
- Bottom sheet / modal scrim: blur + dim.
- Sticky bars over scrolling content: scroll-edge blur.

Not allowed: glass cards in lists, glass grid tiles, glass everywhere, animated blur radius, stacked glass.

Performance rules: 2–3 blurred surfaces per viewport max; blur 8–20 px (12 px is the production sweet spot); never animate `backdrop-filter`; prefer `opacity`/`transform` for entrance; respect `prefers-reduced-transparency` by swapping to a solid surface. On mid-range Android, a single 12 px glass card over a scrolling page can drop 60 fps → 40 fps — test on a real device.

---

## 8. Motion system

Adopt **M3 Expressive physics** (2025) as the motion language: springs for spatial movement, effects curves for color/opacity, two schemes (expressive for hero/delight, standard for utility). The old duration+easing model remains as a fallback, which is exactly how oG's CSS is structured today.

### 8.1 Motion tokens (web curves that mimic Material springs)

| Token | Curve | Duration | Use |
|---|---|---|---|
| `--motion-fast-effects` | `cubic-bezier(0.31, 0.94, 0.34, 1.00)` | 150 ms | Color/opacity on small parts: hover, toggle, icon state |
| `--motion-default-effects` | `cubic-bezier(0.34, 0.80, 0.34, 1.00)` | 200 ms | Component fades, chip select |
| `--motion-slow-effects` | `cubic-bezier(0.34, 0.88, 0.34, 1.00)` | 300 ms | Large fades, scrim |
| `--motion-fast-spatial` | `cubic-bezier(0.42, 1.67, 0.21, 0.90)` | 350 ms | Small components moving/resizing, press feedback |
| `--motion-default-spatial` | `cubic-bezier(0.38, 1.21, 0.22, 1.00)` | 500 ms | Sheets, drawers, position changes, page transitions |
| `--motion-slow-spatial` | `cubic-bezier(0.39, 1.29, 0.35, 0.98)` | 650 ms | Full-screen transitions, hero moments |

Legacy duration table (Atlassian/Material) for reference: interactions 50–150 ms, small components 150–200 ms, medium (modal/sheet) 250–300 ms, exits ~2/3 of enter, screen transitions 300–350 ms, large/expressive 400–600 ms. Under 100 ms reads as instant; over 500 ms for common actions reads as sluggish.

### 8.2 Rules

- **Enter: ease-out. Exit: ease-in. Move: ease-in-out.** Never `linear` for UI (only spinners/progress).
- **Spatial vs effects:** position/size/radius → spatial spring (may overshoot); color/opacity → effects curve (never overshoots).
- **Springs are interruptible.** Use them for anything gesture-driven (drag, swipe, sheet) so retargeting mid-flight is seamless. `motion/react` (already in repo) supports spring transitions.
- **Gesture motion tracks the finger 1:1**; release settles with a spring.
- **Page transitions:** current view fades/slides out (200–300 ms), new view in (300–500 ms). Not both directions simultaneously.
- **Shared-element transitions:** album art / poster / note card → detail. Artwork cross-fades with subtle scale (0.98 → 1.0) over ~400 ms (Apple Music pattern).
- **Micro-interactions:** press scale 0.97 + ripple; toggle thumb slide 150 ms; play/pause icon morph; progress bar width animate; checkmark draw-in on save; toast slide-up, auto-dismiss 4–6 s, pause on hover.
- **Haptics:** `selectionClick` on taps, `lightImpact` on destructive, success pulse on save. Respect silent switch/Accessibility settings. Optional UI sounds with a global toggle, off by default.
- **Reduced motion:** `prefers-reduced-motion` → all transitions 0.001 ms, no springs, no shared-element travel, skeletons static. Honor `prefers-reduced-transparency` too. The repo already uses `useReducedMotion` from `motion/react` — use it everywhere, not just AppNavigation.

---

## 9. Empty, loading, and error states

Every async view is a **four-state machine**: loading → (empty | error | populated). Loading and empty are mutually exclusive; never show a skeleton for a genuinely empty result (dark pattern).

### 9.1 Skeletons

- Match the final layout exactly: same row height, same grid cells, same avatar/title/body placeholders. Mismatched skeletons cause layout shift.
- Show only after **200 ms** of waiting; a one-frame skeleton flash is visual noise.
- Upper bound **5 s**, then escalate to a progress message or timeout with retry.
- One signal only: subtle pulse (1.3–1.6 s period) or a single shimmer. Never a spinner on top of a skeleton.
- Render shell (nav, header, rail) immediately; skeleton only the region that is loading.
- `aria-hidden="true"` on skeleton shapes + an `aria-live="polite"` region announcing "Loading…" / "Loaded."
- Reduced motion: static skeleton, no pulse.

### 9.2 Empty states

Four types, different jobs:

| Type | Job | Copy shape |
|---|---|---|
| **First-use / blank slate** | Orient + activate | Headline (what this space is) + one sentence (what it looks like populated) + primary CTA |
| **No-results** | Restore control | "Did I understand you?" (restate query/filters) + why + "Clear filters / Try another search" |
| **User-cleared / success** | Confirm, invite back | "All clear. Nice." + optional "Add your first…" |
| **Error** | Explain + recover | Specific cause, one-click retry, support/error ID if relevant |

Design: illustrative art for first-use (rarely seen, worth the effort); a small icon + tight copy for frequent no-results states. Always one primary action. Never "No data."

Concrete oG copy seeds:
- Notes empty: "No notes yet. Capture the first thought." → **New note**
- Notes no-results: "Nothing matches 'xyz'. Try a different term or clear search." → **Clear search**
- Music empty: "No albums yet. Add music to this device to start your library." → **Import music**
- Movies empty: "Your shelf is empty. Add a movie to begin." → **Add movie**
- Files empty: "Nothing here yet. Drop files or import from storage." → **Import files**
- Player idle: "Nothing playing. Pick an album or a movie." (no CTA, or **Browse**)

### 9.3 Errors and offline

- **Offline:** header dot (grey = offline, amber = no provider, green = connected) + a banner only when a sync/refresh action fails. Local-first means the app keeps working offline — say so.
- **Storage full:** the existing storage handler notification is a good pattern; surface it inline in Settings with a meter and a "free up space" action.
- **Load error:** inline retry button, preserve filters, keep the shell. Never a blank screen.
- **Partial data:** show what succeeded; skeleton/fail only the failed region.

---

## 10. Iconography

**Keep Lucide** (already `lucide-react` in the repo, already the GIA convention). One family, one stroke language. Do not mix Phosphor/Tabler/Material in the product.

| Rule | Spec |
|---|---|
| Grid | 24 px; render at 12, 14, 16, 20, 24, 28, 32, 40, 48 only (no 17 px / 23 px) |
| Stroke | 2 px default (Lucide native); 1.5 px for dense list-row/rail icons if needed — pick one and hold it |
| Active state | Accent color + weight/fill. Lucide has no filled variants: fake fill with a `fill="currentColor"` override on selected icons, or a soft accent-soft background pill. |
| Nav icons | 24 px; paired with a text label |
| Entity icons | Note = pencil/note, file = folder/doc, album = disc/music, movie = film/clapper, photo = image, playlist = list-music |
| Empty states | One large (40–56 px) duotone-ish icon or small CSS/SVG illustration; muted, not alarming |
| Badges/status | 8–10 px dot or count chip, never an icon alone |
| Accessibility | `aria-hidden="true"` on decorative icons; accessible names on every icon-only button; `title` + visible tooltip where the icon is the only label |

If oG later needs true filled/duotone states at scale (e.g. a large icon-driven Home), migrate the whole product to Phosphor in one pass — never mix.

---

## 11. Card & grid systems

### 11.1 Cards

| Property | Light | Dark |
|---|---|---|
| Background | `--surface` (white-ish) | `--surface` |
| Border | 1 px `--border` | 1 px `--border` |
| Radius | 9–12 px (boxy-premium; repo scale 4/6/9/12) | same |
| Shadow | `0 18px 50px -24px rgba(20,20,45,.35)` | none (use surface step + border) |
| Padding | 16 px mobile / 20 px desktop | same |
| Hover | +2 px translateY *only on pointer devices*, border → `--border-2`, shadow deepens | border brightens |
| Selected | 1 px accent border + accent-soft fill + checkmark | same |
| Pressed | scale 0.98, 120 ms | same |

Hover is not a primary interaction on touch — never hide essential actions behind hover on mobile.

### 11.2 Media grids

| Kind | Aspect ratio | Columns (compact → XL) | Metadata |
|---|---|---|---|
| Albums | 1:1 | 2 → 3 → 4 → 5 → 6 | Title + artist below tile |
| Movies / posters | 2:3 | 3 → 4 → 5 → 6 → 8 | Title below; resume bar overlaid bottom |
| Photos | natural (masonry) | 2 → 3 → 4 → 6 → 8 | None in grid; date clusters as sticky headers |
| Files | 1:1 thumbnail or list | 3 → 4 → 6 → 8 | Name + size; list view: 40 px rows |
| Notes | card, variable height | 1 → 2 → 3 | Title, snippet, tags, updated time |

- Grids are fluid: `repeat(auto-fill, minmax(<min>px, 1fr))` with a per-kind min (albums 140 px, posters 120 px, photos 100 px, notes 240 px).
- Gaps follow density (§5). One gap and one radius system per grid — no mixed radii.
- **Bento** is for the Home surface only: a closed, fixed set of tiles (continue listening, pinned notes, recent files, storage) with 2–3 distinct footprints, one shared gap, one radius, flat bottom edge. Do not make an infinite scrolling "bento" — that is a feed.
- **Masonry** is for photos only (natural aspect ratios, no crop).
- Artwork missing → generative gradient placeholder (CSS-only, offline) or a neutral surface with a large entity icon. No broken-image icons.

### 11.3 List rows

- Mobile: 56 px (comfortable) / 40 px (compact); avatar 40 px; title 15 px medium; subtitle 12 px muted; trailing meta mono 11 px.
- Desktop: 40–48 px; 13–14 px; hover surface-2; selected accent-soft + left accent bar or check.
- Swipe actions: 80 px action width, icon + label, destructive in red.

---

## 12. Accessibility

Target **WCAG 2.2 AA** (the mobile guidance explicitly maps 2.5.8 target size and focus criteria to native/hybrid apps).

| Concern | Spec |
|---|---|
| Text contrast | ≥ 4.5:1 normal, ≥ 3:1 large; test against the lightest surface tier |
| Target size | ≥ 44×44 pt (iOS) / 48×48 dp (Android); WCAG 2.2 AA floor is 24 px with spacing exception — exceed it |
| Spacing | ≥ 8 px between adjacent targets; nav items are full-width fifths |
| Focus | `focus-visible` only; 2 px accent ring, `outline-offset: 2 px`; ≥ 3:1 contrast; never removed |
| Focus order | Nav → search → content → actions → dock; logical and consistent |
| Focus not obscured | Modals/sheets must scroll the focused element into view (WCAG 2.4.11/2.4.13) |
| Screen readers | Landmarks (`banner`, `navigation`, `main`, `complementary`, `contentinfo`); accessible names on all icon buttons; `aria-live="polite"` for toasts/loading; `aria-current="page"` on active nav |
| State | Selection, pinned, playing, offline, and errors are conveyed by text/icon, not color alone |
| Reduced motion | Full support; also `prefers-reduced-transparency` → solid surfaces |
| Dynamic type | Support 85–200 % font scale; no fixed-height text containers |
| RTL | Mirror flex/grid; use logical properties (`margin-inline`, `inset-inline`); `Intl.NumberFormat` for numbers |
| Gestures | Every unique gesture has a visible alternative |
| Haptics | Never the only feedback channel |

Keyboard map (desktop): `⌘K` search · `⌘P` palette · `⌘N` new note · `Space` play/pause · `Esc` close · `F2` rename · `⌘A` select all · `⌘[/]` density.

---

## 13. Do / Don't lists

### Global
**Do:** one accent per surface; type-led hierarchy; dim chrome, bright content; springs for movement; 4-state every view; 44/48 targets; test muted text on the lightest surface; respect reduced motion/transparency; keep artwork offline-safe.
**Don't:** invert light to get dark; pure black as the default dark bg; glass on glass; hover-only actions on touch; icon-only nav; 6+ tabs; animate blur; color-only state; skeletons as a delay tactic; decorative motion.

### Layout
**Do:** 5 breakpoints from window-size classes; cap page not app; bottom nav <600; rail ≥600/840; inspector ≥1024; shared selection state across panes; safe-area fallback chain.
**Don't:** device-name breakpoints; cache insets; fixed heights that clip at 200% font scale; horizontal page scroll; nesting scroll regions without a visible scrollbar/affordance.

### Navigation
**Do:** 5 labeled tabs; full-width targets; persistent bar; drawer on narrow; kbd hints in palette; focus trap + focus return.
**Don't:** hide nav on scroll; center hamburger menu; gesture-only actions; breadcrumb-only navigation on mobile.

### Media
**Do:** artwork-led; 1:1 albums, 2:3 posters, natural photos; resume progress; queue; matched-geometry artwork transition; dark media surfaces; true black only in the viewer/player.
**Don't:** crop artwork to squares; put chrome over artwork without scrim; autoplay sound; hide player controls behind gestures.

### Notes / text
**Do:** serif note body, mono meta, inline tag chips, word count, autosave indicator ("Saved · 2m ago"), 60–75 ch measure.
**Don't:** serif in UI chrome; tiny 10 px body text; losing unsaved edits on nav; toolbar that covers content.

---

## 14. Implementation mapping (this repo)

Grounding the brief in the actual codebase so it can be built without guesswork.

### 14.1 Tokens
- Existing: `--gia-bg/surface/surface-2/surface-3/border/border-2/text/muted/muted-2/accent/accent-rgb/accent-dim/accent-glow`, `--mod-*` RGB accents, `--radius-sm/md/lg/xl`, `@theme` colors, DM Sans + JetBrains Mono imports, safe-area padding on `#root`.
- **Gap 1:** `@theme` hardcodes dark values (`--color-gia-bg: #000000`). Light theme currently works by overriding `--gia-*` CSS vars, but any Tailwind class like `bg-gia-bg` will stay dark. Either (a) build oG components from `var(--gia-*)` inline styles/CSS, or (b) define the `@theme` colors as `var(--gia-*)` references so both tracks stay in sync. Prefer (b) if it typechecks cleanly.
- **Gap 2:** add the near-black default and the OLED theme. `obsidian-aurora` is the current store default (cyan accent, `#000000` bg) — treat it as the "OLED/aurora" flavor and introduce `#0a0a0f` as the default dark surface family.
- **Gap 3:** add motion tokens (`--motion-*` curves/durations from §8.1) and density tokens (`--space-*`, row heights) to `globals.css`; add `--lib-*` section accents mapped from `--mod-*`.
- **Gap 4:** add `--safe-area-inset-*` fallback chain (Capacitor injects them; web/iOS use `env()`).

### 14.2 Stack constraints (from AGENTS.md)
- React 19, no router; add a `LibraryModule` to `src/config/appModules.tsx` (lazy is fine), rendering oG inside the existing shell or as its own shell on mobile.
- Tailwind v4 utilities + CSS vars; Lucide icons; `clsx`; functional components + hooks; no new deps without justification. `motion/react` is already present for springs/AnimatePresence.
- Local-first: IndexedDB/OPFS for blobs; no new cloud dependencies; no telemetry.
- Fonts load from Google Fonts CDN — for a local-first app, self-host DM Sans/JetBrains Mono (or bundle the variable files) so first paint and offline behavior are deterministic. This is a real premium/perf fix.

### 14.3 Suggested component inventory (`src/components/library/`)
`LibraryShell` (rail + topbar + bottom nav + dock), `LibraryRail`, `BottomNav`, `TopBar`, `Inspector`, `CommandPalette` (extend existing), `LibraryCard`, `MediaGrid` (album/poster/photo modes), `ListRow`, `Skeleton` (pulse/shimmer, `aria-hidden`), `EmptyState` (4 variants), `ErrorState`, `Toast`, `Chip`, `DensityToggle`, `StorageMeter`, `NowPlayingDock`, `FullScreenPlayer`, `BottomSheet`, `ContextMenu`, `TagChip`.

### 14.4 Build order
1. Tokens + shell (rail, bottom nav, top bar, safe areas, density) — the skeleton every surface inherits.
2. Shared primitives: Card, ListRow, Skeleton, EmptyState, ErrorState, Toast, Chip.
3. Notes (list + editor + tags) — highest daily value, smallest surface.
4. Files (grid/list + inspector + upload).
5. Music (album grid + detail + dock + player).
6. Movies (poster wall + detail + player).
7. Home (bento, continue, recents, storage).
8. Palette + keyboard + gestures + haptics.

---

## 15. Sources (2025–2026)

**Platforms / systems**
- Apple Human Interface Guidelines — Layout; Materials (Liquid Glass); Adopting Liquid Glass (WWDC 2025 / iOS 26). Glass is a functional layer, no glass-on-glass, legibility first, scroll-edge effects.
- Material Design 3 Expressive (May 2025) — motion physics: expressive/standard schemes, spatial vs effects springs, web curve conversions and durations. https://m3.material.io/styles/motion/overview/specs
- Material 3 Expressive blog — springs, 35 shapes, shape morphing, expressive color.
- AndroidX Window Size Classes — compact <600, medium 600–840, expanded 840–1200, large 1200–1600, XL ≥1600; runtime changes.
- Capacitor docs + Capawesome safe-area guide — `viewport-fit=cover`, `--safe-area-inset-*`, WebView 140+, runtime inset changes.
- WCAG 2.2 + W3C WCAG2Mobile — 1.4.3 contrast, 2.4.7 focus visible, 2.4.11/2.4.13 focus not obscured/appearance, 2.5.8 target size (24 px AA / 44 px AAA).

**Product references**
- Linear — "A calmer interface for a product in motion" (Mar 2026) and "How we redesigned the Linear UI": dim nav, compact tabs, fewer icons, borders felt not seen.
- Raycast — manual (navigation, search bar) and design teardowns: 640 px palette, 54 px input, 44 px rows, kbd hints, glass over blurred desktop.
- DesignSystems.one — Search & command palette pattern reference (Geist, shadcn/ui cmdk; focus trap, empty state, keyboard nav).
- SetProduct — command palette UI guide (8 states, fuzzy + highlight + recents, `aria-activedescendant`, nested pages).
- Things 3 / Bear / Craft — note-app typography, tags, editor behavior (Bear blog: 10 years, editor rewrite, TagCons icon DNA, Liquid Glass balance).
- Spotify / Apple Music design teardowns — mini-player, now-playing, queue, artwork transition, gestures with visible fallbacks.
- Immich docs — photo grid, external libraries, offline/folder views.
- Plex/Infuse patterns — poster walls, resume progress, detail sheets.

**Visual / motion / dark mode**
- Bricksense — Dark Mode Design (Sept 2025): near-black vs true black, halation, elevation by lightness, brand color behavior.
- Superdesign — dark mode token sheet; test muted text on the lightest surface.
- Vocab — true black theme: OLED trade-offs, hairline borders, off-white text.
- Typenorm / PixCode / Troiana — glassmorphism performance and legibility rules (blur 8–20 px, 2–3 surfaces, no animated blur, reduced transparency).
- M3 Expressive motion specs — spring-to-curve conversion table used in §8.1.
- UX Encyclopedia / Saglitz / Atlassian — micro-interaction duration bands (50–150 / 150–200 / 250–300 / 300–350 / 400–600 ms).
- UI/UX Atlas / ui-craft state-design — four-state machine, skeleton timing (200 ms delay, 5 s cap), empty-state anatomy.
- UX Patterns Guide / Originux / Material bottom nav — 3–5 tabs, 44/48 targets, labels, safe areas, persistent bar.
- 2026 mobile trend roundups (UXPin, Designveloper, Muzli, Dots Mobile, Webpo) — thumb-first, bottom sheets, quiet AI, low-stimulus UI, type-led, depth quietly, motion as feedback.
- Bento grid references — uneven cells, one gap/radius, size encodes importance, closed set (Home only).

---

*End of brief.*
