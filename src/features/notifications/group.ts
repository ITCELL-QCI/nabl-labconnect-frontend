/**
 * Notifications grouped by the day they arrived (Asia/Kolkata), newest first, as the bell's list
 * shows them. Pure, so it is unit tested without a browser.
 */
import type { Notification } from '@/contract';
import { addDays, formatDate, todayInKolkata, type DateInput } from '@/lib/format';

export interface NotificationGroup {
  /** "Today", "Yesterday" or a date ("1 Dec 2026"). */
  label: string;
  items: Notification[];
}

/** Groups by day in Asia/Kolkata. The order inside a group and of the groups is newest first. */
export function groupNotifications(list: readonly Notification[], now: DateInput = Date.now()): NotificationGroup[] {
  const today = todayInKolkata(now);
  const yesterday = addDays(today, -1);
  const sorted = [...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const groups: NotificationGroup[] = [];
  let lastDay: string | null = null;
  for (const item of sorted) {
    const day = todayInKolkata(item.createdAt);
    if (day !== lastDay) {
      const label = day === today ? 'Today' : day === yesterday ? 'Yesterday' : formatDate(day);
      groups.push({ label, items: [] });
      lastDay = day;
    }
    groups[groups.length - 1]!.items.push(item);
  }
  return groups;
}

/** Where a notification leads: its booking, or nowhere. */
export function notificationHref(item: Pick<Notification, 'bookingId'>): string | null {
  return item.bookingId ? `/bookings/${item.bookingId}` : null;
}

/** The ids of the unread notifications in a list, for "Mark all as read" on what is shown. */
export function unreadIds(list: readonly Pick<Notification, 'id' | 'readAt'>[]): string[] {
  return list.filter((item) => item.readAt === null).map((item) => item.id);
}
