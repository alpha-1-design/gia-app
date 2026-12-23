import { GIAScreenAgent } from './GIAScreenAgent';

const MAX_WAIT_MS = 120_000;
const POLL_MS = 1_500;

/**
 * Open Accessibility settings if the Screen Agent service is off, then wait
 * for the user to enable it. Used by screen_state/orb_act so the assistant can
 * continue after the user returns without another prompt.
 */
export async function ensureScreenAgentAccess(timeoutMs = MAX_WAIT_MS): Promise<boolean> {
  try {
    if (await GIAScreenAgent.isAccessibilityRunning()) return true;
  } catch { /* fall through to the settings handoff */ }

  try {
    await GIAScreenAgent.ensureAccessibility();
  } catch { /* the polling loop still reports the real state */ }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, POLL_MS));
    try {
      if (await GIAScreenAgent.isAccessibilityRunning()) return true;
    } catch { /* keep polling */ }
  }
  return false;
}
