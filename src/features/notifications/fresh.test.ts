import { describe, expect, it } from 'vitest';
import { hasNewNotification, newestAt } from './fresh';

describe('notifications that signal a change elsewhere', () => {
  it('finds the newest notification whatever the order', () => {
    expect(newestAt([])).toBeNull();
    expect(newestAt([{ createdAt: '2026-12-01T10:00:00.000Z' }, { createdAt: '2026-12-02T09:00:00.000Z' }])).toBe(
      '2026-12-02T09:00:00.000Z',
    );
  });

  it('does not count the first answer, which only sets what has been seen', () => {
    expect(hasNewNotification(undefined, '2026-12-02T09:00:00.000Z')).toBe(false);
  });

  it('counts a newer notification, or the first one after an empty list', () => {
    expect(hasNewNotification('2026-12-02T09:00:00.000Z', '2026-12-02T09:00:05.000Z')).toBe(true);
    expect(hasNewNotification(null, '2026-12-02T09:00:05.000Z')).toBe(true);
  });

  it('ignores the same list again, an empty list and reading notifications', () => {
    expect(hasNewNotification('2026-12-02T09:00:00.000Z', '2026-12-02T09:00:00.000Z')).toBe(false);
    expect(hasNewNotification(null, null)).toBe(false);
    expect(hasNewNotification('2026-12-02T09:00:00.000Z', null)).toBe(false);
  });
});
