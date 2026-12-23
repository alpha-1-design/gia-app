import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Native foreground service that keeps a model download visible in the
 * notification shade. The transfer itself still happens in the WebView so the
 * bytes land in the same Cache API Transformers.js reads; the service holds a
 * partial wake lock and an ongoing notification for the duration.
 */
export interface BackgroundDownloadPlugin {
  start(opts: { modelId: string; label: string; total: number }): Promise<void>;
  progress(opts: { loaded: number; total: number; file?: string }): Promise<void>;
  complete(opts: { total: number }): Promise<void>;
  fail(opts: { message: string }): Promise<void>;
}

class WebBackgroundDownload implements BackgroundDownloadPlugin {
  async start(): Promise<void> { /* not supported outside a native build */ }
  async progress(): Promise<void> { /* no-op */ }
  async complete(): Promise<void> { /* no-op */ }
  async fail(): Promise<void> { /* no-op */ }
}

export const BackgroundDownload = registerPlugin<BackgroundDownloadPlugin>(
  'GIABackgroundDownload',
  { web: () => new WebBackgroundDownload() },
);

export function isNativeDownloadBackground(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}
