# Notes & editor UX research — calm-but-powerful editing

*Research for oG's notes list, editor and mobile capture flow. Sources 2024–2026. Applies to the Library/Notes surface in `docs/design/README.md` and the prototype; token names refer to `docs/design/tokens.css`.*

---

## 1. The pattern that wins

Across Bear, Apple Notes, Obsidian, Notion, Craft, iA Writer, Ulysses and Google Keep, the premium note experience in 2024–2026 converges on the same six moves:

1. **A quiet, typographic editor that hides markup.** You write plain text; the app renders it. Bear's *Hide Markdown*, Obsidian *Live Preview*, iA Writer *Preview* and Apple Notes' rich-text-first editing all say the same thing: syntax is a means, not the interface.
2. **One obvious capture route, reachable in ≤2 taps, working before the library loads.** Obsidian Quick Capture (lock screen / Control Center / widgets), Apple Quick Note, Keep's quick-capture widget. Capture is a sheet, not a navigation event.
3. **Tags and links, not folders, as the primary organization.** Bear `#tags`, Apple Notes `#tags` + Smart Folders, Obsidian `tags:` + backlinks, Notion properties. Folders survive as a secondary, optional grouping.
4. **Search that responds while typing, with operators for power.** Bear special searches (`@todo`, `@images`, `@yesterday`), Apple Smart Folders, Obsidian search + Bases filters.
5. **Focus mode that dims everything but the current thought.** iA Writer (Sentence/Paragraph/Typewriter, ⌘D), Craft (⌘.), Bear (Typewriter Mode, ⌃⌘T). It is a toggle, not a mode you live in.
6. **Progressive disclosure.** Power (blocks, backlinks, queries, shortcuts) is available but not on screen. Notion's `/` menu, Obsidian's command palette, Bear's formatting bar.

The recurring failures: feature walls and forced redesigns that remove navigation; rich-text-only editors that cannot export Markdown; capture flows that make you choose a folder first; lists with no pinning, sorting or instant search; blank editors on day one.

---

## 2. Leader teardown (2024–2026)

| App | Calm editing | Capture | Organization | Search | 2024–2026 signal |
|---|---|---|---|---|---|
| **Bear** | Rendered Markdown, Hide Markdown, fold headings, Typewriter Mode, typography settings (fonts, line height, width) | Share sheet, Siri/Shortcuts, append to recent | Inline `#tags`, nested `#a/b#`, TagCons, pinned tags, WikiLinks | Spotlight, special searches `@todo @images @yesterday` | Liquid Glass UI; Bear 2.9 "tag as workspace"; complaints: large-note lag, date→ordered-list bug |
| **Apple Notes** | Rich text, `>>` note links, inline PDFs, Math Notes, Live Text OCR | Quick Note (Control Center, lock screen, share sheet) | Folders + inline `#tags` + Smart Folders (tags, dates, mentions, checklists, attachments) | Text in notes, handwriting, scanned docs | iOS 26 (2025): Markdown import/export; still no live Markdown editing |
| **Obsidian** | Live Preview, Properties (YAML), fold, outline, backlinks, Canvas | Quick Capture widgets (lock/control center/home), Share Sheet locations, templates | Tags, links, graph, Bases (1.9, Aug 2025) database-like views | Full-text search, Bases filters/formulas | Mobile polish: edge-to-edge, keyboard-aware resize; roadmap: native iOS UI, easier touch UI |
| **Notion** | Slash `/` block menu (50+ blocks), block drag, Turn into, comments on blocks | Mobile `+` toolbar above keyboard | Pages, databases, properties | Quick find, filters | Offline mode Aug 2025; mobile is read/light-edit only, no `/` |
| **Craft** | Focus Mode (⌘.), Presentation Mode, daily notes, block colors | Share sheet, daily note | Tags, collections, colors | Search | CJK typography fixes; indentation behavior fixes; warm-paper editorial aesthetic |
| **iA Writer** | Focus Mode (Sentence/Paragraph/Typewriter, ⌘D), Syntax Control, Style Check, Mono/Duo/Quattro typefaces, line length 64/72/80 | Library + content blocks | Wikilinks, tags | Library search | "Write first, style later"; App Store editorial praise for focus mode |
| **Ulysses** | Markdown XL, markup bar (scrollable on iPhone), full-screen mode, outline, annotations | Swipe to show/hide library, Quick Open, Spotlight/Shortcuts | Groups/projects, filters, sheets without titles | Search, filters | Liquid Glass (Nov 2025); editor overscroll inset; new sheets from Library on iPhone |
| **Google Keep** | Rich text (bold/italic/underline/headings), checklists | FAB quick-create menu (Text/List/Image/Drawing/Audio), quick-capture widget, single-note widget | Labels (max 50), colors, pins, archive; **no folders, no note links** | Keyword search + filters (type/label/color) | Material 3 Expressive (2025), sort by created/modified; reminders moved to Tasks (Oct 2025) |

### What each is best at (steal list)

- **Bear** — inline `#tag` parsing anywhere in the body; rendered Markdown with optional raw view; fold headings; typography controls; special search operators.
- **Apple Notes** — capture everywhere (Quick Note); Smart Folders as saved queries; Markdown import/export as a bridge, not the editing model; Math Notes / Live Text as "smart paper".
- **Obsidian** — plain Markdown files as the source of truth; Live Preview; Quick Capture that bypasses the vault; Share Sheet *locations* (new note / daily / bookmarked note / existing note); backlinks; Bases for structured views.
- **Notion** — `/` menu as discoverable block palette; mobile formatting bar replacing `/`; "every pointer action has a keyboard path".
- **Craft** — Focus Mode that hides all chrome with one click; calm paper/ink typography; daily notes; careful list indentation (Enter twice outdents instead of jumping to page end).
- **iA Writer** — Focus Mode with three scopes; line-length limit as a reading comfort setting; "write first, style later" (Preview is a separate mode).
- **Ulysses** — markup bar tuned for thumb reach on iPhone; three-pane library → sheet list → editor; full-screen mode; sheets that need no title.
- **Google Keep** — grid scanning, one-tap text capture (after the two-step FAB fix), sort control, single-note widget.

---

## 3. Principles for oG

- **P1 — Plain Markdown is the source of truth.** Notes are local `.md`-equivalent blobs. Everything the editor shows is a rendering of that text. This is what makes export, sync, search and AI honest.
- **P2 — One capture route, ≤2 taps, works before the library loads.** A sheet, not a screen. Destination is a chip, not a wizard.
- **P3 — Tags and links over folders.** `#tag` and `[[wikilink]]` are first-class; folders/collections are optional and secondary.
- **P4 — Chrome recedes; power is one toggle away.** No permanent toolbar wall. Formatting lives in a mobile bar / desktop `/` menu / markdown shortcuts.
- **P5 — Every list has pinned, sort and instant search.** Search responds while typing; pinned is a section, not a filter.
- **P6 — Empty states teach; never show a blank editor on day one.** Pre-filled sample note, template daily note, one primary CTA.
- **P7 — Local-first, explicit AI.** Capture, autosave, search and AI run on-device. AI is a menu action, never ambient, never telemetry.

---

## 4. Concrete recommendations

### 4.1 Typography

| Element | Spec | Token / note |
|---|---|---|
| Note title | DM Sans 600, 22 px mobile / 24 px desktop, line-height 1.3, tracking −0.02 em | `--font-ui` |
| Body (editing + reading) | **Iowan Old Style, 17 px** (16 px small phones), line-height **1.7**, color `var(--text)` | `--font-serif`; update `--type-serif` from 16 px/1.74 |
| Measure | max-width **68 ch (~680 px)**, centered; user setting 55 / 68 / 80 ch | iA Writer 64/72/80; Craft ~680 px prose |
| Headings in body | serif 600: h1 1.5 em, h2 1.32 em, h3 1.15 em; margin 1.2 em top / 0.5 em bottom | Bear outline hierarchy |
| Inline code / code blocks | JetBrains Mono 0.88 em, `var(--surface-2)` bg, `--r-sm` radius | `--font-mono` |
| Meta (date, saved state, word count) | JetBrains Mono 11 px, `var(--muted-2)` | `--type-mono` |
| List rows | 14 px sans title, 12.5 px muted 2-line snippet, 11 px mono date | `--type-base` / `--type-sm` |
| Text size control | 3 steps: 16 / 18 / 20 px, persisted per user | Bear typography settings, iA slider |
| Line height control | Compact 1.5 / Comfortable 1.7 (default) | Bear line-height setting |
| Optional writing theme | "Paper": canvas `#fcf9f7`, ink `#030302` | Craft's warm paper; writing surfaces only, not the whole app |

Rules: serif speaks, sans explains (list/UI in DM Sans; note body in serif). Never justified text. No letter-spacing on body. Dark mode keeps `--text: #f2f2f7` (not pure white) for long reading. Contrast ≥ 4.5:1 for body.

### 4.2 Notes list

- **Two-pane on desktop** (list 300 px + editor, as the prototype does). **Mobile: list → editor** with the editor as a pushed screen and a back affordance; the list keeps its scroll position and search query.
- **Row content:** title (1 line), 2-line snippet, tag chips (max 3, `+n`), relative date (`Edited 2 h ago`, then `Tue`, then `Nov 3`), pin glyph when pinned. Snippet is plain text, not rendered HTML (fast, honest).
- **Pinned section** at top with a quiet "Pinned" group label; collapsible; sorted by `updatedAt`. Hidden entirely when empty (never an empty "Pinned" header).
- **Sort menu** (top-right, `Sort: Edited ▾`): Edited / Created / Title A–Z / Manual (manual only in collections). Keep added created/modified sort in 2025 — expected baseline now.
- **Selection mode:** long-press (500 ms) or `⌘-click`; bulk actions: pin/unpin, delete, add tag, export. Selected rows get `var(--selected)` + checkmark.
- **Swipe actions (mobile):** swipe left reveals Pin and Delete (44 dp targets, existing gesture language). Destructive delete asks once, then remembers? Better: delete moves to a **Trash** (30-day) instead of instant permanent delete — local-first apps should not lose data on a slip.
- **Virtualize** the list beyond ~200 rows; `<50 ms` search response under 100k notes (project non-negotiable).

### 4.3 Editor & Markdown handling

- **Rendered Markdown by default** (Bear *Hide Markdown* / Obsidian *Live Preview* / iA *Preview*). A `Markdown` toggle in the editor header switches to raw source with subtle syntax tint. Preview is not a separate mode — it is the same text, styled.
- **Typing shortcuts** (all undoable, all also in the `/` menu):
  - `#` + space → H1, `##` → H2, `###` → H3
  - `-` or `*` + space → bullet; `1.` + space → numbered; `[` `]` + space → task
  - `> ` → quote; `` ``` `` → code block; `---` → divider
  - `**bold**`, `_italic_`, `` `code` ``, `~~strike~~` auto-pair and auto-close
  - Enter continues the current list/quote; **Enter twice exits** it (Craft's fix); `Tab`/`Shift+Tab` indent/outdent
  - **Do not auto-convert dates or bare numbers into ordered lists** (Bear's 2024 date bug).
- **`/` menu (desktop) and formatting bar (mobile).** Desktop: `/` at line start opens a filtered block menu (Heading 1–3, Bullet, Numbered, Task, Quote, Code, Divider, Table, Image, Link). Mobile: a horizontally scrollable bar above the keyboard with `B I H · task · quote · link · undo/redo` (Notion's mobile `+` pattern, Ulysses's markup bar). 44 dp targets, `role="toolbar"`.
- **Inline tags and links:** `#tag` anywhere in the body (parsed to the note's `tags`), `[[Note title]]` wikilinks with autocomplete over existing titles, `[text](url)` for external links. `>>` is not needed.
- **Tasks are real:** `- [ ]` / `- [x]` render as checkboxes you can toggle in the editor; they feed the `@todo` search operator. A note's open-task count can show in the list snippet area (small).
- **Paste & drop:** pasting rich text/HTML converts to Markdown (Apple Notes import behavior); dropping an image/file stores a local blob and inserts a Markdown link. No remote URLs for attachments.
- **Structure aids:** headings fold (Bear) with a chevron; an outline panel on desktop (Ulysses) and in the overflow menu on mobile; backlinks ("Linked from 3 notes") under the note (Obsidian).
- **Autosave, no Save button.** Debounced 300 ms (matches the app's IDB persistence), meta row shows `Saved locally · 12:04`. Per-note undo history beyond the text buffer is a later power feature.
- **Word count** in the footer (already in the prototype) in `--font-mono`; add reading time on desktop hover.

### 4.4 Tagging

- **Syntax:** `#tag`, nested with `/` → `#work/og`. Allowed characters `A–Z a–z 0–9 - _ /`. A `#` must be followed by a letter to count (avoids `#1`, `#2` issue numbers becoming tags).
- **Autocomplete:** typing `#` opens a popup of existing tags (prefix-matched, most-used first) with `Create #new` last. Same for `[[` over note titles.
- **Tag chips row** under the editor title: parsed from the body. Tap a chip → filter the list by that tag. `×` on a chip removes the token from the body. Adding a chip inserts `#tag` at the cursor (body stays the single source of truth).
- **Rail / list filters:** pinned tags with counts at the top of the rail (Bear pinned tags); a tag browser with its own search; filter chips above the list (`#work #life +`). Multiple tags = OR; `-#tag` excludes.
- **Saved queries:** a tag (or tag combination) can be saved as a Smart Collection with extra filters (`@todo`, `is:pinned`, date range) — Apple Smart Folders applied to oG's local index. This is the "folders for people who want them" answer.
- **No tag-count limit** (TagSpaces' 500-tag ceiling is a complaint, not a feature). Rename = find/replace across notes, offered in the tag browser.
- **Search operators:** `#tag`, `@todo`, `@image`, `is:pinned`, `"exact phrase"`, `-term`, `before:2026-01-01`. Document them in the search empty state and the command palette.

### 4.5 Pinning

- Pin from: editor header icon (prototype already has it), list swipe, long-press menu, `⌘P` (P for pin; preventDefault over print).
- Pinned notes form their own section at the top of *All notes*, sorted by `updatedAt`, collapsible, hidden when empty.
- When a search/filter is active, pinned matches are **not** duplicated in a section; they simply rank first with a pin glyph.
- Pinned notes also feed the Home "Pinned notes" row (already in the prototype) and can be surfaced in the capture widget ("Pin a note to home screen" is a Keep idea — optional later).
- Pin state survives search, sort and sync; it is per-device unless the user enables sync (pinned is a UI preference, not content).

### 4.6 Search

- **Instant, local, as-you-type.** Prefix + fuzzy (subsequence) match over title, body and tags. `<50 ms` at 100k notes. No "indexing" screen — the index is built in the background while the app is usable.
- **Results show context, not just titles:** title, `mark`-highlighted snippet centered on the first match, tag chips, relative date, pin glyph. Keyboard: `↑/↓` move, `Enter` open, `Esc` clear.
- **Recent searches** as chips above the list; **suggested tags** when the query is empty.
- **Notes list search** (local) filters the list; **global ⌘K** (already designed) groups Notes with Files/Music/Movies and uses the same operators.
- **Zero results:** `No notes match "query"` + `Clear search` + up to 3 suggested tags + `Create note "query"` (the query becomes the title).
- **Scope chips** in global search: All / Notes / Files / Media / Tags.

### 4.7 Focus mode

- **Toggle:** toolbar icon + `⌘D` (iA Writer) — or `⌘.` (Craft) if `⌘D` conflicts with the browser; pick one, document it, keep it stable.
- **Scopes (user setting, remembered):**
  - *Paragraph* (default) — active paragraph full opacity, everything else ~40 %.
  - *Sentence* — for drafting; dims to the sentence boundary.
  - *Typewriter* — no dimming; active line stays vertically centered (Bear Typewriter Mode).
- **Chrome recedes:** hide the rail/list/inspector and the formatting bar; on mobile the top bar collapses to a floating exit pill. `Esc` exits and restores.
- **Dim level** configurable 25–50 %; **respect reduced motion** — disable typewriter scroll, keep dimming instant.
- Default **off**; never force it on. Focus mode is for the writing phase, not editing (iA's own guidance).
- Optional: after 2 s idle in the editor, the meta row (saved state, word count) fades to 40 %.

### 4.8 Keyboard shortcuts (desktop)

| Shortcut | Action | Source / note |
|---|---|---|
| `⌘N` | New note | existing design |
| `⌘K` | Global search (outside editor) / insert link (inside editor) | existing design; Notion context use |
| `⌘⇧P` | Command palette | existing design |
| `⌘B` / `⌘I` | Bold / italic | Bear, Notion |
| `⌘⌥1` `⌘⌥2` `⌘⌥3` | Heading 1/2/3 | Notion-style |
| `⌘K` then link, `⌘⇧X` | Strikethrough (markdown) | — |
| `⌘⌥4` / `⌘⌥5` / `⌘⌥6` | Task / bullet / quote | parallel to headings |
| `⌘P` | Toggle pin (editor open) | P for pin |
| `⌘D` | Focus mode | iA Writer |
| `⌘⇧F` | Find in note | avoids browser `⌘F` |
| `⌘⇧D` | Toggle raw Markdown | Bear Hide Markdown inverse |
| `⌘Z` / `⌘⇧Z` | Undo / redo | browser-native, keep working |
| `Tab` / `Shift+Tab` | Indent / outdent list & quote | Craft |
| `↑` `↓` or `j` `k` | Move selection in list | — |
| `Enter` | Open note / continue list | — |
| `Esc` | Clear search, exit focus, back | — |
| `?` | Shortcut cheat sheet overlay | Obsidian/Notion discoverability |

Every shortcut appears in the command palette with its key; the palette is the discoverability layer, so shortcuts are never required. All editor actions are reachable from the `/` menu or the mobile bar (touch parity).

### 4.9 Empty states

| State | Show | CTA |
|---|---|---|
| First run (no notes) | **Pre-filled sample note**, titled "Welcome to oG", demonstrating `#tag`, `[[link]]`, `- [ ]`, `**bold**`, a heading; body says it can be deleted. Never a blank editor on day one. | Primary: `New note`; secondary: `Import Markdown` |
| Notes list empty (after deleting sample) | Quiet illustration + `No notes yet` + `Captures from the widget and share sheet land here.` | `+ New note` (primary), `Import` (secondary) |
| Search zero results | `No notes match "query"` + highlighted query + suggested tags | `Clear search`, `Create note "query"` |
| Tag browser empty | `Tags you use will appear here` + `Type # anywhere in a note` | — |
| Pinned empty | *Nothing* — section hidden | — |
| Editor body empty | Placeholder: `Start writing… # tags · [[links]] · - tasks` (teaches the syntax) | — |
| Capture inbox empty | `Nothing waiting. Quick captures appear here.` | `Open capture` |
| Trash | Count + `Notes stay here for 30 days` | `Restore`, `Delete forever` |

Rules: one primary CTA per state; state what will appear here once used; no apologetic copy; illustrations use the existing CSS-gradient language (offline, zero assets).

### 4.10 Mobile capture flow

**The rule: one route, ≤2 taps, works before the library loads.**

1. **FAB in Notes (and a Home quick action)** → capture sheet (bottom sheet, ~85 % height so the keyboard has room). Opens with the field focused; the keyboard is already up. No title field until the user asks (Ulysses: sheets need no title) — first line becomes the title if it's plain text.
2. **Destination chips** at the top of the sheet: `Inbox` (default) · `Daily` · last 3 notes. One tap to change; no picker wizard (Obsidian Share Sheet locations).
3. **Autosave / close-to-save:** leaving the sheet (back, tap outside, widget close) saves automatically. Toast: `Saved to Inbox · Undo · Open`. This is the "close the app to capture" behavior Obsidian-widget users asked for — it removes the save step entirely.
4. **Home-screen + lock-screen widget / quick-settings tile (Android):** `New note` and `Daily note` widgets open the same sheet directly, bypassing the library (Obsidian Quick Capture). Optional single-note widget ("pin a note to the home screen") is a later Keep-style power feature.
5. **Share sheet:** text, URLs and images from other apps open the same sheet, prefilled, with the destination chips. Local-only: nothing is uploaded.
6. **Daily note:** template with today's date and optional sections; append or prepend; one tap from the widget. Off by default, on in Settings → Notes.
7. **Capture supports:** plain text, `- ` lists (tap the checklist icon in the sheet), photo/file attach, `#tags`. Voice memo attach is a later step (local Whisper is already on the oG roadmap).
8. **After save:** stay where you were. The sheet closes with the `--slow` sheet-dismiss motion; the list shows the new note at the top with `Just now`.

### 4.11 AI in the editor (calm, local)

- Explicit actions in the editor overflow menu: `Summarize`, `Continue writing`, `Turn into list`, `Fix spelling & grammar`, `Make shorter`. Run on the local model (oG's on-device LLM), never auto-invoked, never on a timer.
- Generated text is inserted as normal text with one `Undo` step; a small `AI` badge marks the action until the user edits.
- No telemetry, no cloud call without an explicit opt-in toggle in Settings → Notes → AI.
- AI never writes to the note without a user gesture; it never rewrites existing sentences silently.

### 4.12 Guardrails

- **Latency:** search `<50 ms`, editor keystroke → store `<16 ms` (300 ms debounce to IDB), list scroll 60/120 fps, capture sheet open `<100 ms`.
- **Touch:** all targets ≥ 44/48 dp; formatting bar buttons 44 dp; swipe actions 44 dp.
- **A11y:** `aria-pressed` on pin, `aria-label` on icon buttons, focus-visible rings (`var(--accent)`, 2 px, offset 2 px), live region for toasts, reduced-motion disables typewriter scroll and sheet springs.
- **Motion:** sheet `--slow`, list selection `--fast`, focus dim instant (no tween) or 140 ms max; reduced motion → 0.001 ms.
- **Contrast:** body text ≥ 4.5:1 in both modes; muted meta ≥ 3:1 for large/UI; test `#8b8b99` on `#0d0d13` (the known 4.3:1 play-mode failure) before shipping dark writing surfaces.

---

## 5. Anti-patterns to avoid (with sources)

1. **Blank editor on day one** — the top first-note killer; pre-fill a sample instead (30–50 % first-note improvement reported in adjacent productivity apps).
2. **Rich-text-only editing with no Markdown exit** — Apple Notes needed iOS 26 (2025) to import/export `.md`; users should never be trapped.
3. **Forced two-step capture** — Keep's 2025 FAB fix ("create text notes by default") exists because the original flow added a step.
4. **Auto-converting dates/numbers into lists** — Bear's 2024 bug; only convert explicit `- `/`1. ` at line start, always undoable.
5. **Folders as the only organization** — Bear's "lack of folders is a dealbreaker" cuts both ways: tags + links + saved queries cover both mental models.
6. **No pinned section / no sort** — Keep added sort in 2025; lists without either feel unmanaged at 500+ notes.
7. **Search that needs configuration** — must work on day one, offline, while typing.
8. **Sync/upload as the default capture path** — local-first: capture writes to the device first; sync is a later, explicit step.
9. **Permanent formatting toolbar** — chrome should recede; power lives in `/`, the mobile bar, and shortcuts.
10. **Instant permanent delete** — a slip on mobile should not lose a note; use Trash + Undo toast.

---

## 6. Decisions to confirm with the team

1. Block model: light Markdown (recommended) vs full Notion-style blocks. Recommendation: Markdown + rendered preview + `/` menu; defer drag-to-reorder blocks.
2. Tag nesting syntax: `#work/og` (recommended) vs Bear's `#work/og#`. Pick one; document in the sample note.
3. Wikilink syntax: `[[Title]]` (recommended, Obsidian/Bear) vs `>>` (Apple). `[[` also gives autocomplete.
4. Pin shortcut: `⌘P` vs no shortcut (button + swipe only).
5. Paper writing theme: ship in v1 (recommended, cheap) or later.
6. Daily note: on by default or opt-in (recommended opt-in).
7. Capture widget scope for Android v1: home-screen widget only, or also quick-settings tile + share sheet.
8. Trash: 30-day retention (recommended) vs immediate delete with Undo toast.

---

## 7. Sources (2024–2026)

- Bear — editor, typography, Typewriter Mode, special searches: https://bear.app/faq/how-to-use-bears-editor/ · https://apps.apple.com/us/app/bear-markdown-notes-journal/id1016366447 (3.0.3, Liquid Glass) · https://blog.bear.app/ (2.9 tag-as-workspace)
- Bear complaints (date→list, large-note lag, no folders): Bear Community / App Store reviews via `docs/research/01-competitive-ux.md`
- Apple Notes — tags & Smart Folders: https://support.apple.com/en-us/102288 · Markdown import/export iOS 26: https://www.macrumors.com/how-to/ios-import-export-markdown-apple-notes/ (2025-09) · note links `>>`, Math Notes, Live Text: https://support.apple.com/en-gb/guide/iphone/iphb9c2b948f/ios · https://iapplist.com/apple-notes-for-students/
- Obsidian — Live Preview, Properties, Bases, Quick Capture, Share Sheet locations: https://obsidian.md/changelog/2025-05-21-desktop-v1.9.0/ · https://obsidian.md/roadmap/ · https://obsidian.md/help/ios
- Notion — slash menu, blocks, mobile toolbar, offline: https://www.notion.com/help/create-your-first-page · https://www.notion.com/help/workspaces-on-mobile · https://www.notion.com/releases/2025-08-19 · https://www.925studios.co/blog/notion-design-breakdown
- Craft — Focus Mode (⌘.), indentation fixes, CJK typography: https://www.craft.do/s/fegziZPWTrBfn0 · https://apps.apple.com/us/app/craft-notes-documents-ai/id1487937127 · https://madegooddesigns.com/craft-docs-brand-guidelines/
- iA Writer — Focus Mode scopes, line length, typefaces: https://ia.net/writer/support/editor/focus-mode · https://ia.net/writer/support/basics/settings · https://ia.net/writer/how-to/write-with-focus
- Ulysses — three-pane library, markup bar, full-screen, Liquid Glass: https://help.ulysses.app/en_US/getting-started/first-steps-library-editor · https://9to5mac.com/2025/11/17/ulysses-updated-with-new-liquid-glass-design-more · App Store release notes (39.2, 2025-12-08)
- Google Keep — Material 3 Expressive, sort, FAB quick create, single-note widget: https://www.androidpolice.com/google-keep-on-android-now-fully-supports-the-material-3-expressive-look/ · https://9to5google.com/2026/01/03/recap-google-keep-2025 · https://workspaceupdates.googleblog.com/2025/08/sort-notes-keep-android.html · https://fabric.so/comparison/google-keep-review
- Quick capture patterns: https://sir.studio/capture/blog/quick-notes-on-iphone · Obsidian Quick Capture (above) · Widgets for Obsidian (close-to-save, 1.6.1, 2025-02-21)
- Empty states / onboarding: https://lifecyclearchitect.com/guides/onboarding-optimization-for-note-taking-apps/ · https://raw.studio/blog/empty-states-error-states-onboarding-the-hidden-ux-moments-users-notice (2025-09-26) · https://uxdictionary.io/article/designing-empty-states-as-strategic-interaction-prompts
- Typography: Apple HIG typography (variable fonts, avoid light weights) https://developer.apple.com/design/human-interface-guidelines/typography · USWDS typography (serif for long text, sans for UI) https://designsystem.digital.gov/components/typography/ · Craft type scale (serif display 400, ~680 px measure) via https://madegooddesigns.com/craft-docs-brand-guidelines/

---

*End of document.*
