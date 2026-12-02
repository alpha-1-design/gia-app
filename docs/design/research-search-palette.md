# oG — Unified Search Overlay & Command Palette: Research (2024–2026)

Feeds the oG design system (Wave R). Scope: the ⌘K/Ctrl-K overlay that must reach notes, files, music, movies, photos, people and text inside documents in one ranked list, with results while typing. Sources are vendor docs, changelogs and hands-on teardowns dated 2024–2026; links at the end.

---

## 1. What the leaders do

| Tool | What it proves | Concrete detail to steal | What to avoid |
|---|---|---|---|
| **Raycast** (2024–2026) | Fuzzy root search + per-row action panel | Letters match anywhere in title/subtitle/keywords/alias (`msg` → Messages, `utub vid` → Search YouTube Videos). ↑/↓ move, **⌘↑/⌘↓ jump sections**, **⌥↑/⌥↓ page**, Enter runs, **⌘Enter secondary**. **⌘K on the active row opens an action panel** of every operation, including ones with no shortcut. Compact mode collapses to just the search bar; shelf of pinned/recent below it. | Deep model hides the action panel from new users; extension argument screens break the single-input rhythm. |
| **Linear** | Palette as product signature; nested pages | Cmd+K anywhere, recents first, then commands. Selecting “Change status” pushes a sub-page, keeps a breadcrumb, **Backspace on empty input walks back one level**, input never loses focus. Mnemonic shortcuts (S status, P priority, A assign) printed on rows. | Default view can be a wall of commands before your recents. |
| **macOS Spotlight** (Tahoe, 2025) | Browse modes + filters + natural language | Cmd-Space, results “instantly”. **Cmd-1..4 flip Apps / Files / Actions / Clipboard**. Dynamic category chips under the field (Screenshots, Folders…) filter instantly. Type `app name` + **Tab** to scope; natural language (“photos of mom during our June trip”); quick keys (`sm`, `ar`); ↑ recalls search history. | Still a segmented box; natural language is server-assisted (not oG’s local-first model). |
| **Everything** (voidtools, 1.5, 2024–2026) | The latency and syntax floor for filename search | “Type a partial filename … instantly displayed.” Boolean: space = AND, `|` = OR, `!` = NOT, `*`/`?` wildcards, `regex:`, `count:`, `run-count:`, path via `\` or match-path. **Run count** remembered per item; Enter opens the highest-run result. Filters = saved searches (Audio/Video defaults); **bookmarks** save query+filter+sort+view. Search history kept 90 days, Ctrl+Space completes. | Filenames only; RAM at 30M files; dated UI; no content. |
| **PowerToys Run / Command Palette** (2024–2026) | Mode prefixes + pins/recents + secondary actions | Alt+Space (Run) / Win+Alt+Space (Command Palette). Prefixes: `?` files/folders, `.` apps, `$` settings, `//` web, `=` calculator, `>` shell commands. **Home = pinned + recent**, right-click “Pin to Home”, “Remove from recent”; compact search box with **quick-access shelf** (Alt+1..9 run, Alt+Shift+1..9 select, Ctrl+Enter secondary). Bookmarks with `{query}` placeholders prompt inline. | Run’s plugin surface is small; Command Palette is newer/less mature; Windows-only. |
| **Alfred** | Learned ranking + preview + fallback searches | Learns from usage and prioritises; **Quick Look on Shift** previews without opening; fallback web searches when local misses; hotkeys; file buffer; clipboard history (paid tier). Free core is search only. | Content/AI behind paywall; macOS-only. |
| **Obsidian** (2024–2026 changelog) | Query grammar + progressive search performance | Operators: `file:`, `path:`, `content:`, `tag:`, `line:`, `block:`, `section:`, `task:`, `task-todo:`, `task-done:`, `match-case:`, `ignore-case:`, `[property:value]`, `-` negation, quoted phrases, `/regex/`, OR. Quick switcher: fuzzy, alias/unresolved matches, `#` headings mode, **Quick Filters with per-type hotkeys** (Ctrl+Alt+1 = headings), match count per note, context line, collapsible results. Changelog: “results appear much faster when a search matches thousands of notes”, “update faster as you keep typing”, fuzzy matching always on (no >10k-file downgrade). | Vault-wide search can still be slow; mobile search quality lags. |
| **DEVONthink** (4 / To Go 3, 2024–2026) | Document search depth + AI syntax assistant | Full-text + OCR out of the box; filters `kind: extension: label: rating: url: additiondate: modificationdate: creationdate: openingdate: wordcount: size:` with `< <= = >= >`; scope buttons (all databases / current database / current group); sort by relevance/name/type/size/date. **AI Search Assistant translates natural language to syntax and shows it** (“PDFs with more than 125 pages” → `kind:pdf length>125`). To Go: while typing returns title matches, **Enter starts full-text**. | Power-user density; iOS share-sheet slowness; ranking pies removed as “mainly useless”. |
| **Google Photos Ask Photos** (2024–2026) | Conversational search with honest two-phase latency | Simple queries (“beach”) return classic results **immediately**; complex queries (“what did I eat on my trip to Barcelona?”) show results right away while Gemini keeps refining in the background, then re-ranks/highlights. User can switch between classic and Ask Photos. Follow-up chips (“Tell me more”, “related photos”), “find photos that feel like spring”, action chips (album/collage/edit). June 2025 update explicitly added the classic-results-first + background refinement because users wanted simple searches faster. | Mobile-only, US/region-gated, Gemini in the cloud — oG must do this on-device. |

---

## 2. As-you-type latency — the budget

Measured and budgeted numbers, warm cache, local index:

| Moment | Budget | Evidence / how |
|---|---|---|
| Shortcut → overlay first paint | **≤ 100 ms** | Shell renders before matching; input focused in the same frame. (Frontend system-design budget: <100 ms.) |
| Keystroke → updated list, ≤5k items | **≤ 16 ms** (one frame) | Precomputed match keys, narrowing, top-N per group rendered. |
| Keystroke → updated list, 100k items | **≤ 50 ms** (oG non-negotiable) | Independent reference: a 100k-file in-memory fuzzy index measured **1.3–18 ms** warm (Kensaku benchmark); Raycast-class launchers report **<50 ms** on Apple Silicon. |
| “Before you finish the word” | target feel | Everything’s product claim; results update live as you type, not on Enter. |
| Flush cadence | **≤ 33 ms**, first generation immediate | Throttle result flushes to ~30 fps; the first keystroke’s results render synchronously. |
| Async/remote/AI results | **150–300 ms debounce**, then skeleton → results | 300 ms safe default; AbortController cancels stale requests; 60 s query cache. |
| First AI/conversational refinement | **instant classic results first** | Ask Photos pattern: show keyword hits immediately, refine in background. |

Engineering rules that make the budget real:
- **In-memory inverted index** for the live query path; IndexedDB/SQLite is the durable store, not the hot path. Lazy-load heavy metadata (artwork, snippets) after ranking.
- **Precompute match keys** (lowercased title, tokens, aliases, path segments) at index time. Fuzzy scoring on 100k precomputed keys is milliseconds.
- **Cap rendering**: top 5–8 per group, ~40–60 rows total, virtualize past ~200. Never render 5,000 matches.
- **Cache icons/artwork** in an icon cache; resolving art per row per keystroke is the classic way a launcher feels slow.
- **Keep work off the main thread** above ~100 items (web worker for matching/scoring; IndexedDB reads async).
- **Abort and dedupe**: cancel the previous query on every keystroke; cache by query string; never let a stale slow result overwrite a fresh one.
- **Background indexing never blocks the UI**: index filenames/metadata first (Everything’s NTFS-MFT model indexes a drive in seconds), content/OCR/embeddings async with a quiet progress line. Search works on day one with a partial index — the anti-pattern is an “indexing required” screen.

---

## 3. Result model and grouping

One ranked list, grouped by type, with commands/actions mixed in. Rules:
- **Fixed group order across keystrokes.** Spatial memory is the only thing making a mouse-free list usable; never reorder groups between keystrokes.
- **Headers**: small uppercase label + count (e.g. `NOTES · 12`). Hide empty groups.
- **Per-group cap** (5–8), then a `Show all N` row that drills into a sub-page (keeps the first screen scannable; Linear/Obsidian pattern).
- **Mixed results need labels.** Tag every row with its kind; “Settings” the page and “Settings” the command must not be confused.
- **Context scoping before global popularity**: if the user is in Music, music results lead; in Files, files lead (Vercel/Linear context rule).
- **Ranking ladder** (highest first): pinned > latched-for-this-query > exact title > prefix > word-start > substring > fuzzy, with a bounded **frecency boost** and a recency boost for “continue listening/watching”. Obsidian’s quick-switcher improvement (“matches where your letters start words rank higher”) is the right tie-break.
- **Vault-aware**: locked-vault items are excluded from the index entirely while locked — no titles, no counts, no “1 hidden result” leak.
- **Local time everywhere**: recency uses the user’s timezone; never UTC-guessed (PhotoPrism anti-pattern).

Proposed group order (desktop): `Pinned` → `Recent` → `Notes` → `Documents` → `Files` → `Music` → `Movies` → `Photos` → `People` → `Saved searches` → `Commands`. On mobile, `Pinned/Recent` then `Notes/Files/Media/Photos/People/Commands` in one shorter list.

---

## 4. Query grammar, filters and facets

Three layers, all working at once:
1. **Free text** — fuzzy + tokenized, diacritic-insensitive (`cafe` matches `café`), CJK-friendly tokenization.
2. **Mode prefixes** — `>` commands, `#` tags, `@` people, `!` maybe “open in…”. Small, consistent, printed as hints. Placeholder swaps to confirm the mode.
3. **Field operators** — steal the union of Everything + Obsidian + DEVONthink:
   - `kind:note|document|audio|video|image|file`
   - `tag:` `collection:` `path:` `artist:` `album:` `genre:` `year:`
   - `before:2025-01-01` / `after:…` (local time), `size:>10MB`, `duration:>5m`, `pages:>100`
   - `pinned:` `vault:` `hidden:` `duplicate:` `progress:>0` (resume)
   - `is:task-todo` style for note tasks; `[property:value]` for note frontmatter
   - Boolean: space = AND, `OR`, `|` (Everything), `-` negation; quoted phrases; `/regex/` power mode.
4. **AI assist (opt-in, local)** — a “describe what you want” affordance that converts natural language to the above syntax **and shows the generated syntax** (DEVONthink’s assistant, Arc’s visible inference). Never a black box.

Facets (chips under the input, always visible):
- **Kind** chips (All / Notes / Files / Music / Movies / Photos / People), multi-select, mirroring the rail’s order (OpenObserve pattern); number keys or Alt+1..9 toggle.
- **Date** (Any / Today / This week / This month / Custom), **Collection**, **Tag**, **Media only**.
- Active chips are removable; `Esc` on a chip clears it. Chips are a visual reflection of parsed operators — typing `kind:audio` lights the Audio chip.
- **Scope** selector: All / Current collection / Current folder (DEVONthink scope buttons).
- **Sort**: Relevance (default) / Recent / Name / Size / Duration / Date added, asc/desc toggle.
- **Saved searches / bookmarks**: save query + facets + sort; Everything bookmarks and PowerToys bookmarks are the model. Star a search from the results footer.

Filters must compose and be honest: an unresolvable tag/filter matches nothing rather than silently ignoring the filter (Reflect plan). A syntax explainer (“Explain search terms”) is a power-user touch worth copying from Obsidian.

---

## 5. Keyboard navigation contract

Focus never leaves the input; the active row is tracked with `aria-activedescendant` so typing is uninterrupted.

| Key | Action |
|---|---|
| ⌘K / Ctrl+K | Open overlay (works everywhere, including text fields — decide the editor-conflict rule) |
| ↑ / ↓ | Move active row one step (wrap optional, but if enabled, everywhere) |
| ⌘↑ / ⌘↓ (Ctrl↑/↓) | Jump to previous/next **group** |
| PgUp / PgDn | Page through results |
| Home / End | First / last row |
| Enter | Run primary action (open/play/apply) |
| ⌘Enter / CtrlEnter | Secondary action (e.g. open in editor / reveal in Files) |
| ⌘K (with row active) | Open the **action panel** for that row (Raycast’s signature) |
| Tab / → | Open preview pane (desktop) |
| ⌥↑ / ⌥↓ | Previous/next page of results |
| Alt+1..9 | Run the nth **visible** row (PowerToys shelf model) — great on compact mobile |
| Backspace on empty input | Walk back one level in a nested page |
| Esc | Clear chip → close nested page → close overlay (never animated, instant) |
| ↑ (Spotlight) / Ctrl+Space (Everything) | Recall search history / complete previous query |
| `/` or typed letters | Focus search from anywhere (optional secondary trigger) |

Supporting rules:
- Print the **real shortcut on each row** (Figma quick actions; Linear mnemonics) — the palette teaches the faster path.
- Footer bar (~36 px) shows contextual hints for the active row; copy is product copy, not chrome.
- Mouse hover syncs the active row; click runs; hover never changes ranking.
- Restore focus to the trigger on close; focus trap while open.
- Reduced motion: no animated reordering; state changes are instant.
- Accessibility: `role=combobox` input, `role=listbox` + `aria-activedescendant`, `aria-live` for result count, 44/48 px touch targets on mobile.

---

## 6. Recent, pinned and learned results

- **Pinned** always first, user-controlled, per device, stored locally. Pinning is a one-tap action from any row (“Pin to Home”).
- **Recent** = frecency (frequency × recency), **decayed** (half-life ~30 days) so the list doesn’t freeze into onboarding behaviour. Show 4–6.
- **Latched** tier: if a query has picked the same item 3+ times, that item is always first for that query (Launchee’s 5-tier ranking: latched → exact keyword → learned → prefix → fuzzy).
- **Recent searches**: keep ~90 days, Ctrl+Space/↑ to complete, “Remove from recent” on each row. Everything’s 90-day default is the precedent.
- **Learned ranking**: boost items opened/played from search; Alfred and Raycast both learn. Store counts locally only.
- **Saved searches / bookmarks** for repeated scoped queries (“invoices 2025”, “screenshots last week”).
- **Privacy**: recents/pins/learned counts never leave the device; do not sync them over LAN unless explicitly opted in; locked-vault items must not appear in recents while locked. No telemetry, ever.
- **Mobile**: a compact search box with a **quick-access shelf** of pinned + recent below it (PowerToys) is the right zero-query surface on a phone.

---

## 7. Result card design

Two tiers, chosen by kind and context:

**Compact row** (default; 40–48 px, 52–60 px with description):
icon/thumbnail 28–40 px → label (14 px, medium) → optional description (12 px, muted) → right-aligned keycap hint (shown when active). Selected row = filled accent-tinted background + accent keycap. Matched characters in the label are highlighted — without highlight, fuzzy order looks arbitrary and users think it’s broken.

**Rich media row** (Music/Movies/Photos/People; 56–72 px):
- Artwork/poster/avatar 40–56 px, radius 6–9 px (CSS gradient placeholder until real art loads, per the prototype’s offline art approach).
- Title + subtitle (artist / album / year / genre).
- **Resume progress bar** on media with `progress.pos` (oG item model already has it) — a thin 2 px bar under the row.
- Meta chips (right or second line): duration, size, codec/resolution (e.g. `4K · HEVC`), `PDF · 42 pages`, `duplicate` badge.
- Note/document rows: a one-line content snippet around the match (Obsidian shows context lines; DEVONthink shows title matches first, content on Enter).
- People: avatar cluster + name + “N photos”; face search is opt-in and on-device.

**Preview pane** (≥900 px): list on the left, inspector on the right — artwork header, metadata grid, actions, content snippet. Below 900 px the preview becomes a nested page with a breadcrumb and a visible back affordance. The preview never replaces the list.

**States that must be designed** (the 8 from the teardown):
1. Empty query → recents + suggestions (see §8).
2. Typing → ranked, highlighted matches, updating within a frame.
3. No results → recovery, not a dead end: “Clear filters”, “Search all collections”, “Save this search”, plus did-you-mean.
4. Loading/async → skeleton rows at **final row height** so the container never jumps and the active row is not lost.
5. Offline → local results still work, quiet status line; AI features degrade with a notice, never block the palette.
6. Nested page → breadcrumb + visible back action.
7. Multi-select/batch → selection count + batch bar (select multiple photos → add to collection).
8. Disabled command with a reason → greyed row with an explanation, never silently hidden.

Visual: width 560–680 px desktop, top-anchored at ~15–20 vh, max height ~60 vh, hairline border + soft shadow, neutral scrim 30–50%. Play-mode surfaces stay artwork-led and dark; work surfaces stay light and dense.

---

## 8. Zero-query empty state

The empty query is the first thing most users see; a blank list wastes the best teaching moment.
- **Pinned** (if any) → **Recent** (4–6, frecency) → **Suggested** actions/capabilities the user has never tried → **Quick capture** (“New note”, “Import files”).
- **Contextual**: recents from the current section lead (in Music → recent albums; in Files → recent folders).
- **Educational hints**: a one-line hint bar showing the grammar (`>` commands · `#` tags · `@` people · `kind:audio`), and a “Search tips” row. PowerToys’ Home and Linear’s recents-first are the reference.
- **Gentle, introvert-safe copy**: no cheerleading, no “Wow, so empty!” — calm, actionable. Empty library → “Capture your first note, import your first file” with one primary CTA (oG design system §3.4).
- **Mobile**: zero query = pinned/recent shelf; typing expands the full list. Never a blank screen.
- **First run**: pre-seed suggestions from the surfaces that exist (Notes/Files/Music/Movies) so day one is useful before any content exists.

---

## 9. Voice input

Voice is a dictation path into the same query box, not a separate mode — and for oG it must be **on-device** (privacy non-negotiable).
- **Entry points**: mic button inside the overlay (right side of the input) + optional push-to-talk hotkey. No always-on wake word by default (battery, privacy, false triggers).
- **Engine**: Android `SpeechRecognizer` / `RecognitionService`, or on-device Whisper tiny (already in oG’s M4 plan) for fully offline; platform dictation where it is on-device. **No cloud speech API unless the user explicitly opts in per feature** — and then show the provider.
- **Live transcript**: show the transcript in the input as it forms (editable before running); a recording pill with live waveform and state (`recording → transcribing → on-device`). Esc cancels.
- **Honest states**: offline → on-device engine still works; no mic permission → explain and offer typing; partial/transcribed text is editable, never silently searched.
- **Why it matters**: hands-free capture, accessibility (RSI, motor impairment), quick capture while doing something else. This is an accessibility win, not a gimmick.
- **Conversational layer**: voice queries are often natural language (“photos from the trip to Japan”). Route them through the same local intent parser as typed queries — instant keyword results first, on-device refinement second (see §10). Ask Photos is the reference experience; on-device is the oG constraint.

---

## 10. Conversational / AI search layer (progressive enhancement)

Ask Photos’ 2025 lesson is the spec: **classic results are the latency floor; AI is a background refinement.**
- Two-phase: keyword/index results paint immediately; an on-device model (opt-in, local) re-ranks, adds semantic matches, and highlights the best hits, with a visible “still searching…” state that resolves into a subtle re-rank — never a spinner that blocks reading.
- Show the interpreted query/inference above the results (Arc’s label) or the generated syntax (DEVONthink’s assistant) so the user can correct it.
- Suggest follow-ups/action chips: “more like this”, “find similar”, “add to collection”, “create album” — Ask Photos’ action chips are the model.
- People/face and photo-semantics search are **opt-in** and on-device (CLIP/faces, M4). No image leaves the device.
- Honest failure: if the local model is unavailable or unsure, keep the classic results and say so. Never fabricate matches (PhotoPrism’s “label algorithm garbage” anti-pattern).
- Keep typed grammar as the source of truth; AI only translates to it (ForceJSON-style structured intent, user-visible, repairable).

---

## 11. Concrete recommendation summary (spec-ready)

| Area | Recommendation |
|---|---|
| Trigger | ⌘K / Ctrl+K global; visible top-bar trigger styled as a search field with the key printed; `/` as secondary focus. |
| Layout | Top-anchored panel 560–680 px (mobile: full-screen), list + preview ≥900 px, nested pages below. |
| Latency | Open ≤100 ms; local filter ≤16 ms @5k / ≤50 ms @100k; flush ≤33 ms; async 150–300 ms debounce + skeletons; AI instant-classic-then-refine. |
| Groups | Pinned → Recent → Notes → Documents → Files → Music → Movies → Photos → People → Saved → Commands; fixed order, counts, top 5–8/group, “Show all N”. |
| Grammar | Fuzzy text + prefixes (`>` `#` `@`) + operators (`kind: tag: collection: path: artist: album: year: before:/after: size: duration: pinned: vault: duplicate:`) + AND/OR/`-`/quotes/regex. |
| Facets | Kind chips (multi-select, Alt+1..9), date, collection, tag, media-only, scope, sort; chips mirror parsed operators; saved searches/bookmarks. |
| Keyboard | Full combobox contract (§5); ⌘↑/↓ group jump; ⌘K action panel; Alt+1..9 visible-row run; Backspace-back; Esc layered; focus never leaves input. |
| Recent/pinned | Pinned first, frecency with 30-day decay, latched tier, 90-day search history, local-only, vault-aware. |
| Cards | Compact row 40–48 px with match highlight + keycap; rich media row 56–72 px with art, resume bar, meta chips; preview pane ≥900 px. |
| Empty query | Pinned → Recent (4–6) → Suggestions → quick capture; contextual; grammar hints; calm copy; mobile shelf. |
| Voice | Mic in overlay + push-to-talk; on-device Whisper/SpeechRecognizer; live editable transcript; offline + permission states; no wake word by default. |
| AI | Instant classic results, on-device background refinement, visible inference/syntax, action chips, opt-in, honest fallback. |

---

## 12. Anti-patterns to avoid

- A blank palette on open; a bare “No results”; a hard jump when async results land; hiding disabled commands.
- Reordering groups between keystrokes; unhighlighted fuzzy matches; a palette that only lists pages you could have clicked.
- Content-only indexing that makes day-one search wait (Obsidian Sync/mobile load complaints; Immich 90k freeze).
- Cloud speech/AI by default; telemetry of queries/recents; leaking locked-vault metadata into counts.
- Ranking pies and other “mainly useless” decoration (DEVONthink removed them).
- Taking over browser shortcuts users rely on; animated Esc dismissal; losing recents on reopen.

---

## 13. Sources (2024–2026)

- Raycast Manual — Search Bar / Root Search / Navigation: https://manual.raycast.com/search-bar · https://manual.raycast.com/v1/search-bar · https://manual.raycast.com/navigation
- Setproduct — Command Palette UI Design, 8 States and 10 Teardowns (2026-09-25): https://www.setproduct.com/blog/command-palette-ui-design-guide
- Setproduct — Search UI design guide: https://www.setproduct.com/blog/search-ui-design
- Complete Frontend — Design a command palette (system design): https://completefrontend.com/system-design/problems/command-palette
- Linear design breakdowns: https://www.925studios.co/blog/linear-design-breakdown-saas-ui-2026 · https://blakecrosley.com/guides/design/linear
- Apple — Spotlight support + macOS Tahoe new features PDF (2025): https://support.apple.com/guide/mac-help/find-what-you-need-with-spotlight-mchlp1008/mac · https://www.apple.com/os/pdf/All_New_Features_macOS_Tahoe_Sept_2025.pdf · MacRumors walkthrough: https://www.macrumors.com/how-to/do-more-with-spotlight-in-macos-tahoe/
- voidtools Everything — Searching / Using / Search functions / Keyboard shortcuts: https://www.voidtools.com/support/everything/searching/ · https://ns1.voidtools.com/en-uk/support/everything/using_everything/ · https://www.voidtools.com/support/everything/search_functions/
- Microsoft — PowerToys Run and Command Palette docs: https://learn.microsoft.com/en-us/windows/powertoys/run · https://learn.microsoft.com/en-us/windows/powertoys/command-palette/overview
- Alfred: https://www.alfredapp.com/ · https://atriens.com/learn/alfred-on-macos/
- Obsidian — Search help + changelog: https://obsidian.md/help/Plugins/Search · https://obsidian.md/changelog/ · Quick Switcher++ plugin: https://community.obsidian.md/plugins/darlal-switcher-plus
- DEVONthink — New in DT4 / To Go 3, AI Search Assistant, manual: https://www.devontechnologies.com/apps/devonthink/new · https://www.devontechnologies.com/blog/20261013-ai-search-assistant-devonthink · https://download.devontechnologies.com/download/devonthink%20to%20go/3.2.3/DEVONthink%20To%20Go%20Manual.pdf
- Google Photos Ask Photos — support + blog: https://support.google.com/photos/answer/15318661 · https://blog.google/products-and-platforms/products/photos/updates-ask-photos-search/ · https://blog.google/products-and-platforms/products/photos/ask-button-ask-photos-tips/ · Android Authority teardown: https://www.androidauthority.com/google-photos-ask-photos-complex-tasks-apk-teardown-3731558/
- Latency references: Kensaku benchmark README https://github.com/yjid/kensaku · Raycast-vs-Spotlight 2026 comparisons https://www.devtoolreviews.com/reviews/raycast-vs-alfred-vs-spotlight · https://nexreview.com/raycast-vs-spotlight-2026/
- Voice/privacy: Gboard privacy https://support.google.com/gboard/answer/12373137 · on-device Whisper dictation https://github.com/miwixyz/Tippi/blob/main/README.md · Android voice keyboard roundup https://github.com/danielrosehill/Android-Voice-Keyboard-Roundup/blob/master/README.md
- Prior oG research: `docs/research/01-competitive-ux.md`, `docs/research/07-design-direction.md`, `docs/research/09-implementation-plan.md`, `docs/design/README.md`.
