# Media Library & Playback UI Research — oG

**Date:** 2026-11-13
**Audience:** oG design + implementation waves (Wave R → Wave U)
**Inputs:** `docs/research/06-media-pipeline.md` (playback/codec/subtitle/lyrics pipeline), `docs/design/README.md` + `docs/design/prototype` (current shell), `docs/research/01-competitive-ux.md`, `docs/research/07-design-direction.md`, `docs/research/09-implementation-plan.md` (personas, milestones, `OgItem.progress`, `useMediaStore`).
**Scope:** Plex, Infuse, Jellyfin, Emby, Spotify, Apple Music / Music.app, mpv, VLC, MPC-HC / MPC-BE, Kodi, and high-end mobile players (2024–2026), mapped to concrete oG surfaces.

---

## 1. Executive summary

- **Library = shelves, not a file browser.** Every strong app leads with a resume shelf ("Continue Watching", "Next Up", "Up Next") and a poster wall; oG's prototype already has the wall and dock, so the gap is shelves, badges, per-item track memory, and a detail sheet with real media facts.
- **The player is two surfaces, not one.** A persistent dock (always reachable, above the tab bar) + a fullscreen now-playing sheet (artwork, scrubber, queue, lyrics). oG's `.dock` / `.nowplaying` are the right bones; add track buttons, lyrics, queue edit, and an info button.
- **Resume is the retention feature.** Plex/Infuse/Jellyfin/Emby all show a progress bar on the poster, a resume shelf, and a "resume or start over" choice. oG's `OgItem.progress` + LAN sync should make resume cross-device, not just per-device.
- **Track selection is a per-item setting.** The best apps remember audio/subtitle choice per movie/series, label tracks with language + codec + channels, and expose a pre-play default. This is a nerdy must-have and a visual non-issue (one gear button).
- **Lyrics are table stakes for mobile music.** Apple Music, Spotify, Retro, Poweramp and Musicolet all show line-by-line synced lyrics; Musicolet even edits LRC and A-B repeats lines. oG's pipeline (USLT → sidecar LRC → LRCLIB → opt-in Musixmatch → Whisper) should surface as a now-playing panel with tap-to-seek.
- **Codec/format info is progressive disclosure.** Visual users get badges ("4K", "HDR", "Lossless"); nerds get an inspector or in-player stats overlay (mpv `i`, Kodi `o`, VLC Codec Information, MPC-HC `Ctrl+4`, Plex "Get Info", Infuse details-page specs). One item, two depths.
- **Gestures are expected, but never the only path.** VLC Android (edge swipes, horizontal seek) and mpv-android (seek/volume/brightness) set the mobile bar; MPC-HC/mpv set the desktop keyboard bar. Every gesture needs a visible control and a keyboard equivalent.
- **Avoid Plex's paywalled/limited playback and Apple/Spotify's library-management churn.** oG's differentiator is honest local playback + remembered settings + zero accounts.

---

## 2. App teardown (evidence)

| App | Library surfaces | Player surfaces | Track / subtitle handling | Lyrics | Codec / format info | Gestures | Main lesson |
|---|---|---|---|---|---|---|---|
| **Plex** | Poster grids; hover play button slides up; detail/pre-play page with progress bar, resolution + audio info, cast, genres; "More Like This"; Collections; Skip Intro (Plex Pass) | Player settings: Quality, Audio Stream, Subtitles, Subtitle Size, Auto Play, Chapters, Play Queue, Repeat/Shuffle; Skip Back 10 s / Forward 30 s; "Get Info" Media Info window (XML for server owner) | Audio/subtitle dropdowns on the details page; defaults follow account language settings; subtitle burn-in may force transcode | None native (music details are album/artist/track list) | Details page shows resolution + audio info; "Get Info" for full media properties | Hover play; mobile tap controls | Rich detail page + resume dialog are the reference; hardcoded 30 s skip and paywalled skip-intro are the warnings |
| **Infuse** | Poster wall; "Up Next" home shelf with configurable sections; "Auto-Select Next" episode; resume badges; details page with file size, bitrate, fps (8.1.7+); Loop/Shuffle via long-press poster or 3-dot menu; direct play, no transcode | Gear button (iOS/macOS) / swipe down (Apple TV) → Subtitles tab, appearance options, audio track, playback speed; OpenSubtitles "Get More…"; imported subtitle files; dual audio track default-flag handling | Strong: embedded + sidecar auto-match (`Movie.srt`, `Movie-en.srt`), download, import, per-format appearance limits | None | Details-page specs (file size, bitrate, fps); no stats HUD (Firecore says direct play gives little to show) | Gear / swipe-down; Apple TV focus engine | Best-in-class direct-play library + subtitle management; weakest on live codec stats |
| **Jellyfin** | Library view tabs (Poster/List/Card/Thumb), filters incl. audio/subtitle languages, collections on details, "Next Up", "Continue Watching", resume progress, watched states; 10.10 adds Media Segments (intro skip) and PGS client-side rendering; 12.x adds chapter names in seek preview + more compact playback info | Player has playback info overlay, audio/subtitle pickers remembered per title/series, trickplay seek thumbnails, external-player handoff, segment skip | Per-title subtitle/audio pickers; selections preserved across transcodes; subtitle rendering client-side for text tracks | 10.10: auto-scrolling lyrics + lyrics editor interface | Playback info overlay (more compact in 12.x); media info in details | Web player mouse/keyboard; TV clients focus-driven | Best free/open feature set; web UI bugs and resume-stuck reports are the caution |
| **Emby** | Libraries, Collections, "Next Up" with optional unwatched counts, "Continue Watching", resume, "Up Next" preview setting, intro skip mode, "Are you still watching?" | User prefs: preferred audio language, play default audio track regardless of language, remember audio track selections, play next episode automatically, skip forward/back length, auto-rewind on resume | "Audio & Subtitles" button during playback; tracks labeled with language/codec; unknown tracks read "Unknown language – track 2"; Media Info section on details | None native | Media Info on item details | TV focus + mobile gestures | The playback-preferences model (remember selections, auto-rewind, skip lengths) is the most complete of the server apps |
| **Spotify** | Library grid/list, playlists, "Enhance", daily mixes; queue edit mode; no codec surface | Now Playing view: artwork, progress, shuffle/repeat, queue (Now playing / Next from / Next in queue / Next up), sleep timer in queue; swipe up from Now Playing for lyrics | None (streaming) | Swipe up from Now Playing; line-by-line real-time scroll; full-screen share view; Musixmatch-sourced | None | Swipe-up lyrics; queue drag/swipe | Queue model (auto "next from" + manual "next in queue") and lyrics gesture are the steal; library duplication/checkmark ambiguity is the avoid |
| **Apple Music / Music.app** | Library tabs (Albums grid, Artists list→albums, Songs list, Downloaded), playlists, "Listen Now"; lossless/spatial badges; no codec inspector for local files | Now Playing artwork-first; time-synced lyrics (tap a line to jump); "Playing Next" queue with Play Next / Play Later; AutoPlay queue; drag reorder + swipe remove + Clear Queue; MiniPlayer (hover controls, lyrics, queue) and Full Screen Player (artwork + lyrics) | None for local files beyond system track picker | Time-synced lyrics, tap line to jump; full-screen lyrics; user-entered lyrics for local files | None meaningful | Tap/scroll lyrics; queue drag | Queue semantics (Play Next vs Play Later + AutoPlay) and lyrics-first now playing are the steal; "two libraries" confusion is the avoid |
| **mpv** | None (file/playlist driven) | OSC (`modern`/`slim`/`bottombar`/`topbar`) with precise seek; `j`/`J` subtitle track, `#` audio track, `v` sub visibility, `z`/`Z` sub delay, `Ctrl++/-` audio delay, `l` A-B loop, `[`/`]` speed, `.` frame step, `f` fullscreen, `s` screenshot, `q`/`Q` quit / quit-watch-later; Lua `select.lua` picker for tracks/chapters/files/devices | `--aid`, `--sid`, `--secondary-sid`, `--audio-file`, `--sub-file`, `--sub-auto=exact|fuzzy`; libass styled subs | None native (Lua/OSD) | Stats overlay `i` (timed) / `I` (toggle) with pages 1 usual, 2 frame timings, 3 cache, 4 key bindings, 5 selected tracks, 0 internal; CPU-heavy | Mouse + keyboard; Android port adds touch gestures | The nerd gold standard: text config + stats overlay + Lua pickers; no library, weak touch UX |
| **VLC** | Media library (4.0), playlist, network shares | Advanced Controls (frame-by-frame, record, A-B loop, snapshot); Tools → Media Information / Codec Information; track synchronization; effects/filters; resume + restore of audio/subtitle selection | Bottom-left Audio & Subtitles window; audio delay widget ("sound heard / sound spotted"), subtitle file picker + download, disable track | None native | Tools → Codec Information (codec, bitrate, resolution, fps); Media Information tabs | Mobile: left-edge vertical brightness, right-edge vertical volume, horizontal swipe seek, double-tap sides skip; desktop mouse/keyboard | Gesture set is the mobile reference; codec info is one menu deep; 4.0 UI modernizes the shell |
| **MPC-HC / MPC-BE** | None (file/playlist driven) | Minimal chrome; `View` → Information `Ctrl+3`, Statistics `Ctrl+4`, Status `Ctrl+5`, Subresync `Ctrl+6`, Playlist `Ctrl+7`; `Alt+Enter` fullscreen; dark/light themes; seekbar height; save thumbnails; per-file settings; LAV Filters + MediaInfo components | Subtitle menu (BE separates external/internal), preferred audio/subtitle language, load external audio/subtitle, VSFilter handling | None | `View → Statistics` overlay + MediaInfo properties; renderer selection in options | Keyboard-first, mouse | Proof that a dense, keyboard-driven info overlay beats a pretty library for nerds; BE adds filter priority + better subtitle menu |
| **Kodi** (bonus reference) | Poster/banner/card/thumb view types, "In Progress", "Next Up", unwatched counts, skin ecosystem (Estuary, Aeon Nox) | OSD with audio/subtitle settings, chapter marks, seek | Audio/subtitle track pickers, subtitle delay, fonts | Add-on dependent | Codec info overlay `o` (Player Process Information: video/audio codec, resolution, fps, decoder, HDR) | Remote/keyboard + touch skins | The poster-wall + codec-overlay reference; skin system shows how far theming can go |
| **High-end mobile** (Neutron, Poweramp, foobar2000, mpv-android, VLC, Plexamp, Musicolet, Retro, USB Audio Player PRO) | Folder browsing + library; smart playlists; tag editors | Persistent/notification player; queue; sleep timer; widgets | Track pickers where applicable; Neutron/Poweramp DSP + ReplayGain + gapless + crossfade | Poweramp synced/plain lyrics; Retro synced lyrics over cover + 10+ now-playing themes; Musicolet create/edit LRC, A-B repeat lines, per-song lyrics source | Neutron small info strip under progress (sample rate/bit depth); Poweramp/foobar show technical properties; mpv-android stats overlay | mpv-android + VLC gestures; Poweramp/Neutron audiophile settings | Mobile nerds expect bit-perfect/DSP/technical readouts; mobile visuals expect themed now-playing + synced lyrics |

### Notable details worth copying

- **Plex resume dialog** — if a resume point exists, offer "Resume from 23:14" vs "Start from beginning" before playback ([Plex support](https://support.plex.tv/articles/200392226-plex-web-app-player/)).
- **Plex detail page** — audio/subtitle dropdowns, resolution + audio info, visual progress bar under the poster ([Plex support](https://support.plex.tv/articles/202462186-viewing-item-details/)).
- **Plex player menu** — Quality, Audio Stream, Subtitles, Subtitle Size, Auto Play, Chapters, Play Queue, Repeat/Shuffle, Get Info (Media Info + XML) ([Plex support](https://support.plex.tv/articles/200392226-plex-web-app-player/)).
- **Infuse settings** — Up Next list sections, Auto-Select Next, Resume Playback, Subtitles display default, skip between videos ([Firecore](https://support.firecore.com/hc/en-us/articles/360015608854-Settings-Overview)); sidecar subtitle auto-match + OpenSubtitles + appearance ([Firecore](https://support.firecore.com/hc/en-us/articles/215090967-Using-Subtitles)); details-page file size/bitrate/fps ([release notes](https://community.firecore.com/t/infuse-8-1-7-now-available/55723)).
- **Jellyfin 10.10** — Media Segments/intro skip structure, library tabs, audio/subtitle language filters, PGS client-side rendering, auto-scrolling lyrics + lyrics editor ([release post](https://jellyfin.org/posts/jellyfin-release-10.10.0/)); **12.x** — chapter names in seek preview, more compact playback info ([release post](https://jellyfin.org/posts/jellyfin-release-12.0/)).
- **Emby prefs** — preferred audio language, play default regardless of language, remember audio selections, auto next episode, up-next preview, skip lengths, auto-rewind on resume, intro skip mode, "Are you still watching?" ([Emby docs](https://emby.media/support/articles/apps/common/User-Prefs-Playback.html)).
- **Apple Music queue** — Play Next vs Play Later, drag reorder, swipe remove, Clear Queue, AutoPlay queue, transfer to HomePod ([Apple support](https://support.apple.com/en-us/109336)); lyrics are time-synced and tappable, full-screen player shows artwork + lyrics ([Apple support](https://support.apple.com/en-us/108960), [guide](https://www.documentarytube.com/blog/how-to-view-apple-music-lyrics-in-fullscreen-on-a-mac/)).
- **Spotify queue** — Now playing / Next from / Next in queue / Next up; drag reorder, swipe remove, Clear, edit mode, sleep timer ([Spotify support](https://support.spotify.com/us/article/play-queue/)); lyrics via swipe-up, line-by-line ([Spotify support](https://support.spotify.com/us/article/lyrics/)).
- **mpv defaults** — `i`/`I` stats, `?` key-binding page, `j`/`J` subtitle, `#` audio, `v` visibility, `z`/`Z` sub delay, `Ctrl++/-` audio delay, `l` A-B loop, `[`/`]` speed, `.` frame step, `q`/`Q` quit/quit-watch-later ([input.conf](https://raw.githubusercontent.com/mpv-player/mpv/master/etc/input.conf), [stats.rst](https://raw.githubusercontent.com/mpv-player/mpv/master/DOCS/man/stats.rst)).
- **VLC mobile** — left/right edge vertical brightness/volume, horizontal seek, double-tap sides skip, audio/subtitle delay widgets, subtitle file picker + download ([VLC docs](https://docs.videolan.me/vlc-android-user/video/video_player.html)); desktop codec info via Tools → Codec Information ([VLC FAQ](https://docs.videolan.me/vlc-user/en/support/faq/faqwindows.html)).
- **MPC-HC** — `Ctrl+3/4/5/6/7` Information/Statistics/Status/Subresync/Playlist, `Alt+Enter` fullscreen, MediaInfo component ([README](https://github.com/media-player-classic-mpc-hc/mpc-hc/blob/main/README.md)).
- **Musicolet** — no internet permission, multiple queues, create/edit LRC, A-B repeat on lyric lines, per-song lyrics source ([store listing](https://galaxystore.samsung.com/detail/in.krosbits.musicolet)).
- **Retro Music** — Material You, 10+ now-playing themes, synced lyrics over cover, tag editor, crossfade, sleep timer ([repo](https://github.com/RetroMusicPlayer/RetroMusicPlayer)).
- **Neutron** — 32/64-bit engine, bit-perfect, 130-band parametric EQ, AutoEq presets, DSP, DSD/MQA, hi-res output, small technical info strip ([Neutron](https://neutroncode.com/apps/player)).
- **Poweramp** — hi-res output, custom DSP/EQ/tone/stereo expand, synced/plain lyrics, tag editor, queue, sleep timer, widgets, themes ([Play Store](https://play.google.com/store/apps/details/Poweramp?id=com.maxmpz.audioplayer)).
- **foobar2000 mobile** — gapless, ReplayGain (playback + scan), Columns UI, tag editing, DSP components, network shares ([App Store](https://apps.apple.com/us/app/foobar2000/id1072807669)).
- **mpv-android** — HW/SW decode toggle, gestures (seek, volume, brightness), libass, secondary/dual subtitles, advanced video settings, stats overlay ([Play Store](https://play.google.com/store/apps/details?id=is.xyz.mpv)).
- **Plexamp** — gapless, loudness leveling, crossfade, Sonic Sage AI mixes, Track/Album Radio, downloads, sleep timer ([Plex](https://www.plex.tv/plexamp/)).

---

## 3. Cross-cutting patterns (what the best do)

### 3.1 Poster wall & shelves

- **Aspect + density.** 2:3 portrait posters; 16:9 backdrop art for heroes. Responsive columns (2–3 phone, 4–6 tablet, 6–8 desktop), 12–16 px gaps, min tile ~120 px. Scroll must stay 60/120 fps at 100k items (virtualize; oG perf budget).
- **Shelves first.** Home leads with "Continue Watching" / "In Progress" / "Next Up" / "Recently Added" / "Because you watched" / genre chips. Plex, Infuse, Jellyfin, Emby, Kodi all do this; it is the single biggest "library feels alive" signal.
- **Poster states.** Hover play button that slides up (Plex); progress bar under the poster (Plex/Infuse/Jellyfin/Emby); watched checkmark or dim (Jellyfin/Infuse); unwatched count for shows/collections (Emby); "Resume 23:14" chip; new/added badge.
- **Quick actions.** Long-press / right-click / 3-dot: Play, Resume, Add to queue, Play Next, Mark watched, Info, Download/Optimize, Delete. Infuse puts Loop/Shuffle here; Plex puts Play/Resume/More.
- **Detail / pre-play sheet.** Poster, title, year, runtime, genres, cast, summary, resolution + audio info, audio/subtitle dropdowns, progress, actions (Play/Resume/Mark watched), "More Like This", collections, trailers/extras. This is Plex's strongest surface and the model for oG's `.sheet`.
- **Sort/filter.** One header row with view toggle (poster/list/card/thumb), sort (title/year/added/duration/rating), filter chips (genre, watched, audio/subtitle language), unwatched-only toggle, A–Z rail (Plex webOS client). Jellyfin 10.10 adds per-library tabs.

### 3.2 Album & artist views

- **Music home.** Recently played hero (oG prototype has this), album grid, playlist row, and — missing in the prototype — an **Artists** entry and **Songs** list.
- **Artist view.** Artist header (image, bio, genres), albums list, "Play all" / "Shuffle all", member/discography grouping; Neutron/Poweramp/foobar also offer folder browse for nerds.
- **Album view.** Big art, album/artist/year/track count/total runtime; track list with number, title, duration, per-track menu (Play, Play Next, Add to Queue, Lyrics, Info); gapless playback; "Play all"/"Shuffle"; playing-row indicator (prototype has this).
- **Badges.** Lossless / Hi-Res / Atmos / explicit / downloaded / bit-perfect, shown as small chips — visual users read badges, nerds tap them for the inspector.
- **Playlists.** User playlists plus smart ones: All Songs, Recently Added, Most Played, Never Played, genre/mood auto-albums. Poweramp/foobar/Neutron all treat smart playlists as first-class.
- **View toggle.** Grid ↔ list ↔ compact list, remembered per surface (prototype Files has this; Music should too).

### 3.3 Now-playing dock + fullscreen player

- **Dock (always on top of tab bar).** Art, title/artist, scrubber with elapsed/remaining, prev/play/next, volume, expand. oG prototype matches; add **audio track**, **subtitle track** (video), **queue**, **lyrics**, and a **player settings** entry.
- **Fullscreen now-playing.** Large artwork with blurred/ambient background (Spotify/Apple Music/Plexamp/Retro), title/artist, scrubber, transport, volume, queue button, lyrics button, "more" menu. Prototype `.nowplaying` is the right layout; add the ambient background and lyrics panel.
- **Player settings sheet.** Audio track, subtitle track, subtitle size/appearance, audio delay, subtitle delay, playback speed, aspect ratio, hardware/software decode (mpv-android), stats/info. One gear, grouped tabs (Infuse/VLC/Plex/Jellyfin all converge here).
- **Auto-advance.** "Play next episode automatically" (Emby), "Auto-Select Next" (Infuse), "Auto Play" (Plex), AutoPlay (Apple Music). Make it a setting, default on for TV, off for music.
- **Crossfade/gapless.** Plexamp/Poweramp/Neutron/foobar treat gapless + crossfade as audiophile basics; oG should expose crossfade (0–12 s) and gapless in settings.

### 3.4 Queue management

- **Two-tier insertion.** Apple Music's **Play Next** (front) vs **Play Later** (back); Spotify's **Next from** (auto) vs **Next in queue** (manual) vs **Next up**. This is the clearest queue model in the industry.
- **Edit mode.** Multi-select, drag reorder, swipe remove, clear queue, undo (Spotify/Apple Music). Show source ("From album X") and total remaining duration.
- **Persistence.** Queue survives app restart and follows resume; "Clear Queue" is a confirmation, not a silent wipe.
- **Calm by default.** No social features, no "friends are listening", no autoplay surprises — the introvert requirement in `09-implementation-plan.md`.

### 3.5 Resume / progress

- **Per-item position** stored locally (`OgItem.progress`) and synced over LAN (CRDT metadata, per `02-sync-architecture.md`).
- **Resume shelf** on Home + progress bar on poster + "Resume or start over" dialog (Plex).
- **Auto-rewind on resume** (Emby: rewind x seconds) — cheap, loved by nerds; avoid Plex's reported "stuck at 10:00" bug by storing exact position and validating it against duration.
- **Watched rules.** Mark watched at a user-set threshold (Plex uses ~90%); allow manual mark/unmark; count only real playback, not previews.
- **Per-item playback memory.** Audio track, subtitle track, subtitle offset, playback speed, last position (Emby/Jellyfin/Infuse/VLC all remember selections).
- **Sleep timer** stops at a chapter boundary when possible (Spotify/Poweramp/Musicolet).

### 3.6 Audio / subtitle track selection

- **Labels, not numbers.** "English · Dolby Digital 5.1", "Spanish · SDH", "Forced", "Unknown language – track 2" (Emby's fallback is the right copy).
- **Pre-play defaults.** Preferred audio language, subtitle mode (off / forced / default), "play default track regardless of language" (Emby); Plex uses account language settings.
- **Per-item memory.** Remember audio/subtitle choice per movie/series (Emby/Jellyfin/Infuse); Jellyfin clients preserve selections across transcodes.
- **During playback.** Dedicated dock/player buttons + settings sheet; list shows language, codec, channels, flags; "Disable" option; external file picker + download (VLC/Infuse); sidecar auto-match by filename (`Movie.srt`, `Movie-en.srt`).
- **Sync offset.** ±5 s in 0.1 s steps (oG pipeline), plus an interactive "sound heard / sound spotted" delay widget (VLC's is excellent).
- **Appearance.** Size, font, color, background, position (Infuse/Emby/Plex); respect embedded ASS styling, don't override blindly.
- **Honesty.** If a subtitle needs burn-in or the codec can't direct-play, say so (oG "any format, honest limits" rule).

### 3.7 Lyrics display

- **Sources (oG pipeline).** Embedded USLT/SYLT → sidecar LRC → LRCLIB → opt-in Musixmatch → on-device Whisper. Cache 30 days; never upload without consent.
- **Views.** Dock single line; now-playing lyrics panel (tap art / lyrics button / swipe up); full-screen lyrics with line-by-line highlight and tap-to-seek (Apple Music/Spotify/Retro); unsynced plain-text fallback.
- **Karaoke.** Word/line highlight driven by LRC timestamps (oG pipeline §6.4); reduced-motion fallback.
- **Nerd touches.** Create/edit LRC (Musicolet), per-song lyrics source, copy/share a line, A-B repeat on a lyric line (Musicolet).
- **Privacy.** On-device only; Musixmatch is opt-in and identified as a network feature.

### 3.8 Codec / format info surfaces

- **Visual depth (default).** Badges on posters/details: 4K, HDR, Dolby Vision, Lossless, Atmos, Hi-Res. No raw tables.
- **Nerd depth (one tap).** Media info sheet: container, file size, video codec/profile/level, resolution, fps, bitrate, HDR format, audio codec/channels/bitrate/sample rate, subtitle tracks, source path. Infuse added file size/bitrate/fps to details; Plex shows resolution + audio info; VLC has Codec Information; MPC-HC has Statistics; Kodi has `o`; Plex has Get Info/XML.
- **In-player stats overlay.** mpv `i`/`I` pages (frame timings, cache, selected tracks, key bindings) and Kodi's Player Process Information are the references; Jellyfin 12.x makes its playback info compact. Show decoder (HW/SW), dropped frames, bitrate, audio delay, cache.
- **Technical strip.** Neutron's small info strip under the progress bar (sample rate/bit depth) is the right always-on nerd touch.
- **Copy/export.** Copy codec summary; export media info (Plex XML for server owner is the model); no telemetry.

### 3.9 Gestures & keyboard

- **Mobile player (VLC/mpv-android bar).** Left-edge vertical = brightness; right-edge vertical = volume; horizontal swipe = seek; double-tap left/right = skip; tap = controls; pinch = zoom; long-press = speed (common); swipe down = dismiss.
- **Now-playing.** Swipe up from dock to expand; swipe down to dismiss; horizontal swipe on artwork to skip (common in mobile players); tap artwork for lyrics.
- **Lists.** Swipe left reveals actions; long-press enters multi-select (500 ms); drag reorder; pull-to-refresh (oG design system §3.2).
- **Queue.** Drag handle reorder; swipe remove; edit mode multi-select (Spotify/Apple Music).
- **Desktop parity.** Space play/pause; ←/→ seek 5 s; ↑/↓ volume; `Shift` exact seek; `,`/`.` frame step; `[`/`]` speed; `f` fullscreen; `m` mute; `i` info; `q` queue; `?` shortcuts (mpv/MPC-HC/VLC converge here). Every gesture has a button; every button has a shortcut.

### 3.10 Motion & theming

- **Ambient player.** Blurred artwork background, artwork-scale transitions, spring scrubber (Spotify/Apple Music/Plexamp/Retro).
- **Shared element.** Poster → detail → player should feel continuous (Immich-style shared-element, oG design system P4).
- **Tokens.** oG already has the right system: OLED `#07070b` play mode, cyan `#22d3ee` music / amber `#f59e0b` movies, radii 9/12, 140/300/320 ms motion, full reduced-motion override. Apply per-surface accent, not per-app chrome.
- **Respect system settings.** Reduced motion, font scale, silent switch, battery saver (pause ambient animations).

---

## 4. Persona expectations — nerdy vs visual (and introvert)

| Expectation | Nerdy | Visual | Introvert |
|---|---|---|---|
| **Library** | Folder browse, sort/filter, tag editor, file properties, hashes, codec inspector | Poster wall, ambient art, themes/accent, shared-element transitions | Calm shelves, no social, private by default, gentle empty states |
| **Now playing** | Track picker, subtitle offset, audio delay, speed, stats overlay, bit-perfect | Big artwork, blurred background, lyrics overlay, minimal chrome | Queue without social, sleep timer, focus mode |
| **Queue** | Play Next / Play Later, order, clear, persisted, per-item memory | Artwork rows, drag reorder, swipe remove | Calm queue, no autoplay surprises |
| **Resume** | Exact position, auto-rewind, per-device sync, watched rules | "Resume 23:14" chip, progress bar on poster | Resume follows you, no nagging |
| **Lyrics** | LRC editor, source selection, unsynced fallback, A-B line repeat | Line-by-line karaoke, full-screen lyrics, tap to seek | Private, on-device, no upload |
| **Info** | Codec/profile/bitrate/sample rate/HDR flags, decoder HW/SW, dropped frames, copy/export | Badges only (4K/HDR/Lossless), tap for details | Trust copy ("stored on this device") |
| **Input** | Keyboard-first, command palette, shortcuts, text config | Gesture-first, 44 px targets, haptics | Few taps, no onboarding walls |
| **Avoid** | Hardcoded skip, hidden settings, no track picker, no codec surface | Dense tables, dated chrome, forced landscape | Social pressure, autoplay, telemetry |

**Where incumbents fail each persona**

- **Nerds:** Spotify (no local codec/track surface), Apple Music (no local codec inspector, queue bugs reported), Plex (30 s hardcoded skip, paywalled skip-intro, mobile codec info thin), Infuse (no stats HUD), Jellyfin (web bugs, resume-stuck reports), VLC (advanced controls buried, "undf" codec), MPC-HC/BE (no library).
- **Visuals:** Plex/Jellyfin/Emby (server-admin chrome, inconsistent mobile polish), MPC-HC/mpv (utilitarian), VLC (dated UI pre-4.0), Spotify (library duplication/checkmark ambiguity).
- **Introverts:** Spotify/Apple (social/autoplay pressure), Plex (streaming pivot), all cloud-first apps (account required).

---

## 5. Recommendations for oG

Priority key: **P0** = ship with the media MVP; **P1** = first polish pass; **P2** = nerdy depth / desktop parity.

| Surface | Recommendation | Priority |
|---|---|---|
| Poster wall | Shelves + responsive 2:3 grid + progress bars + badges + hover/long-press play + detail sheet | P0 |
| Album/artist | Album grid + album detail + artist view + songs list + view toggle + smart playlists | P0 (album), P1 (artist/songs) |
| Dock + fullscreen | Persistent dock with track/queue/lyrics buttons; fullscreen ambient now-playing; player settings sheet | P0 |
| Queue | Play Next / Play Later, edit mode, drag/swipe, clear + undo, persisted | P0 |
| Resume | Per-item position, resume shelf, resume dialog, auto-rewind, watched rules, LAN sync | P0 |
| Track selection | Pre-play language defaults, per-item memory, labeled picker, offset, appearance | P0 (audio/sub pickers), P1 (appearance/editor) |
| Lyrics | Now-playing panel, line-by-line highlight, tap-to-seek, source fallback, LRC editor | P1 |
| Codec info | Badges + media info sheet + in-player stats overlay + technical strip | P1 (badges/sheet), P2 (stats overlay) |
| Gestures | VLC-style player gestures + swipe-up player + queue drag/swipe + full keyboard parity | P1 |
| Persona balance | Badges for visuals, inspector for nerds, calm queue for introverts; no social, no accounts | P0 (principle) |

### 5.1 Poster wall & shelves (P0)

- Home gets a **Continue Watching / In Progress** shelf (movies + episodes) above the fold; add **Next Up** for shows and **Recently Added**.
- Movies module: responsive poster grid (2:3), 12–16 px gap, virtualized; each poster shows a 2 px progress bar, watched check, and "Resume mm:ss" chip when `progress.pos > 0`.
- Hover (desktop) slides up a play button (Plex pattern); long-press (mobile) opens quick actions: Play, Resume, Add to queue, Play Next, Mark watched, Info.
- Detail sheet (extend `.sheet`): backdrop/poster, title, year, runtime, genres, cast, summary, **resolution + audio line**, audio/subtitle dropdowns, progress, actions. Add "More Like This" once recommendations exist.
- Header row: view toggle (poster/list), sort (title/year/added/duration/rating), filter chips (genre, watched), unwatched-only toggle. Remember per surface.
- Empty state: "No movies yet — import a folder" with a single CTA (oG empty-state rule).
- **Acceptance:** 100k posters scroll at 60 fps; resume chip accurate to <1 s; every poster action reachable in ≤2 taps.

### 5.2 Album & artist views (P0 album / P1 artist)

- Music module keeps the recently-played hero and album grid; add **Artists** (list → artist header → albums) and **Songs** (sortable list) tabs, plus grid/list toggle.
- Album detail: big art, album/artist/year/track count/total runtime, "Play all"/"Shuffle", track rows with number/title/duration, playing-row indicator, per-track menu (Play, Play Next, Add to Queue, Lyrics, Info).
- Badges: Lossless / Hi-Res / explicit / downloaded / gapless-capable. Tap → media info sheet.
- Playlists row: user playlists + smart playlists (All Songs, Recently Added, Most Played, Never Played).
- Gapless + crossfade settings (0–12 s) in Music settings; ReplayGain toggle for nerds.
- **Acceptance:** album → track → playing in ≤2 taps; artist view reaches any track in ≤3; badges match file metadata.

### 5.3 Dock + fullscreen player (P0)

- Dock (`.dock`, above tab bar): art, title/artist, scrubber with elapsed/remaining, prev/play/next, volume, **audio track**, **subtitle track** (video only), **queue**, **lyrics**, expand. Active track shown as a small label under the title.
- Fullscreen (`.nowplaying`): ambient blurred artwork background, large art, title/artist, scrubber, transport, volume, queue, lyrics, "more" (sleep timer, speed, aspect, info, share).
- Player settings sheet (gear): Audio track, Subtitle track, Subtitle size/background, Audio delay, Subtitle delay, Speed, Aspect, Decoder (HW/SW), Stats/Info.
- Auto-advance setting: "Play next episode automatically" (default on for TV, off for music).
- Gestures: tap play/pause; double-tap left/right seek 10 s; horizontal swipe seek; left/right edge vertical brightness/volume; swipe down dismiss; swipe up from dock expand.
- **Acceptance:** every gesture has a visible button; audio/subtitle change applies instantly (<300 ms) and is remembered per item.

### 5.4 Queue (P0)

- Implement **Play Next** (insert after current) and **Play Later** (append) in every item menu; queue shows "Now playing / Next in queue / Played" sections (Spotify) with source labels.
- Queue sheet: drag reorder, swipe remove, multi-select edit mode, Clear + undo toast, total remaining duration.
- Persist queue + index across restarts; sync queue/progress metadata over LAN.
- No social, no autoplay by default for music; "AutoPlay" is a settings toggle.
- **Acceptance:** add-to-queue from any surface in ≤2 taps; reorder works with one finger; clear is undoable.

### 5.5 Resume / progress (P0)

- Store `progress.pos` + `updatedAt` per item; sync via CRDT metadata; resume shelf on Home; progress bar on poster; resume dialog ("Resume from mm:ss" / "Start over").
- Auto-rewind setting (0–10 s, default 3 s) on resume.
- Watched threshold setting (default 90%); manual mark/unmark; never auto-delete.
- Per-item memory: audio track, subtitle track, subtitle offset, speed, aspect.
- Validate stored position against duration on load (guard against stale/10:00-style bugs).
- **Acceptance:** resume from phone → desktop within 2 s on LAN; position accurate to <1 s; watched state consistent across devices.

### 5.6 Audio / subtitle track selection (P0 pickers / P1 depth)

- Pre-play defaults in Settings: preferred audio language, subtitle mode (Off / Forced / Default), "play default audio track regardless of language".
- Picker lists tracks with language, codec, channels, flags (SDH/Forced/Commentary); fallback copy "Unknown language – track N".
- Remember selection per item; reset button ("Reset to default").
- External subtitle auto-match by filename; file picker + optional download (opt-in, clearly labeled).
- Sync offset ±5 s in 0.1 s steps, with a "sound heard / sound spotted" widget (VLC pattern) for audio delay.
- Appearance: size, font, color, background, position; respect embedded ASS.
- **Acceptance:** picker reachable in ≤2 taps from dock and player; selection persists across sessions; offset applies without restart.

### 5.7 Lyrics (P1)

- Now-playing lyrics panel: tap art / lyrics button / swipe up; line-by-line highlight from LRC; tap a line to seek; unsynced plain text fallback; full-screen share view.
- Sources in order: embedded USLT/SYLT → sidecar LRC → LRCLIB → opt-in Musixmatch → Whisper; cache 30 days; show source + "update" action.
- Nerd tools (P2): create/edit LRC, per-song source, copy/share line, A-B repeat line.
- Privacy copy: "Lyrics are fetched on-device / stored locally"; Musixmatch is opt-in.
- **Acceptance:** lyrics appear within 1 s of track start when available; highlight tracks position within 200 ms; reduced-motion fallback is static highlight.

### 5.8 Codec / format info (P1 badges + sheet / P2 overlay)

- Badges on posters/details: 4K / HDR / DV / Lossless / Hi-Res / Atmos / SDH.
- Media info sheet (from details + player "Info"): container, file size, video codec/profile, resolution, fps, bitrate, HDR, audio codec/channels/bitrate/sample rate, subtitle tracks, source path, direct-play/transcode status + reason.
- In-player stats overlay (P2, desktop first): decoder HW/SW, dropped frames, bitrate, audio delay, cache — modeled on mpv stats pages / Kodi `o` / Jellyfin playback info.
- Technical strip under the progress bar (Neutron): sample rate · bit depth · codec.
- Copy summary / export media info; no telemetry.
- **Acceptance:** badge → sheet in ≤2 taps; sheet is copyable; stats overlay can be toggled without restarting playback.

### 5.9 Gestures & keyboard parity (P1)

- Mobile: VLC-style edge gestures + horizontal seek + double-tap skip; list swipe actions; long-press multi-select; queue drag/swipe.
- Desktop: full keyboard map (space, arrows, shift-exact, frame step, speed, fullscreen, mute, queue, info, `?` shortcuts) + command palette actions for playback.
- Every gesture has a visible control; every control has an accessible name; 44 px targets; haptics on scrub; reduced-motion override.
- **Acceptance:** keyboard-only playback + library navigation passes; no gesture-only action exists.

---

## 6. oG component map (prototype → ship)

| Prototype component | Keep | Extend |
|---|---|---|
| `.dock` | Art, meta, transport, scrubber, expand | Audio/subtitle/queue/lyrics/settings buttons; active-track label; long-press art |
| `.nowplaying` | Art, title/artist, scrubber, transport, queue | Ambient background, lyrics panel, player settings sheet, gesture layer, info button |
| `.album-grid` / `.album-detail` | Album grid, big art, play all, track rows | Artist view, songs list, view toggle, badges, per-track menu, gapless/crossfade |
| `.movie-grid` / `.poster` | Poster grid, title overlay | Progress bar, watched/resume chips, hover play, long-press actions, shelves |
| `.sheet` (movie details) | Art, meta, genres, actions | Resolution/audio line, track dropdowns, progress, More Like This, media info |
| Search overlay | Grouped results | Media results with art + "Play"/"Add to queue" quick actions |
| Files inspector | Metadata grid | Media metadata + codec summary + "Open in player" |

Store: extend `useMediaStore` with queue (items + index + order), per-item playback settings, lyrics cache state; `OgItem.progress` + `metadata` already carry resume and codec fields.

---

## 7. Anti-patterns to avoid

- **Hardcoded skip intervals** (Plex's 30 s forward) — make skip length configurable; support exact frame step.
- **Resume that sticks or guesses** (Plex 10:00 reports, Jellyfin resume-stuck) — validate position, store exact, offer start-over.
- **Paywalled core playback** (Plex Pass skip-intro/remote) — oG is one-time/local; no feature gates on playback.
- **Library management churn** (Apple Music "two libraries", Spotify duplicate saved tracks) — one index, one library, explicit downloaded-vs-local states.
- **Gesture-only actions** — always a button; always a keyboard equivalent.
- **Raw codec tables as the default** — badges first, inspector on demand.
- **Forced social/autoplay** — calm queue, opt-in autoplay, no social surface.
- **Subtitle burn-in by default** — direct play first; explain when burn-in/transcode is required.
- **Dated chrome** — oG's tokens already beat VLC/pre-4.0 and server-admin UI; keep play mode OLED + artwork-led.
- **Removing navigation** (Apple Photos iOS 18 lesson) — keep the 5-tab/rail structure; add shelves, not new tabs.

---

## 8. Sources

- Plex — item details, player, resume, skip intro, collections:
  https://support.plex.tv/articles/202462186-viewing-item-details/ ·
  https://support.plex.tv/articles/200392226-plex-web-app-player/ ·
  https://support.plex.tv/articles/skip-content/ ·
  https://support.plex.tv/articles/201273953-collections/
- Infuse — settings, subtitles, releases:
  https://support.firecore.com/hc/en-us/articles/360015608854-Settings-Overview ·
  https://support.firecore.com/hc/en-us/articles/215090967-Using-Subtitles ·
  https://community.firecore.com/t/infuse-8-1-7-now-available/55723 ·
  https://community.firecore.com/t/infuse-8-now-available/51308
- Jellyfin — releases and clients:
  https://jellyfin.org/posts/jellyfin-release-10.10.0/ ·
  https://jellyfin.org/posts/jellyfin-release-12.0/ ·
  https://github.com/jellyfin/jellyfin-mpv-shim/blob/master/docs/configuration.md
- Emby — playback preferences, subtitles, media info:
  https://emby.media/support/articles/apps/common/User-Prefs-Playback.html ·
  https://emby.media/community/blogs/entry/569-subtitles-usage-in-emby/
- Spotify — queue, lyrics, 2025 controls:
  https://support.spotify.com/us/article/play-queue/ ·
  https://support.spotify.com/us/article/lyrics/ ·
  https://newsroom.spotify.com/2025-05-07/experience-a-new-dimension-of-music-discovery-with-more-controls-and-enhanced-tools/
- Apple — queue, lyrics, Music.app:
  https://support.apple.com/en-us/109336 ·
  https://support.apple.com/en-us/108960 ·
  https://support.apple.com/guide/music/mus71d7dcfce/mac ·
  https://support.apple.com/guide/iphone/ipha4521ef7d/ios
- mpv — input defaults, stats, interface:
  https://raw.githubusercontent.com/mpv-player/mpv/master/etc/input.conf ·
  https://raw.githubusercontent.com/mpv-player/mpv/master/DOCS/man/stats.rst ·
  https://mpv.io/manual/stable/ ·
  https://github.com/mpv-player/mpv/discussions/14903 (v0.39 select.lua)
- VLC — Android gestures/player, desktop codec info, 4.0:
  https://docs.videolan.me/vlc-android-user/video/video_player.html ·
  https://docs.videolan.me/vlc-user/en/support/faq/faqwindows.html ·
  https://www.techspot.com/downloads/3033-vlc-media-player-beta.html
- MPC-HC / MPC-BE:
  https://github.com/media-player-classic-mpc-hc/mpc-hc/blob/main/README.md ·
  https://github.com/Aleksoid1978/MPC-BE/releases/tag/1.6.8 ·
  https://www.fosshub.com/MPC-BE.html
- Kodi — codec info / player process info:
  https://kodi.wiki/view/Player_process_info ·
  https://kodi.wiki/view/CodecInfo
- Mobile players:
  https://neutroncode.com/apps/player ·
  https://play.google.com/store/apps/details/Poweramp?id=com.maxmpz.audioplayer ·
  https://apps.apple.com/us/app/foobar2000/id1072807669 ·
  https://play.google.com/store/apps/details?id=is.xyz.mpv ·
  https://www.plex.tv/plexamp/ ·
  https://galaxystore.samsung.com/detail/in.krosbits.musicolet ·
  https://github.com/RetroMusicPlayer/RetroMusicPlayer
- Existing oG research: `docs/research/06-media-pipeline.md`, `docs/research/01-competitive-ux.md`, `docs/research/07-design-direction.md`, `docs/research/09-implementation-plan.md`, `docs/design/README.md`.

---

*End of research document. Re-evaluate when oG's media MVP ships (Wave U/S) and when desktop (Tauri) parity begins; the stats overlay and keyboard map should be revisited against the real player stack (ExoPlayer/mpv).*
