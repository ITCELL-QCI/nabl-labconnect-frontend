/**
 * The bell's poll is the app's only regular signal that something changed elsewhere (the other side
 * acted on a booking, a timer ran out). When it brings a notification that was not there before, the
 * booking lists, the navigation counts and the open booking are fetched again, so a page left open
 * does not keep showing what it loaded earlier. Pure, so it is unit tested without a browser.
 */
import type { Notification } from '@/contract';

/** The time of the newest notification in the list (ISO), or `null` for an empty list. */
export function newestAt(items: readonly Pick<Notification, 'createdAt'>[]): string | null {
  let newest: string | null = null;
  for (const item of items) if (newest === null || Date.parse(item.createdAt) > Date.parse(newest)) newest = item.createdAt;
  return newest;
}

/** True when a later answer of the poll holds a newer notification than the one seen before. */
export function hasNewNotification(seenNewest: string | null | undefined, nowNewest: string | null): boolean {
  if (seenNewest === undefined || nowNewest === null) return false;
  return seenNewest === null || Date.parse(nowNewest) > Date.parse(seenNewest);
}
