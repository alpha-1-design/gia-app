# Copilot Instructions for GIA App

## Build, test, and lint

Use npm and the repository's scripts. CI uses Node 24.

- Install dependencies: `npm ci --legacy-peer-deps`
- Normal validation order: `npm run lint` -> `npm run test:run` -> `npm run build`
- Start the app: `npm run dev`
- Preview a built app: `npm run preview`
- Sync Android after web assets change: `npx cap sync android`
- Open Android Studio after syncing: `npx cap open android`

Targeted validation:

- Single test file: `npm run test:run -- src/path/to/test-file.test.ts`
- Direct Vitest file run: `npx vitest run src/path/to/test-file.test.ts`
- Single ESLint target: `npx eslint src/path/to/file.tsx`
- TypeScript-only check: `npx tsc -p tsconfig.app.json --noEmit`

Do not use plain `npm install`; use `npm ci --legacy-peer-deps` unless an intentional dependency change is being reviewed.
The root `npm run test` is watch mode. `npm run test:run` is the CI and one-shot command.
The gateway daemon is separate: run `npm test` with `daemon/` as the working directory.

## High-level architecture

This is a single-page React 19 app built with Vite 8 and Capacitor. It is not a monorepo and it does not use a framework router.

- App entry and shell: `src/App.tsx`
- Module registry: `src/config/appModules.tsx`; `src/store/useGiaStore.ts` owns the `Module` union and `currentModule`
- Modules: `Chat`, `Build`, and `Settings` are eager; `Writer`, `Planner`, `Exam`, `Analyst`, `Autonomy`, and `Agents` are lazy
- Runtime defaults: `config.json`, loaded through `src/config/appConfig.ts`; per-device Zustand state wins over shipped defaults
- State: Zustand stores under `src/store/`; core persistence goes through `src/store/idb-storage.ts` and IndexedDB
- Generation pipeline: `useChatState -> useChatGeneration -> GiaBrain.generate() -> provider adapter -> tool loop`
- System prompt assembly: `src/services/buildGiaSystem.ts`
- Core orchestrator: `src/services/GiaBrain.ts`
- Provider adapters: `src/services/providers/{openai,anthropic,gemini,local}.ts`
- Tool system: `src/services/tools/`, registered through `src/services/tools/index.ts`
- Tool execution: `src/services/brain/toolRunner.ts` and `src/services/ToolExecutionService.ts`
- Validation/recovery: `src/services/OutputValidator.ts`, `src/services/ErrorHandlingService.ts`, `generateWithRetry.ts`
- Native/mobile shell: Capacitor Android project under `android/`
- Separate gateway sub-project: `daemon/`, with its own package manifest and Node test command

Key behavioral constraints from the app design:

- Streaming is handled centrally in `useChatGeneration.ts`; provider adapters send raw text deltas and do not process chunks themselves.
- The stream parser in `src/utils/streamParser.ts` owns think blocks, tool blocks, artifacts, tasks, and visible text segmentation.
- `CapacitorHttp.enabled` is intentionally false in `capacitor.config.ts` because native HTTP buffering breaks the incremental streaming flow.
- The app favors local-first, privacy-first behavior; many features are designed to work without a central backend.
- Force-JSON flows for Analyst, Exam, Planner, and KnowledgeGraph pass `forceJson: true`; adapters constrain JSON output and `generateWithRetry<T>()` repairs and retries malformed output.
- Tools are primarily a text protocol: valid JSON inside a `tool` fence is parsed and executed. Native provider tool schemas are only enabled for Hands-Off mode and are skipped for Force-JSON.
- GiaBrain limits the agentic loop to 10 iterations and handles malformed, truncated, or clarification tool results explicitly.
- Provider fallback is provider-aware: same-provider model fallback and cross-provider fallback are separate decisions in `ResilientRelay` and `ErrorHandlingService`.

## Repository conventions

- TypeScript strict mode has `noUnusedLocals` and `noUnusedParameters`; the build is the app and test typecheck.
- Vite aliases `@/` to `src/`; use the existing alias in imports where it improves consistency.
- `base: './'` and the `dist/` web assets are required for the Capacitor Android WebView.
- `dist/` and `android/app/src/main/assets/public/**` are generated; do not hand-edit or commit generated Android web assets.
- API keys and provider credentials use write-through persistence in `useProviderStore`; the general debounced 300 ms IndexedDB storage has lifecycle flushing for backgrounded or killed Android WebViews.
- Use `useShallow` for object-shaped Zustand selectors to avoid unnecessary rerenders.
- Prefer functional components and hooks; no class components.
- Use Tailwind CSS v4 utilities, CSS variables such as `var(--gia-*)` and `--mod-*`, and `clsx` for conditional classes.
- Prefer Lucide icons and keep UI patterns consistent with the rest of the app.
- Zod is the tool-input validation pattern; new tools should integrate with `ToolRegistry` and `src/services/tools/index.ts`.
- Tool and provider changes often require coordinated updates to provider logic, `buildGiaSystem.ts`, and tool registration.
- Keep the app local-first and privacy-centric; do not add telemetry or central-backend requirements.
- Vitest uses jsdom, `src/test/setup.ts`, and the `threads` pool. Add shared IndexedDB or AudioContext mocks there instead of per-test mocks.
- Tests are colocated under `src/`; test files are included in the app TypeScript build but `src/test/` setup code is excluded.
- Public docs in `public/docs/gia-docs.json` are shipped documentation and must be updated for user-facing feature changes.

## Important repository-specific notes

- `npm run dev` runs both the sandbox server and Vite: `node server/sandbox-server.cjs & vite --port=3000 --host=0.0.0.0`.
- The sandbox server needs an Alpine rootfs; setup and unsafe fallback behavior live in `server/sandbox-server.cjs` and `scripts/setup-alpine-sandbox.sh`.
- Repeated `npm run dev` runs can leave the sandbox server process holding port 3081; stop the specific process before restarting if needed.
- Vite proxies `/api/pollinations` for keyless browser use and `/api/sandbox` to port 3081.
- Provider adapters connect directly to provider APIs. Provider catalog, health, fallback, and model selection live in `ProviderRegistry`, `ProviderMonitor`, and `src/services/brain/`.
- Themes use `data-theme` values `dark`, `light`, `obsidian-aurora`, and `system`; theme variables live in `src/styles/globals.css`.
- Tracked Android binaries and wakeword models should not be cleaned up or rewritten without an explicit reason.

## Working style for contributions

- Keep changes scoped to the relevant service or module and follow neighboring patterns.
- Before changing streaming, tool execution, generation, or provider behavior, inspect both the service implementation and the relevant system-prompt or provider-adapter boundaries.
- After changing web assets packaged into Android, run `npm run build` and `npx cap sync android`.
- Android native Java changes should be validated with `cd android && ./gradlew :app:compileDebugJavaWithJavac --no-daemon`.
- CI mirrors lint, test, and build first, then a Java/Android compile job after `npx cap sync android`.
