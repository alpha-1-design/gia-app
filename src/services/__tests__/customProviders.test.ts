import { describe, it, expect, beforeEach } from 'vitest';
import { providerRegistry } from '../ProviderRegistry';
import {
  removeCustomProvidersFromRegistry,
  syncCustomProvidersToRegistry,
  type CustomProvider,
} from '../providers/customProviders';

const custom: CustomProvider = {
  id: 'custom-test',
  name: 'Test Gateway',
  baseUrl: 'https://api.example.com/v1/',
  apiKey: 'test-key',
  modelListEndpoint: '/v1/models',
  modelRegex: '',
  headers: { 'X-Test': 'yes' },
  capabilities: [],
};

describe('custom provider registry sync', () => {
  beforeEach(async () => {
    await providerRegistry.ensureLoaded();
    removeCustomProvidersFromRegistry(['custom-test']);
  });

  it('registers a custom provider as an OpenAI-compatible endpoint', () => {
    syncCustomProvidersToRegistry([custom]);

    const def = providerRegistry.getProvider('custom-test');
    expect(def).toBeDefined();
    expect(def!.label).toBe('Test Gateway');
    expect(def!.baseUrl).toBe('https://api.example.com/v1');
    expect(def!.listingType).toBe('openai');
    expect(def!.needsApiKey).toBe(true);
    expect(def!.headers).toEqual({ 'X-Test': 'yes' });
  });

  it('updates an existing custom definition when re-synced', () => {
    syncCustomProvidersToRegistry([custom]);
    syncCustomProvidersToRegistry([{ ...custom, name: 'Renamed', baseUrl: 'https://api.example.com/v2' }]);

    const def = providerRegistry.getProvider('custom-test');
    expect(def!.label).toBe('Renamed');
    expect(def!.baseUrl).toBe('https://api.example.com/v2');
  });

  it('removes only the custom definition', () => {
    syncCustomProvidersToRegistry([custom]);
    removeCustomProvidersFromRegistry(['custom-test']);

    expect(providerRegistry.getProvider('custom-test')).toBeUndefined();
    expect(providerRegistry.getProvider('openai')).toBeDefined();
  });
});