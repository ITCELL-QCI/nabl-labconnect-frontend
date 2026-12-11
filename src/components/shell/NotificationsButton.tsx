'use client';

import Link from 'next/link';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Button, EmptyState, ErrorState, IconButton, Loading, Modal } from '@/components/ui';
import { cx } from '@/lib/cx';
import { formatDateTime, type DateInput } from '@/lib/format';

export interface NotificationItem {
  id: string;
  text: string;
  at: DateInput;
  read: boolean;
  /** Where "Open" leads, usually the booking. */
  href?: string;
  /** Link text, e.g. "Open LS-24802". */
  linkLabel?: string;
  /** Heading shown above the first item of each group ("Today", "Yesterday", a date). */
  group?: string;
}

/** What the bell shows. A feature fetches it and hands it down with <NotificationsProvider>. */
export interface NotificationsFeed {
  /** Newest first. */
  items: readonly NotificationItem[];
  unreadCount: number;
  state: 'loading' | 'error' | 'ready';
  /** The message to show when `state` is `error`. */
  errorText?: string;
  onRetry?: () => void;
  /** Called when the list is opened (to fetch it again). */
  onOpen?: () => void;
  /** Marks one notification read; called when its link is followed. */
  onRead?: (id: string) => void;
  /** Marks every notification read. */
  onReadAll?: () => void;
  readingAll?: boolean;
}

const NotificationsContext = createContext<NotificationsFeed | null>(null);

export function NotificationsProvider({ feed, children }: { feed: NotificationsFeed; children: ReactNode }) {
  return <NotificationsContext.Provider value={feed}>{children}</NotificationsContext.Provider>;
}

/** The notifications feed from the nearest provider, or `null` when there is none (e.g. the showcase). */
export function useNotificationsFeed(): NotificationsFeed | null {
  return useContext(NotificationsContext);
}

export interface NotificationsButtonProps {
  /** Fixed items, used when no provider is above (the component showcase). */
  notifications?: readonly NotificationItem[];
}

function staticFeed(items: readonly NotificationItem[]): NotificationsFeed {
  return { items, unreadCount: items.filter((note) => !note.read).length, state: 'ready' };
}

/** Bell with the unread count; opens the list of notifications with links to their bookings. */
export function NotificationsButton({ notifications = [] }: NotificationsButtonProps) {
  const [open, setOpen] = useState(false);
  const live = useContext(NotificationsContext);
  const feed = live ?? staticFeed(notifications);
  const close = () => setOpen(false);

  let body: ReactNode;
  if (feed.state === 'loading' && feed.items.length === 0) body = <Loading />;
  else if (feed.state === 'error' && feed.items.length === 0) {
    body = (
      <ErrorState title="Could not load your notifications" onRetry={feed.onRetry}>
        {feed.errorText}
      </ErrorState>
    );
  } else if (feed.items.length === 0) body = <EmptyState title="No notifications." />;
  else {
    body = (
      <div className="flex flex-col">
        {feed.items.map((note, index) => (
          <div key={note.id}>
            {note.group && note.group !== feed.items[index - 1]?.group ? (
              <h3 className={cx('text-[13px] font-medium text-muted', index ? 'mt-4' : '')}>{note.group}</h3>
            ) : null}
            <div className="flex gap-[10px] border-b border-line py-3 text-[14px] last:border-b-0">
              <span
                aria-hidden="true"
                className={cx('mt-[7px] h-2 w-2 flex-none rounded-full', note.read ? 'bg-transparent' : 'bg-accent')}
              />
              <div className="min-w-0 flex-1">
                <div>
                  {note.read ? null : <span className="sr-only">Unread: </span>}
                  {note.text}
                </div>
                <div className="text-[13px] text-muted">
                  {formatDateTime(note.at)}
                  {note.href ? (
                    <>
                      {' · '}
                      <Link
                        href={note.href}
                        onClick={() => {
                          if (!note.read) feed.onRead?.(note.id);
                          close();
                        }}
                        className="font-medium no-underline"
                      >
                        {note.linkLabel ?? 'Open'}
                      </Link>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <IconButton
        icon="bell"
        label="Notifications"
        onBrand
        count={feed.unreadCount}
        onClick={() => {
          feed.onOpen?.();
          setOpen(true);
        }}
      />
      <Modal
        open={open}
        onClose={close}
        title="Notifications"
        footer={
          feed.onReadAll && feed.unreadCount > 0 ? (
            <Button size="sm" disabled={feed.readingAll} onClick={feed.onReadAll}>
              {feed.readingAll ? 'Marking…' : 'Mark all as read'}
            </Button>
          ) : undefined
        }
      >
        {body}
      </Modal>
    </>
  );
}
