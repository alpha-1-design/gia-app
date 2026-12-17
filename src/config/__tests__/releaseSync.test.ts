import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APP_VERSION } from '../version';
import { CERT_SHA256 } from '../../landing/content';

const root = resolve(__dirname, '../../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

const javaFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? javaFiles(join(dir, e.name)) : e.name.endsWith('.java') ? [join(dir, e.name)] : [],
  );

describe('release metadata stays in sync', () => {
  it('uses the package version in the Android build', () => {
    const gradle = read('android/app/build.gradle');
    expect(gradle).toMatch(new RegExp(`versionName\\s+"${APP_VERSION.replace(/\./g, '\\.')}"`));
    const code = Number(/versionCode\s+(\d+)/.exec(gradle)?.[1]);
    expect(Number.isInteger(code)).toBe(true);
    expect(code).toBeGreaterThanOrEqual(27);
  });

  it('uses the package version in the lockfile root', () => {
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe(APP_VERSION);
    expect(lock.packages[''].version).toBe(APP_VERSION);
  });

  it('shows the package version in the README badge, manual and in-app docs', () => {
    expect(read('README.md')).toContain(`version-${APP_VERSION}-`);
    expect(read('manual.md').split('\n')[0]).toContain(`v${APP_VERSION}`);
    expect(read('manual.md')).toContain(`What's New in v${APP_VERSION}`);
    expect(JSON.parse(read('public/docs/gia-docs.json')).version).toBe(APP_VERSION);
  });

  it('does not hard-code a version number in the Engine Room banner or any Java source', () => {
    expect(read('src/components/EngineRoom.tsx')).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
    const dir = resolve(root, 'android/app/src/main/java');
    for (const file of javaFiles(dir)) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/"GIA\/\d/);
    }
  });

  it('keeps Android cloud backup off', () => {
    expect(read('android/app/src/main/AndroidManifest.xml')).toContain('android:allowBackup="false"');
  });

  it('pins the same signing certificate in CI as the website publishes', () => {
    const workflow = read('.github/workflows/build-apk.yml');
    expect(workflow).toContain(CERT_SHA256);
    expect(workflow).toContain('scripts/ci/verify-release-keystore.sh');
    expect(workflow).toContain('startsWith(github.ref, \'refs/tags/\')');
  });
});
