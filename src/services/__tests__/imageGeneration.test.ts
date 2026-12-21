import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../ImageService', () => ({
  default: { generate: vi.fn() },
}));

import ImageService from '../ImageService';
import { coreTools } from '../tools/core';

const imageTool = coreTools.find(t => t.id === 'image_generation')!;

beforeEach(() => {
  vi.mocked(ImageService.generate).mockReset();
});

describe('image_generation tool', () => {
  it('returns a markdown image when generation succeeds', async () => {
    vi.mocked(ImageService.generate).mockResolvedValue({ url: 'https://img.example/1.png' } as never);
    const result = await imageTool.execute({ prompt: 'a cat' });
    expect(result.success).toBe(true);
    expect(result.content).toContain('![a cat](https://img.example/1.png)');
  });

  it('returns a structured error instead of throwing when generation fails', async () => {
    vi.mocked(ImageService.generate).mockResolvedValue({ error: 'Image provider unavailable' } as never);
    const result = await imageTool.execute({ prompt: 'a cat' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Image provider unavailable');
    expect(result.content).toBe('');
  });

  it('rejects an empty prompt without calling the provider', async () => {
    const result = await imageTool.execute({ prompt: '' });
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/prompt/i);
    expect(ImageService.generate).not.toHaveBeenCalled();
  });
});