'use client';

import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, IconButton, Modal } from '@/components/ui';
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
}

export interface NotificationsButtonProps {
  notifications?: readonly NotificationItem[];
}

/** Bell with the unread count; opens the list of notifications. Real data arrives in phase F7. */
export function NotificationsButton({ notifications = [] }: NotificationsButtonProps) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((note) => !note.read).length;
  return (
    <>
      <IconButton icon="bell" label="Notifications" onBrand count={unread} onClick={() => setOpen(true)} />
      <Modal open={open} onClose={() => setOpen(false)} title="Notifications">
        {notifications.length ? (
          <div className="flex flex-col">
            {notifications.map((note) => (
              <div key={note.id} className="flex gap-[10px] border-b border-line py-3 text-[14px] last:border-b-0">
                <span
                  aria-hidden="true"
                  className={cx('mt-[7px] h-2 w-2 flex-none rounded-full', note.read ? 'bg-transparent' : 'bg-accent')}
                />
                <div className="flex-1">
                  <div>
                    {note.read ? null : <span className="sr-only">Unread: </span>}
                    {note.text}
                  </div>
                  <div className="text-[13px] text-muted">
                    {formatDateTime(note.at)}
                    {note.href ? (
                      <>
                        {' · '}
                        <Link href={note.href} onClick={() => setOpen(false)} className="font-medium no-underline">
                          {note.linkLabel ?? 'Open'}
                        </Link>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No notifications." />
        )}
      </Modal>
    </>
  );
}
