import { logger } from '../utils/logger';
import { BackgroundDownload, isNativeDownloadBackground } from './BackgroundDownload';

/**
 * Persistent, resumable model download store.
 *
 * Transformers.js already caches completed files in the Cache API, but it has
 * no way to know what was downloaded before a reload, and it restarts a whole
 * model when a file fails. This store records which files are complete before
 * asking the pipeline for them, downloads missing files individually, and only
 * then writes each file into the same `transformers-cache` that the pipeline
 * reads. A reload after a failed download keeps the files that already landed
 * instead of starting the model over.
 */

export type ModelKind = 'llm' | 'vision' | 'speech';

export interface ModelFileEntry {
  path: string;
  url: string;
  size: number;
  status: 'complete' | 'error' | 'pending';
  updatedAt?: number;
}

export interface ModelManifest {
  modelId: string;
  kind: ModelKind;
  revision: string;
  files: Record<string, ModelFileEntry>;
  downloadedBytes: number;
  totalBytes: number;
  updatedAt: number;
}

export type DownloadPhase = 'checking' | 'downloading' | 'complete';

export interface ModelDownloadProgress {
  modelId: string;
  phase: DownloadPhase;
  loaded: number;
  total: number;
  percent: number;
  file?: string;
  error?: string;
}

export interface DownloadModelOptions {
  onProgress?: (progress: ModelDownloadProgress) => void;
  signal?: AbortSignal;
  force?: boolean;
  concurrency?: number;
  kind?: ModelKind;
  background?: boolean;
}

const CACHE_KEY = 'transformers-cache';
const MANIFEST_PREFIX = 'gia:model-files:';
const HF_API = 'https://huggingface.co/api/models';
const HF_RESOLVE = 'https://huggingface.co';

const CONCURRENCY_DEFAULT = 2;

interface ModelFileInfo {
  path: string;
  size: number;
}

export function manifestKey(modelId: string): string {
  return `${MANIFEST_PREFIX}${modelId}`;
}

function remoteUrl(modelId: string, path: string, revision = 'main'): string {
  const encoded = path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');
  return `${HF_RESOLVE}/${modelId}/resolve/${revision}/${encoded}`;
}

/** Files transformers.js can actually use for the q4/ONNX pipelines. */
function isUsableModelFile(path: string): boolean {
  const lower = path.toLowerCase();
  if (lower.endsWith('.lock') || lower.endsWith('.gitignore') || lower.endsWith('.md')) return false;
  if (lower.includes('/onnx/') || lower.endsWith('.onnx')) return true;
  if (/^(config|generation_config|preprocessor_config|special_tokens_map|tokenizer_config|chat_template)\.json$/.test(lower)) return true;
  if (lower === 'tokenizer.json' || lower === 'vocab.json' || lower === 'merges.txt' || lower === 'vocab.txt' || lower === 'spiece.model' || lower === 'tokenizer.model') return true;
  if (/^tokenizer/.test(lower) && (lower.endsWith('.json') || lower.endsWith('.model') || lower.endsWith('.txt'))) return true;
  // Fallback for repos without an onnx/ folder (some vision models still ship
  // a single .safetensors or .bin at the root). The caller drops these when
  // an onnx/ folder is present, since transformers.js prefers that.
  if (lower.endsWith('.safetensors') || lower.endsWith('.bin') || lower.endsWith('.pt')) return true;
  return false;
}

function isBinaryWeights(path: string): boolean {
  const lower = path.toLowerCase();
  return lower.endsWith('.safetensors') || lower.endsWith('.bin') || lower.endsWith('.pt');
}

async function fetchModelFiles(modelId: string, signal?: AbortSignal): Promise<ModelFileInfo[]> {
  const url = `${HF_API}/${modelId}/tree/main?recursive=true`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`Could not list model files (${res.status})`);
  const entries = (await res.json()) as Array<{ path?: string; size?: number; type?: string }>;
  if (!Array.isArray(entries)) throw new Error('Unexpected model file listing');

  const seen = new Set<string>();
  const allFiles: ModelFileInfo[] = [];
  for (const entry of entries) {
    if (!entry.path || entry.type === 'directory') continue;
    if (!isUsableModelFile(entry.path)) continue;
    if (seen.has(entry.path)) continue;
    seen.add(entry.path);
    allFiles.push({ path: entry.path, size: Math.max(0, Number(entry.size) || 0) });
  }

  // Prefer the ONNX folder when it exists: it is what Transformers.js loads
  // with dtype q4, and downloading pytorch_model.bin/h5 alongside it would
  // waste storage for no runtime benefit.
  const hasOnnx = allFiles.some(f => f.path.toLowerCase().includes('/onnx/') || f.path.toLowerCase().endsWith('.onnx'));
  const files = hasOnnx
    ? allFiles.filter(f => !isBinaryWeights(f.path) || f.path.toLowerCase().includes('/onnx/') || f.path.toLowerCase().endsWith('.onnx'))
    : allFiles;

  files.sort((a, b) => a.path.localeCompare(b.path));
  if (files.length === 0) throw new Error('No downloadable model files found');
  return files;
}

async function readManifest(modelId: string): Promise<ModelManifest | null> {
  try {
    const raw = localStorage.getItem(manifestKey(modelId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ModelManifest;
    if (!parsed || parsed.modelId !== modelId || !parsed.files) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeManifest(manifest: ModelManifest): void {
  try {
    localStorage.setItem(manifestKey(manifest.modelId), JSON.stringify(manifest));
  } catch (err) {
    logger.warn('[ModelStore] Could not persist manifest:', err);
  }
}

function emit(
  onProgress: DownloadModelOptions['onProgress'],
  progress: Omit<ModelDownloadProgress, 'modelId'> & { modelId?: string },
): void {
  onProgress?.({
    modelId: progress.modelId ?? '',
    phase: progress.phase,
    loaded: progress.loaded,
    total: progress.total,
    percent: progress.total > 0 ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0,
    file: progress.file,
    error: progress.error,
  });
}

function snapshot(
  modelId: string,
  phase: DownloadPhase,
  manifest: ModelManifest,
  file?: string,
  error?: string,
): ModelDownloadProgress {
  return {
    modelId,
    phase,
    loaded: manifest.downloadedBytes,
    total: manifest.totalBytes,
    percent: manifest.totalBytes > 0 ? Math.min(100, Math.round((manifest.downloadedBytes / manifest.totalBytes) * 100)) : 0,
    file,
    error,
  };
}

async function openCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(CACHE_KEY);
  } catch {
    return null;
  }
}

async function cachePut(cache: Cache, url: string, blob: Blob | string, type: string): Promise<void> {
  const headers = new Headers({
    'Content-Type': type || 'application/octet-stream',
    'Content-Length': String(typeof blob === 'string' ? new TextEncoder().encode(blob).byteLength : blob.size),
  });
  let body: ArrayBuffer;
  if (typeof blob === 'string') {
    body = new TextEncoder().encode(blob).buffer;
  } else if (typeof (blob as Blob).arrayBuffer === 'function') {
    body = await (blob as Blob).arrayBuffer();
  } else {
    // Some test/jsdom environments return a string-like body from Response.blob().
    body = new TextEncoder().encode(String(blob)).buffer;
  }
  await cache.put(url, new Response(body, { status: 200, headers }));
}

async function deleteModelCache(modelId: string): Promise<number> {
  const cache = await openCache();
  if (!cache) return 0;
  const keys = await cache.keys();
  let bytes = 0;
  await Promise.all(keys.map(async request => {
    if (!request.url.includes(modelId)) return;
    const res = await cache.match(request);
    if (res) {
      const len = Number(res.headers.get('content-length'));
      bytes += Number.isFinite(len) && len > 0 ? len : (await res.blob()).size;
    }
    await cache.delete(request);
  }));
  return bytes;
}

export async function getModelManifest(modelId: string): Promise<ModelManifest | null> {
  return readManifest(modelId);
}

export function getModelSizeSync(modelId: string): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(manifestKey(modelId));
    if (!raw) return 0;
    const manifest = JSON.parse(raw) as ModelManifest;
    return Object.values(manifest.files ?? {})
      .filter(f => f.status === 'complete')
      .reduce((sum, f) => sum + f.size, 0);
  } catch {
    return 0;
  }
}

export function isModelDownloadedLocally(modelId: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(manifestKey(modelId));
    if (!raw) return false;
    const manifest = JSON.parse(raw) as ModelManifest;
    const files = Object.values(manifest.files || {});
    return files.length > 0 && files.every(f => f.status === 'complete');
  } catch {
    return false;
  }
}

export async function isModelInstalled(modelId: string): Promise<boolean> {
  const manifest = await readManifest(modelId);
  if (!manifest || manifest.totalBytes <= 0) return false;
  const cache = await openCache();
  if (!cache) return false;
  const keys = Object.keys(manifest.files);
  if (keys.length === 0) return false;
  for (const path of keys) {
    const entry = manifest.files[path];
    if (!entry || entry.status !== 'complete') return false;
    if (!(await cache.match(entry.url))) return false;
  }
  return true;
}

export async function getModelSize(modelId: string): Promise<number> {
  const manifest = await readManifest(modelId);
  if (!manifest) return 0;
  const complete = Object.values(manifest.files).filter(f => f.status === 'complete');
  return complete.reduce((sum, f) => sum + f.size, 0);
}

export async function getInstalledModels(): Promise<string[]> {
  if (typeof localStorage === 'undefined') return [];
  const ids: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(MANIFEST_PREFIX)) continue;
    const modelId = key.slice(MANIFEST_PREFIX.length);
    if (await isModelInstalled(modelId)) ids.push(modelId);
  }
  return ids;
}

export async function getTotalInstalledBytes(): Promise<number> {
  const ids = await getInstalledModels();
  let total = 0;
  for (const id of ids) total += await getModelSize(id);
  return total;
}

export async function deleteModelFiles(modelId: string): Promise<number> {
  const manifest = await readManifest(modelId);
  const cachedBytes = await deleteModelCache(modelId);
  const manifestBytes = manifest?.downloadedBytes ?? 0;
  try {
    localStorage.removeItem(manifestKey(modelId));
  } catch { /* storage may be unavailable */ }
  return Math.max(manifestBytes, cachedBytes);
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Download/verify every file a pipeline needs, then return the manifest.
 * Existing complete files are skipped; a failed file does not invalidate the
 * rest of the model, so retrying resumes instead of restarting.
 */
export async function downloadModelFiles(
  modelId: string,
  options: DownloadModelOptions = {},
): Promise<ModelManifest> {
  const {
    onProgress,
    signal,
    force = false,
    concurrency = CONCURRENCY_DEFAULT,
    kind = 'llm',
    background = false,
  } = options;

  if (signal?.aborted) throw new DOMException('Download aborted', 'AbortError');

  let manifest = await readManifest(modelId);
  if (force && manifest) {
    await deleteModelCache(modelId);
    try { localStorage.removeItem(manifestKey(modelId)); } catch { /* ignore */ }
    manifest = null;
  }

  if (manifest && manifest.totalBytes > 0) {
    emit(onProgress, snapshot(modelId, 'checking', manifest));
  }

  const files = await fetchModelFiles(modelId, signal);

  if (!manifest || manifest.revision !== 'main') {
    manifest = {
      modelId,
      kind,
      revision: 'main',
      files: {},
      downloadedBytes: 0,
      totalBytes: 0,
      updatedAt: Date.now(),
    };
  }

  // Reconcile with the current file list. New files are pending; removed files
  // are dropped from the manifest so the totals stay accurate.
  const nextFiles: Record<string, ModelFileEntry> = {};
  for (const file of files) {
    const previous = manifest.files[file.path];
    nextFiles[file.path] = previous?.status === 'complete'
      ? { ...previous, size: file.size }
      : { path: file.path, url: remoteUrl(modelId, file.path), size: file.size, status: 'pending' };
  }
  manifest.files = nextFiles;
  manifest.totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  manifest.downloadedBytes = files
    .filter(f => nextFiles[f.path]?.status === 'complete')
    .reduce((sum, f) => sum + nextFiles[f.path].size, 0);
  manifest.updatedAt = Date.now();
  writeManifest(manifest);
  emit(onProgress, snapshot(modelId, 'checking', manifest));

  const cache = await openCache();
  if (cache) {
    // Verify every previously complete file is still actually cached. If the
    // browser evicted it, mark it pending so it gets re-downloaded.
    await mapLimit(files, 1, async file => {
      const entry = manifest!.files[file.path];
      if (entry.status !== 'complete') return;
      const exists = await cache.match(entry.url);
      if (!exists) {
        entry.status = 'pending';
        entry.updatedAt = Date.now();
      }
    });
    manifest.downloadedBytes = files
      .filter(f => manifest!.files[f.path]?.status === 'complete')
      .reduce((sum, f) => sum + manifest!.files[f.path].size, 0);
    writeManifest(manifest);
    emit(onProgress, snapshot(modelId, 'checking', manifest));
  }

  const pending = files.filter(f => manifest!.files[f.path]?.status !== 'complete');
  if (pending.length === 0) {
    manifest.updatedAt = Date.now();
    writeManifest(manifest);
    emit(onProgress, snapshot(modelId, 'complete', manifest));
    return manifest;
  }

  let backgroundStarted = false;
  const startBackground = async () => {
    if (!background || backgroundStarted) return;
    backgroundStarted = true;
    try {
      if (isNativeDownloadBackground()) {
        await BackgroundDownload.start({ modelId, label: 'GIA model', total: manifest.totalBytes });
      }
    } catch (err) {
      logger.warn('[ModelStore] Could not start download notification service', err);
    }
  };

  const updateBackground = (file?: string) => {
    if (!backgroundStarted) return;
    BackgroundDownload.progress({
      loaded: manifest.downloadedBytes,
      total: manifest.totalBytes,
      file,
    }).catch(() => { /* notification is best-effort */ });
  };

  const finishBackground = async (ok: boolean, error?: string) => {
    if (!backgroundStarted) return;
    try {
      if (ok) {
        await BackgroundDownload.complete({ total: manifest.totalBytes });
      } else {
        await BackgroundDownload.fail({ message: error ?? 'Download failed' });
      }
    } catch (err) {
      logger.warn('[ModelStore] Could not update download notification', err);
    }
  };

  await startBackground();
  const errors: string[] = [];

  try {
    await mapLimit(pending, Math.max(1, concurrency), async file => {
      if (signal?.aborted) throw new DOMException('Download aborted', 'AbortError');
      const entry = manifest!.files[file.path];
      if (entry.status === 'complete') return;
      try {
        const res = await fetch(entry.url, { signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${file.path}`);
        const blob = await res.blob();
        if (blob.size !== file.size) {
          // Some hosts omit content-length or serve a compressed variant; trust
          // the body but record the real size so the next check is honest.
          entry.size = blob.size;
        }
        if (cache) await cachePut(cache, entry.url, blob, res.headers.get('content-type') || '');
        entry.status = 'complete';
        entry.updatedAt = Date.now();
        manifest!.downloadedBytes = Object.values(manifest!.files)
          .filter(f => f.status === 'complete')
          .reduce((sum, f) => sum + f.size, 0);
        manifest!.totalBytes = Object.values(manifest!.files)
          .reduce((sum, f) => sum + f.size, 0);
        manifest!.updatedAt = Date.now();
        writeManifest(manifest);
        updateBackground(file.path);
        emit(onProgress, snapshot(modelId, 'downloading', manifest, file.path));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        entry.status = 'error';
        entry.updatedAt = Date.now();
        manifest!.updatedAt = Date.now();
        writeManifest(manifest);
        errors.push(`${file.path}: ${err instanceof Error ? err.message : String(err)}`);
        logger.warn(`[ModelStore] Failed to download ${file.path}:`, err);
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finishBackground(false, message);
    throw err;
  }

  if (errors.length > 0) {
    await finishBackground(false, errors[0]);
    emit(onProgress, snapshot(modelId, 'checking', manifest, undefined, errors[0]));
    throw new Error(`Model download incomplete: ${errors.join('; ')}`);
  }

  await finishBackground(true);

  manifest.updatedAt = Date.now();
  writeManifest(manifest);
  emit(onProgress, snapshot(modelId, 'complete', manifest));
  return manifest;
}