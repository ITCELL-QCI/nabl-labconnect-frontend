'use client';

import type { ReactNode } from 'react';
import { NotificationsProvider, type NotificationItem } from '@/components/shell';
import { errorMessage } from '@/lib/forms';
import { groupNotifications, notificationHref } from './group';
import { useMarkNotificationsRead, useNotifications } from './hooks';

/** Feeds the bell in the top bar below it with the signed-in user's notifications. */
export function LiveNotifications({ children }: { children: ReactNode }) {
  const list = useNotifications();
  const mark = useMarkNotificationsRead();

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
