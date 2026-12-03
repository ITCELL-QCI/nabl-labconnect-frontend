'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { NotificationsProvider, type NotificationItem } from '@/components/shell';
import { errorMessage } from '@/lib/forms';
import { hasNewNotification, newestAt } from './fresh';
import { groupNotifications, notificationHref } from './group';
import { useMarkNotificationsRead, useNotifications } from './hooks';

/** Feeds the bell in the top bar below it with the signed-in user's notifications. */
export function LiveNotifications({ children }: { children: ReactNode }) {
  const list = useNotifications();
  const mark = useMarkNotificationsRead();
  const queryClient = useQueryClient();

  // A new notification means something changed elsewhere: fetch the bookings and the admin's lists again.
  const newest = list.data ? newestAt(list.data.items) : undefined;
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (newest === undefined) return;
    if (hasNewNotification(seen.current, newest)) {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    }
    seen.current = newest;
  }, [newest, queryClient]);

  const items: NotificationItem[] = list.data
    ? // Grouped against the current time only once data has arrived, which never happens while prerendering.
      groupNotifications(list.data.items).flatMap((group) =>
        group.items.map((note) => {
          const href = notificationHref(note);
          return {
            id: note.id,
            text: note.text,
            at: note.createdAt,
            read: note.readAt !== null,
            href: href ?? undefined,
            linkLabel: note.bookingCode ? `Open ${note.bookingCode}` : undefined,
            group: group.label,
          };
        }),
      )
    : [];

  return (
    <NotificationsProvider
      feed={{
        items,
        unreadCount: list.data?.unreadCount ?? 0,
        state: list.isPending ? 'loading' : list.isError ? 'error' : 'ready',
        errorText: list.isError ? errorMessage(list.error) : undefined,
        onRetry: () => void list.refetch(),
        onOpen: () => void list.refetch(),
        onRead: (id) => mark.mutate([id]),
        onReadAll: () => mark.mutate(undefined),
        readingAll: mark.isPending && mark.variables === undefined,
      }}
    >
      {children}
    </NotificationsProvider>
  );
}
