import { describe, it, expect } from 'vitest';
import pkg from '../../../package.json';
import { APP_VERSION } from '../version';

describe('APP_VERSION single source of truth', () => {
  it('matches package.json so a version bump only needs one edit', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('is a non-empty semantic-ish version string', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
  });
});
