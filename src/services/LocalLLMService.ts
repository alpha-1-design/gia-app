import { logger } from '../utils/logger';
import { deleteModelFiles, downloadModelFiles, isModelInstalled, manifestKey, type ModelDownloadProgress } from './ModelStore';

// ── Types ───────────────────────────────────────────────────────────

export type LocalModelId =
  | 'onnx-community/Qwen2.5-0.5B-Instruct'
  | 'onnx-community/Qwen2.5-1.5B-Instruct'
  | 'Xenova/TinyLlama-1.1B-Chat-v1.0';

export interface LocalLLMMeta {
  id: LocalModelId;
  label: string;
  description: string;
  downloadSize: string;
  ramEstimate: string;
  parameters: string;
}

export interface DownloadProgress {
  loaded: number;
  total: number;
  percent: number;
  file?: string;
}

export type ModelLoadStatus = 'not_loaded' | 'downloaded' | 'loading' | 'ready' | 'error';

export interface LocalLLMState {
  status: ModelLoadStatus;
  modelId: LocalModelId;
  error?: string;
}

export interface LocalLLMGenerateOptions {
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  signal?: AbortSignal;
  onToken?: (token: string) => void;
}

export interface LocalLLMGenerateResult {
  text: string;
  model: LocalModelId;
  tokensPerSecond: number;
  totalTokens: number;
  timeMs: number;
  finishReason: 'stop' | 'length' | 'error';
}

// ── Model Catalog ───────────────────────────────────────────────────

export const LOCAL_LLM_MODELS: LocalLLMMeta[] = [
  {
    id: 'onnx-community/Qwen2.5-0.5B-Instruct',
    label: 'Qwen2.5 0.5B (Lightning)',
    description: 'Fastest and lightest. The safe choice for low-RAM phones — simple chat, Q&A, and short writing. Best battery life.',
    downloadSize: '~0.5 GB',
    ramEstimate: '~0.7 GB',
    parameters: '0.5B',
  },
  {
    id: 'onnx-community/Qwen2.5-1.5B-Instruct',
    label: 'Qwen2.5 1.5B (Balanced)',
    description: 'Best quality-size trade-off. Handles complex instructions, reasoning, and creative writing. Needs ~1.5 GB free RAM.',
    downloadSize: '~1.2 GB',
    ramEstimate: '~1.3 GB',
    parameters: '1.5B',
  },
  {
    id: 'Xenova/TinyLlama-1.1B-Chat-v1.0',
    label: 'TinyLlama 1.1B (Lite)',
    description: 'A lighter 1B-class alternative to Qwen 1.5B. Useful when RAM is tight but 0.5B feels too limited.',
    downloadSize: '~0.7 GB',
    ramEstimate: '~0.8 GB',
    parameters: '1.1B',
  },
];

// ── Service ─────────────────────────────────────────────────────────

class LocalLLMService {
  private static instance: LocalLLMService;

  /** Generated text pipeline (lazy-loaded). */
  private _pipeline: ((messages: { role: string; content: string }[], opts?: Record<string, unknown>) => Promise<{ generated_text: { role: string; content: string }[] }[]>) | null = null;

  /** Current loaded model. */
  private _loadedModel: LocalModelId | null = null;

  /** Per-model status. */
  private _status: Record<LocalModelId, LocalLLMState>;

  /** Download progress per model. */
  private _progress: Record<string, DownloadProgress> = {};

  /** Last manager error, surfaced alongside the load error. */
  private _downloadError: Record<string, string> = {};

  private _statusCallbacks: Set<(modelId: string, state: LocalLLMState) => void> = new Set();

  /** Callbacks for progress updates. */
  private _progressCallbacks: Set<(modelId: string, progress: DownloadProgress) => void> = new Set();

  private _loading = false;
  private _loadPromise: Promise<void> | null = null;

  private constructor() {
    this._status = {} as Record<LocalModelId, LocalLLMState>;
    const downloaded = this.getDownloadedModels();
    for (const m of LOCAL_LLM_MODELS) {
      (this._status as Record<string, LocalLLMState>)[m.id] = {
        status: downloaded.includes(m.id) ? 'downloaded' : 'not_loaded',
        modelId: m.id,
      };
    }
  }

  static getInstance(): LocalLLMService {
    if (!this.instance) this.instance = new LocalLLMService();
    return this.instance;
  }

  /** Unload the current model and free memory. */
  async unloadModel(): Promise<void> {
    if (this._loading && this._loadPromise) {
      await this._loadPromise;
    }
    this._unload();
  }

  // ── Public API ──────────────────────────────────────────────────

  /** Notifies whenever a model's load status changes (loading, ready, error ...). */
  onStatusChange(cb: (modelId: string, state: LocalLLMState) => void): () => void {
    this._statusCallbacks.add(cb);
    return () => { this._statusCallbacks.delete(cb); };
  }

  onProgress(cb: (modelId: string, progress: DownloadProgress) => void): () => void {
    this._progressCallbacks.add(cb);
    return () => this._progressCallbacks.delete(cb);
  }

  getProgress(modelId: string): DownloadProgress | undefined {
    return this._progress[modelId];
  }

  getStatus(): Record<string, LocalLLMState> {
    return { ...this._status as Record<string, LocalLLMState> };
  }

  getLoadedModel(): LocalModelId | null {
    return this._loadedModel;
  }

  isLoaded(): boolean {
    return this._pipeline !== null;
  }

  /**
   * Download (load) a specific model. If already loaded with a different model,
   * unloads the old one first.
   */
  async loadModel(modelId: LocalModelId): Promise<void> {
    if (this._loadedModel === modelId && this.isLoaded()) {
      this._setStatus(modelId, 'ready');
      return;
    }

    if (this._loading) {
      if (this._loadPromise) await this._loadPromise;
      return;
    }

    this._loading = true;

    // Clear previous model if different
    if (this._loadedModel && this._loadedModel !== modelId) {
      this._unload();
    }

    this._setStatus(modelId, 'loading');

    this._loadPromise = (async () => {
      try {
        // Verify/populate the on-disk file set before asking Transformers.js
        // for the pipeline. A reload after a failed network drop now keeps
        // every file that already landed and resumes the missing ones.
        if (!(await isModelInstalled(modelId))) {
          this._setStatus(modelId, 'loading');
          await downloadModelFiles(modelId, {
        background: true,
            kind: 'llm',
            onProgress: (progress: ModelDownloadProgress) => {
              this._publishProgress(modelId, progress);
            },
          });
          this.markDownloaded(modelId);
        }

        const mod = await import('@huggingface/transformers');
        const hfToken = typeof window !== 'undefined' ? localStorage.getItem('gia:vision:hfToken') || undefined : undefined;
        const pipe = await mod.pipeline('text-generation', modelId, {
          dtype: 'q4',
          ...(hfToken ? { access_token: hfToken } : {}),
          progress_callback: (p: { status: string; file: string; loaded: number; total: number }) => {
            if (p.status === 'progress' || p.status === 'initiate') {
              const progress: DownloadProgress = {
                loaded: p.loaded || 0,
                total: p.total || 0,
                percent: p.total ? Math.min(100, Math.round((p.loaded / p.total) * 100)) : 0,
                file: p.file,
              };
              this._progress[modelId] = progress;
              this._progressCallbacks.forEach(cb => cb(modelId, progress));
            }
          },
        } as never);
        this._pipeline = pipe as typeof this._pipeline;
        this._loadedModel = modelId;
        this._setStatus(modelId, 'ready');
        this.markDownloaded(modelId);
        delete this._progress[modelId];
        delete this._downloadError[modelId];
        logger.log(`[LocalLLM] Loaded ${modelId}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        logger.error(`[LocalLLM] Failed to load ${modelId}:`, err);
        this._downloadError[modelId] = msg;
        this._setStatus(modelId, 'error', msg);
        delete this._progress[modelId];
        throw err;
      } finally {
        this._loading = false;
        this._loadPromise = null;
      }
    })();

    await this._loadPromise;
  }

  /**
   * Generate a response from the loaded model.
   * Throws if no model is loaded.
   */
  async generate(options: LocalLLMGenerateOptions): Promise<LocalLLMGenerateResult> {
    if (!this._pipeline || !this._loadedModel) {
      throw new Error('No local LLM loaded. Download and load a model in Settings first.');
    }

    const startTime = performance.now();
    let totalTokens = 0;
    let fullText = '';

    // Build messages array for the pipeline
    const messages = options.messages.map(m => ({
      role: m.role,
      content: m.content,
    }));

    const generateOpts: Record<string, unknown> = {
      max_new_tokens: options.maxTokens ?? 512,
      temperature: options.temperature ?? 0.7,
      top_p: options.topP ?? 0.9,
      do_sample: (options.temperature ?? 0.7) > 0,
      repetition_penalty: 1.1,
    };

    if (options.signal) {
      generateOpts.signal = options.signal;
    }

    // ── HuggingFace Access Token (for gated / private models) ──────
    const hfToken = localStorage.getItem('gia:vision:hfToken') || '';
    if (hfToken) {
      generateOpts.access_token = hfToken;
    }

    try {
      // The text-generation pipeline returns full message array with new assistant response appended
      const result = await this._pipeline(messages, generateOpts);

      // Extract the assistant's reply (last message)
      const lastMsg = result?.[0]?.generated_text?.at?.(-1);
      fullText = lastMsg?.content || '';

      if (options.onToken) {
        // ONNX generates all at once — deliver in chunks for pseudo-streaming UX
        const chunkSize = 8;
        for (let i = 0; i < fullText.length; i += chunkSize) {
          if (options.signal?.aborted) break;
          options.onToken(fullText.slice(0, i + chunkSize));
          await new Promise(r => setTimeout(r, 16));
        }
        if (!options.signal?.aborted) options.onToken(fullText);
      }

      totalTokens = this._estimateTokens(fullText);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          text: fullText || '',
          model: this._loadedModel,
          tokensPerSecond: 0,
          totalTokens,
          timeMs: Math.round(performance.now() - startTime),
          finishReason: 'error',
        };
      }
      logger.error('[LocalLLM] Generation error:', err);
      throw err;
    }

    const elapsed = Math.round(performance.now() - startTime);
    const tps = totalTokens > 0 && elapsed > 0 ? Math.round((totalTokens / elapsed) * 1000) : 0;

    return {
      text: fullText,
      model: this._loadedModel,
      tokensPerSecond: tps,
      totalTokens,
      timeMs: elapsed,
      finishReason: fullText ? 'stop' : 'error',
    };
  }

  /**
   * Unload the current model to free memory.
   */
  unload(): void {
    this._unload();
  }

  /** Remove the model's files and cached pipeline assets. Returns bytes freed. */
  async deleteModel(modelId: LocalModelId): Promise<number> {
    if (this._loadedModel === modelId) this._unload();
    const bytes = await deleteModelFiles(modelId);
    this._setStatus(modelId, 'not_loaded');
    delete this._progress[modelId];
    delete this._downloadError[modelId];
    return bytes;
  }

  /** Re-read disk state after a reload/external eviction. */
  async refreshStatus(): Promise<Record<string, LocalLLMState>> {
    const entries = await Promise.all(LOCAL_LLM_MODELS.map(async model => {
      const current = this._status[model.id];
      if (current?.status === 'ready' || current?.status === 'loading') return current;
      const installed = await isModelInstalled(model.id);
      return {
        status: installed ? 'downloaded' : 'not_loaded',
        modelId: model.id,
      } as LocalLLMState;
    }));
    this._status = Object.fromEntries(entries.map(e => [e.modelId, e])) as Record<LocalModelId, LocalLLMState>;
    return this.getStatus();
  }

  private _publishProgress(modelId: LocalModelId, progress: ModelDownloadProgress): void {
    this._progress[modelId] = {
      loaded: progress.loaded,
      total: progress.total,
      percent: progress.percent,
      file: progress.file,
    };
    this._progressCallbacks.forEach(cb => cb(modelId, this._progress[modelId]));
  }

  // ── Private ─────────────────────────────────────────────────────

  private _unload(): void {
    if (this._loadedModel) {
      this._setStatus(this._loadedModel, this.getDownloadedModels().includes(this._loadedModel) ? 'downloaded' : 'not_loaded');
    }
    this._pipeline = null;
    this._loadedModel = null;
    // Force GC hint
    if (typeof globalThis.gc === 'function') {
      globalThis.gc();
    }
    logger.log('[LocalLLM] Unloaded model');
  }

  private _setStatus(modelId: LocalModelId, status: ModelLoadStatus, error?: string): void {
    (this._status as Record<string, LocalLLMState>)[modelId] = {
      ...(this._status as Record<string, LocalLLMState>)[modelId] || { modelId },
      status,
      modelId,
      error,
    };
    const state = (this._status as Record<string, LocalLLMState>)[modelId];
    this._statusCallbacks.forEach(cb => { try { cb(modelId, state); } catch { /* a bad listener must not break loading */ } });
  }

  getDownloadedModels(): LocalModelId[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const legacy = JSON.parse(localStorage.getItem('gia:local-llm:downloaded') || '[]');
      const ids = new Set<LocalModelId>(
        Array.isArray(legacy) ? legacy.filter((id): id is LocalModelId => LOCAL_LLM_MODELS.some(model => model.id === id)) : [],
      );
      // Manifests are the durable record; the legacy list is kept for older
      // builds that predated the manifest store.
      for (const model of LOCAL_LLM_MODELS) {
        const raw = localStorage.getItem(manifestKey(model.id));
        if (!raw) continue;
        try {
          const manifest = JSON.parse(raw) as { files?: Record<string, { status?: string }> };
          const complete = manifest.files && Object.values(manifest.files).length > 0 && Object.values(manifest.files).every(f => f.status === 'complete');
          if (complete) ids.add(model.id);
        } catch { /* ignore malformed manifest */ }
      }
      return [...ids];
    } catch {
      return [];
    }
  }

  private markDownloaded(modelId: LocalModelId): void {
    if (typeof localStorage === 'undefined') return;
    const models = new Set(this.getDownloadedModels());
    models.add(modelId);
    localStorage.setItem('gia:local-llm:downloaded', JSON.stringify([...models]));
  }

  /**
   * Rough token estimate (chars / 4) — actual tokenizer would be better
   * but for speed display this is fine.
   */
  private _estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.round(text.length / 4);
  }
}

export default LocalLLMService.getInstance();
