import '@testing-library/jest-dom';

// jsdom normally exposes localStorage/sessionStorage, but some environments
// (and worker isolates) leave them undefined. The app reads them at module
// load, so provide a deterministic in-memory implementation before any test
// imports a store or service.
function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  const storage = {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(key: string) { return map.has(key) ? map.get(key)! : null; },
    key(index: number) { return Array.from(map.keys())[index] ?? null; },
    removeItem(key: string) { map.delete(key); },
    setItem(key: string, value: string) { map.set(key, String(value)); },
  };
  return storage as Storage;
}

if (typeof window !== 'undefined') {
  if (!window.localStorage) Object.defineProperty(window, 'localStorage', { value: createMemoryStorage(), configurable: true, writable: true });
  if (!window.sessionStorage) Object.defineProperty(window, 'sessionStorage', { value: createMemoryStorage(), configurable: true, writable: true });
}
if (typeof globalThis !== 'undefined' && !globalThis.localStorage) {
  Object.defineProperty(globalThis, 'localStorage', { value: createMemoryStorage(), configurable: true, writable: true });
}
if (typeof globalThis !== 'undefined' && !globalThis.sessionStorage) {
  Object.defineProperty(globalThis, 'sessionStorage', { value: createMemoryStorage(), configurable: true, writable: true });
}

class MockIntersectionObserver {
  constructor() {}
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn((): IntersectionObserverEntry[] => []);
}

vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

// Mock IndexedDB
class MockIDBObjectStore {
  constructor() {}
  get = vi.fn();
  put = vi.fn();
  delete = vi.fn();
}

class MockIDBTransaction {
  constructor() {}
  objectStore = vi.fn(() => new MockIDBObjectStore());
  oncomplete = null;
  onerror = null;
}

class MockIDBDatabase {
  constructor() {}
  createObjectStore = vi.fn();
  transaction = vi.fn(() => new MockIDBTransaction());
}

class MockIDBFactory {
  open = vi.fn(() => {
    const request: Record<string, unknown> = {
      onupgradeneeded: null,
      onsuccess: null,
      onerror: null,
      onblocked: null,
      result: new MockIDBDatabase(),
    };
    // Simulate async nature
    setTimeout(() => {
      if (request.onsuccess) request.onsuccess();
    }, 0);
    return request;
  });
}

if (typeof window !== 'undefined') {
  // Ensure indexedDB is available globally
  Object.defineProperty(window, 'indexedDB', {
    value: new MockIDBFactory(),
    writable: true,
  });
  // Also mock IDBFactory directly if needed by some libs
  Object.defineProperty(window, 'IDBFactory', {
    value: MockIDBFactory,
    writable: true,
  });
}

// Mock AudioContext
class MockAudioContext {
  constructor() {
    this.createBufferSource = vi.fn(() => ({ buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() }));
    this.createGain = vi.fn(() => ({ connect: vi.fn() }));
    this.suspend = vi.fn(() => Promise.resolve());
    this.resume = vi.fn(() => Promise.resolve());
    this.close = vi.fn(() => Promise.resolve());
  }
  // Add other methods/properties if used by the app
}

if (typeof window !== 'undefined') {
  // Ensure AudioContext is available globally as a constructor
  Object.defineProperty(window, 'AudioContext', {
    value: MockAudioContext,
    writable: true,
  });
  // Mock AudioContext constructor directly as well
  Object.defineProperty(window, 'webkitAudioContext', {
    value: MockAudioContext,
    writable: true,
  });
}
