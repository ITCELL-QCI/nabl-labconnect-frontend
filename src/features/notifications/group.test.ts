import { describe, expect, it } from 'vitest';
import { notificationSchema, type Notification } from '@/contract';
import { groupNotifications, notificationHref, unreadIds } from './group';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function note(n: number, createdAt: string, over: Partial<Notification> = {}): Notification {
  return notificationSchema.parse({
    id: id(n),
    text: `Note ${n}`,
    channel: 'in_app',
    bookingId: null,
    bookingCode: null,
    readAt: null,
    createdAt,
    ...over,
  });
}

// 3 Dec 2026, 10:00 am in Kolkata.
const NOW = '2026-12-03T10:00:00+05:30';

describe('groupNotifications', () => {
  it('groups by day in Asia/Kolkata, newest first', () => {
    const list = [
      note(1, '2026-12-01T09:00:00+05:30'),
      note(2, '2026-12-03T09:30:00+05:30'),
      note(3, '2026-12-02T23:59:00+05:30'),
      note(4, '2026-12-03T00:10:00+05:30'),
      note(5, '2026-11-20T12:00:00+05:30'),
    ];
    const groups = groupNotifications(list, NOW);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.text)])).toEqual([
      ['Today', ['Note 2', 'Note 4']],
      ['Yesterday', ['Note 3']],
      ['1 Dec 2026', ['Note 1']],
      ['20 Nov 2026', ['Note 5']],
    ]);
  });

  it('uses the Kolkata day, not UTC: 2 Dec 19:00 UTC is already 3 Dec in India', () => {
    const groups = groupNotifications([note(1, '2026-12-02T19:00:00Z')], NOW);
    expect(groups[0]!.label).toBe('Today');
  });

  it('gives no groups for no notifications', () => {
    expect(groupNotifications([], NOW)).toEqual([]);
  });
});

describe('notification links and unread ids', () => {
  it('links to the booking when there is one', () => {
    expect(notificationHref({ bookingId: id(9) })).toBe(`/bookings/${id(9)}`);
    expect(notificationHref({ bookingId: null })).toBeNull();
  });

  it('lists only the unread ones', () => {
    const list = [note(1, NOW), note(2, NOW, { readAt: NOW }), note(3, NOW)];
    expect(unreadIds(list)).toEqual([id(1), id(3)]);
  });
});
