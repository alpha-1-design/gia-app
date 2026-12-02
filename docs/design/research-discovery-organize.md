# oG — Discovery & Organization UX Research

*Wave R design research. Feeds `docs/design/tokens.css` + Wave U surfaces (Duplicates, Hidden, Needs-attention, Storage, Rules) and Wave S services (`discoveryEngine.ts`, `dedupeService.ts`, `rulesEngine.ts`). Product: **oG** per `docs/research/09-implementation-plan.md`. November 2026.*

---

## 1. Scope & method

Reviewed UX patterns (2024–2026) from: **dupeGuru**, **Gemini 2**, **PhotoPrism**, **AllDup**, **Google Files by Google / Google One storage manager**, **Apple Files / iOS**, and modern file managers (Finder, GNOME Files/Dolphin, MiXplorer-class Android managers, Coxswain/Strata/Runyte desktop managers). Plus a small set of current duplicate/organizer apps used as pattern references (Duplicate File Finder, EasyDup, Duplicate Photo Finder, Anyfeat browser tool, FilesDesk/SortDesk/SmartFiles rules, DropMate).

**Coverage note — HiQuiDri / Reduplicate.** Targeted searches (product name, App Store/Play, vendor pages, 2025–2026) returned **no verifiable product pages** for either name. No patterns are attributed to them here. If they are internal/reference builds, supply a build or URL and this section can be updated; the recommendations below stand without them.

**Baseline invariants (from `09-implementation-plan.md` §6, non-negotiable):** never silently delete; review-before-delete with undo; "possible duplicate" grouping, not silent removal; suggestions require one tap; hidden files surfaced in a Hidden view, never auto-deleted.

---

## 2. Evidence table — what each product actually does

| Product | Detection model | Review / safety model | Steal | Avoid |
|---|---|---|---|---|
| **dupeGuru** | 3 modes (Standard/Music/Picture); filename fuzzy word-match with **Filter Hardness 1–100** (default 80); content = size-group then MD5; music = tag fields; picture = perceptual blocks | Results grouped with **Match %** per row; double-click preview; delete/move/copy; **Reference folders** protect chosen files; sends to system trash; export HTML/CSV | Confidence slider; reference-folder "keep" concept; per-row match %; export for later review | Filename-only scans produce junk; slider semantics undocumented in-app |
| **Gemini 2** | Exact duplicates vs **Similar files** (separate buckets); compares dates, extension, path, play count, bitrate, album, size, dimensions; "difference icons" explain *why* two files match | **Smart Cleanup removes exact duplicates only**; similars are **never pre-selected**; summary screen shows total vs auto-selected bytes; review list with Newest/Oldest selection | The exact/similar split is the single best safety idea in the category; "originals always kept untouched"; difference-parameter chips | Similar-file detection misses edited/metadata-differing files (vendor-tested) |
| **PhotoPrism** | Exact duplicates skipped at index (SHA1 + size); **stacks** group related files: same name+ext, sequential names, same GPS+second, same Unique Image ID / XMP Instance ID | Stacks are non-destructive; primary file chosen; **unstack** is manual per file; sidecar files bound to media; settings changes do **not** auto-unstack | "Related, not duplicate" framing; stacking as a non-destructive grouping; explicit unstack action | Unstack is resource-heavy and order-dependent; settings changes don't retroactively unstack; UTC naming bugs (external complaint) |
| **AllDup** | Many search methods: identical/similar content, similar images, similar audio, same/similar name, same size, same dates, same attributes; EXIF-ignoring image compare | Preview pane for image/text/audio/video; auto-selection commands; **move to Recycle Bin** default; backup folder; hard-link replacement; CSV/TXT export; save/restore scan results | Per-method scan choice; "delete and replace with hard links" (space-safe); result save/restore | Density is overwhelming for introverts; no undo beyond Recycle Bin |
| **Google Files** | Duplicate card = **name + size + content identical only**; background indexing (can lag 24 h–1 week) | **"Original" badge** on the file to keep; Select files → **Move to Trash** (30-day recovery); Clean tab categories (duplicates, large files, old screenshots, unused apps, heavy folders); previews | Original badge; trash not permanent delete; category cards with review; smart suggestions learn over time | Laggy; "cannot see any files" reports; dynamic card that disappears; similar files not found at all |
| **Google One storage manager** | Categories: Trash, Spam, unsupported videos, **large photos/videos**; "Clean up by service"; Drive Storage view sorted largest-first | Per-category **Review** → select → Delete / Move to trash; Drive/Gmail deletes are permanent (explicit warning); trash 30 days | Review-before-delete per category; honest "this is permanent" vs "this goes to trash" distinction | Drive/Gmail permanent delete with no undo; duplicates require manual name-sort hunting |
| **Apple Files / iOS** | No hidden-file support (dotfiles invisible; creating a dot-name errors "reserved for the system"); `Show All Extensions` view option; Recently Deleted album (30 days) | Recently Deleted is the undo layer; nothing silent | 30-day soft delete is the platform norm | Hidden files impossible; no duplicate detection; no batch organization |
| **Desktop managers** (Finder/Dolphin/Nautilus, Coxswain, Strata, Runyte) | N/A (browsing) | **Toggle hidden files** (Ctrl+H / ⌘⇧.); **operation journal with Ctrl+Z up to 20 ops**; **trash → Put Back** to original location; undo checks file unchanged before restoring; "plan review" before applying a batch; whole-disk selection refused | Undo journal + Put Back + plan preview are the gold standard for safe batch ops | Platform trash APIs differ (macOS gives nothing back to apps) |
| **Anyfeat (browser dedupe)** | Exact (SHA-256) / **Very similar** / **Similar** perceptual levels; 64-bit pHash, hamming ≤4 (very similar) / ≤10 (similar); aspect-ratio guard (>12% difference never grouped) | Marks **Best** (highest resolution → sharpest → largest); others ticked; **moves to a `duplicates/` folder, never deletes**; CSV export fallback | Three named similarity levels regroup **without rescanning**; aspect-ratio guard; "move aside, user empties later" | Browser-only; best-copy rule ignores user attachment |
| **Rules organizers** (FilesDesk, SortDesk, SmartFiles, Auto File Organizer, DropMate) | Rule = **When** (file appears / periodic) × **If** (extension, name contains, kind, size, age, MIME) × **Then** (move/copy/rename to `{year}/{month}` path, tag, archive) | **Preview before moving**; History + **Undo**; templates; no rule matches → left in place / inbox; watch folders | When/If/Then rule schema; dated destination templates; preview-before-apply; inbox for unmatched | Auto-delete rules are the dangerous variant; most ship no confidence model |

---

## 3. Cross-cutting principles (distilled)

1. **Separate "identical" from "similar" everywhere.** Gemini 2's exact/similar split, dupeGuru's content-vs-filename scan types, Anyfeat's three levels — the category consensus is that similarity must never share a bucket with byte identity. Users cannot act safely on a mixed list.
2. **Confidence is a first-class UI object, not an internal score.** Match %, match reason chips, and tier labels all appear in the reviewed products. Users need the *reason* (size, hash, dimensions, date, name), not just a number.
3. **The default action is always review; the default selection is "keep one, flag the rest".** Every safe product pre-selects *nothing destructive* or *only exact duplicates*. Similar files are explicitly left unselected (Gemini 2).
4. **Delete means "move to trash" (30-day soft delete) unless the user escalates.** Google Files, iOS Recently Deleted, desktop managers. Permanent delete is a second, explicit step.
5. **Undo needs two layers.** Toast-undo (5–10 s) for one-off actions; an operation journal (Ctrl+Z, ~20 ops) for moves/renames/batches, with Put Back restoring original paths. Undo must verify the file is unchanged and must never overwrite.
6. **Hidden is a view state, not a file property to act on.** Desktop convention is a toggle (Ctrl+H) with a visible indicator; hidden items are excluded by default, never deleted, and their absence is explained.
7. **Organization is rules + preview + one-tap apply, not auto-pilot.** Rule engines that auto-move without preview are the top complaint class. Suggestions must be applicable in one tap and reversible.
8. **An inbox for ambiguity.** Orphans, possible duplicates, stale downloads, unsupported files — everything the engine is not sure about goes to a queue with a reason and a suggested next action, not into a delete flow.
9. **Progressive disclosure.** Introverts: counts + one big "Review" button + presets. Nerds: hashes, tier thresholds, match reasons, rule editor, CSV export, reference folders, hash prefix copy.

---

## 4. Recommendations

### R1 — Duplicates: a 5-tier confidence ladder with explicit labels

Map `dedupeService.ts` output to tiers. Labels are user-facing; internal scores stay in `metadata`.

| Tier | Label (UI) | Detection | Confidence shown | Default selection | Auto-suggest delete? |
|---|---|---|---|---|---|
| **T0** | **Identical** | Full BLAKE3 equality (size-grouped first) | 100% · "same bytes" | Keep 1 (rule), rest flagged | Yes — flagged, still requires confirm |
| **T1** | **Near-identical** | Same decoded image (pHash hamming ≤ 4) / same audio fingerprint / same container decoded stream, different bytes | 95–99% · reason chips (dimensions, format, size) | Keep best, rest flagged | Yes, but only in explicit "Review duplicates" flow |
| **T2** | **Looks alike** | pHash/dHash hamming 5–10; burst adjacency (same second ± 2 s) | 70–95% · "visual similarity" | **Nothing pre-selected** | No — review only |
| **T3** | **Possible duplicate** | Fuzzy filename word-match ≥ 80% (dupeGuru hardness default) or tag-field match | 50–70% · "same name pattern" / "same track" | Nothing | No |
| **T4** | **Same name** | Exact filename, different content | n/a | Nothing | Never |

Rules:
- **Tier names are stable API** — filters, settings, and the inbox all reference them.
- **Aspect-ratio / dimension guard** (Anyfeat): never group images whose aspect ratio differs > 12%, regardless of hash distance. Prevents portrait/landscape false positives.
- **Match-reason chips** on every row (Gemini 2 difference icons): `size`, `hash`, `dimensions`, `date`, `name`, `audio id`. Tapping a chip explains it in one line.
- **Perceptual threshold slider** in Settings (dupeGuru filter hardness, default 80) — nerds only; changing it regroups **without rescanning** (Anyfeat). Recompute from cached fingerprints.
- **Audio**: same fingerprint → T1 ("Same audio"); same tag fields → T3 ("Same track"). Tag-only matches must never be T1.
- **Hash display**: show BLAKE3 prefix (first 12 hex) + full hash in the inspector, with copy. This is the nerd trust signal.

### R2 — Review-before-delete flow (Duplicates surface)

1. **Group list** (not flat): one row per group — thumbnail strip, count, total reclaimable bytes, tier badge, dominant match reason.
2. **Group detail**: side-by-side compare; tapping either side expands to full preview (image / audio waveform / video frame / document page / text). Mobile: swipe between members (the top complaint about duplicate apps is 4-tap compare).
3. **Keep rules (smart select)** — pick exactly one per group:
   - Keep newest / oldest (modification date, **local timezone**)
   - Keep largest / highest resolution / sharpest (variance of Laplacian, only ≥ 400 px)
   - Keep in **reference folder / collection** (dupeGuru reference folders)
   - Keep shortest path / keep in current collection
   - "Keep original folder" = the folder the user picked as trusted
4. **Invariant**: at least one copy always survives. UI shows "1 kept · N flagged" per group; a group with all members flagged is impossible (last flag is refused with a toast).
5. **Original badge** on the kept file (Google Files) — visible in the list and in the inspector.
6. **Two-step commit**: `Review` → summary sheet ("Move 12 files, 340 MB to Trash") → `Move to Trash`. Never a single tap from scan to delete. No rating prompts during delete (recurring complaint).
7. **Empty state**: "No duplicates found. We checked N files by hash and M by visual similarity." plus "Rescan".

### R3 — Undo: three layers

| Layer | Scope | Mechanism | Retention |
|---|---|---|---|
| **A. Soft delete** | Every delete/trash action | Item → `Trash` store, `deletedAt` timestamp, original path recorded; hidden from library views; **Restore** + **Put Back** (original location) | 30 days, then background purge; user can empty early |
| **B. Operation journal** | Move, rename, batch rename, copy, tag, rule-applied moves | Append-only journal (`HistoryRecord {op, from, to, size, mtime, ts}`), **Ctrl+Z / ⌘Z up to 20 ops**, toast `Undo` 5–10 s for one-off actions | Persistent until 20-op cap or explicit Clear History |
| **C. Batch undo** | Any multi-select operation | The batch is one journal entry; undo reverses the whole batch and reports per-item status | Same journal |

Safety semantics (from desktop-manager practice):
- Before undoing, verify the file is unchanged (same size + mtime); if changed, leave it and say why.
- Undo **never overwrites** a file that now exists at the target.
- What undo removes (a copy it created) goes to Trash, not to nowhere.
- Whole-disk / system-dir / `Android/data` selections are refused before anything moves.
- On Android, trash is oG's own trash (scoped storage gives no system trash); on desktop, use the platform trash where it gives items back, else oG trash. **Never claim OS-level recovery we don't have.**

### R4 — Hidden-file discovery

- **Default off** in all library views. Toggle: desktop `Ctrl/Cmd+H`; mobile in view options ("Show hidden files"). When on, a persistent chip `Hidden shown` appears next to the view title (so the state is never ambiguous).
- **Hidden view** (dedicated surface, `discoveryEngine.ts`): dotfiles, dot-directories, `.nomedia` directories, app-private files we can see, and files MediaStore/SAF cannot reach.
- Each row carries a **reason chip**: `dotfile` · `.nomedia` · `app-private` · `not indexed` · `unsupported format`.
- **Honest access messaging** when a location is inaccessible: "This location isn't fully accessible with the current permission. You can still import it via the file picker." (03 §6) — plus the exact paths we could not read.
- **Never auto-delete hidden items**; exclude them from thumbnails, OCR, embeddings, face grouping, and duplicate *deletion* by default. Duplicate detection may include them (T0 only) but the row is badged `hidden` and requires explicit opt-in per group.
- `.nomedia` is honored for media surfacing but the directory itself is listed in Hidden view with reason `.nomedia`.
- Android reality: MediaStore filters `.nomedia` and may or may not index dot-directories; SAF tree crawl + client-side filter is the reliable path (03 §2.1). All-files mode is the power-user path and must be explained as such.
- Desktop: honor `.hidden` files (GNOME/KDE convention) in addition to dot-names; macOS also has the invisible flag.

### R5 — "Where should this go" routing rules (`rulesEngine.ts`)

**Rule schema (When / If / Then), user-editable:**

```ts
interface OgRule {
  id: string; name: string; enabled: boolean; priority: number;
  when: { trigger: 'file-appeared' | 'scan' | 'manual'; paths: string[] };
  if: { match: 'any' | 'all'; conditions: RuleCondition[] };
  then: { op: 'move' | 'copy' | 'tag' | 'collect' | 'rename' | 'review'; dest: string; collection?: string; tags?: string[] };
  stopOnMatch: boolean;
}
type RuleCondition =
  | { kind: 'ext' | 'mime' | 'kind'; op: 'is'|'is-not'; value: string }
  | { kind: 'name'; op: 'contains'|'matches'; value: string }   // matches = regex
  | { kind: 'size'; op: 'gt'|'lt'; bytes: number }
  | { kind: 'age'; op: 'older-than'; days: number }
  | { kind: 'source'; op: 'is'; value: 'screenshot'|'download'|'chat'|'camera' };
```

**Shipped default rules (editable, never auto-delete):**

| Rule | When | If | Then |
|---|---|---|---|
| Screenshots → Screenshots | file appeared / scan | `source: screenshot` OR name contains `screenshot`/`screen capture`/`scr_` | collect `Screenshots` + move to `Pictures/Screenshots/{year}/{month}` |
| Receipts & invoices → Finance | scan | name contains `receipt`/`invoice`/`order`/`payment` and kind is image/document | collect `Finance` + `Documents/Finance/Receipts/{year}/{month}` + tag `Finance` |
| Downloads triage | scan | source download, age > 30 d, not opened | **review** (Needs-attention), never move or delete |
| Installers → Archive | file appeared | ext `.apk`/`.dmg`/`.exe`/`.msi`/`.pkg` | move to `Downloads/Installers/{year}` |
| Large old videos | scan | kind video, size > 500 MB, age > 90 d | review |
| Chat media overflow | scan | source chat, folder count > threshold | review |

Rules:
- **Destination templates** with `{year}` `{month}` `{kind}` `{name}`; folders auto-created; collisions get ` (1)` suffix (never overwrite).
- **Preview plan before apply** (Runyte/Coxswain/SmartFiles): a dry-run list — `12 files → Pictures/Screenshots/2026/11` — with per-row destination, editable, then `Apply`. No rule ever applies without this step (manual rules) or a one-tap `Apply` from a suggestion card (auto rules).
- **No rule matches → Needs-attention (orphan bucket)**, not "leave silently".
- **Rule conflicts**: priority order, optional `stopOnMatch`; show "matched by rule X" on the item so the user can trace it.
- **Nerd surface**: full condition builder, regex, priority drag, per-rule match counts, "test rule on current index" (dry run over existing items).
- **Introvert surface**: 6 preset cards, each `Apply` / `Not now`.

### R6 — Batch operations

- **Selection model**: per-item checkbox · per-group `Select group` · `Select all in view` · smart-select (`All but kept`, `Newest`, `Oldest`, `Largest`) · long-press drag range (mobile) · Shift-range (desktop).
- **Grouped list header** carries group-level actions: `Keep 1` · `Move rest` · `Tag` · `Trash`.
- **Action bar** (sticky bottom on mobile, toolbar on desktop): `Move` · `Copy` · `Tag` · `Collect` · `Trash` — each opens destination picker / preview first.
- **Background queue**: jobs with progress, per-item status (`pending/moved/failed/skipped`), retry, cancel; failures reported with reason (locked file, permission, name collision) and never abort the whole batch silently.
- **Bulk limits**: warn at > 100 items or > 1 GB ("This will move 340 files. You can undo for 30 days.").
- **Never operate on**: whole disks, system dirs, other apps' private dirs, hidden items (unless explicitly included in the selection).

### R7 — Needs-attention inbox

The inbox is the single queue for everything ambiguous. It is a **pointer layer**: rows link to the real item/group; nothing here deletes.

| Source | Reason shown | Suggested action | Default |
|---|---|---|---|
| T2/T3 duplicate groups | "Looks alike · 87%" | Review group | Review |
| Orphaned downloads | "In Downloads 45 days · never opened" | Move to collection / Delete | Review |
| Unreviewed screenshots | "Screenshot · 30+ days old" | Keep / Delete | Review |
| Hidden files (first discovery) | "Dotfile · never opened" | Keep hidden / Show | Keep hidden |
| Unsupported / unreadable | "Can't preview · .xyz" | Import via picker / Ignore | Ignore |
| Rule suggestions | "Matches rule 'Receipts'" | Apply / Not now | Apply (one tap) |
| Large files | "2.1 GB video" | Archive / Delete | Review |

Mechanics:
- Row = icon, title, reason chip, size, age, primary action + `Not now` (+ `Snooze 7d` on mobile).
- Sections with counts; `Mark all read` only for low-stakes sources (large files, stale screenshots) — never for duplicates.
- **Aging**: items escalate visually after 7/30 days; nothing expires into deletion.
- `Apply all safe` exists **only** for T0/T1 duplicate groups and rule suggestions, always shows the exact count and bytes first.
- Empty state: "Nothing needs attention. Your library is in good shape." + last-scan time.
- Mobile: inbox is a tab/badge with unread count; desktop: a rail entry + notification-dot.

### R8 — Storage insights

- Meter in Home/Settings: used / free, by-kind breakdown, **reclaimable estimate** = T0+T1 duplicate bytes + orphan bytes, clearly labeled "you can reclaim up to X by reviewing".
- Top offenders: largest files, largest folders, oldest untouched downloads.
- Every number links to the relevant surface (Duplicates, Needs-attention, Files filtered).
- No scare copy. No "99% full" pressure. Freeing space is always a user action.

### R9 — Persona split (concrete)

| Surface | Introvert default | Nerd toggle |
|---|---|---|
| Duplicates | "Review duplicates (3 groups, 412 MB)" card → guided group walk | Tier filter, threshold slider, hash prefix, match reasons, CSV export, reference folders |
| Hidden | Hidden view off; nothing pushed | Toggle, reason chips, path, "copy path", all-files mode explainer |
| Rules | 6 preset cards, one tap | Rule editor, regex, priority, dry-run tester |
| Inbox | Sections, reasons, one action per row | Bulk filters by reason/age/size, "apply all safe", JSON export |
| Undo | Toast `Undo` | Journal list (20 ops), Ctrl+Z, per-item status |

---

## 5. Anti-patterns to avoid (evidence-backed)

- **Auto-cleanup without preview** — the defining trust failure; Gemini 2's "Smart Cleanup" is safe only because it is exact-duplicates-only and confirm-gated.
- **Pre-selecting similar files for deletion** — Gemini 2 explicitly leaves similars unselected; copy that.
- **Deleting instead of trashing** — Google Files, iOS, desktop managers all default to recoverable delete.
- **Invisible hidden files with no explanation** — Apple Files hides dotfiles with no toggle and no message; the fix is a visible state + honest "not accessible" copy.
- **Stacking that can't be undone cleanly** — PhotoPrism's unstack is manual, order-dependent, and settings changes don't retroactively apply. oG's groups must be pure metadata (never physical restacking), so "ungroup" is always one tap.
- **UTC-based renaming/filing** — PhotoPrism misfiled photos by UTC; oG stores local time (already in the item model).
- **Rating prompts during delete flows** — repeated 1-star complaint.
- **Similarity without an aspect-ratio guard** — portrait/landscape false positives.
- **4-tap compare** — swipe between group members.
- **Claiming OS trash recovery on platforms that don't provide it** (macOS apps, scoped-storage Android).
- **Rules that delete** — rules may move/copy/tag/review; deletion stays a user action in the inbox.

---

## 6. Platform notes (Android / desktop)

- **Android**: MediaStore is the fast path but excludes dotfiles/.nomedia and lags; SAF tree crawl with client-side filters for hidden/discovery; all-files mode is the power-user opt-in and must be explained in the Hidden view (03 §3.2). Duplicates across MediaStore + SAF need a unified `sourcePath` key — dedupe by BLAKE3, not by URI. Trash is oG's own store. Background scans must be WorkManager-bounded (03 §4.1) — never a always-on foreground service for indexing.
- **Desktop**: full access, so hidden view can be complete; use platform trash where it supports restore, else oG trash; offer the 20-op journal + Put Back here first.
- **Sync**: duplicate tiers and rule matches are metadata — sync them with the item, not as separate ops; a T0 group on one device should be T0 everywhere. Never let sync create a second trash.

---

## 7. Metrics to validate (opt-in, no telemetry)

- % of duplicate groups reviewed within 7 days of discovery.
- False-positive rate = `Not a duplicate` taps / groups reviewed (target < 5% for T0/T1, < 15% for T2).
- Undo rate (target < 2% of destructive ops).
- Time from scan-complete to first review action.
- Inbox dwell: items unresolved after 30 days (should trend down).
- Orphan recovery: % of Needs-attention items acted on.
- Rule adoption: presets applied / dismissed.

---

## 8. Open questions

1. Should T1 be auto-flagged on first scan, or wait for the first explicit review session? *(Lean: wait — keeps the first-run calm.)*
2. Trash retention: 30 days fixed, or user setting (7/30/forever)? *(Lean: 30 default, forever optional.)*
3. Do we offer "delete and replace with hard links" for T0 on desktop (AllDup) — space-safe but surprising? *(Lean: no in v1.)*
4. Hidden view: include `.nomedia` *directories* only, or every file inside them? *(Lean: directory rows, expandable.)*
5. Should rules ever be allowed to delete (user-authored, explicit)? *(Lean: no — rules route to review.)*
6. Inbox escalation: push notification at 30 days, or badge only? *(Lean: badge only; introvert default.)*

---

## 9. Sources

**Duplicate finders**
- dupeGuru scanning docs — https://dupeguru.voltaicideas.net/help/en/scan.html
- dupeGuru FAQ (filter hardness, exact-only scan types) — https://dupeguru.voltaicideas.net/help/en/faq.html
- dupeGuru feature/overview — https://dupeguru.net/
- Gemini 2 User Guide PDF (exact vs similar, difference icons, Smart Selection Newest/Oldest, Smart Cleanup defaults) — https://cdn3.macpaw.com/manuals/Gemin-2-User-Guide-29062021.pdf
- MacPaw Gemini 2 (Smart Select learns habits) — https://thesweetbits.com/best-duplicate-file-finder-remover-mac/
- AllDup documentation (search methods, preview, Recycle Bin, hard links, export) — https://alldup.de/en/alldup/documentation/description.php
- AllDup duplicate image finder — https://alldup.de/en/publications/delete-duplicate-files/duplicate-image-finder.php
- Anyfeat browser duplicate photo finder (3 levels, pHash hamming ≤4/≤10, aspect-ratio guard, best-copy rule, move-not-delete) — https://anyfeat.com/duplicate-photo-finder
- Anyfeat safety write-up (best-copy rule, cleanup routine) — https://anyfeat.com/how-to-find-and-remove-duplicate-photos
- Duplicate File Finder Pro (Select by folders, Smart Select priority, Skip List, restore deleted, merge folders) — https://apps.apple.com/us/app/duplicate-file-finder-pro/id962263890
- EasyDup (SHA-256, safe-scan skip lists, keep newest/oldest, QuickLook preview, sort by wasted space) — https://apps.apple.com/th/app/easydup/id6759220925
- Duplicate Photos Fixer reviews (compare friction, delete-all-tap complaint, rating prompts) — https://apps.apple.com/us/app/duplicate-photos-fixer/id966475595
- Crufti duplicate detection guide (size → partial hash → full hash pipeline; confidence tiers) — https://crufti.app/blog/detecting-duplicate-files
- MindGems 2026 duplicate finder test (pHash false positives) — https://www.mindgems.com/article/top-15-best-photo-duplicate-finder-to-delete-duplicate-photos/
- softorino 2026 roundup (safety notes per tool) — https://softorino.com/blog/top-7-duplicate-file-finders-for-mac-windows

**Photo / library**
- PhotoPrism Duplicate Detection — https://docs.photoprism.app/user-guide/library/duplicates/
- PhotoPrism Stacks (stacking criteria, unstack, non-auto-unstack) — https://docs.photoprism.app/user-guide/organize/stacks/
- PhotoPrism Content settings — https://docs.photoprism.app/user-guide/settings/library/
- PhotoPrism Features (duplicates skipped at index; private/archived excluded) — https://www.photoprism.app/features/

**Cleaners / platform**
- Files by Google — Delete duplicate files (Original badge, Move to Trash) — https://support.google.com/files/answer/9764075
- Files by Google community (24 h–1 week indexing lag, similar files not found, Smart Search setting) — https://support.google.com/files/thread/324887919/
- Google One storage manager (review → delete/move to trash; permanent vs trash) — https://support.google.com/googleone/answer/6374270
- Google Drive storage view (largest-first; no built-in duplicate tool) — https://support.google.com/drive/answer/6374270
- Apple Files / hidden dotfiles (StackExchange: not possible; names "reserved for the system") — https://apple.stackexchange.com/questions/439872/
- iPhone Life (Show All Extensions; lock/password hiding) — https://www.iphonelife.com/content/how-to-hide-files-find-hidden-files-iphone-ipad
- Screenshot locations Android/iOS (Pictures/Screenshots, DCIM/Screenshots, Samsung Settings path) — https://appscreenmagic.com/guides/where-to-find-screenshots-android
- Cleanor screenshot cleanup (built-in Screenshots album, 30-day trash) — https://cleanor.app/blog/best-cleaner-app-for-screenshots

**File managers / undo / batch**
- Coxswain undo doc (Ctrl+Z up to 20 ops, per-op undo semantics, unchanged-file checks, Put Back, trash per-platform support) — https://github.com/mwo-dk/coxswain/blob/master/docs/files/undo.md
- Strata Files destructive-actions doc (refusals, selection scoping, trash/put-back, undo journals) — https://github.com/cristipufu/strata-files/blob/main/docs/destructive-actions.md
- Runyte directory buffers (dotfile toggle, hidden entries excluded from plans, `:w` plan review) — https://runyte.com/docs/user-guide/files-and-buffers/directory-buffers/
- GNOME/Dolphin/Nemo/Thunar hidden-file toggles (Ctrl+H, `.hidden`) — https://binadit.com/tutorials/find-and-view-hidden-files-and-dotfiles-on-linux
- Hidden file and hidden directory (Wikipedia: `.hidden`, macOS invisible flag, Windows hidden/system attributes) — https://en.wikipedia.org/wiki/Hidden_file_and_hidden_directory
- MultiCommander selection (Select Newest/Missing/Duplicates, version selection) — https://multicommander.com/Docs/selection
- Entropy (3-pass hash pipeline, batch select-all, Recycle Bin protection, audit trail) — https://github.com/wacim-abdellli/entropy
- dedupe (local Gemini-style finder: keep with Space, undo from row, one confirmed batch with single Undo) — https://github.com/sethsaler/dedupe
- Universal design principles (toast-with-undo 5–10 s; soft delete + 30-day recovery; bulk destructive → soft delete + bulk restore) — https://github.com/Deibler/universal-design-principles/blob/main/plugins/interaction-and-control-principles/skills/forgiveness-undo-and-soft-delete/SKILL.md

**Rules organizers**
- FilesDesk Organize Flow recipes (When/If/Then; screenshots → `{year}/{month}`; receipts → Finance) — https://filesdesk.app/docs/core-features/organize-flow-examples
- Auto File Organizer (Folder Rules; rule actions incl. move/copy/rename/bin) — https://apps.microsoft.com/detail/9pmmd8644988
- SmartFiles Organizer (preview before moving, history, undo, classification) — https://apps.microsoft.com/detail/9nhznxnk5jw3
- AI File Organizer: Offline (rules by ext/name/date/size/MIME, priority order, kNN fallback) — https://play.google.com/store/apps/details?id=com.smartorganizer.app
- DropMate (auto-organize into Documents/Images/Screenshots/Receipts, watch folder, collapsible inbox) — https://apps.apple.com/us/app/dropmate-file-manager/id6759007364

**Inbox / triage patterns**
- SaaS inbox pattern (row contents for triage, unread/selected/urgent states, sorting) — https://www.saasframe.io/patterns/inbox
- Motion inbox best practices (signal layer: catch, act, clear) — https://www.usemotion.com/help/time-management/inbox/concept-inbox/use-case

**Internal**
- `docs/research/00-brief.md`, `01-competitive-ux.md`, `03-android-storage-media.md`, `07-design-direction.md`, `08-product-strategy.md`, `09-implementation-plan.md`
- `AGENTS.md` (local-first, no telemetry, no data loss)

---

*Research-generated. Do not hand-edit for production code changes.*
