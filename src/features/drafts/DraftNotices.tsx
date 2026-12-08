'use client';

import type { ReactNode } from 'react';
import { Banner, Button } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import type { DraftSaveStatus } from './hooks';

/** One quiet line saying whether the latest changes are saved as a draft. */
export function DraftStatus({ status, savedAt }: { status: DraftSaveStatus; savedAt: string | null }) {
  const text =
    status === 'saving'
      ? 'Saving draft…'
      : status === 'error'
        ? 'Could not save the draft. It will be tried again with your next change.'
        : status === 'saved' && savedAt
          ? `Draft saved ${formatDateTime(savedAt)}`
          : null;
  if (!text) return null;
  return (
    <p role="status" className={status === 'error' ? 'text-[13px] text-bad' : 'text-[13px] text-muted'}>
      {text}
    </p>
  );
}

/** Says the form was filled from a saved draft, with a way to start over. */
export function RestoredDraftBanner({
  savedAt,
  onDiscard,
  discarding,
  children,
}: {
  savedAt: string;
  onDiscard: () => void;
  discarding?: boolean;
  /** Extra notes, e.g. answers that were not brought back. */
  children?: ReactNode;
}) {
  return (
    <Banner tone="info" flush>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex-1">
          We restored your unsaved changes from {formatDateTime(savedAt)}.{children ? <> {children}</> : null}
        </span>
        <Button size="sm" disabled={discarding} onClick={onDiscard}>
          Discard draft
        </Button>
      </div>
    </Banner>
  );
}
