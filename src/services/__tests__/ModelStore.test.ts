import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteModelFiles,
  downloadModelFiles,
  getModelManifest,
  getModelSize,
  isModelInstalled,
} from '../ModelStore';

const background = vi.hoisted(() => ({
  start: vi.fn(async () => undefined),
  progress: vi.fn(async () => undefined),
  complete: vi.fn(async () => undefined),
  fail: vi.fn(async () => undefined),
}));

vi.mock('../BackgroundDownload', () => ({
  BackgroundDownload: background,
  isNativeDownloadBackground: () => true,
}));

interface CacheEntry {
  text: string;
  type: string;
  size: number;
}

function createCache() {
  const entries = new Map<string, CacheEntry>();
  const cache = {
    async match(request: RequestInfo | URL) {
      const url = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
      const entry = entries.get(url);
      if (!entry) return undefined;
      return new Response(entry.text, {
        status: 200,
        headers: { 'Content-Type': entry.type, 'Content-Length': String(entry.size) },
      });
    },
    async put(request: RequestInfo | URL, response: Response) {
      const url = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
      const text = await response.text();
      entries.set(url, { text, type: response.headers.get('content-type') || '', size: text.length });
    },
    async keys() {
      return Array.from(entries.keys()).map(url => new Request(url));
    },
    async delete(request: RequestInfo | URL) {
      const url = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
      return entries.delete(url);
    },
  };
  return { cache, entries };
}

function tree(files: Array<{ path: string; size: number }>) {
  return new Response(JSON.stringify(files), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function fileResponse(size: number) {
  return new Response('x'.repeat(size), {
    status: 200,
    headers: { 'Content-Type': 'application/octet-stream' },
  });
}

describe('ModelStore', () => {
  let cache: ReturnType<typeof createCache>;

  beforeEach(() => {
    localStorage.clear();
    cache = createCache();
    vi.stubGlobal('caches', { open: vi.fn(async () => cache.cache) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('downloads only ONNX/tokenizer files, reports progress, and caches every file', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/models/')) {
        return tree([
          { path: 'config.json', size: 10 },
          { path: 'tokenizer.json', size: 20 },
          { path: 'onnx/model.onnx', size: 100 },
          { path: 'pytorch_model.bin', size: 999999 },
          { path: 'tf_model.h5', size: 888888 },
        ]);
      }
      fetched.push(url);
      return fileResponse(url.includes('config.json') ? 10 : url.includes('tokenizer.json') ? 20 : 100);
    }));

    const progress: any[] = [];
    const manifest = await downloadModelFiles('test/model', { onProgress: p => progress.push(p) });

    expect(fetched).toHaveLength(3);
    expect(fetched.some(u => u.includes('pytorch_model.bin'))).toBe(false);
    expect(fetched.some(u => u.includes('tf_model.h5'))).toBe(false);
    expect(manifest.totalBytes).toBe(130);
    expect(manifest.downloadedBytes).toBe(130);
    expect(manifest.files['onnx/model.onnx'].status).toBe('complete');
    expect(progress.at(-1)?.percent).toBe(100);
    expect(progress.at(-1)?.phase).toBe('complete');
    expect(await isModelInstalled('test/model')).toBe(true);
    expect(await getModelSize('test/model')).toBe(130);
  });

  it('does not re-download completed files when the app reloads', async () => {
    const fileFetches: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/models/')) {
        return tree([
          { path: 'config.json', size: 10 },
          { path: 'onnx/model.onnx', size: 100 },
        ]);
      }
      fileFetches.push(url);
      return fileResponse(url.includes('model.onnx') ? 100 : 10);
    }));

    await downloadModelFiles('test/model');
    const firstFileCalls = fileFetches.length;

    // Simulate a page reload: the manifest and Cache survive, the in-memory
    // service does not.
    const manifest = await downloadModelFiles('test/model');
    expect(manifest.downloadedBytes).toBe(110);
    expect(fileFetches.length).toBe(firstFileCalls);
    expect(await getModelManifest('test/model')).not.toBeNull();
  });

  it('keeps completed files when one download fails, then resumes on retry', async () => {
    const attempts: Record<string, number> = {};
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/models/')) {
        return tree([
          { path: 'config.json', size: 10 },
          { path: 'onnx/model.onnx', size: 100 },
        ]);
      }
      attempts[url] = (attempts[url] ?? 0) + 1;
      if (url.includes('model.onnx') && attempts[url] === 1) {
        return new Response('network down', { status: 599 });
      }
      return fileResponse(url.includes('model.onnx') ? 100 : 10);
    }));

    await expect(downloadModelFiles('test/model')).rejects.toThrow(/incomplete/);
    let manifest = await getModelManifest('test/model');
    expect(manifest?.downloadedBytes).toBe(10);
    expect(manifest?.files['onnx/model.onnx'].status).toBe('error');

    manifest = await downloadModelFiles('test/model');
    expect(manifest.downloadedBytes).toBe(110);
    expect(manifest.files['onnx/model.onnx'].status).toBe('complete');
    // The complete config was not downloaded twice.
    expect(attempts[Object.keys(attempts).find(u => u.includes('config.json'))!]).toBe(1);
  });

  it('starts and updates the native download notification', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/models/')) {
        return tree([
          { path: 'config.json', size: 10 },
          { path: 'onnx/model.onnx', size: 100 },
        ]);
      }
      return fileResponse(url.includes('model.onnx') ? 100 : 10);
    }));

    await downloadModelFiles('test/model', { background: true });

    expect(background.start).toHaveBeenCalledWith({
      modelId: 'test/model',
      label: 'GIA model',
      total: 110,
    });
    expect(background.progress.mock.calls.length).toBeGreaterThan(0);
    const lastProgress = background.progress.mock.calls.at(-1) as [any] | undefined;
    expect(lastProgress?.[0]).toMatchObject({
      loaded: 110,
      total: 110,
    });
    expect(background.complete).toHaveBeenCalledWith({ total: 110 });
    expect(background.fail).not.toHaveBeenCalled();
  });

  it('deletes the model and its cache entries', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/models/')) {
        return tree([{ path: 'onnx/model.onnx', size: 100 }]);
      }
      return fileResponse(100);
    }));

    await downloadModelFiles('test/model');
    expect(await getModelSize('test/model')).toBe(100);
    const freed = await deleteModelFiles('test/model');
    expect(freed).toBe(100);
    expect(await getModelManifest('test/model')).toBeNull();
    expect(await isModelInstalled('test/model')).toBe(false);
    expect(cache.entries.size).toBe(0);
  });
});