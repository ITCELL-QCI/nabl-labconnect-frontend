'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationList } from '@/contract';
import { callApi } from '@/lib/api';

/** How often the bell asks for new notifications. */
export const NOTIFICATIONS_POLL_MS = 60_000;
/** The bell shows the latest notifications only. */
export const NOTIFICATIONS_SHOWN = 40;

const key = ['notifications', 'latest'] as const;

/** The latest notifications and the unread count, polled every minute and on returning to the tab. */
export function useNotifications() {
  return useQuery({
    queryKey: key,
    queryFn: () => callApi('notificationsList', { query: { pageSize: NOTIFICATIONS_SHOWN } }),
    refetchInterval: NOTIFICATIONS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

/** Marks some notifications read, or all of them without `ids`. The list shows it at once. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => callApi('notificationsRead', { body: ids ? { ids } : {} }),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<NotificationList>(key);
      if (before) {
        const now = new Date().toISOString();
        const items = before.items.map((item) =>
          item.readAt === null && (!ids || ids.includes(item.id)) ? { ...item, readAt: now } : item,
        );
        const marked = before.items.filter((item, index) => item.readAt === null && items[index]!.readAt !== null).length;
        queryClient.setQueryData<NotificationList>(key, {
          ...before,
          items,
          unreadCount: ids ? Math.max(0, before.unreadCount - marked) : 0,
        });
      }
      return { before };
    },
    onSuccess: (answer) => {
      const current = queryClient.getQueryData<NotificationList>(key);
      if (current) queryClient.setQueryData<NotificationList>(key, { ...current, unreadCount: answer.unreadCount });
    },
    onError: (_error, _ids, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
    },
  });
}
