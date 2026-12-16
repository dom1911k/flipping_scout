import { describe, expect, it } from 'vitest';
import { outsideCopyText } from './autoBackup';

describe('last copy outside this phone', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  it('reads naturally', () => {
    expect(outsideCopyText(0, now)).toBe('never');
    expect(outsideCopyText(now - 3_600_000, now)).toBe('today');
    expect(outsideCopyText(now - 86_400_000, now)).toBe('1 day ago');
    expect(outsideCopyText(now - 34 * 86_400_000, now)).toBe('34 days ago');
  });
});
