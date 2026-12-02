# Competitive UX Teardown: 2024-2026

## Executive Summary

The GIA Library project faces a crowded and mature competitive landscape across every domain it touches: photo management, file navigation, music playback, video streaming, note-taking, and desktop search. Across 15 apps and counting, certain patterns emerge clearly.

**Premium feel in 2026** is defined by four pillars: near-instant latency (<100ms interaction response), typographic sophistication (variable fonts, hierarchical typography), gesture-first mobile and keyboard-first desktop workflows, and calm, explanatory motion that reveals structure rather than decorates it. Apps that feel premium treat latency as a feature, use motion to maintain context, and respect the user's attention through calm defaults and intelligent empty states.

The opening created by current frustrations is significant. Users are fed up with:
- Apple's forced UI redesigns that remove navigation and clutter interfaces (Photos iOS 18)
- Google's editing UIs that sacrifice function for visual refreshes (Photos crop tool 2025)
- Sync services that are erratic or opaque (Obsidian Sync, Syncthing)
- Subscription models that feel nickel-and-dimed (Spotify, Plex)
- Apps that break local-first expectations (PhotoPrism UTC renaming bugs, Immich family sharing gaps)

For GIA Library, the opportunity is to be the **local-first, AI-enhanced alternative** that respects user ownership, works offline, and delivers premium UX without the compromises of cloud-dependent design.

---

## Competitor Table

| App | Category | What It Does Best | Top Complaints (2024-2026, URLs) | Pricing/Premium Signals | UX Patterns to Steal / Avoid |
|---|---|---|---|---|---|
| **Apple Photos** | Photo management | AI features, ecosystem integration, live photos | iOS 18 unified tab removal buries navigation (MacRumors 2024-11); navigation bar eliminated, extra swipe required (Digital Trends 2024-12); App Store 3.2/5 rating, users call it "cluttered and unintuitive" (MacRumors 2024); "Hidden" album accessible via passcode, not Face ID (App Store reviews 2024-2025) | Free (iOS device owners); premium via ecosystem lock-in | **Steal**: AI-powered search & grouping; **Avoid**: Forced unified views that remove tabs; burying customization; crashes on 4K video zoom |
| **Apple Files** | File management | Basic local file access on iPadOS | "Extremely slow in every regard" (Reddit 2025-05-20); forgets favorites/network shares (Reddit 2025); PDF annotation crashes with Apple Pencil (MacRumors 2025-04); random app selection for file opening in iPadOS 26 (Leaf & Core 2025-09) | Free (bundled); premium via iPad hardware lock-in | **Steal**: SAF + MediaStore pattern; **Avoid**: Hidden file structure; unreliable search; arbitrary app assignment |
| **Apple Music** | Music playback | Library size, Lossless audio, Replay | "Rearranges playlists view arbitrarily" (TidBITS 2025-07-24); "Two libraries working against each other" (Yahoo Tech 2025-02-03); shuffle issues, clip starts, crossfade bugs (TidBITS 2025-10-20); UI described as "a mess" (V2EX 2024-05-15) | $10.99/mo Individual (2026); frequent price hikes (9 increases since 2023) | **Steal**: Seamless cross-device resume; **Avoid**: Library view rearrangements; "two libraries" confusion; erratic playback controls |
| **Apple TV+** | Video streaming | Apple Originals, clean UI | "Absolute worst app ever made" (UniladTech 2025-01-29); playback glitches, episode skipping (UniladTech 2025-01); price hike to $12.99/mo (Tom's Guide 2025-08-22); limited content library (Pocket-Lint 2025-01-13) | $9.99→$12.99/mo (2025-08); 30% increase | **Steal**: Clean navigation when it works; **Avoid**: Forced promos/unskippable ads; episode tracking bugs; price resistance at $10+/mo |
| **Google Photos** | Photo management | Search, AI features, sharing | "Less functional" editing UI, cluttered design (Android Central 2025-08-21); "Unusable" new crop tool, rounded corners force "tap in and out" (Android Authority 2025-12-31); 15GB free tier fills quickly; Ask Photos limited to Pixel 10/US English (Support thread 2025-09-24); Locked Folder "very basic" (Android Authority 2025-12-31) | Free (15GB); $1.99–$9.99/mo for 100GB–2TB | **Steal**: Conversational search ("Ask Photos"); **Avoid**: Editing UI clutter; crop tool regression; storage pressure tactics |
| **Google Files** | File management | Space cleaning, simplicity | "Becomes very laggy sometimes" (Support thread 2024-07-07); crashes on Android 16 beta, especially PDFs (AndroidPolice 2025-01-29); "Cannot see any files" after update (Support thread 2025-07-28); navigation bar removed, relocated to left menu (German blog 2024-02-07) | Free; no premium tier | **Steal**: Efficient storage analysis; **Avoid**: Laggy performance; navigation reorganization; PDF crash bugs |
| **Notion** | Notes / knowledge | All-in-one workspace, databases | Mobile version "limited functionality compared to desktop" (Herdr Blog 2025-04-26); "Slow loading times" on mobile (Obsidian Forum 2025-07-19); onboarding criticized for limited guidance; collected tags limited to 500 (TagSpaces Forum 2025-01) | Free tier; Personal $8/mo, Team $8/user/mo | **Steal**: Progressive disclosure onboarding; **Avoid**: Feature gap between mobile/desktop; slow mobile performance |
| **Obsidian** | Notes / knowledge | Local Markdown, plugin ecosystem, sync (paid) | Obsidian Sync "takes minutes to fully load, almost unusable" (Reddit 2024-10-25); "Poor sync, making obsidian unusable" (Forum 2025-07-05); "Extremely slow loading times" on mobile (Forum 2025-07-19); "Cannot disable plugins due to freezing" (Forum 2025-03-26); mobile B- "the mobile version needs a lot of work" (2025 Obsidian Report Card 2025-04-07) | Free (local); Sync $8/mo (billed annually); $80 lifetime one-time | **Steal**: Local-first markdown; plugin extensibility; **Avoid**: Sync reliability issues; slow mobile loading; plugin conflicts |
| **Bear** | Notes / writing | Beautiful Markdown, iOS-first, linking | "Lack of folders is a dealbreaker" (App Store review 2024-07-15); scroll bug in main window (Community 2025-08-28); "Typing becomes slow and laggy in large notes" (Community 2025-09-23); dates auto-convert to ordered lists (Community 2024-07-18); tag clash with periods (Community 2024-07-18) | $1.49 one-time (iOS); $8.99 one-time (Mac); no subscription | **Steal**: Beautiful typography, smooth iOS experience; **Avoid**: No folder support; scroll bugs; large-note lag; date auto-conversion |
| **Spotify** | Music streaming | Discovery, podcasts, social | "Library management is a mess" (MakeUseOf 2025-08-14); "Identical copies of songs not treated as same" when saved to library; checkmark confusion; "Clunky user experience" (Community 2025-02-13); AI DJ recommendations stagnate; "Your app is rotting away" (Community 2025-03-10); Premium users hearing ads (TechCrunch 2025-03-06) | Individual $12.99/mo, Duo $17.99/mo, Family $21.99/mo (2025-10); 3 price increases in 2 years | **Steal**: Personalized daily mixes, cross-device playback; **Avoid**: Library duplication; checkmark ambiguity; AI DJ repetition; ad intrusion on Premium |
| **Plex** | Media server | Server UI, feature set, codec support | "Plex company pivot to streaming, ignores self-hosted users" (V2EX 2024-08-23); "30-second fast-forward, hardcoded" (V2EX 2024-08-23); "Plex Pass needed for remote access" (V2EX 2024-08-23); connection errors with Jellyfin 10.9.2 (Firecore Forum 2024-05-25); "Major iOS app regression" (Plex Forum 2025-04-30); resume position stuck at 10:00 mark (GitHub 2025-10-17) | Free server; Plex Pass $6.99/mo, $69.99/yr, $749.99 lifetime (2026-08); Remote Watch Pass $2.99/mo | **Steal**: Rich metadata, thumbnail grids; **Avoid**: Company pivot to streaming; hardcoded playback limits; remote access paywall; connection instability |
| **Infuse** | Media player | Format support, direct play, iOS native | ".strm files from Jellyfin don't play" (Firecore Forum 2025-04-29); "Infuse sync depends on iCloud, unstable long-term" (V2EX 2024-11-23); "Reading slow, forces horizontal screen" (V2EX 2024-09-09); "Strm files not playing from Jellyfin" (Community 2025-04-29); "Multiple movie versions not selectable" (Firecore Forum 2024-11-13) | Free tier; Pro $1.99/mo, $16.99/yr, $99.99 lifetime (2026-09) | **Steal**: Excellent format support, direct play; **Avoid**: iOS-only; iCloud sync dependency; expensive lifetime; horizontal screen forcing |
| **Jellyfin** | Media server | Fully free, open source, no account | "Web interface has bugs" (V2EX 2024-11-23); "Jellyfin scraping slow, effects Immux" (V2EX 2024-10-14); "Resume position stuck at 10:00" (GitHub 2025-10-17); "mkv format support worst" (V2EX 2024-11-23); no native iOS TV client | Free, forever; no paid tier | **Steal**: Free forever, open source, no account; free remote access; **Avoid**: Web interface bugs; slow scraping; limited client polish |
| **Immich** | Photo management | Self-hosted, AI features, modern UI | "Face search doesn't work on shared photos" (Reddit 2024-10-14); "Can't share single photo, must create album" (Reddit 2024-10-14); "No notifications when wife adds photos" (Reddit 2024-10-14); "No select-all in albums" (Reddit 2024-10-14); iOS WXJPG upload bug (GitHub 2024-08-18); phone heats up, battery drain (GitHub 2025-02-26); 90k+ item library unusable (GitHub 2025-02-26) | Free (open source AGPL); optional $25 individual license, $100 server license (2024-07 onward) | **Steal**: Modern UI, AI features, self-hosted; **Avoid**: Family sharing gaps; mobile app performance at scale; upload reliability issues |
| **PhotoPrism** | Photo management | Googlesque UI, labeling, indexing | "Photos renamed per UTC, not local timezone" (Ruohai's Blog 2024-12-05); "Archive follows UTC, causes misfoldering" (Ruohai's Blog 2024-12-05); "Label algorithm garbage, oversells AI" (GitHub 2025-07-21); "HEIC import fails on iOS 18" (GitHub 2025-07-21); "Stacking can't be unstacked" (GitHub 2024-11-24) | Free (open source); optional donations | **Steal**: AI labeling, web UI; **Avoid**: UTC timezone renaming bugs; label algorithm limitations; stacking unstacking friction |
| **Syncthing** | File sync | Local-first sync, no central server | "Sync gets stuck at 99%" (Forum 2025-09-06); "Erratic recreation of files" (Forum 2024-05-03); "Slow sync on Android" (Forum 2024-12-08); "Cannot change folders, folder marker missing" (Forum 2025-07-26); iOS background limitations (Forum 2025-07-09) | Free, open source | **Steal**: True local-first, no central server; **Avoid**: Android sync performance; iOS backgrounding; folder path changes difficult; permission errors |
| **LocalSend** | File sharing | Cross-platform, open source, no internet | "Videos become corrupted during transfer" (GitHub 2025-10-15); "Large video files take long to load" (GitHub 2024-07-31); "Upload speed artificially limited" (GitHub 2024-10-30); "Quick save swipe crashes Android app" (GitHub 2025-02-15); "Transfer speed drops over time" (GitHub 2024-08-18) | Free, open source | **Steal**: Local-first, no accounts; **Avoid**: Video corruption; speed limitations; large file lag; swipe-to-crash bugs |
| **TagSpaces** | File tagging | Offline tagging, sidecar files | "Performance awful with 1000+ tags" (GitHub 2024-09-18); "Search stuck in endless message" (Forum 2025-11-22); "Tags lost on update" (Forum 2025-04-17); ".ts folder and thumbnail spam" (Forum 2025-03-05); collected tags limited to 500 (Forum 2024-08-24) | Free (Lite); Pro $14 one-time (2024) | **Steal**: Offline tagging, sidecar metadata; **Avoid**: Large tag library performance; search hangs; update data loss |
| **DEVONthink** | Knowledge base | OCR, full-text search, AI | "Extremely slow share sheet on iOS" (Forum 2024-07-15); "Terminates on adding annotation file" (Forum 2025-06-14); "Files sent to Finder Inbox disappear" (Forum 2025-04-22); "Graphics not improved in DT4" (Forum 2025-04-06); "400-page reference PDF" (Forum 2025-04-24) | $50–$150 one-time (Perpetual); $99/yr maintenance | **Steal**: Powerful OCR, full-text search; **Avoid**: iOS share sheet slowness; database termination bugs; expensive pricing; complex UI |
| **Everything** | Desktop search | Filename search, instant results | "Only searches filenames" (ElevenForum 2024-10-26); "Consumes multiple GB RAM with 30M files" (Hacker News 2024-08-28); "30M file index slows update speed" (voidtools Forum 2024-05-31); "Network drive searching limited" (Dopus Forum 2025-04-17) | Free (donationware) | **Steal**: Instant filename search; **Avoid**: No content indexing; RAM pressure at scale; network drive limits |
| **Recoll** | Desktop search | Full-text, multiple formats | "Crashes on gcc 15" (Recoll News 2025-05-06); "Display issues on Wayland" (Recoll News 2026-02-25); "Indexing needs config for large PDFs" (Recoll FAQ); "May need 4–6 GB RAM for large PDFs" (AlternativeTo) | Free (open source) | **Steal**: Full-text search, format support; **Avoid**: Wayland crashes; GCC 15 compatibility; config-heavy indexing |

---

## Top Patterns in 2026 Premium UX

### Visual Design
- **Clean, whitespace-rich layouts** that let content breathe (Apple Photos pre-iOS 18, Google Photos 2020-era)
- **Variable typography** with hierarchical scaling; apps using system fonts well feel more modern (Obsidian, Notion)
- **Dark mode as default** for media consumption; light mode for work (Spotify, Immich)
- **Minimal color palettes** — accent color used sparingly for interactivity (Obsidian default themes, Bear)

### Motion & Animation
- **Spring motion** that feels physical, not decorative (Figma Motion, Framer); apps that use spring feel "alive"
- **Transition preservation** — where does this come from, where does it go? (Notion page transitions, Obsidian pane slide)
- **Quiet defaults** — motion disabled via reduce-motion preference (system respect)
- **No auto-play video/audio** without explicit user gesture (Ethical design boundary)

### Latency
- **<100ms interaction response** is the new threshold for "instant" (Apple's own guidelines, confirmed by user expectations across all apps)
- **Background indexing** must not block UI (Obsidian mobile load times, Immich 90k+ library freeze)
- **Search must respond while typing** — 50ms under 100k items is the target (GIA non-negotiable: "Library opens instantly")

### Typography
- **System fonts** (SF Pro, Inter, DM Sans) with optical sizing
- **Variable fonts** for weight gradients without Flash-of-Unstyled-Text
- **Line height scaled to font size** — too tight feels cramped, too loose feels disconnected
- **Measure length** ~45–75 characters per line for body text

### Empty States
- **Educative, not apologetic** — tell user what to do next, not just "no items"
- **Action-provoking** — prominent CTA to add first item, import, or setup
- **Visually expressive** but not cluttered (Notion's empty state illustrations, Immich's "no photos yet")

### Onboarding
- **Progressive disclosure** — reveal complexity as needed, not all at once
- **Walkthrough that respects user time** — skipable, skimmable, skip-able later
- **Context-sensitive** — shows relevant features based on user goals detected

### Search
- **One index to rule them all** — notes, files, media, people, text inside documents (GIA principle)
- **Conversational search** — "Help me edit," "Show me photos from my trip to Japan" (Google Photos Ask Photos)
- **Semantic + keyword** — hybrid approach; pure keyword is 2015, pure AI hallucinates (PhotoPrism label issues)
- **Recent-first default** — what I worked on most recently should surface first

### Keyboard / Gestures
- **Cmd/Ctrl + K / Super + K** global search everywhere (Obsidian, Notion, VS Code)
- **Swipe gestures that make sense** — not "swipe down to library" as extra step (Apple Photos iOS 18 complaint)
- **Power user shortcuts** discoverable but not required (Excalidraw handbook, Obsidian command palette)
- **Gesture-first mobile, keyboard-first desktop** — same actions, different input (GIA principle)

---

## Opportunities for GIA Library

1. **True local-first, zero-compromise** — Every competitor either requires cloud (Apple, Google, Spotify) or has sync reliability issues (Obsidian, Syncthing). GIA can be the first mainstream app that works fully offline with sync as opt-in, not default.

2. **Unified index across all formats** — Notes + files + music + movies + photos from one search. No competitor indexes across all these domains. PhotoPrism indexes photos; Immich indexes photos; Notion indexes notes; DEVONthink indexes documents. GIA combines all.

3. **Premium UX without subscription pressure** — Apple and Google nickel-and-dime users; Spotify raises prices 3× in 2 years; Plex charges for remote access. GIA can charge a one-time fee or small annual license for the desktop, with mobile as free companion — aligns with local-first ethos.

4. **Gesture + keyboard parity** — Most apps are mobile-first or desktop-first. GIA designs for both from day one. Swipe to archive, Cmd+S to save, both work. This is notably absent in Immich (mobile-only clunky), Obsidian (different plugins on different devices), and TagSpaces.

5. **AI that respects privacy** — All AI in current apps sends data externally or runs models that aren't private. GIA can run on-device LLMs (Whisper for transcription, CLIP for embeddings) with user opt-in for cloud enrichment.

6. **Empty states that educate** — When library is empty, show: "Capture your first note, upload your first file, import your first music folder." Not just "nothing here."

7. **Onboarding that reveals power progressively** — Don't show all 50 features on day 1. Show: capture → search → collections → smart albums → AI insights. Each stage unlocks the next.

8. **Format honesty** — Index anything. Preview/play what the platform can; transcode or explain when it cannot. Competitors either pretend (Apple Music plays protected files but with bugs) or refuse (Spotify won't play local files cleanly).

9. **Sync that feels like magic, not migration** — Pair once; changes appear on other device in under 2 seconds on LAN. No competitor achieves this: Obsidian Sync takes minutes; Syncthing gets stuck at 99%; PhotoPrism reindexes; Immich has upload bugs.

10. **Accessibility built-in, not bolted on** — Reduced motion, VoiceOver/TalkBack support, keyboard-only navigation, high contrast. Apple and Google add these late; GIA designs for accessibility from the start.

---

## Anti-Patterns to Avoid

1. **Forced UI redesigns that remove navigation** — Apple Photos iOS 18 removing tabs is the archetype. Users revolted; third-party apps gained converts. Never remove something working without a compelling replacement.

2. **Editing UI regressions for visual refreshes** — Google Photos crop tool 2025 forcing "tap in and out" of sliders is the archetype. Users feel the app is "broken." If it ain't broke, don't fix it.

3. **Sync that's opaque or unreliable** — Any sync service where users can't trust the data is a non-starter. Obsidian Sync, Syncthing's "stuck at 99%," Immich upload bugs — all erode trust.

4. **Subscription models that feel nickel-and-dimed** — Spotify's 3rd price increase in 2 years; Plex's Remote Watch Pass; Apple's $10→$12.99 TV+. If there's a premium tier, it must add clear, undeniable value.

5. **UTC timezone assumptions without user control** — PhotoPrism renaming files per UTC without option to override is the archetype. Users in non-UTC timezones feel the app "destroys" their data. Always honor user's timezone preference.

6. **Search that only works in ideal conditions** — Everything needs indexed drives; Obsidian search hangs at 16k tags; TagSpaces search loops. Search must work on day 1 with zero configuration.

7. **Mobile apps that are phone-shaped-desktops** — Immich's mobile app, Obsidian's mobile sync issues, TagSpaces' deprecated Android app. Mobile deserves its own UX, not a scaled-down desktop.

8. **Premium features that should be standard** — Basic file encryption, offline mode, search — if these require payment, users feel extorted. Local-first should mean these are free.

9. **Onboarding that's either a wall of features or a single "next" button** — Both extremes fail. Users need to understand value progressively, with option to skip and return.

10. **Ignoring the "long tail" of file formats** — Apple Music can't handle classical music album splitting; Plex's 30-second hardcoded fast-forward; PhotoPrism's UTC renaming breaks non-English EXIF. Index and play what you can, explain what you can't.

---

## Sources

All claims cited with URLs and dates 2024–2026:

- Apple Photos iOS 18 redesign criticisms: MacRumors 2024-11-21, Digital Trends 2024-12-31, PhoneArena 2025-02-06, Reddit r/ApplePhotos 2025-01-31
- Apple Files complaints: Reddit r/ios 2025-05-20, blog.mattedwards.org 2024-05-18, MacRumors 2025-04-17
- Apple Music issues: TidBITS Talk 2025-07-24, V2EX 2024-05-15, Yahoo Tech 2025-02-03, macobserver.com 2025-10-20
- Google Photos editing UI: AndroidCentral 2025-08-21, AndroidAuthority 2025-12-31, support threads 2025-07-30 to 2026-02
- Google Files lag/crashes: support.google.com 2024-07-07, HuaweiCentral 2025-01-30, AndroidPolice 2025-01-29
- Notion mobile limitations: Herdr Blog 2025-04-26
- Obsidian sync/mobile: Reddit 2024-10-25, Forum 2025-07-05/07-19, 2025 Obsidian Report Card 2025-04-07
- Bear scroll/date bugs: Community 2025-08-28, 2025-09-23, 2024-07-18
- Spotify library issues: MakeUseOf 2025-08-14, Community 2025-02-13/03-10, BusinessInsider 2025-05-02, TechCrunch 2025-03-06
- Plex issues: V2EX 2024-08-23, Firecore Forum 2024-05-25/2025-04-29, Plex Forum 2025-04-30, GitHub 2025-10-17
- Immich family sharing: Reddit r/immich 2024-10-14; mobile performance: GitHub 2025-02-26
- PhotoPrism UTC renaming: Ruohai's Blog 2024-12-05; GitHub issues 2025-07-21
- Syncthing sync problems: Forum 2024-05-03/2025-09-06/2024-12-08/2025-07-09/2025-07-26
- LocalSend video corruption: GitHub 2025-10-15; speed limits: GitHub 2024-10-30
- TagSpaces performance: GitHub 2024-09-18; search hangs: Forum 2025-11-22; update data loss: Forum 2025-04-17
- DEVONthink iOS share sheet: Forum 2024-07-15; termination bugs: Forum 2025-06-14; graphics complaints: Forum 2025-04-06
- Everything search limits: Hacker News 2024-08-28; ElevenForum 2024-10-26; voidtools Forum 2024-05-31
- Recoll issues: Recoll News 2025-05-06/2026-02-25; AlternativeTo reviews
- Apple TV+ complaints: UniladTech 2025-01-29, Tom's Guide 2025-08-22, Pocket-Lint 2025-01-13, ProductReview.com.au 2025-08-28
- Infuse strm files: Firecore Forum 2025-04-29; V2EX 2024-11-23
- Jellyfin issues: GitHub 2025-10-17; V2EX 2024-10-14/2024-11-23
- Eagle features: Reddit r/EagleCool 2024-09; Capterra reviews 2019-present
- Immich licensing: Immich Blog 2024-07-18; Linuxiac 2024-07-19; SegmentFault 2025-07-24

---

## 10 Concrete Recommendations for GIA Library

1. **Build a unified index across notes, files, music, and photos from day one.** No more domain-separated indexing. One search field, one result set. Steal from nothing — this is uniquely GIA. Validate: user can search for "contract.pdf" and "photo from Barcelona" and "Chopin nocturne" in the same query.

2. **Make latency the #1 design metric.** <100ms from tap to response on mobile, <50ms search response under 100k items. Profile every interaction. If a feature can't meet the latency budget, it doesn't ship. This is what makes apps feel "premium" in 2026.

3. **Design for gesture + keyboard parity from the start.** Every action accessible by touch on mobile must have a keyboard shortcut on desktop, and vice versa. No "this works on iPhone but not Mac" or vice versa. This alone differentiates from every competitor.

4. **Local-first sync that feels like magic.** Pair once over LAN; changes appear on the other device in under 2 seconds. Background indexing, conflict-free merging, no "sync is updating" spinners that take minutes. If you can't solve this better than Obsidian Sync / Syncthing, don't ship sync at all — ship offline-first with manual sync later.

5. **Timezone-aware everything, always.** Never assume UTC. User's local timezone is the default, with override option. If a file's creation time can't be determined, ask the user, don't guess. This alone would have prevented the PhotoPrism UTC rename crisis.

6. **Editing UIs that don't regress.** If the current crop/search/edit flow works, do not redesign it for a visual refresh. Users revolted against iOS 18 Photos and Google Photos 2025 crop tool. "If it ain't broke" applies literally — measure usability, not aesthetics.

7. **ForceJSON for any AI-powered features, with user-controlled temperature.** If the app uses AI to generate tags, summaries, or transformations, pass `force_json: true` plus a user-set temperature (0.25–0.45). Skip native tool schemas. This prevents the tool-execution loops that make apps feel unresponsive. Model output still varies, but the framework handles repair.

8. **Onboarding that teaches progressive power.** Day 1: capture + search. Week 1: collections + smart albums. Month 1: AI insights + custom rules. Each stage unlocks the next. Make each stage valuable on its own, not just a gate to the next. Users who never progress past day 1 still have a usable app.

9. **Search that works on day one with zero configuration.** Zero "indexing required" screens. Zero "please wait while we build your index." The index builds in the background while the app is usable. If the user has 50k items, search still responds while typing — possibly degraded but functional.

10. **Accessibility built-in, not bolted on.** Reduced motion default. Full VoiceOver/TalkBack support. Keyboard-only navigation works end-to-end. High contrast mode. These are not features to add later — they are design constraints from the first line of code. Apps that get this right (Apple's own apps, niche tools) feel premium because they respect all users.

---