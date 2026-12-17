# GIA v2.4.0.20 — User Manual

GIA (Generative Interface Agent) is a private, local-first AI workspace for students, developers, and creators, built for Android. The browser build is a compatibility target.

## 🌌 Built for Android

GIA is designed for the phone first: one hand, one screen, and your context always with you. The Android app is the primary experience; the browser build exists for compatibility and for trying GIA without installing the APK.

GIA is part of a wider family of tools, but this manual covers the Android app. Every workflow below is written for touch, with a physical keyboard treated as an optional extra.

## 🆕 What's New in v2.4.0.20

| Change | Description |
|-----|-------------|
| **Composio connectors** | One Composio API key gives GIA access to hundreds of apps, with sign-in handled by Composio. Settings → Connections shows whether the key is verified, saved or rejected. |
| **Build pushes to GitHub** | Build can create a GitHub repository and push a project's files to it. |
| **Calendar access** | GIA can read and write your device calendar. Android asks for calendar permission the first time a tool needs it. |
| **Local models behave** | Picking a model on Ollama or LM Studio now turns the provider on and loads the server's real model list, so stale names that returned 404 are gone. Replies from local servers are labelled on-device. |
| **Autonomy goals run** | Goals planned by a model were silently never executed. They run now. |
| **Sturdier terminal** | Switching between Alpine and Ubuntu keeps each distro's data. Finished sessions are ended, and the terminal service shuts down after five idle minutes. |
| **Backups off, credentials protected** | Android cloud backup is off, so API keys and chats are not copied into device backups. Requests that carry credentials are no longer sent through public CORS proxies. |
| **Lighter on battery** | The wake word listener checks audio less often, and the screen orb, Telegram polling, clipboard monitor and live clock pause or slow down when the screen is off or the app is hidden. |
## 🆕 What's New in v2.4.0.18

| Change | Description |
|-----|-------------|
| **One job timeline** | Live work and the finished result now share one timeline. Actions are grouped by what they touched, the plan is a single sentence, and details stay one tap away. |
| **Navigation bar** | The top bar now has a persistent menu button, the GIA wordmark, and the current module, so navigation is always visible. |

## 🆕 What's New in v2.4.0.17

| Change | Description |
|-----|-------------|
| **Message alignment** | Your sent messages now sit next to your avatar instead of floating at the opposite side of the screen. |
| **Hey Jarvis reliability** | If GIA hears the wake word while the app is in the background, a high-priority “Tap to talk” alert now appears even when Android blocks GIA from opening itself. If the system stopped the listener while you were away, it restarts when you reopen the app. |

## 🆕 What's New in v2.4.0.16 Beta

| Change | Description |
|-----|-------------|
| **Attachment preview & circle** | Tap an attachment chip in Chat to open a full preview before sending — read text/PDF contents, or circle a region on a photo to send just that part (edge-snapped). **Reset** restores the original; **Remove** deletes it. |
| **Linux shell tab** | Settings → Root Terminal & Linux Shell → **Shell** runs commands in the on-device Alpine environment with live output, Stop, history and a remembered folder. Full-screen programs (nano, vim, top) are not supported yet. |
| **Hey Jarvis status** | Settings → Voice shows whether the on-device openWakeWord “Hey Jarvis” listener is On, Off or Unavailable, and why. |
| **Whisper download** | Shows a progress bar and failure reason, with Retry and **Delete model** to free the space. |
| **Package install accuracy** | Alpine permission warnings inside the sandbox no longer make a successful install or update look failed. |

## 🧪 What's New in v2.4.0.15 Beta

This is a beta release. Some features are experimental, Android-only, or dependent on provider and device support.

| Change | Description |
|-----|-------------|
| **On-device wake word (Android beta)** | Adds an OpenWakeWord-based “Hey Jarvis” listener using on-device models. It is native Android functionality and is not available in the web build. |
| **Voice notes and assistant orb** | Adds voice-note capture and transcription flows plus a floating orb for assistant status and quick access. Microphone permissions and supported device services are required. |
| **Build Studio** | Adds starter prompts and a visual style carousel to help begin app and website projects. |
| **GitHub project workflow** | Search repositories, optionally configure a GitHub token for private access, clone a repository, and work in its project workspace. |
| **Experimental in-app browser** | Opens web pages and Build previews inside GIA. Page reading and interaction are still in progress and may be limited by the platform or the target site. |
| **Collaboration and planning** | Adds visible collaborative-provider activity and improves structured output handling in Analyst, Exam, and Planner. |
| **Integrations and visual cards** | Adds an Integration Orbit hub and weather/calendar visuals for supported features. |
| **Terminal and settings reliability** | Improves sandbox installation and package handling, settings navigation, and app reliability. |

## 🧠 What's New in v2.4.0.14

| Change | Description |
|-----|-------------|
| **Terminal Full Install now actually finishes** | Full Install ran one `apk add` per package with `--no-cache`, so it re-fetched the package index 21 times; when a large package (build-base) took long enough to hit the native timeout, the process was killed mid-transaction and left the package manager's lock behind, so everything after it failed at once with no explanation. Installs now run as a single batch, clear a stale lock before starting, retry failed packages individually, and show the real error text. |
| **Packages tab installed count fixed** | It showed 0 installed even right after a successful install, because it compared package names against a prefix format that never matches how Alpine actually lists them. |
| **Chat replies are full width** | Assistant replies were boxed into an 85%-wide card with the avatar in a side column, unlike the full-width expanded view. They're now full width, with the avatar moved into the header line above the text. |
| **GIA can check her own website** | New `check_website` tool: loads the live site, lists its sections, and compares the version it shows against this build and the latest release — visible as a step ("Checking GIA website"), not something that happens silently. |
| **Website accuracy** | The "Tool Actions" stat was corrected (35+ → 200+, matching the actual tool registry), and the missing Root Terminal & Linux Shell feature card was added. |

## 🧠 What's New in v2.4.0.13

| Fix | Description |
|-----|-------------|
| **Terminal Full Install — broken zlib** | Full Install could still end with `Error loading shared library libz.so.1: Exec format error`, followed by a cascade of missing-symbol errors from `apk`. The cause was symlink handling: relative targets such as `libz.so.1 → libz.so.1.3.1` were resolved against the top of the root filesystem instead of the folder containing the link, so the real library was never found and an empty placeholder file was written in its place. Symlinks are now resolved relative to their own directory, exactly as the OS does it. |

## 🧠 What's New in v2.4.0.12

| Fix | Description |
|-----|-------------|
| **Chat no longer hangs when a provider stalls** | If a provider stopped sending data mid-answer — rate-limit backoff, a wedged proxy, half-open connection — nothing timed out and the reply froze indefinitely. There's now a guard that watches for silence: 30 seconds between chunks, 60 seconds for the very first byte (a slow start or a long reasoning block is normal and is *not* treated as a hang). A long answer that's still arriving is never cut off. |
| **Terminal Full Install — a linker error that broke every package** | Even with correct code, proot itself couldn't start: it was linked against `libtalloc.so.2` but the bundled allocator was stored as `libtalloc.so`. Android's linker matches dependency names exactly, so every proot launch died with `CANNOT LINK EXECUTABLE`. One mismatch, and it is why *every* package (python3, nodejs, git, …) failed at once. |
| **Mind maps are actually visible** | The agent could generate a perfect mind map and the card would hide it: the root node was drawn at the left edge and clipped off, zoom was applied twice, the "drag" cursor was connected to no handler at all, and "collapse" still left an empty box. Maps now fit your screen, scroll in both directions, drag to pan, and collapse to a single line. |
| **Smart home controls work on a phone** | Smart-home discovery and control were pointed at the desktop companion server, which doesn't exist on a phone — so they always failed. They now run through the on-device terminal like the rest of GIA's tools. |
| **One slow tool can no longer freeze everything** | Tool calls had no timeout, so a single unresponsive tool wedged the whole reasoning loop. Every tool now has a 2-minute ceiling and the model is told which tool gave up. |
| **Wake word: the UI stopped lying** | Settings and docs described a fully working on-device wake word engine. It's currently a stub that reports "disabled in this build" and stops itself, so the toggle is now off by default and visibly disabled rather than pretending to work. |
| **Termux commands no longer hang** | `termux_run` could wait forever. It now has a 30s timeout, and `termux_status` performs a real round-trip probe so it can honestly say READY vs "installed but not ready" (which usually means `allow-external-apps` isn't enabled in Termux). |
| **16 dependency vulnerabilities resolved** | Cleared all outstanding `npm audit` findings (8 high, 8 moderate), including a `pdfjs-dist` major upgrade from 5 to 6. |

## 🧠 What's New in v2.4.0.11

| Fix | Description |
|-----|-------------|
| **Offline Mode that actually works** | One toggle in Settings → Reliability blocks every tool that needs the network, and tells the model *which* tool was blocked and why — so GIA adapts its answer instead of retrying a call that will never be allowed. On-device tools (memory, notes, tasks, clipboard, local files, local ML) keep working. |
| **Real permission system** | Camera, location, contacts, SMS and friends are no longer denied silently by Android. GIA asks the first time a tool needs one, shows an in-app Permissions panel so you can see and change every grant, and reports a clear denial back to the model. |
| **GIA now knows its own interface** | Ask "where do I turn on X?" and `app_map` returns the real path (e.g. *Settings → System & Performance → Voice*) rather than an invented one. The old behaviour was confidently making up menu paths that didn't exist. |
| **Nexus sub-agents actually fire** | The sub-agent tool had a schema/provider mismatch that made delegation fail instantly for anyone not on OpenAI. It now defaults to your *active* provider and falls back to the first enabled one. |
| **Replies no longer freeze mid-stream** | Message rows are memoized, so streaming no longer re-renders every message in the conversation on each token. This was the other half of the "GIA stopped responding" reports. |
| **Local model recommendations** | GIA checks your device RAM and recommends a specific model at the chat entry point, with a warning that an oversized model is the usual cause of local models freezing part-way through an answer. |
| **Terminal Full Install — the actual bug, found** | Every proot fix across the last several releases (unbundled loader, /apex+/vendor binds, PR_SET_DUMPABLE, the Kai binary swap) was applied to the interactive terminal's code path — but "Full Install," and every apk install/search/update action, ran through a **second, separate copy** of the proot-launching logic that none of those fixes ever touched, still using the old broken loader-less, string-based invocation. Consolidated both into one shared method, so there's nowhere left for them to silently diverge again. |
| **Full Install — a linker error that broke every package** | Even with correct code, proot itself could not start: it was linked against `libtalloc.so.2` but the bundled allocator was stored as `libtalloc.so`. Android's linker matches dependency names exactly, so every proot launch died with `CANNOT LINK EXECUTABLE`. One mismatch, and it is why *every* package (python3, nodejs, git, …) failed at once. The bundled binary's `DT_NEEDED` entry is now corrected — see `android/app/src/main/jniLibs/THIRD_PARTY_LICENSES.md` for the exact patch, since it means our copy of that binary is no longer byte-identical to upstream. |
| **Chat no longer hangs when a provider stalls** | If a provider stopped sending data mid-answer — rate-limit backoff, a wedged proxy, half-open connection — nothing timed out and the reply froze indefinitely. There's now a guard that watches for silence: 30s between chunks, 60s for the very first byte (a slow start or a long reasoning block is normal and is not treated as a hang). A long answer that's *still* arriving is never cut off. |
| **One slow tool can no longer freeze everything** | Tool calls had no timeout, so a single unresponsive tool wedged the whole reasoning loop. Every tool now has a 2-minute ceiling and the model is told which tool gave up. |
| **Termux commands no longer hang** | `termux_run` could wait forever. It now has a 30s timeout, and `termux_status` performs a real round-trip probe so it can honestly say READY vs "installed but not ready" (which usually means `allow-external-apps` isn't enabled in Termux). |
| **Mind maps are actually visible** | The agent could generate a perfect mind map and the card would hide it: the root node was drawn at x=0 and clipped off the left edge, zoom was applied twice, "collapse" still left an empty box, and the grab cursor was connected to no handler at all. The map now fits your screen, scrolls in both directions, drags to pan, and collapses to a single line. |
| **Smart home controls work on a phone** | Smart-home discovery and control were pointed at the desktop companion server, which doesn't exist on a phone — so they always failed. They now fall back to the on-device terminal like the rest of GIA's tools. |
| **Wake word: the UI stopped lying** | Settings and docs described a fully working on-device wake word engine. It's currently a stub that reports "disabled in this build" and stops itself, so the toggle is now off by default and visibly disabled rather than pretending to work. |

## 🧠 What's New in v2.4.0.8

| Fix | Description |
|-----|-------------|
| **Terminal Full Install — switched to Kai's proven proot build** | Three prior attempts on the proot binary didn't resolve the underlying `execve`/`ptrace(PEEKDATA)` failures. Rather than keep guessing, adopted the exact proot binaries and invocation pattern from [Kai](https://github.com/SimonSchubert/Kai), a real production Android app doing the same thing (Alpine/Ubuntu via proot, no root). This includes a newer proot build (termux/proot mainline, not the stale fork used before) plus its `libtalloc` dependency, and a rewrite from the fragile "build one giant shell string" invocation to passing arguments directly — removing an entire layer of shell quoting/parsing that could itself have been contributing to the fragility. |

## 🧠 What's New in v2.4.0.7

| Fix | Description |
|-----|-------------|
| **Terminal Full Install — the actual mechanism this time** | Root cause found: Android sets every non-debug app's "dumpable" flag to 0, and `ptrace(PTRACE_PEEKDATA)` — exactly how proot reads/writes a traced process's memory — fails against a non-dumpable process. This is unrelated to bind mounts, proot's own seccomp backend, or which proot binary is used; no proot build can work around its own tracer being denied ptrace access. Now calling `prctl(PR_SET_DUMPABLE, 1)` on our own process before spawning proot, which is inherited down to everything it forks. This is backed by documented Android/kernel behavior, not another guess — but please still test and report the exact output if it's not fully fixed. |

## 🧠 What's New in v2.4.0.6

| Fix | Description |
|-----|-------------|
| **Terminal Full Install — attempt 2** | The previous fix (unbundled loader) solved the "Permission denied" exec wall, but a new error surfaced on-device: `execve` returning "No such file or directory" plus `ptrace(PEEKDATA): I/O error`. Added `/apex` and `/vendor` bind mounts — since Android 10, core runtime libraries live there instead of plain `/system/lib64`, and missing these binds is a documented cause of proot exec failures on modern Android. This is a genuine, evidence-based fix, but the `ptrace(PEEKDATA)` symptom touches a deeper mechanism this may not fully resolve — please test and report back the exact error text if it still fails. |

## 🧠 What's New in v2.4.0.5

| Fix | Description |
|-----|-------------|
| **In-App Updater (for real this time)** | Every prior release (2.4.0.1–2.4.0.4) was signed with a brand-new, throwaway signing certificate generated fresh on each CI run. Android silently refuses to install an APK as an update over an existing install unless the certificate matches — which is why "Install" would spin and then do nothing, no matter how many other fixes landed. Releases now reuse one permanent signing key stored securely in CI, so updates finally install in place. Anyone on 2.4.0.1–2.4.0.4 needs one manual uninstall+reinstall to get onto this baseline; every release after this one will update normally. |

## 🧠 What's New in v2.4.0.4

| Fix | Description |
|-----|-------------|
| **In-App Updater** | Progress bar no longer freezes mid-download, and the Install button actually installs — both were silently broken for the last few releases. |
| **Terminal Full Install** | Fixed `proot error: execve(...): Permission denied` on every guest command. Root cause: Android 10+ blocks running binaries placed in the app's own writable storage; proot's bundled loader was hitting that wall on every single command. Swapped to a build with an Android-adapted, separately-placed loader that avoids it. Package installs (Python, Node.js, git, build tools) now actually work. |

## 🧠 What's New in v2.4.0.3

| Feature | Description |
|---------|-------------|
| **Landing Page Redesign** | Cinematic MockUI with motion graphics + provider brand icons, realistic GIA app mockup, modern design overhaul |
| **Android Widget** | Home screen widget with quick actions, device RAM model recommendation, configurable StatusBar |
| **Lazy-Loaded Modules** | Analyst, Exam, Autonomy, Agents modules load on-demand — faster initial load |
| **Error Boundary** | On-screen error display with copy button — no more white screens |
| **Context Menus** | Right-click/long-press on messages for copy, edit, retry, fork, delete, continue |
| **Session Tree Migration** | Automatic migration + defensive checks for conversation tree structure |
| **Wake Word Fixes** | Crash fixes, WASM threading fallback, 16KB alignment, Proot W^X, SMS receiver hardening |
| **GIAMediaService Rewrite** | Migrated from support lib to `androidx.media` with platform MediaSession API |
| **Accessibility Fix** | Added missing `getInstance()` to GIAAccessibilityService |
| **Chat Stability** | Fixed `useShallow` selector crash, removed duplicate lazy imports |
| **Build Fixes** | Compose BOM 2024.09.00, widget drawable resolution, Capacitor 8 compatibility |
| **Screen Capture Removal** | screen_capture tool removed, hardened parsing pipeline |
| **Discoverability Badges** | AI, Privacy, On-Device, No Backend, Local-First badges added to README |
| **Voice (enhanced)** | Push-to-talk, transcript polishing, TTS; native background wake word engine scaffolded but disabled (coming in a later release) |
| **Message Context Menu** | Right-click or long-press on messages for Copy/Edit/Retry/Continue/Fork/Delete |
| **Conversation Branching** | Tree-based branching from any message — rename, switch, delete branches |
| **Session Forking** | Fork entire session at any message into a new independent session |
| **Autonomous Goals** | Goal creation → auto-decomposition → step execution → self-reflection |
| **Proactive Engine** | Background goal execution during idle time |
| **Scheduled Tasks** | Schedule hourly/daily/weekly AI prompts |
| **Brain Export/Import** | Full memory backup and restore from JSON |
| **Smart Provider Fallback** | Automatic provider failover based on real-time latency/error tracking |
| **Input Guardrails** | Blocks prompt injection attempts and dangerous commands |
| **Output Validation** | Auto-repairs malformed JSON, missing fences, repeated text |
| **Response Caching** | Cache identical requests to reduce API costs |
| **PWA Share Target** | Receive content shared from other apps |
| **Deep Link Support** | `gia://` and `web+gia://` protocol handling |
| **Clipboard Monitor** | Detects copied text with "Ask GIA" button |
| **Device Health Monitoring** | Storage (>75% warn, >90% critical), battery (<30% low, <15% critical), memory pressure alerts — proactive assistant checks |
| **Directions & Maps** | Turn-by-turn OSRM routing with interactive map rendering via `get_directions` + `show_map` |
| **Build & Install Tools** | `build_project` scaffolds, builds, and packages; `install_skill` adds new skills from URL |
| **Memory Tools** | `save_memory` and `forget_memory` with category filtering |
| **Module Resilience** | Exam/Planner/Analyst modules auto-save to localStorage, use cached/fallback data when offline |
| **Network-Aware Retry** | `generateWithRetry` detects offline state, waits for reconnection, gives provider-switch hints |
| **Scheduled Post Auto-Publish** | Due social media posts publish automatically |
| **Hanging Step Detection** | Autonomous steps stuck >5min auto-fail — engine moves to next step |
| **CI Signed APKs** | Release keystore generated during CI — signed release APK ready to sideload |
| **GIA Identity** | Configurable name, personality, tone, focus areas, and proactiveness — shapes every response |
| **On-Device Whisper** | Download local Whisper ONNX model for fully offline speech-to-text |
| **On-Device Vision Models** | Manage captioning, OCR, detection, classification models with confidence threshold and provider fallback |
| **Long-Running Mode** | Screen wake lock + background heartbeat to prevent suspension during long tasks |
| **Auto-Unload Idle Models** | Frees memory by unloading Whisper/Vision/LLM after 10min inactivity |
| **Calendar Integration** | Google Calendar CRUD via OAuth — list, create, update, delete events |
| **Email Integration** | Gmail read/send via OAuth — full inbox management |
| **Bible & Devotion Tools** | Verse of the day, Bible search, daily devotionals, morning briefing |
| **Messaging Platforms** | WhatsApp and Telegram bot messaging with mention-only mode |
| **Gateway Daemon** | 24/7 background listener for Telegram and other gateway operations |
| **Notifications System** | Send, schedule, cancel, and list native push notifications with permission management |
| **Geolocation Tools** | Current position, continuous watching, permission checks — 5 granular tools |
| **Haptic Patterns** | Impact (light/medium/heavy), notification (success/warning/error), and custom vibration — 3 separate tools |
| **Granular Clipboard** | Separate `clipboard_read` and `clipboard_write` tools alongside combined `clipboard` |
| **Granular Share** | `share_content` tool for native share sheet |
| **Device Plugins** | Battery level, device ID, locale, and plugin info tools |
| **RAG Document Listing** | `rag_list_docs` to list all indexed RAG documents |
| **File Editing** | `edit_document` and `download_file` tools for modifying generated files |
| **Sandbox Package Management** | `sandbox_install`, `sandbox_clone`, `sandbox_fs` for package install, git clone, filesystem ops |
| **Full Autonomy Mode** | Executes all tools without approval — per-tool auto-approval configuration |
| **Custom Skill Editor** | Create skills with custom name, system prompt, and tool assignment toggles |
| **Plugin Management UI** | Install plugins from URL or file upload with enable/disable controls |
| **Brain Cloud Backup** | Sync memory to WebDAV or S3-compatible endpoints |
| **Developer Settings** | Token usage display, log level, HuggingFace token, network monitor, cache controls |

## 🛠 Core Modules

| Module | Purpose |
|--------|---------|
| **Chat** | Primary workspace with full agentic tools and visualizations |
| **Build** | Studio for mini apps and websites — project workspaces, sandbox, and live preview |
| **Analyst** | Deep research + data analysis with persistent memory |
| **Writer** | Focused drafting for essays, emails, reports, stories, and study notes, with Markdown export |
| **Planner** | Task management and goal-oriented execution |
| **Exam** | Educational assessment, WASSCE-tuned testing |
| **Settings** | API keys (Engine Room), skills, MCP, plugins, theme, export data |
| **Autonomy** | Autonomous goal management — create, track, and manage AI-executed goals |
| **Agents** | Custom AI personas with private knowledge files, per-agent tools, and self-contained chat |

## 🤖 Tools Available to GIA

Enable **Hands-off Mode** in Settings for fully autonomous operation:

| Tool | Purpose |
|------|---------|
| `web_search` | Real-time DuckDuckGo search with source citations |
| `read_url` | Extract clean markdown from any web page |
| `browser_navigate` | Full JS-rendered page navigation (iframe sandbox) |
| `page_info` | Lightweight page metadata without full fetch |
| `terminal_run` | Execute shell commands in proot+Alpine Linux environment (Android) |
| `code_execute` | Run code via Piston API (Python, JS, C++, more) |
| `http_request` | Make arbitrary HTTP requests (GET, POST, PUT, DELETE) |
| `web_scrape` | Fetch and extract readable content from any URL |
| `data_analysis` | Analyze structured data (CSV, JSON, TSV) with stats and samples |
| `math` | Evaluate mathematical expressions safely |
| `encode_decode` | Base64, URL, and JSON encode/decode |
| `generate_qr` | Generate QR code images from text or URLs |
| `classify_text` | Classify text into categories using on-device local AI |
| `list_available_apis` | List free public APIs available for use |
| `screenshot` | Capture screenshot of any public webpage |
| `local_search` | Search GIA's internal knowledge — notes and memories |
| `send_whatsapp` | Send WhatsApp message with pre-filled text |
| `send_email` | Compose email via device email client |
| `send_sms` | Send SMS directly (Android) or via SMS app |
| `make_phone_call` | Initiate phone call via dialer |
| `share` | Share content to any app via native share sheet |
| `clipboard` | Read from or write to system clipboard |
| `vibrate` | Trigger device vibration/haptic feedback |
| `filesystem_read` | Read files from device storage |
| `filesystem_write` | Write files to device storage |
| `list_files` | List directory contents (mobile) |
| `zip_project` | Bundle project files into .zip |
| `image_generation` | Generate and inline images via DALL-E 3 |
| `sub_agent_call` | Delegate to another AI provider/model for sub-tasks |
| `request_clarification` | Ask user a single clarifying question |
| `switch_module` | Navigate to any module (chat/exam/analyst/writer/planner/settings) |
| `toggle_feature` | Enable/disable web_search, thinking, hands_off |
| `show_notification` | Display a global toast notification |
| `get_environment_info` | Full introspection of GIA identity, capabilities, environment |
| `get_user_location` | GPS location (mobile + browser) |
| `device_info` | Device info: OS, battery, network, display, locale |
| `device_health` | Check storage, battery, memory — call proactively to monitor risks |
| `screen_brightness` | Get/set screen brightness (Android native) |
| `get_contacts` | Search device contacts |
| `open_url` | Open any URL in browser |
| `set_alarm` | Set Android alarm via AlarmManager |
| `get_directions` | Turn-by-turn directions (OSRM) with interactive map |
| `search_places` | OpenStreetMap place search |
| `show_map` | Render interactive OpenStreetMap with markers |
| `wikipedia` | Wikipedia article summaries |
| `weather` | Current weather for any city |
| `define` | Dictionary definitions with examples |
| `github` | Fetch GitHub user/repo/file data |
| `summarize_conversation` | Compress conversation history |
| `forget_memory` | Delete specific memories |
| `export_brain` | Download full brain backup as JSON |
| `import_brain` | Restore brain from backup |
| `task_create/read/update/delete/move` | Full task management |
| `note_create/read/update/delete/toggle_pin` | Sticky notes management |
| `create_goal` | Create autonomous goals |
| `list_goals` | List all autonomous goals |
| `goal_progress` | Get goal progress report |
| `pause_goal` | Pause/resume/cancel a goal |
| `set_autonomy_config` | Configure autonomy settings |
| `save_memory` | Save a fact, preference, or detail to memory |
| `forget_memory` | Delete memories (by key, category, or all) |
| `build_project` | Scaffold, build, and package code projects into downloadable ZIP |
| `install_skill` | Install a new skill from URL or built-in registry |
| `telegram_setup` | Connect Telegram bot + channel |
| `telegram_status` | Check Telegram config status |
| `telegram_channel_info` | Get channel info (title, members, description) |
| `telegram_post` | Post text to Telegram channel |
| `telegram_post_photo` | Post photo to Telegram channel with caption |
| `telegram_stats` | Channel member + admin count |
| `telegram_disconnect` | Remove Telegram config |
| `gateway_add_route` | Add gateway route |
| `gateway_list` | List all gateway routes |
| `gateway_call` | Call API through gateway route |
| `gateway_proxy` | Direct proxy HTTP request |
| `gateway_remove_route` | Delete a gateway route |
| `gateway_toggle` | Enable/disable a route |
| `gateway_stats` | Calls, success rate, avg duration |
| `gateway_logs` | Recent call history per route |
| `sandbox_exec` | Execute commands in Alpine sandbox (Docker/proot) — install packages, run scripts |
| `sandbox_read_file` | Read file from sandbox file system |
| `sandbox_write_file` | Write file to sandbox file system |
| `sandbox_download_url` | Get download URL for a sandbox file |
| `sandbox_status` | Check sandbox health and resource usage |
| `camera_capture` | Take a photo with the device camera |
| `generate_file` | Generate PDF, DOCX, PPTX, or ZIP files from content |
| `edit_document` | Edit an existing generated document |
| `download_file` | Download a generated file |
| `document_read` | Extract text content from PDF, DOCX, PPTX files |
| `rag_search` | Semantic vector search across indexed documents |
| `rag_list_docs` | List all indexed RAG documents |
| `terminal_status` | Check proot terminal session status |
| `terminal_kill` | Kill a proot terminal session |
| `note_toggle_pin` | Pin or unpin a sticky note |
| `clipboard_read` | Read from system clipboard |
| `clipboard_write` | Write to system clipboard |
| `haptic_impact` | Trigger impact haptic feedback (light/medium/heavy) |
| `haptic_notification` | Trigger notification haptic (success/warning/error) |
| `haptic_vibrate` | Trigger custom vibration pattern |
| `share_content` | Share content via native share sheet |
| `geolocation_get_current_position` | Get current GPS position with accuracy/altitude/speed |
| `geolocation_watch_position` | Continuously watch position changes |
| `geolocation_clear_watch` | Stop position watching |
| `geolocation_check_permissions` | Check location permission status |
| `geolocation_request_permissions` | Request location permissions |
| `notifications_send` | Send a local push notification |
| `notifications_schedule` | Schedule a future notification |
| `notifications_cancel` | Cancel a scheduled notification |
| `notifications_pending` | List all pending notifications |
| `notifications_check_permissions` | Check notification permission status |
| `notifications_request_permissions` | Request notification permissions |
| `device_plugin_info` | Get device plugin information |
| `device_plugin_battery` | Get battery level and charging status |
| `device_plugin_id` | Get unique device identifier |
| `device_plugin_locale` | Get device locale and language |
| `sandbox_install` | Install packages in Alpine sandbox via apk |
| `sandbox_clone` | Clone a git repository into sandbox |
| `sandbox_fs` | List files in sandbox filesystem |
| `connector_list` | List all configured API connectors |
| `connector_configure` | Configure an API connector with key |
| `connector_call` | Call an API connector |
| `connector_test` | Test an API connector connection |
| `connector_raw` | Make a raw request via connector |
| `connector_remove` | Remove an API connector |
| `social_list_platforms` | List connected social media platforms |
| `social_connect` | Connect a social media platform |
| `social_disconnect` | Disconnect a social platform |
| `social_oauth` | Start OAuth flow for a social platform |
| `social_create_post` | Create a social media post draft |
| `social_publish` | Publish a social media post immediately |
| `social_schedule` | Schedule a social media post |
| `social_list_posts` | List scheduled/published posts |
| `social_delete_post` | Delete a social media post |
| `social_analytics` | Get per-platform analytics (followers, engagement, impressions) |
| `email_connect` | Connect Gmail via OAuth |
| `email_disconnect` | Disconnect Gmail |
| `email_status` | Check email connection status |
| `email_send` | Send an email |
| `email_list` | List inbox messages |
| `email_read` | Read an email by ID |
| `email_search` | Search through emails |
| `calendar_connect` | Connect Google Calendar via OAuth |
| `calendar_disconnect` | Disconnect Google Calendar |
| `calendar_status` | Check calendar connection status |
| `calendar_list_events` | List calendar events |
| `calendar_create_event` | Create a calendar event |
| `calendar_update_event` | Update a calendar event |
| `calendar_delete_event` | Delete a calendar event |
| `messaging_status` | Check messaging platform status |
| `messaging_setup_telegram` | Set up Telegram messaging |
| `messaging_setup_whatsapp` | Set up WhatsApp messaging |
| `messaging_disconnect` | Disconnect a messaging platform |
| `messaging_send` | Send a message via configured platform |
| `messaging_set_mention_only` | Set mention-only mode for platform |
| `bible_verse` | Get verse of the day or search Bible by reference |
| `daily_devotion` | Fetch daily devotional content |
| `setup_morning_briefing` | Configure daily morning briefing |
| `set_reminder` | Set a personalized reminder |
| `play_music` | Play audio tracks |
| `gateway_daemon_start` | Start the background gateway daemon |
| `gateway_daemon_stop` | Stop the gateway daemon |
| `gateway_daemon_status` | Check gateway daemon status |
| `gateway_daemon_logs` | View gateway daemon logs |

---

## 🐚 Terminal Environment

GIA includes a native **proot Linux** terminal environment on Android, with Alpine and Ubuntu installs kept in separate directories. Switching between installed distributions preserves each one's packages and workspace files; reinstalling a selected distribution replaces only that distribution.

- **Full shell access**: Execute any shell command (bash, sh, etc.) inside a lightweight Alpine Linux container
- **Persistence**: Sessions can be kept alive across multiple tool calls — use `persist: true` to maintain state
- **File system**: Access container file system with disk usage info available
- **Lifecycle**: Sessions auto-terminate after command completion unless persisted
- **Contrast with Piston**: `code_execute` runs code snippets on a remote Piston API server. `terminal_run` gives you a full Linux shell on your device with proot.

## 🏖 Alpine Sandbox

GIA includes a full Linux sandbox environment for running commands, installing packages, and executing scripts:

- **Modes**: Docker (if available) or proot-based Alpine Linux
- **Persistence**: Sessions maintain state across multiple tool calls
- **Package management**: Install packages via `apk` (Alpine's package manager)
- **File system**: Read/write files in the sandbox workspace
- **Download**: Get download URLs for files generated in the sandbox
- **Use cases**: Run Python scripts, compile code, install tools, process data — all in an isolated environment

The sandbox replaces the need for remote code execution services — everything runs locally on your device.

## 📷 Camera Capture

GIA can take photos using your device's camera and analyze them with vision-capable AI models:

- **Capture**: Opens the native camera UI via Capacitor — take a photo or select from gallery
- **Vision analysis**: Captured images are sent to GIA's vision models (Claude, GPT-4o, Gemini, etc.) for description, analysis, OCR, or question answering
- **Privacy**: Images are processed through your configured AI provider — no third-party uploads

## 📄 File Generation

GIA can generate professional documents from markdown content:

| Format | Tool | Description |
|--------|------|-------------|
| **PDF** | `filegen` with format `pdf` | Renders markdown to PDF with formatting |
| **DOCX** | `filegen` with format `docx` | Produces editable Word documents |
| **PPTX** | `filegen` with format `pptx` | Generates slide decks with title/content slides |
| **ZIP** | `filegen` with format `zip` | Bundles specified files into a ZIP archive |

Generated files appear as downloadable links in chat with inline preview.

## 📖 Document Reader

GIA can extract and read content from existing documents:

| Format | Tool | Description |
|--------|------|-------------|
| **PDF** | `document_read` | Extracts text from PDF files |
| **DOCX** | `document_read` | Reads Word document content |
| **PPTX** | `document_read` | Extracts text from PowerPoint slides |

The extracted content appears in chat with format name, file path, and text size — GIA can then analyze, summarize, or respond based on the document contents.

## 🧪 Local AI (On-Device)

GIA can run AI models directly in your browser with no API call needed:

- **Text Classification**: Categorize text into user-defined labels with confidence scores
- **Summarization**: Compress long texts locally
- **Translation**: Translate between languages without any cloud service
- **Embeddings**: Generate text embeddings for semantic search
- **QA**: Answer questions based on provided context
- **On-Device Vision**: Caption images, extract text (OCR), detect objects, and classify scenes — routes between local models and provider APIs automatically

These run via HuggingFace Transformers (WASM) or similar browser-based inference engines. No data leaves your device.

## 🧠 On-Device Generative LLM

Beyond classifiers and embeddings, GIA can run **full generative LLMs locally** on your device:

- **Models**: Qwen2.5 (0.5B, 1.5B, 3B) downloaded through Settings → Local Models
- **Inference Engine**: HuggingFace Transformers WASM — runs entirely in-browser
- **Features**: Streaming text generation, abort support, progress tracking
- **Privacy**: 100% on-device — no API call, no data leaves your phone
- **Use Cases**: Chat, text generation, analysis — all offline

Download models directly through GIA: connect your HuggingFace token in Dev Settings, then tap any model to download.

---

## 🐍 Local Python Execution (Pyodide)

In addition to the remote Piston API, GIA can run Python code **directly in your browser** via Pyodide WASM:

- **Full Python 3.11 stdlib**: `math`, `json`, `re`, `collections`, `random`, `datetime`, etc.
- **Scientific packages**: `numpy`, `pandas`, `matplotlib` (loaded on demand)
- **No server needed**: Everything runs in-browser — zero latency, works offline
- **Use case**: Quick calculations, data transformations, visualizations without API calls

Trigger via the `code_execute` tool — GIA automatically tries local Pyodide when available.

## 📝 Notes Panel

GIA includes a full sticky notes system:

- **Create notes**: Rich text with custom colors
- **Organize**: Tag and pin notes for quick access
- **Search**: Full-text search across all notes
- **AI-managed**: GIA can create, read, update, and delete notes via tool calls (`note_create`, `note_read`, `note_update`, `note_delete`)
- **Access**: Open the Notes Panel from the chat toolbar or via command palette

## 📱 Native Device Integration

GIA can interact with your device directly:

| Action | Tool | Description |
|--------|------|-------------|
| **Make calls** | `make_phone_call` | Opens dialer with number pre-filled |
| **Send SMS** | `send_sms` | Direct SMS on Android (with permission), falls back to SMS app |
| **WhatsApp** | `send_whatsapp` | Opens WhatsApp with pre-filled message |
| **Email** | `send_email` | Opens email client with recipient, subject, and body |
| **Share** | `share` | Native share sheet to any app |
| **Clipboard** | `clipboard` | Read from or write to system clipboard |
| **Vibrate** | `vibrate` | Haptic feedback (light/medium/heavy pulse) |

## 🔊 Voice Overlay

When voice input is active, GIA shows a full-screen **animated voice overlay**:

- **Waveform visualization**: Live audio-reactive bars
- **Ripple rings**: Expanding concentric rings around the microphone icon
- **State indicators**: Visual feedback for listening → processing → done states
- **Triggered by**: Wake word detection or push-to-talk

## 🔄 Network-Aware Retry & Offline Handling

GIA handles network interruptions gracefully across all modules:

- **Automatic queuing**: Tool calls are queued locally when the network is unavailable
- **FIFO replay**: Queued calls replay in order when connectivity is restored
- **Retry logic**: Each queued call has configurable max retries with error tracking
- **Persistence**: Queue survives app restarts (stored in localStorage)
- **Transparent**: GIA continues working — you won't notice the interruption
- **Network-aware retry**: `generateWithRetry` detects offline state (`navigator.onLine`), waits up to 15s for reconnection, provides clear error messages with provider-switch suggestions

### Module Resilience

| Module | Behavior When Offline / AI Fails |
|--------|----------------------------------|
| **Exam** | Questions saved to localStorage — restored on revisit. Hardcoded fallback question bank (Mathematics, English, Science, 10 Qs each) when AI unavailable. Yellow banner indicates cached/offline questions. |
| **Planner** | Plans saved to localStorage across navigation. Scheduled task timers restored on mount; overdue tasks auto-fire. Fallback 7-step plan generated when offline. |
| **Analyst** | Last analysis saved to localStorage, restored on mount. Fallback sample data when AI fails. |

---

## 🎙 Voice Control

### Wake Word System (Android, on-device)

GIA ships a real on-device wake-word listener on Android, built on [openWakeWord](https://github.com/dscripka/openWakeWord) and ONNX Runtime. It is a foreground service: while it is on, Android shows a persistent notification and the microphone is held by GIA. Audio is processed on the phone and never uploaded.

**The only bundled phrase is “Hey Jarvis”.** There is no custom “Hey GIA” model in this build. GIA does not pretend otherwise: Settings > Voice states the bundled phrase, and the old editable “hey gia” field has been removed. A different phrase requires a trained openWakeWord classifier; the engine already accepts a custom `.onnx` model.

#### What happens on detection

1. The service scores 80 ms audio frames with the bundled openWakeWord models.
2. When the score crosses your sensitivity threshold, GIA opens Chat and arms the microphone for your request.
3. If Android blocks GIA from opening itself, a high-priority “Tap to talk” notification appears instead.
4. If Android stops the service while GIA is away, it restarts when you return (with Auto-Start enabled).
5. The service hands the microphone to speech recognition, then resumes listening.

#### Settings

Go to **Settings > Voice**:

- **Background Wake Word** — turn the real on-device listener on or off. Shows On, Off, or Unavailable with the reason.
- **Wake phrase** — shows the bundled **Hey Jarvis** model. If you add more classifiers, they appear here as choices.
- **Sensitivity** — 0 (fewer false triggers) to 1 (catches quieter speech).
- **Auto-Start Wake Word** — restart listening when the app opens.
- **Stay Listening** — keep listening after each detection instead of one-shot.
- **Test Wake Word** — uses the real microphone and shows live confidence and detection events. The separate “preview” action is labelled SIMULATED and is never presented as a real detection.
- **Voice Response (TTS)** — GIA reads replies aloud. This works independently of wake word.

#### Custom models and licensing

The bundled `hey_jarvis_v0.1.onnx` classifier is **CC BY-NC-SA 4.0 (non-commercial)**. The shared feature extractors are Apache 2.0. Before monetising GIA, replace the classifier with one you trained. Any `<name>.onnx` placed in `android/app/src/main/assets/wakeword/` is picked up automatically, and the plugin accepts an absolute `customModelPath` for a classifier outside the APK. See [`docs/wake-word.md`](docs/wake-word.md) and the assets README.

The browser build has no native wake word. In the browser, tap **Listen** in Chat and use the browser's speech recognition.

---

### Push-to-Talk

Tap the **mic icon** in the chat toolbar to start speaking. Tap again to stop. GIA polishes the transcript automatically.

### Voice Response (TTS)

When enabled in Settings, GIA reads her responses out loud using the device's text-to-speech engine.

---

## ⚡ Quick Actions & Skills

GIA is touch-first. Open the composer's **Tools & Modes** sheet to switch skills and tools, or use the navigation drawer for modules and settings.

On a tablet or Chromebook with a physical keyboard, `Ctrl/Cmd+K` opens the command palette for the same quick actions. It is optional — every action is reachable by touch.

## ⚙️ Skills

1. Go to **Settings → Neural Skills**
2. Tap **+** to create a custom assistant
3. Define system prompt + allowed tools
4. Skills appear in the composer's **Tools & Modes** sheet

Pre-installed skills:
- **General Assistant** — Balanced help for general tasks
- **Developer Mode** — Expert software engineering
- **Research Analyst** — Deep web research & synthesis
- **Creative Architect** — Copywriting & storytelling
- **Academic Tutor** — WASSCE/BECE exam prep
- **Security Expert** — Code vulnerability audits

## 🧠 Knowledge Panel

Tap the brain icon in the chat toolbar to open the Knowledge Panel:

### Memories Tab
- Browse all auto-extracted and manual memories
- Search/filter memories by content
- Pin/unpin memories (pinned ones always in system prompt)
- Add a fact manually
- Delete unwanted memories
- Import memories from JSON
- Export memories as JSON

### Custom Instructions Tab
- Write persistent rules GIA follows in every conversation
- Examples: "Always answer in Twi", "Never mention competitors", "Use British spelling"

## 🧩 Visual Blocks

GIA can render interactive data visualizations inside chat messages. These are generated by GIA using ` ```visual ` code blocks:

- **Charts** — Bar, line, pie, area charts with interactive tooltips
- **Tables** — Sortable data tables with copy support
- **Mind Maps** — Tree diagram visualizations
- **Timelines** — Chronological event sequences
- **Code Diffs** — Side-by-side code comparison
- **Image Galleries** — Grid image displays
- **Terminal Output** — ANSI-colored terminal simulation
- **Metric Widgets** — KPI cards with labels and values
- **Document Outlines** — Tree/table-of-contents views
- **Maps** — Interactive Leaflet/OpenStreetMap with markers and routes
- **Audio Waveforms** — Audio visualization
- **3D Scenes** ⚗️ — *Experimental.* AI-generated 3D environments and objects via Three.js (lighting, materials, animation, camera controls). Tell GIA to "generate a 3D scene" or "render a 3D [object/environment]"

GIA will use these automatically when presenting structured data.

## 🔄 Conversation Branching

Every conversation supports tree-based branching:

- **Create a branch**: Right-click/long-press any message → **Fork** to create a named branch
- **Switch branches**: Use the branch indicator to switch between active branches
- **Rename branches**: Give meaningful names to track different exploration paths
- **Delete branches**: Remove unwanted branches without affecting others
- **Session forking**: Fork an entire session at any message into a new independent session

Use branching to explore alternative responses without losing context.

## 🎯 Autonomous Goals

GIA can work autonomously on complex goals. Access via the **Autonomy** module:

1. **Create a Goal**: Set a title, description, and priority (Low/Medium/High/Critical)
2. **Auto-Decomposition**: GIA breaks the goal into actionable steps
3. **Immediate Execution**: First step begins right away (no idle wait)
4. **Execution**: Each step is executed with full tool access and LLM reasoning
5. **Hanging Step Detection**: Steps stuck >5 minutes are auto-marked as failed — GIA moves on
6. **Reflection**: After each step, GIA evaluates success and learns lessons
7. **Progress Tracking**: Visual progress bar, step status indicators, reflection history

Enable **Autonomy Mode** (toggle in Autonomy module) to allow GIA to work on goals during idle time. Adjust **Proactiveness** slider to control how aggressively GIA pursues goals. Idle threshold is 60 seconds — GIA checks for pending work every 30 seconds.

## ⏰ Scheduled Tasks

Schedule recurring AI operations:

1. Create a task via GIA (e.g., "summarize the news every morning")
2. Choose interval: Hourly, Daily, or Weekly
3. GIA executes the prompt on schedule and notifies you with results

Scheduled **social media posts** are auto-published when their due time arrives — no manual action needed.

Configure and manage scheduled tasks in Settings or via the Planner module.

## 📦 Brain Export/Import

Back up and restore all of GIA's knowledge:

- **Export**: Settings → Brain Export → Download — saves all memories, skills, identity as `.gia-brain.json`
- **Import**: Settings → Brain Export → Upload — restores from a previous backup

## 🌐 MCP (Model Context Protocol)

Connect GIA to external MCP servers for extended tool capabilities:

- **Configure**: Settings → MCP — add SSE or stdio servers
- **Auto-connect**: Servers marked as auto-connect are linked on app start
- **Auto-discovery**: Detects GIA Stdio Bridge at `localhost:3080`
- **Tools**: MCP tools appear in GIA's tool set with an `mcp__` prefix

## 🔧 Protocol System (Tool Approval)

Every tool execution follows a transparent approval workflow:

- **Low-risk tools** (web_search, read_url, show_map, file_read, clarification): Auto-approved
- **High-risk tools** (terminal_run, filesystem_write, ...): Require explicit user confirmation
- **Approvals**: Tool-call approvals appear inline under GIA's message; confirm or reject there
- **Modify**: You can edit tool arguments before approving
- **Reject**: Decline tool execution — GIA will try an alternative approach

## 🩺 Device Health Monitoring

GIA proactively monitors your device's health and alerts you to risks:

- **Storage**: Warning at >75%, critical alert at >90% full
- **Battery**: Low at <30%, critical at <15% — with charging status
- **Memory**: Pressure level detection and alerts
- **Trigger**: Automatic periodic checks by the proactive assistant, or manual via `device_health` tool
- **Notification**: Alerts delivered as system notifications with actionable advice

## 🏗 Build & Install Tools

GIA can extend itself dynamically:

- **`build_project`**: Scaffolds files, runs build commands, and packages the result into a downloadable ZIP. Supports multiple languages and frameworks.
- **`install_skill`**: Fetches skill definitions from a URL, built-in registry (developer/researcher/tutor/creative/security), or `data:` URI — instantly expanding GIA's behavior and tool access.

## 💾 Memory Management Tools

GIA can persist and manage what it knows about you:

- **`save_memory`**: Proactively save facts, preferences, goals, and context. Upserts by key.
- **`forget_memory`**: Delete memories by exact key, by `category` filter, or clear all.

GIA uses these automatically — when you share something worth remembering, it saves it without being asked.

## 🎭 GIA Identity

Configure GIA's persona in Settings → Identity:

- **Name**: What GIA should be called
- **Personality**: Warm / Professional / Witty / Direct / Custom (with custom prompt)
- **Tone**: casual, formal, technical, poetic, academic, playful
- **Focus Areas**: Subjects GIA should prioritize (add/remove)
- **Proactiveness**: Reserved ↔ Proactive slider controlling background goal pursuit
- **Allow Memory**: Let GIA remember you across conversations

## 🔌 Plugin Management

Settings → Plugins provides a full management interface:

- **Plugin List**: View installed plugins with enable/disable toggles
- **Install from URL**: Fetch manifest.json + optional hooks/index.js from any URL
- **Install from File**: Upload a `.json` manifest file
- **Lifecycle Hooks**: Plugins can hook into `onInit`, `onActivate`, `onDeactivate`, `onBeforeGenerate`, `onAfterGenerate`, `onToolRegister`
- **Tool Registration**: Plugins can register custom tools dynamically
- **Manifest Reference**: Inline documentation of the plugin manifest format

## 🎨 Custom Skill Editor

Settings → Skills lets you create custom assistant personas:

- **Name**: Editable skill name
- **System Prompt**: Custom instructions textarea
- **Tool Assignment**: Toggle buttons (web_search, terminal_run, filesystem_read/write, image_generation, location, etc.)
- **Delete**: Remove custom skills
- **Categories**: Core / User / Dev / Creative display

## 🧪 Developer Settings

Advanced configuration in Settings → Developer:

- **Show Token Usage**: Display token counts after each response
- **Console Log Level**: Debug / Log / Warn / Error selector
- **HuggingFace Access Token**: For gated/private HuggingFace model downloads
- **Network Monitor**: Start/stop capturing network requests with live log display
- **Cache Management**: Browser cache info display with "Clear Caches" button
- **Debug Info**: User agent, platform, screen, localStorage keys count

## 🏠 Long-Running Mode

Prevent the app from sleeping during extended tasks (Settings → Power):

- **Screen Wake Lock**: Prevents screen dimming
- **Background Heartbeat**: Prevents browser tab suspension
- **Auto-Unload Idle Models**: Frees Whisper, Vision, and local LLM after 10min of inactivity

## 🎙 Voice & Wake Word Settings

Full configuration in Settings > Voice:

- **Background Wake Word**: real Android on-device listener (Hey Jarvis). Shows On, Off, or Unavailable.
- **Wake phrase**: the bundled model, or any custom classifier you add.
- **Sensitivity**: 0–1 threshold for detection.
- **Auto-Start / Stay Listening**: restart on launch; keep listening after a detection.
- **Test Wake Word**: real microphone test with confidence and event log.
- **Recognition Language**: speech-to-text language.
- **On-Device Whisper**: download the ~50 MB ONNX model; choose local Whisper or browser STT.
- **Voice Response (TTS) / Model Voice**: device speech or the provider's native voice.

## 👁 On-Device Vision Management

Settings → Vision provides model lifecycle management:

- **Model Download**: List and download ONNX vision models (captioning, OCR, detection, classification)
- **Confidence Threshold**: 0.1–1.0 slider — below threshold falls back to provider vision
- **Provider Fallback**: Enable/disable automatic fallback to GPT-4o/Gemini/Claude
- **Usage Dashboard**: Local vs provider call counts, average latencies, error stats
- **Reset Statistics**: Clear all usage data

## ⚡ Code Execution Configuration

Settings → Code Execution:

- **Custom Piston Endpoint**: Configure a self-hosted Piston API server URL
- **Piston API Key**: Required since Feb 2026 for public Piston API
- **Test Connection**: Verify endpoint with success/fail feedback
- **Show Languages**: Fetch and display available runtimes
- **Run History**: View full history with language, timestamp, exit code, code snippet — clear with confirmation

## 🔍 Search Provider Configuration

Settings → Search:

- **Exa Search API Key**: AI-native search engine
- **Browserless.io API Key**: Headless browser service
- **Active Provider**: Switch between configured providers
- **Fallback**: DuckDuckGo/Google/Bing via CORS proxies when no API key configured

## 📅 Calendar Integration

Connect Google Calendar via OAuth for full event management:

- **Connect**: OAuth flow for Google Calendar access
- **Events**: List, create, update, delete calendar events
- **Status**: Connection health monitoring

Tools: `calendar_connect`, `calendar_disconnect`, `calendar_status`, `calendar_list_events`, `calendar_create_event`, `calendar_update_event`, `calendar_delete_event`

## ✉️ Email Integration

Connect Gmail via OAuth for email management:

- **Connect**: OAuth flow for Gmail access
- **Send**: Compose and send emails
- **List**: Browse inbox messages
- **Read**: View email content
- **Search**: Search through messages

Tools: `email_connect`, `email_disconnect`, `email_status`, `email_send`, `email_list`, `email_read`, `email_search`

## 💬 Messaging Platforms

Connect WhatsApp and Telegram for messaging automation:

- **WhatsApp**: Send messages via WhatsApp
- **Telegram**: Full bot integration with mention-only mode
- **Status**: Per-platform connection monitoring
- **Disconnect**: Remove platform configuration

Tools: `messaging_status`, `messaging_setup_telegram`, `messaging_setup_whatsapp`, `messaging_disconnect`, `messaging_send`, `messaging_set_mention_only`

## 📖 Bible & Devotion Tools

Personal faith integration tools:

- **Bible Verse**: Verse of the day, chapter reading, or search by reference
- **Daily Devotion**: Fetch daily devotional content
- **Morning Briefing**: Configurable daily morning summary
- **Set Reminder**: Schedule personalized reminders
- **Play Music**: Play audio tracks via tool command

Tools: `bible_verse`, `daily_devotion`, `setup_morning_briefing`, `set_reminder`, `play_music`

## 🔔 Notification Tools

GIA can send, schedule, and manage native push notifications:

- **Send**: Send instant local push notifications
- **Schedule**: Schedule notifications for future delivery
- **Cancel**: Cancel pending notifications
- **List**: View all pending notifications
- **Permissions**: Check and request notification permissions

Tools: `notifications_send`, `notifications_schedule`, `notifications_cancel`, `notifications_pending`, `notifications_check_permissions`, `notifications_request_permissions`

## 📍 Geolocation Tools

Granular GPS location management:

- **Current Position**: Get precise location with accuracy, altitude, and speed
- **Watch Position**: Continuously monitor position changes
- **Clear Watch**: Stop position monitoring
- **Permissions**: Check and request location permissions

Tools: `geolocation_get_current_position`, `geolocation_watch_position`, `geolocation_clear_watch`, `geolocation_check_permissions`, `geolocation_request_permissions`

## 📳 Haptic Patterns

Beyond simple vibration, GIA offers 3 dedicated haptic feedback tools:

- **Impact**: Light, medium, or heavy impact feedback
- **Notification**: Success, warning, or error notification patterns
- **Custom Vibrate**: Custom vibration patterns

Tools: `haptic_impact`, `haptic_notification`, `haptic_vibrate`

## ⚙️ Gateway Daemon

GIA includes a background daemon that runs 24/7 for continuous gateway operations:

- **Start**: Launch the daemon in the proot+Alpine terminal
- **Stop**: Gracefully stop the daemon
- **Status**: Check daemon health and uptime
- **Logs**: View recent daemon activity

Tools: `gateway_daemon_start`, `gateway_daemon_stop`, `gateway_daemon_status`, `gateway_daemon_logs`

## ☁️ Brain Cloud Backup

Beyond local export/import, GIA can sync your brain to cloud storage (Settings → Brain Export → Cloud Backup):

- **WebDAV**: Connect to any WebDAV endpoint
- **S3-Compatible**: Connect to any S3-compatible object store
- **Config**: Endpoint URL, username, password
- **Upload Now**: One-click sync

## 🔄 Proactive Background Engine

Beyond autonomous goals, GIA runs a proactive engine during user idle time:

- **Time-Aware Greetings**: Contextual salutations based on time of day
- **Contextual Suggestions**: Proactive feature suggestions
- **Tips & Tricks**: Usage tips based on current context
- **Personality-Driven**: Messages match configured identity personality
- **Full Autonomy Mode**: When enabled in Protocols settings, GIA executes all tools without asking for approval — per-tool auto-approval can be configured for granular control

## 📱 Touch & Navigation

GIA is designed for the phone. These are the primary gestures:

| Action | How |
|--------|-----|
| Switch modules | Open the navigation drawer and tap a module |
| Open the navigation drawer | Swipe from the left edge, or tap the menu button in the top bar |
| Message actions | Long-press a message (Copy/Edit/Retry/Fork/Delete/Continue) |
| Preview an attachment | Tap its chip in the composer |
| Circle a photo region | Open the attachment preview, then **Circle region** |
| Voice note | Tap **Voice note** in the composer to record |
| Voice input | Tap the mic, or turn on **Listen** in the composer |
| Read replies aloud | Enable **Text-to-speech** in Settings → Voice |
| Move the floating orb | Drag it; tap it to return to Chat |
| Back | Android back closes the top overlay, then steps back through module history, then exits |

## 🖥 Engine Room

Configure provider API keys in Settings → Engine Room:

- **Anthropic** — Claude models with extended thinking
- **OpenAI** — GPT-4o, o1, o3, o4-mini (with reasoning_effort)
- **Gemini** — Google AI Flash/Pro (with vision)
- **Groq** — Ultra-fast inference
- **OpenRouter** — 100+ models (DeepSeek, Llama, Gemma, etc.)
- **OpenCode** — Specialized coding provider
- **NVIDIA NIM** — NVIDIA's hosted inference (Llama, Mistral, Nemotron, etc.)
- **Ollama** — Use local or remote Ollama endpoints. In Engine Room, set `url ol <base-url>/v1` and save an endpoint key with `connect ol <key>`. Do not expose an unauthenticated Ollama server directly.
- **LM Studio (Local)** — Run models locally via LM Studio

GIA automatically:
- **Falls back** to an alternative provider if the active one fails
- **Switches models** based on task requirements (e.g., vision for images)
- **Monitors latency/errors** — chooses the healthiest provider
- **Caches responses** for identical requests to save API costs

---

---

## 🔒 Security

See [`SECURITY.md`](SECURITY.md) for full details. Key points:

- **No backend** — there is no cloud service to hack
- **No remote control** — GIA doesn't listen on any port
- **No telemetry** — zero data collection
- **Wake word is on-device** — audio never leaves your phone
- **API keys are local** — stored in IndexedDB, never shared
- **Input validation** — every tool input is validated via Zod schemas
- **HTTPS only** — all outbound traffic encrypted

---

*Built by Samuel Mensah · Alpha-1 Studio, Ghana*
*GIA is private. Your keys and data stay on your device.*
*Licensed under Apache 2.0 · © 2026 Samuel Mensah*
