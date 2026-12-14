/**
 * Crash diagnostics — captures a real app-code stack the moment React throws
 * error #185 ("Maximum update depth exceeded").
 *
 * The bug reported in issue #1 only ever surfaced as minified vendor-react
 * internals, so there was no app frame to blame. #185 fires from inside the
 * scheduler, but React calls console.error with the component stack *before*
 * the commit is torn down, and a setState flood leaves a long tail of app frames
 * in the scheduling path. Capturing console.error plus a thrown-error listener
 * gives us those frames on the next occurrence instead of a dead end.
 *
 * Nothing is uploaded anywhere — this is a local-first app. Captures are kept
 * in memory and in sessionStorage so the Settings → Developer screen can show
 * the last crash after the app has been restarted.
 */

export interface CrashCapture {
  id: string;
  at: number;
  kind: 'error-185' | 'uncaught' | 'unhandled-rejection';
  message: string;
  stack?: string;
  componentStack?: string;
  trigger?: string;
  element?: string;
}

const STORAGE_KEY = 'gia:crash-captures';
const MAX_CAPTURES = 5;
/** #185 is retried by React; without this many renders would each log a copy. */
const DEDUPE_WINDOW_MS = 3000;

class CrashDiagnostics {
  private captures: CrashCapture[] = [];
  private installed = false;
  private lastKey = '';
  private lastAt = 0;
  private originalConsoleError: typeof console.error | null = null;

  install(): void {
    if (this.installed) return;
    if (typeof window === 'undefined') return;
    this.installed = true;

    this.load();

    this.originalConsoleError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      try {
        this.observeConsoleError(args);
      } catch {
        // Diagnostics must never break the app.
      }
      this.originalConsoleError?.(...args);
    };

    window.addEventListener('error', (event) => {
      this.record('uncaught', event.error instanceof Error ? event.error : new Error(event.message));
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      this.record(
        'unhandled-rejection',
        reason instanceof Error ? reason : new Error(String(reason)),
      );
    });
  }

  /** Called from the ErrorBoundary, which has the richest component stack. */
  recordFromBoundary(name: string, error: Error, componentStack?: string | null): void {
    this.push({
      kind: this.isDepthError(error) ? 'error-185' : 'uncaught',
      message: `${name}: ${error.message}`,
      stack: error.stack,
      componentStack: componentStack ?? undefined,
    });
  }

  getCaptures(): CrashCapture[] {
    return [...this.captures];
  }

  clear(): void {
    this.captures = [];
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // sessionStorage may be unavailable or full.
    }
  }

  private observeConsoleError(args: unknown[]): void {
    const first = args[0];
    if (typeof first !== 'string') return;

    if (!this.isDepthError(first)) return;

    const componentStack = args
      .slice(1)
      .filter((a): a is string => typeof a === 'string')
      .find((a) => a.includes('The above error occurred in'));

    this.push({
      kind: 'error-185',
      message: first,
      stack: new Error('Maximum update depth exceeded').stack,
      componentStack: componentStack?.split('\n').slice(0, 20).join('\n'),
      trigger: this.describeEvent(),
      element: this.describeElement(),
    });
  }

  private record(kind: CrashCapture['kind'], error: Error): void {
    this.push({ kind, message: error.message, stack: error.stack });
  }

  private isDepthError(value: unknown): boolean {
    const text = value instanceof Error ? value.message : String(value);
    return (
      text.includes('Maximum update depth exceeded') ||
      /(^|[^0-9])185([^0-9]|$)/.test(text)
    );
  }

  /**
   * Best-effort description of what the user did right before the loop began.
   * A render loop is usually kicked off by an input; the last interaction is
   * the strongest signal we can attach without a profiler.
   */
  private describeEvent(): string | undefined {
    const last = (window as unknown as { __giaLastInteraction?: { type: string; target: string; at: number } }).__giaLastInteraction;
    if (!last) return undefined;
    const age = Date.now() - last.at;
    return `${last.type} on ${last.target} (${age}ms before crash)`;
  }

  private describeElement(): string | undefined {
    const active = document.activeElement;
    if (!active || active === document.body) return undefined;
    const id = active.id ? `#${active.id}` : '';
    const cls = typeof active.className === 'string' && active.className
      ? `.${active.className.split(/\s+/).slice(0, 2).join('.')}`
      : '';
    return `${active.tagName.toLowerCase()}${id}${cls}`;
  }

  private push(capture: Omit<CrashCapture, 'id' | 'at'>): void {
    const key = `${capture.kind}:${capture.message}:${capture.componentStack?.slice(0, 200)}`;
    const now = Date.now();
    if (key === this.lastKey && now - this.lastAt < DEDUPE_WINDOW_MS) return;
    this.lastKey = key;
    this.lastAt = now;

    const entry: CrashCapture = {
      ...capture,
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      at: now,
    };

    this.captures = [entry, ...this.captures].slice(0, MAX_CAPTURES);
    this.persist();
  }

  private persist(): void {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.captures));
    } catch {
      // Non-fatal: the in-memory copy survives until the next reload.
    }
  }

  private load(): void {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.captures = parsed.slice(0, MAX_CAPTURES) as CrashCapture[];
      }
    } catch {
      // Corrupt entry — start clean.
    }
  }
}

export const crashDiagnostics = new CrashDiagnostics();

/** Records the last user interaction, so a crash capture can say what triggered it. */
export function trackInteractions(): void {
  if (typeof window === 'undefined') return;
  const types = ['pointerdown', 'keydown', 'input', 'change', 'submit'] as const;
  let last = 0;

  for (const type of types) {
    window.addEventListener(
      type,
      (event) => {
        // Throttle: a render loop emits thousands of events a second.
        const now = performance.now();
        if (now - last < 200) return;
        last = now;
        const target = event.target as HTMLElement | null;
        (window as unknown as { __giaLastInteraction?: { type: string; target: string; at: number } }).__giaLastInteraction = {
          type,
          target: target?.tagName?.toLowerCase() ?? 'unknown',
          at: Date.now(),
        };
      },
      { capture: true, passive: true },
    );
  }
}
