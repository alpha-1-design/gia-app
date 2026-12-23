import { logger } from '../utils/logger';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorageWriteThrough } from './idb-storage';
import { providerRegistry } from '../services/ProviderRegistry';
import { corsProxy } from '../services/CorsProxy';
import { loadModelsDevCatalog } from '../services/ModelsDevCatalog';
import { useCustomProviderStore } from '../services/providers/customProviders';
import { syncCustomProvidersToRegistry } from '../services/providers/customProviders';

export type ProviderType = string;

export interface ModelOption {
  id: string;
  label: string;
  free: boolean;
  context?: string;
  contextTokens?: number;
  tools?: boolean;
  vision?: boolean;
}

export interface ProviderConfig {
  apiKey: string;
  model: string;
  enabled: boolean;
  baseUrl?: string;
  /** Overrides the provider's default image-generation model (e.g. dall-e-3). */
  imageModel?: string;
  tokenBalance?: number;
  tokenLimit?: number;
  /** Lifecycle timestamps (backfilled on hydrate for configs saved before these existed). */
  createdAt?: number;
  updatedAt?: number;
}

export interface PendingTask {
  id: string;
  agentId?: string;
  agentName?: string;
  prompt: string;
  sessionId: string;
  createdAt: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

interface GiaProviderState {
  providers: Record<string, ProviderConfig>;
  availableModels: Record<string, ModelOption[]>;
  /** Whether each provider's model list came from a live API fetch or the curated fallback catalog. */
  modelListStatus: Record<string, 'live' | 'catalog'>;
  activeProvider: string;
  initialised: boolean;
  pendingTasks: PendingTask[];
  setProviderKey: (p: string, key: string) => void;
  setProviderModel: (p: string, model: string) => void;
  setProviderImageModel: (p: string, model: string) => void;
  setActiveProvider: (p: string) => void;
  setProviderBaseUrl: (p: string, url: string) => void;
  setProviderTokenBalance: (p: string, balance: number) => void;
  setProviderTokenLimit: (p: string, limit: number) => void;
  deductTokens: (p: string, amount: number) => void;
  getActiveProviders: () => { id: string; config: ProviderConfig }[];
  getBestProviderForTask: () => { id: string; config: ProviderConfig } | null;
  disconnectProvider: (p: string) => void;
  fetchModels: (p: string) => Promise<ModelOption[]>;
  refreshModelsDevCatalog: (force?: boolean) => Promise<boolean>;
  loadProviders: () => Promise<void>;
  addPendingTask: (task: Omit<PendingTask, 'id' | 'createdAt' | 'status'>) => string;
  removePendingTask: (id: string) => void;
  processPendingTasks: () => Promise<void>;
}

function getActiveProvidersFromState(providers: Record<string, ProviderConfig>): { id: string; config: ProviderConfig }[] {
  return Object.entries(providers)
    .filter(([id, cfg]) => cfg.enabled && (!providerRegistry.getNeedsApiKey(id) || (cfg.apiKey?.trim().length ?? 0) > 0))
    .map(([id, config]) => ({ id, config }));
}

function getBestProviderFromState(providers: Record<string, ProviderConfig>): { id: string; config: ProviderConfig } | null {
  const active = getActiveProvidersFromState(providers);
  if (active.length === 0) return null;
  // Sort by token balance descending — pick the one with most tokens left
  active.sort((a, b) => {
    const aBal = a.config.tokenBalance ?? Infinity;
    const bBal = b.config.tokenBalance ?? Infinity;
    if (aBal !== bBal) return bBal - aBal;
    return 0;
  });
  return active[0];
}

export const useProviderStore = create<GiaProviderState>()(
  persist(
    (set, get) => ({
      providers: {},
      availableModels: {},
      modelListStatus: {},
      activeProvider: 'opencode',
      initialised: false,
      pendingTasks: [],

      loadProviders: async () => {
        const customProviders = useCustomProviderStore.getState().customProviders;
        syncCustomProvidersToRegistry(customProviders);
        const customIds = new Set(customProviders.map((cp) => cp.id));
        await providerRegistry.ensureLoaded();
        const ids = Array.from(new Set([...providerRegistry.getAllIds(), ...customIds]));
        set((s) => {
          const providers = { ...s.providers };
          const availableModels = { ...s.availableModels };
          for (const id of ids) {
            if (!providers[id]) {
              const def = providerRegistry.getProvider(id);
              const cp = customProviders.find((p) => p.id === id);
              providers[id] = {
                apiKey: cp?.apiKey ?? '',
                model: def?.defaultModel || providerRegistry.getDefaultModel(id),
                enabled: cp ? true : (def?.defaultEnabled ?? false),
                baseUrl: cp?.baseUrl || def?.baseUrl,
                createdAt: Date.now(),
                updatedAt: Date.now(),
              };
            }
            if (id === 'opencode' && providers[id].model === 'deepseek-v4-flash-free') {
              providers[id] = { ...providers[id], model: providerRegistry.getDefaultModel(id) };
            }
            if (!availableModels[id] || availableModels[id].length === 0) {
              availableModels[id] = providerRegistry.getModels(id);
            }
          }
          // Remove stale providers that no longer exist, but never remove a
          // custom provider just because its definition is temporarily absent.
          for (const key of Object.keys(providers)) {
            if (!ids.includes(key) && !customIds.has(key)) {
              delete providers[key];
              delete availableModels[key];
            }
          }
          let activeProvider = s.activeProvider;
          // Onboarding: if the remembered provider can't work yet (needs a key
          // that isn't set), fall back to a provider that does — a connected
          // key first, otherwise the keyless free tier — so a fresh install is
          // usable without pasting an API key.
          const activeCfg = providers[activeProvider];
          const activeUsable = !!activeCfg && (!providerRegistry.getNeedsApiKey(activeProvider) || !!activeCfg.apiKey?.trim());
          if (!activeUsable) {
            const keyed = ids.find((id) => !!providers[id]?.apiKey?.trim() && providers[id]?.enabled !== false);
            const keyless = ids.find((id) => !providerRegistry.getNeedsApiKey(id) && providers[id]?.enabled);
            activeProvider = keyed || keyless || ids[0] || 'opencode';
          }
          return { providers, availableModels, activeProvider, initialised: true };
        });
      },

      setProviderKey: (p, key) =>
        set((s) => {
          const needsKey = providerRegistry.getNeedsApiKey(p);
          const enabled = needsKey ? key.trim().length > 0 : true;
          const providers = { ...s.providers, [p]: { ...(s.providers[p] || { model: providerRegistry.getDefaultModel(p), enabled: false }), apiKey: key, enabled, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } };
          const activeProvider = enabled && !s.providers[p]?.enabled ? p : s.activeProvider;
          return { providers, activeProvider };
        }),

      setProviderModel: (p, model) =>
        set((s) => ({ providers: { ...s.providers, [p]: { ...(s.providers[p] || { apiKey: '', enabled: false }), model, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } })),

      setProviderImageModel: (p, model) =>
        set((s) => ({ providers: { ...s.providers, [p]: { ...(s.providers[p] || { apiKey: '', enabled: false, model: providerRegistry.getDefaultModel(p) }), imageModel: model.trim() || undefined, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } })),

      setActiveProvider: (p) => set({ activeProvider: p }),

      setProviderBaseUrl: (p, url) =>
        set((s) => ({ providers: { ...s.providers, [p]: { ...(s.providers[p] || { apiKey: '', enabled: false, model: providerRegistry.getDefaultModel(p) }), baseUrl: url, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } })),

      disconnectProvider: (p) =>
        set((s) => {
          const providers = { ...s.providers, [p]: { ...s.providers[p], apiKey: '', enabled: false, updatedAt: Date.now() } };
          let activeProvider = s.activeProvider;
          if (p === s.activeProvider) {
            const fallback = Object.entries(providers).find(([, cfg]) => cfg.enabled && cfg.apiKey);
            activeProvider = fallback ? fallback[0] : 'opencode';
          }
          return {
            providers,
            activeProvider,
            availableModels: { ...s.availableModels, [p]: providerRegistry.getModels(p) },
            modelListStatus: { ...s.modelListStatus, [p]: 'catalog' as const },
          };
        }),

      refreshModelsDevCatalog: async (force = false): Promise<boolean> => {
        const catalog = await loadModelsDevCatalog(force);
        if (!catalog) return false;
        const changed = providerRegistry.applyCatalog(catalog);
        if (changed.length === 0) return false;
        set((s) => {
          const availableModels = { ...s.availableModels };
          for (const id of changed) {
            const fresh = providerRegistry.getModels(id);
            const existing = availableModels[id];
            if (s.modelListStatus[id] === 'live' && existing) {
              availableModels[id] = existing.map((m) => {
                const meta = fresh.find((f) => f.id === m.id);
                if (!meta) return m;
                return {
                  ...m,
                  context: m.context && m.context !== '?' ? m.context : meta.context,
                  tools: m.tools ?? meta.tools,
                  vision: m.vision ?? meta.vision,
                };
              });
            } else {
              availableModels[id] = fresh;
            }
          }
          return { availableModels };
        });
        return true;
      },

      fetchModels: async (p): Promise<ModelOption[]> => {
        const { providers } = get();
        const config = providers[p];
        const def = providerRegistry.getProvider(p);
        if (!def) return [];

        const markLive = (list: ModelOption[]): ModelOption[] => {
          set((s) => ({ availableModels: { ...s.availableModels, [p]: list }, modelListStatus: { ...s.modelListStatus, [p]: 'live' as const } }));
          return list;
        };
        const markCatalog = (list: ModelOption[]): ModelOption[] => {
          set((s) => ({ availableModels: { ...s.availableModels, [p]: list }, modelListStatus: { ...s.modelListStatus, [p]: 'catalog' as const } }));
          return list;
        };

        const isPublicListingSupported = p === 'opencode' || p === 'openrouter';
        if (!config?.apiKey && def.needsApiKey && !isPublicListingSupported) {
          return markCatalog(providerRegistry.getModels(p));
        }

        const baseUrl = config?.baseUrl || def.baseUrl;
        const listingType = def.listingType;
        const isLocal = !def.needsApiKey && (p === 'ollama' || p === 'lmstudio');

        try {
          // Providers without dynamic listing
          if (listingType === 'huggingface' || listingType === 'local' || p === 'pollinations') {
            return markCatalog(providerRegistry.getModels(p));
          }

          // Anthropic supports CORS from the browser via the dangerous-direct-browser-access
          // header (enabled Aug 2024). So we CAN list models live instead of a static fallback.
          if (listingType === 'anthropic') {
            try {
              const res = await corsProxy.fetch('https://api.anthropic.com/v1/models', {
                signal: AbortSignal.timeout(8000),
                headers: {
                  'x-api-key': config.apiKey,
                  'anthropic-version': '2023-06-01',
                  'anthropic-dangerous-direct-browser-access': 'true',
                },
              });
              if (!res.ok) throw new Error(`${res.status}`);
              const json: { data?: { id: string; display_name?: string; type?: string }[] } = await res.json();
              const data = (json.data || []).filter((m) => m.type === 'model');
              if (data.length > 0) {
                const formatted: ModelOption[] = data.map((m) => ({
                  id: m.id,
                  label: m.display_name || m.id,
                  free: false,
                  context: '200k',
                  tools: true,
                  vision: true,
                }));
                formatted.sort((a, b) => b.id.localeCompare(a.id));
                return markLive(formatted);
              }
            } catch (e) {
              logger.warn(`[fetchModels] Anthropic live listing failed, using curated catalog:`, e);
            }
            return markCatalog(providerRegistry.getModels(p));
          }

          // Ollama local listing
          if (listingType === 'ollama') {
            try {
              const headers: Record<string, string> = {};
              if (config?.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
              const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, {
                headers,
                signal: AbortSignal.timeout(5000),
              });
              if (res.ok) {
                const json: {
                  data?: { id?: string; details?: { parameter_size?: string } }[];
                  models?: { name?: string; details?: { parameter_size?: string } }[];
                } = await res.json();
                const entries: { id?: string; name?: string; details?: { parameter_size?: string } }[] =
                  json.data || json.models || [];
                const data = entries.flatMap((m) => {
                  const id = m.id || m.name;
                  return id ? [{
                    id,
                    label: id,
                    free: true,
                    context: m.details?.parameter_size || '?',
                    tools: true,
                    vision: id.toLowerCase().includes('vision'),
                  }] : [];
                });
                if (data.length > 0) {
                  return markLive(data);
                }
              } else {
                throw new Error(`HTTP ${res.status}`);
              }
            } catch (e) {
              logger.warn('[fetchModels] Ollama model listing failed:', e);
            }
            return markCatalog(providerRegistry.getModels(p));
          }

          // LM Studio local listing (OpenAI-compatible /models endpoint)
          if (p === 'lmstudio') {
            try {
              const res = await fetch('http://localhost:1234/v1/models', { signal: AbortSignal.timeout(5000) });
              if (res.ok) {
                const json: { data?: { id: string; name?: string; context_length?: number }[] } = await res.json();
                const apiData = json.data || [];
                if (apiData.length > 0) {
                  const data = apiData.map((m) => ({
                    id: m.id,
                    label: m.name || m.id,
                    free: true,
                    context: m.context_length ? `${Math.round(m.context_length / 1000)}k` : '?',
                    tools: true,
                    vision: /vision|pixtral|llava|vl/i.test(m.id),
                  }));
                  return markLive(data);
                }
              }
            } catch { /* fallback */ }
            return markCatalog(providerRegistry.getModels(p));
          }

          // Gemini listing — use header auth to avoid exposing API key through CORS proxy
          if (listingType === 'gemini') {
            const res = await corsProxy.fetch(`https://generativelanguage.googleapis.com/v1beta/models`, {
              signal: AbortSignal.timeout(8000),
              headers: { 'x-goog-api-key': config.apiKey },
            });
            if (!res.ok) throw new Error(`${res.status}`);
            const json: { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[]; inputTokenLimit?: number }[] } = await res.json();
            const data = (json.models || []).filter((m) => m.supportedGenerationMethods?.includes('generateContent'));
            const formatted: ModelOption[] = data.map((m) => ({
              id: m.name.split('/').pop() ?? m.name,
              label: m.displayName || m.name,
              free: true,
              context: m.inputTokenLimit ? `${Math.round(m.inputTokenLimit / 1000)}k` : '1M',
            }));
            return markLive(formatted);
          }

          // OpenAI-compatible listing
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (config?.apiKey) {
            headers['Authorization'] = `Bearer ${config.apiKey}`;
          }
          if (def.headers) Object.assign(headers, def.headers);

          const fetchFn = isLocal ? fetch : (url: string, init?: RequestInit) => corsProxy.fetch(url, init);
          const res = await fetchFn(`${baseUrl}/models`, {
            headers,
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) throw new Error(`${res.status}`);
          const json: {
            data?: { id: string; name?: string; pricing?: { prompt?: string } | string; context_length?: number }[];
            models?: { id: string; name?: string; pricing?: { prompt?: string } | string; context_length?: number }[];
          } = await res.json();
          const apiData = json.data ?? json.models ?? [];

          const fallbackModels = providerRegistry.getModels(p);
          const formatted: ModelOption[] = apiData
            .filter((m) => m.id)
            .map((m) => {
              const staticDef = fallbackModels.find(sm => sm.id === m.id);
              let isFree = staticDef?.free ?? false;
              const price = (m as { pricing?: { prompt?: string } | string }).pricing;
              if (price) {
                const promptPrice = parseFloat(typeof price === 'string' ? price : (price.prompt || '0'));
                isFree = !isNaN(promptPrice) && promptPrice === 0;
              }
              return {
                id: m.id,
                label: m.name || m.id,
                free: isFree,
                context: m.context_length ? `${Math.round(m.context_length / 1000)}k` : '?',
                contextTokens: staticDef?.contextTokens ?? m.context_length,
                tools: staticDef?.tools,
                vision: staticDef?.vision || /vision|pixtral|llava|vl/i.test(m.id),
              };
            });

          // Only claim a LIVE list when the API actually returned models. An
          // empty response (or a provider that returns [] for unknown keys)
          // must fall back to the curated catalog instead of showing a blank
          // model pane with a misleading "Live" badge.
          if (formatted.length > 0) {
            const result = formatted;
            result.sort((a, b) => {
              if (a.free !== b.free) return a.free ? -1 : 1;
              if ((a.vision || false) !== (b.vision || false)) return a.vision ? -1 : 1;
              return 0;
            });
            return markLive(result);
          }
          return markCatalog(fallbackModels);
        } catch (e) {
          logger.warn(`Fetch models failed for ${p}:`, e);
          return markCatalog(providerRegistry.getModels(p));
        }
      },

      setProviderTokenBalance: (p, balance) =>
        set((s) => ({ providers: { ...s.providers, [p]: { ...s.providers[p], tokenBalance: balance, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } })),

      setProviderTokenLimit: (p, limit) =>
        set((s) => ({ providers: { ...s.providers, [p]: { ...s.providers[p], tokenLimit: limit, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } })),

      deductTokens: (p, amount) => {
        const config = get().providers[p];
        if (!config) return;
        const current = config.tokenBalance ?? Infinity;
        if (current === Infinity) return; // Unlimited — no tracking
        const remaining = Math.max(0, current - amount);
        set((s) => ({ providers: { ...s.providers, [p]: { ...s.providers[p], tokenBalance: remaining, createdAt: s.providers[p]?.createdAt ?? Date.now(), updatedAt: Date.now() } } }));
      },

      getActiveProviders: () => getActiveProvidersFromState(get().providers),

      getBestProviderForTask: () => getBestProviderFromState(get().providers),

      addPendingTask: (task) => {
        const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const pending: PendingTask = { ...task, id, createdAt: Date.now(), status: 'pending' };
        set((s) => ({ pendingTasks: [...s.pendingTasks, pending] }));
        return id;
      },

      removePendingTask: (id) =>
        set((s) => ({ pendingTasks: s.pendingTasks.filter(t => t.id !== id) })),

      processPendingTasks: async () => {
        const { pendingTasks, getBestProviderForTask } = get();
        const best = getBestProviderForTask();
        if (!best || pendingTasks.length === 0) return;
        // Process one task at a time — emit event for useChatGeneration to pick up
        const task = pendingTasks.find(t => t.status === 'pending');
        if (!task) return;
        set((s) => ({ pendingTasks: s.pendingTasks.map(t => t.id === task.id ? { ...t, status: 'running' } : t) }));
        // Dispatch a custom event for the UI to handle
        window.dispatchEvent(new CustomEvent('gia:pending-task-ready', { detail: task }));
      },
    }),
    {
      name: 'gia-provider-storage-v2',
      // Write-through: provider config includes API keys — never let a debounced
      // timer hold a key that a killed WebView would lose (see the API-key-lost notes).
      storage: createJSONStorage(() => idbStorageWriteThrough),
      partialize: (s) => ({ providers: s.providers, activeProvider: s.activeProvider, pendingTasks: s.pendingTasks }),
      // Unversioned persist: no version bump. Backfill timestamps on hydrate
      // for provider configs saved before the fields existed.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<GiaProviderState>;
        const providers = { ...(p.providers ?? current.providers) };
        const now = Date.now();
        for (const id of Object.keys(providers)) {
          const cfg = providers[id];
          providers[id] = {
            ...cfg,
            createdAt: cfg.createdAt ?? now,
            updatedAt: cfg.updatedAt ?? cfg.createdAt ?? now,
          };
        }
        return { ...current, ...p, providers };
      },
    }
  )
);
