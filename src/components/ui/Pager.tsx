import { cx } from '@/lib/cx';
import { Button } from './Button';

export interface PagerProps {
  /** Current page, from 1. */
  page: number;
  pageSize: number;
  /** All matches, not just this page. */
  total: number;
  onPage: (page: number) => void;
  className?: string;
}

/** Previous and next for a paged list. Renders nothing when everything fits on one page. */
export function Pager({ page, pageSize, total, onPage, className }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Pages"
      className={cx('flex flex-wrap items-center justify-between gap-[10px] border-t border-line px-[18px] py-3', className)}
    >
      <span className="text-[13px] text-muted">
        Page {page} of {pages} · {total} in all
      </span>
      <span className="flex gap-2">
        <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </span>
    </nav>
  );
}
