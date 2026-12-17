import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MODULES } from '../../config/appModules';
import { providerRegistry } from '../../services/ProviderRegistry';
import ToolRegistry from '../../services/ToolRegistry';
import { registerAllTools } from '../../services/tools';
import { toolToProtocolType } from '../../services/brain/toolSchemas';
import { useProtocolStore } from '../../store/useProtocolStore';
import { CERT_SHA256, MODULE_NAMES, PROVIDERS, TIMELINE, TOOL_COUNT_FLOOR } from '../content';

const root = resolve(__dirname, '../../..');

describe('landing page facts match the app', () => {
  it('lists exactly the providers the app ships', async () => {
    await providerRegistry.init();
    const real = providerRegistry.getAllProviders();
    expect(PROVIDERS.map((p) => p.label).sort()).toEqual(real.map((p) => p.label).sort());
  });

  it('only marks a provider as running on hardware you own if it needs no key', async () => {
    await providerRegistry.init();
    const real = providerRegistry.getAllProviders();
    for (const p of PROVIDERS.filter((x) => x.local)) {
      const def = real.find((r) => r.label === p.label);
      expect(def, p.label).toBeDefined();
      expect(def?.needsApiKey, p.label).toBe(false);
    }
  });

  it('names exactly the modules the app registers', () => {
    expect(MODULE_NAMES.map((m) => m.toLowerCase()).sort()).toEqual(MODULES.map((m) => m.id).sort());
  });

  it('does not claim more tools than are registered', () => {
    registerAllTools();
    expect(ToolRegistry.getAll().length).toBeGreaterThanOrEqual(TOOL_COUNT_FLOOR);
  });

  it('keeps the head meta description in step with the page copy', () => {
    const html = readFileSync(resolve(root, 'landing.html'), 'utf8');
    expect(html).toContain(`More than ${TOOL_COUNT_FLOOR} tools`);
    expect(html).toContain(`${PROVIDERS.length} model providers`);
    expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  });

  it('links every timeline step to a source file that exists', () => {
    for (const step of TIMELINE) {
      expect(existsSync(resolve(root, step.file)), step.file).toBe(true);
    }
  });

  it('asks before acting: reads auto-run, anything that changes something waits', () => {
    const store = useProtocolStore.getState();
    expect(store.fullAutonomy).toBe(false);
    for (const id of ['web_search', 'filesystem_read']) {
      expect(store.isAutoConfirmed(toolToProtocolType(id)), id).toBe(true);
    }
    for (const id of ['set_alarm', 'calendar_create_event', 'filesystem_write', 'terminal_run', 'send_sms', 'save_memory']) {
      expect(store.isAutoConfirmed(toolToProtocolType(id)), id).toBe(false);
    }
  });

  it('publishes a well-formed signing certificate fingerprint', () => {
    expect(CERT_SHA256).toMatch(/^[0-9A-F]{64}$/);
  });
});
