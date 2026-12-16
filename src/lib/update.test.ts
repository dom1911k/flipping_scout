import { describe, expect, it } from 'vitest';
import { compareVersions, updateFromRelease } from './update';

const rel = (tag: string, apk = true) => ({
  tag_name: tag,
  body: 'notes',
  html_url: 'https://github.com/x/y/releases/tag/' + tag,
  assets: apk ? [{ name: `Rack-${tag}.apk`, browser_download_url: 'https://example.com/a.apk', size: 9_000_000 }] : [],
});

describe('in-app updates', () => {
  it('compares versions by number, not text', () => {
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.1.0-dev', '0.1.0')).toBeLessThan(0);
    expect(compareVersions('0.0.1', '0.0.0-dev')).toBeGreaterThan(0);
  });

  it('offers a newer release with an APK, and nothing else', () => {
    expect(updateFromRelease(rel('v0.2.0'), '0.1.0')).toMatchObject({ version: '0.2.0', current: '0.1.0', size: 9_000_000 });
    expect(updateFromRelease(rel('v0.1.0'), '0.1.0')).toBeNull();
    expect(updateFromRelease(rel('v0.0.9'), '0.1.0')).toBeNull();
    expect(updateFromRelease(rel('v0.2.0', false), '0.1.0')).toBeNull();
  });
});
