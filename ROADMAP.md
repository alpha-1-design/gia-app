# GIA Roadmap

**Updated:** 2026-12-31 · **Baseline:** `main` @ `cfcd6d5` (v2.4.0.20)
**Method:** statuses verified by reading source, not inferred from filenames. Items marked ❓ were not fully verified. The previous v3 plan is preserved in git history.

Legend: ✅ shipped · 🟡 partial · ⬜ not started · ❓ unverified

---

## 1. Status of the original v3 plan

| # | Item | Status | Evidence | Remaining gaps |
|---|------|--------|----------|----------------|
| 1 | Local models (Ollama / LM Studio) | ✅ | `providers/capabilities.ts` (`case 'ollama'`), `ProviderIcon.tsx` (SiOllama/SiLmstudio), `utils/messageSource.ts` (`LOCAL_PROVIDERS = local-llm, ollama, lmstudio` → on-device reply badges), `server/ollama-auth-proxy.mjs` (token-authenticated desktop proxy), `providers/customProviders.ts` (OpenAI-compatible endpoints, `/v1` path dedupe), `providers/local.ts` (Transformers.js on-device) | Ollama model pull/management UI in Engine Room ❓; GPU/CPU detection ❓ |
| 2 | RAG / vector retrieval | 🟡 | `RAGService.ts`: IndexedDB docs+chunks, sentence chunking (512 chars / 64 overlap + hard cap), MiniLM embeddings **only if user preloaded the pipeline** (no silent ~90 MB download), TF-IDF fallback with outage window, namespaces, brute-force cosine top-K | No ANN index (hnswlib-wasm/vectra); no BM25 hybrid or re-ranking; **embedding-space mismatch bug** (see P0-1); citation links partially exist (`[n]` → sources in `MarkdownRenderer`) |
| 3 | Conversation branching | ✅ | Tree sessions in `useGiaStore` (`message`/`children` nodes, `branches`, `currentBranchId`), `addBranch`/`switchBranch`/`renameBranch`/`deleteBranch`, `chat/BranchView.tsx` (fork from message, rename, switch, delete), `handleFork`/`handleCreateBranch` in `useChatMessages` **with tests**, per-branch summaries | Visual branch tree inside MessageList; branch metadata in export ❓ |
| 4 | Parallel tool execution | ✅ | `brain/toolRunner.ts`: `PARALLEL_SAFE_TOOLS` whitelist + `getIndependentGroups` + `Promise.all` batches; sub-agent batches via `SubAgentManager` (concurrency 5, or 8 with extended thinking) | Explicit `dependsOn` schema metadata (whitelist approach used instead) |
| 5 | Plugin system | ✅ (core) | `PluginManager.ts` + `plugins/Sandbox` (worker isolation) + `plugins/PermissionManager`; hooks `onBeforeGenerate`/`onAfterGenerate`/`onActivate`/`onDeactivate`; `SkillsMarketplace.ts` / `SkillsSDK.ts`. **vm2 not used** — worker sandbox instead | Plugin-scoped API (marked "Future" in code); marketplace distribution; permission-model audit |
| 6 | Local code execution | 🟡 | `CodeRunner.ts`: Piston API (auth-required since Feb 2026) + **Pyodide WASM fallback for Python** + LLM `autoFix`; real shell via terminal sandbox | QuickJS / Wasmer / isolated-vm / Deno runners; persistent per-conversation REPL ❓ |
| 7 | Browser automation | 🟡 | Android: interactive WebView (`browser_navigate/click/fill/scroll`, per docs). Web: `BrowserRunner.ts` read-only extraction + CORS-proxy fallback | Desktop Playwright/CDP; MV3 browser extension |
| 8 | iOS Capacitor build | ⬜ | No `ios/` project in repo | Everything |
| 9 | Background processing | 🟡 | `GIAForegroundService` (wake word), `SchedulerService`, `AutomationEngine`, `KeepaliveService`, `WakeLockService`, `RECEIVE_BOOT_COMPLETED` | WorkManager task queue + battery-aware scheduling ❓ |
| 10 | Auto-summarization | ✅ | `brain/contextManager.ts` (models.dev-aware windows, 16 k system+output reserve), `useSummarizationStore`, `chat/SummaryBanner.tsx` | Cheap-model routing (currently uses active provider); **fragile message identity** (see P0-4); expand-to-original UI ❓ |
| 11 | Multi-modal input | 🟡 | Audio ✅: `WhisperService`, `CloudSTT`, `voiceNote`, TTS, Porcupine wake word (on-device) | Video keyframe extraction ⬜/❓ |
| 12 | Collaboration | 🟡 | `CollaborativeGenerationService` (up to 3 providers) ✅; `CrossDeviceMesh` + unimind pairing = device sync (separate track) | Multi-user CRDT (Yjs/WebRTC) ⬜ — no yjs dependency |

**Bottom line:** 5 of 12 items fully shipped, 6 partial, 1 not started. The previous ROADMAP presented most of these as future work and had gone stale.

---

## 2. New priorities (December 2026 review)

### P0 — correctness & security

1. **RAG embedding-space consistency.** Chunks indexed with TF-IDF (512-dim) and MiniLM (384-dim) coexist in one store. `cosineSimilarity`'s dimension-mismatch fallback TF-IDF-embeds `JSON.stringify()` of the numeric vectors — semantically meaningless scores. Fix: store embedder id + dimension per chunk; re-embed or partition on mismatch; delete the fallback.
2. **Sanitize untrusted SVG / markdown HTML.** `MarkdownRenderer.tsx` → `InlineSvg` uses regex `stripScripts` + `dangerouslySetInnerHTML`; markdown link `href`s have no protocol allowlist. LLM output is untrusted input. Use DOMPurify (already pinned via `overrides`) with an SVG profile, and allow only `http(s)`/`mailto` hrefs. This also makes SECURITY.md's "all user content via JSX or DOMPurify" claim true.
3. **Merge the Dependabot backlog.** 15 open PRs, oldest 2026-10-06 (hono, fast-uri, brace-expansion, proxy-addr, …). `overrides` set patched floors but the lockfile keeps resolving old versions until merged. Run CI, merge as a batch.
4. **Summarization message identity.** `contextManager` uses `content.slice(0, 40)` as "message ids" and `content.includes(id)` to locate them — collisions and edits break resume logic. Use real message ids.

### P1 — robustness & UX

5. **Native tool calling** for providers that support it (OpenAI/Anthropic/Gemini adapters); keep the text protocol + `jsonRepair` + truncation recovery for local models that must free-generate tag syntax.
6. **SECURITY.md refresh:** supported-versions row says 2.3.x (current 2.4.0.20); "code execution … not on-device" ignores the Pyodide fallback; "no eval()" needs nuance for the plugin worker (it executes plugin function source, sandboxed); CSP `connect-src` vs localhost Ollama/LM Studio; `piston.api` is not the real endpoint (`emkc.org` per `CodeRunner`).
7. **Long-chat scaling.** MessageList is deliberately unvirtualized; row memoization + static history avatars mitigate well, but consider windowing for 500+ message sessions.
8. **Streaming parse cost.** `MarkdownRenderer` is `React.memo`'d and pre-processing is `useMemo`'d, but the line parser re-runs on every stream flush (contained today by row memo + 3 000-char collapse). Memoize the parse on `content`, or parse incrementally. Also align runtime KaTeX CDN (0.16.11) with the bundled `katex` dep (^0.19).
9. **Privacy: source favicons.** `SourcesBlock` loads `google.com/s2/favicons` for every cited domain — leaks reading/source domains to Google in a "zero telemetry" app. Make opt-in or use a local fallback glyph.

### P2 — maintainability

10. **Split the 50 KB+ files:** `SkillsMarketplace.ts` (77 K), `useGiaStore.ts` (64 K), `AgentsModule.tsx` (59 K), `App.tsx` (58 K), `ChatModule.tsx` (56 K), `buildGiaSystem.ts` (48 K), `SmartHomeService.ts` (45 K).
11. **History search** scans all sessions × all messages inside render on every keystroke — memoize or index.
12. **Replace the module-level `openFullScreenMsg` handle** in MessageList with context or a ref (single-instance assumption, assignment during render).
13. **GiaBrain polish:** return the last partial response (with a warning) instead of throwing at max iterations; remove dead `carryOverText`; fix hardcoded flags in the `trackGenerationComplete` call.

---

## 3. Quick wins

| Task | Effort | Impact |
|------|--------|--------|
| Merge Dependabot batch (#51–#81) | 1 day | Closes advisory exposure |
| RAG embedder-id tagging + mismatch fix | 2–3 days | Retrieval correctness |
| DOMPurify for InlineSvg + href allowlist | 1 day | Closes untrusted-HTML gap |
| Real message ids in summarizer | 1–2 days | Long-chat reliability |
| SECURITY.md + ROADMAP.md refresh | half day | Docs match reality |
| Favicon privacy fallback | half day | Keeps the zero-telemetry promise |

## 4. Housekeeping rules (carried from the original plan)

- Ship incrementally behind feature flags; keep backward compatibility with existing sessions.
- Integration tests for each new provider/tool.
- **Update this file whenever a listed item ships** — the v3 plan went stale because it wasn't maintained.
- `vm2` is explicitly rejected (discontinued, known sandbox-escape CVEs). The worker-based `plugins/Sandbox` is the current approach; evaluate QuickJS-in-WASM if stronger isolation is needed.
