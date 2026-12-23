import { beforeEach, describe, expect, it, vi } from 'vitest';

const capture = vi.fn();
const getScreenContent = vi.fn();
const isAccessibilityRunning = vi.fn(async () => true);
const ensureAccessibility = vi.fn(async () => ({ running: true, openedSettings: false }));

vi.mock('../GIAScreenAgent', () => ({
  GIAScreenAgent: {
    capture: (...args: unknown[]) => capture(...args),
    getScreenContent: (...args: unknown[]) => getScreenContent(...args),
    isAccessibilityRunning: () => isAccessibilityRunning(),
    ensureAccessibility: () => ensureAccessibility(),
  },
}));

import { screenStateTools } from '../tools/screenState';
import { ensureScreenAgentAccess } from '../screenAgentPermission';

describe('screen_state tool', () => {
  beforeEach(() => {
    capture.mockReset();
    getScreenContent.mockReset();
    isAccessibilityRunning.mockReset();
    isAccessibilityRunning.mockResolvedValue(true);
    ensureAccessibility.mockReset();
    ensureAccessibility.mockResolvedValue({ running: true, openedSettings: false });
  });

  it('returns readable screen text without touching the screen', async () => {
    capture.mockResolvedValue({ text: 'Settings\nNotifications', elementCount: 12, elements: [] });
    const result = await screenStateTools[0].execute({});
    expect(result.success).toBe(true);
    expect(result.content).toContain('Settings');
    expect(result.content).toContain('Elements: 12');
    expect(getScreenContent).not.toHaveBeenCalled();
  });

  it('includes coordinates when requested', async () => {
    capture.mockResolvedValue({ text: 'Settings', elementCount: 1, elements: [] });
    getScreenContent.mockResolvedValue({
      success: true,
      elements: [{ type: 'button', text: 'Notifications', bounds: { left: 10, top: 20, right: 310, bottom: 68, width: 300, height: 48, centerX: 160, centerY: 44 } }],
    });
    const result = await screenStateTools[0].execute({ include_elements: true });
    expect(result.success).toBe(true);
    expect(result.content).toContain('Notifications');
    expect(result.content).toContain('10,20 300x48');
  });

  it('opens Accessibility settings and continues once the service is enabled', async () => {
    vi.useFakeTimers();
    isAccessibilityRunning
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    ensureAccessibility.mockResolvedValue({ running: false, openedSettings: true });

    const pending = ensureScreenAgentAccess(2_000);
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(pending).resolves.toBe(true);
    vi.useRealTimers();
  });

  it('surfaces accessibility errors instead of pretending the screen is empty', async () => {
    capture.mockRejectedValue(new Error('Accessibility service is off'));
    const result = await screenStateTools[0].execute({});
    expect(result.success).toBe(false);
    expect(result.error).toContain('Accessibility service is off');
  });
});
