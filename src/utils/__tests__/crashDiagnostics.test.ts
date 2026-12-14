import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crashDiagnostics, trackInteractions } from '../crashDiagnostics';

/**
 * issue #1: React error #185 ("Maximum update depth exceeded") only ever
 * surfaced as minified vendor frames, so the app installs console.error /
 * window listeners that capture a real app stack on the next occurrence.
 * These tests lock that capture behaviour in — without them a regression
 * would silently bring back the dead-end crash report.
 */

const realConsoleError = console.error;
let installed = false;

beforeAll(() => {
  sessionStorage.clear();
  crashDiagnostics.install();
  installed = true;
});

afterAll(() => {
  console.error = realConsoleError;
  crashDiagnostics.clear();
});

beforeEach(() => {
  crashDiagnostics.clear();
  delete (window as unknown as { __giaLastInteraction?: unknown }).__giaLastInteraction;
});

describe('crashDiagnostics', () => {
  it('is idempotent — installing twice does not double-patch console.error', () => {
    const once = console.error;
    crashDiagnostics.install();
    expect(console.error).toBe(once);
  });

  it('captures a React #185 error logged through console.error', () => {
    expect(installed).toBe(true);
    console.error('Maximum update depth exceeded. React limits renders to prevent an infinite loop.');
    const captures = crashDiagnostics.getCaptures();
    expect(captures.length).toBeGreaterThanOrEqual(1);
    expect(captures[0].kind).toBe('error-185');
    expect(captures[0].message).toContain('Maximum update depth exceeded');
    expect(captures[0].stack).toBeTruthy();
  });

  it('recognises the minified "185" form as well as the full message', () => {
    console.error('Minified React error #185');
    expect(crashDiagnostics.getCaptures()[0]?.kind).toBe('error-185');
  });

  it('ignores ordinary console.error output', () => {
    console.error('just a warning, nothing to do with rendering');
    expect(crashDiagnostics.getCaptures()).toHaveLength(0);
  });

  it('dedupes repeated #185 logs inside the debounce window', () => {
    console.error('Maximum update depth exceeded.');
    console.error('Maximum update depth exceeded.');
    console.error('Maximum update depth exceeded.');
    expect(crashDiagnostics.getCaptures()).toHaveLength(1);
  });

  it('captures an uncaught error with its stack', () => {
    const boom = new Error('settings exploded');
    window.dispatchEvent(new ErrorEvent('error', { error: boom, message: boom.message }));
    const captures = crashDiagnostics.getCaptures();
    expect(captures[0]?.kind).toBe('uncaught');
    expect(captures[0]?.message).toContain('settings exploded');
  });

  it('classifies a boundary-reported depth error as #185', () => {
    crashDiagnostics.recordFromBoundary('Settings', new Error('Maximum update depth exceeded'), '  in Settings');
    const capture = crashDiagnostics.getCaptures()[0];
    expect(capture?.kind).toBe('error-185');
    expect(capture?.message).toContain('Settings');
    expect(capture?.componentStack).toBe('  in Settings');
  });

  it('persists captures to sessionStorage and clears them', () => {
    console.error('Maximum update depth exceeded.');
    expect(sessionStorage.getItem('gia:crash-captures')).toContain('error-185');
    crashDiagnostics.clear();
    expect(crashDiagnostics.getCaptures()).toHaveLength(0);
    expect(sessionStorage.getItem('gia:crash-captures')).toBeNull();
  });

  it('attaches the last user interaction to a #185 capture', () => {
    trackInteractions();
    window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    // Seek past the 200ms throttle by stubbing time on the stored event.
    const state = (window as unknown as { __giaLastInteraction?: { type: string; target: string; at: number } }).__giaLastInteraction;
    expect(state?.type).toBe('pointerdown');
    // Use a distinct message so the 3s dedupe window from earlier tests
    // does not suppress this capture.
    console.error('Maximum update depth exceeded while rendering Settings.');
    expect(crashDiagnostics.getCaptures()[0]?.trigger).toContain('pointerdown');
  });
});
