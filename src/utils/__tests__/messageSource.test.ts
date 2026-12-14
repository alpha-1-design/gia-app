import { describe, it, expect } from 'vitest';
import { messageSourceForProvider } from '../messageSource';

describe('messageSourceForProvider', () => {
  it('labels on-device and local OpenAI-compatible providers as on-device', () => {
    for (const p of ['local-llm', 'ollama', 'lmstudio']) {
      expect(messageSourceForProvider(p)).toBe('on-device');
    }
  });

  it('labels cloud providers as cloud', () => {
    for (const p of ['openai', 'anthropic', 'gemini', 'openrouter', 'pollinations']) {
      expect(messageSourceForProvider(p)).toBe('cloud');
    }
  });

  it('defaults to cloud when the provider is unknown or missing', () => {
    expect(messageSourceForProvider()).toBe('cloud');
    expect(messageSourceForProvider('mystery')).toBe('cloud');
  });
});
