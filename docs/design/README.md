# GIA Library — UI/UX design

Design artifacts for a local-first personal library: notes, files, music, movies and documents in one place. This is a **design prototype**, not production code — nothing here is imported by the app.

## Open the prototype

From the repo root:

```bash
npx serve docs/design/prototype
```

Or just open `docs/design/prototype/index.html` in a browser. No build step, no network requests, no dependencies — album and poster art are CSS gradients.

Use the **Desktop / Phone** toggle in the top bar. The layout also switches automatically below 800 px.

## The core decision: one shell, separate surfaces

Not four separate modules, and not one undifferentiated file browser. A single **Library** module with:

- **A shared spine** — navigation, global search, recents, tags, storage, player dock
- **A tailored surface per job** — Notes list + editor, Files browser + inspector, Music library + queue, Movies poster wall + player

Why:

| Concern | One shell | Separate modules |
| --- | --- | --- |
| Search across everything | one index | N searches to build and maintain |
| Navigation clutter | one GIA entry | four or five entries |
| Shared components | cards, tags, player, inspector | rebuilt per app |
| Notes as a daily driver | first-class rail entry | risks feeling bolted on |
| Future (favorites, backup, sync) | once | repeated |

The *feel* still separates: work surfaces stay calm and neutral, media surfaces go dark and artwork-led.

## Visual direction: hybrid work / play

| Mode | Surfaces | Character |
| --- | --- | --- |
| Work | Home, Notes, Files | GIA light palette, dense lists, off-white cards, violet accent |
| Play | Music, Movies | OLED dark, artwork-first, cyan for music, amber for movies |

Both modes share one token set (`tokens.css`), one type scale, GIA's boxy 4/6/9/12 px radii, Lucide-style strokes, and the same spacing rhythm. The accent shifts per section; nothing else does.

## Information architecture

**Desktop:** rail (Home, Notes, Files, Music, Movies) → top bar with global search → content → now-playing dock.

**Mobile:** status bar → compact top bar → content → dock → five-tab bottom nav. The dock is tappable and expands into a full-screen now-playing view.

**One item model** sits underneath every surface:

```
id, kind (note | audio | video | document | image), title, mime,
size, duration, artwork, tags, collection, createdAt, progress, pinned
```

Notes are items with a rich editor. That is what makes unified search, favorites and recents possible later.

## Screens in this prototype

1. **Home** — greeting, continue listening/watching, pinned notes, recent files, quick actions, storage
2. **Notes** — searchable list, pinned state, rich editor, tags, word count, mobile list→editor flow
3. **Files** — folders, filter chips, grid/list toggle, upload, details inspector (bottom sheet on mobile)
4. **Music** — hero, album grid, album detail with track list, playlists, dock, full-screen player with queue
5. **Movies** — featured hero, poster wall with resume progress, details sheet, playback in the dock
6. **Search** — ⌘K / Ctrl-K overlay across notes, files, albums and movies

Interactive in the prototype: navigation, note editing/pinning/creating, note search, file filtering/views/upload/inspector, album browsing and playback (simulated), movie details and playback (simulated), search, keyboard shortcuts, phone/desktop preview.

## Design system notes

- `tokens.css` — work/play palettes, type stacks, radii, motion
- `prototype/prototype.css` — layout and components
- `prototype/app.js` — demo data and interactions
- Typography: DM Sans for UI, a serif stack for note bodies (writing should feel like writing), JetBrains Mono for sizes and timecodes
- Media art is generated with layered CSS gradients so the prototype is fully offline

## Known gaps / next design pass

- Empty, loading, offline and error states are only partly represented
- No light-mode variant for media surfaces yet (intentionally dark-first)
- Notes support bold/italic/heading/list/quote only; no backlinks, folders or attachments in the editor yet
- Movies sheet lacks cast, subtitle and audio-track controls
- Real storage model is out of scope here: web needs OPFS/IndexedDB blobs, Android needs Capacitor Filesystem + MediaStore; the current prototype uses in-memory demo data

## Next steps

1. Review the prototype, pick the navigation depth for mobile (5 tabs vs 3 tabs + Library sections)
2. Lock the item model and storage approach
3. Turn `tokens.css` + components into React components inside `src/components/library/`
4. Add a `library` module to `src/config/appModules.tsx` behind a flag
5. Port Notes first, then Files; media last
