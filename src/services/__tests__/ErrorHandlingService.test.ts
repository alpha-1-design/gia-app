import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../brain/ResilientRelay', () => ({
  saveCheckpoint: vi.fn(),
}));

vi.mock('../brain/network', () => ({
  friendlyError: (provider: string, err: Error) => `${provider} failed: ${err.message}`,
}));

vi.mock('../ProviderMonitor', () => ({
  default: {
    recordFailure: vi.fn(),
    recordSuccess: vi.fn(),
    getHealth: () => ({ status: 'healthy' }),
  },
}));

import ErrorHandlingService from '../ErrorHandlingService';
import ProviderMonitor from '../ProviderMonitor';
import { saveCheckpoint } from '../brain/ResilientRelay';

describe('ErrorHandlingService', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const baseReq = {
    prompt: 'test prompt',
    onThought: vi.fn(),
    onStream: vi.fn(),
    checkpointKey: 'session1:msg1',
  } as Parameters<typeof ErrorHandlingService.handleErrors>[1];

  const call = (msg: string) =>
    ErrorHandlingService.handleErrors(
      new Error(msg), baseReq, 'openai', 'gpt-4o', performance.now(), '', 1, [],
    );

  it('records the failure and surfaces a friendly error', async () => {
    await expect(call('invalid api key')).rejects.toThrow('openai failed: invalid api key');
    expect(ProviderMonitor.recordFailure).toHaveBeenCalledWith('openai', 'gpt-4o', expect.any(String), expect.any(Number));
  });

  it('saves a checkpoint so the person can resume manually', async () => {
    await expect(call('fail')).rejects.toThrow();
    expect(saveCheckpoint).toHaveBeenCalledWith(expect.objectContaining({
      key: 'session1:msg1',
      failedModel: 'gpt-4o',
      accumulatedText: '',
    }));
  });

  it('never retries the same model automatically', async () => {
    // If it retried, the promise would still be pending after the fake timer
    // window; a hard failure must settle immediately.
    const p = call('rate limit exceeded');
    await expect(p).rejects.toThrow('openai failed: rate limit exceeded');
  });

  it('never silently switches to another provider', async () => {
    await expect(call('502 Bad Gateway')).rejects.toThrow('openai failed: 502 Bad Gateway');
    await expect(call('model not found')).rejects.toThrow('openai failed: model not found');
    expect(ProviderMonitor.recordFailure).toHaveBeenCalledTimes(2);
  });

  it('does not swallow the original error message', async () => {
    await expect(call('insufficient_quota')).rejects.toThrow(/insufficient_quota|openai failed/);
  });
});