import { Fragment, type ReactNode } from 'react';
import { cx } from '@/lib/cx';

export interface KeyValueItem {
  label: ReactNode;
  value: ReactNode;
  /** Smaller text for a sub-row ("incl. lab adjustment"). */
  small?: boolean;
  /** Bold, ink-coloured row (the total). */
  strong?: boolean;
}

export interface KeyValueProps {
  /** Rows. Falsy entries are skipped, so `cond && { ... }` works. */
  items: readonly (KeyValueItem | false | null | undefined)[];
  /** `amounts`: label left, value right-aligned (price breakdowns). */
  layout?: 'default' | 'amounts';
  /** 13px text for dense places such as the sample slip. */
  small?: boolean;
  className?: string;
}

/** A definition list of label and value pairs (the prototype's `.kv`). */
export function KeyValue({ items, layout = 'default', small, className }: KeyValueProps) {
  const amounts = layout === 'amounts';
  return (
    <dl
      className={cx(
        'my-[14px] grid gap-x-4 gap-y-[6px]',
        amounts ? 'grid-cols-[1fr_auto]' : 'grid-cols-[minmax(120px,max-content)_1fr]',
        small ? 'text-[13px]' : 'text-[14px]',
        className,
      )}
    >
      {items.map((item, index) =>
        item ? (
          <Fragment key={index}>
            <dt className={cx(item.strong ? 'font-semibold text-ink' : 'text-muted', item.small && 'text-[13px]')}>
              {item.label}
            </dt>
            <dd
              className={cx('m-0', amounts && 'text-right', item.strong && 'font-semibold', item.small && 'text-[13px]')}
            >
              {item.value}
            </dd>
          </Fragment>
        ) : null,
      )}
    </dl>
  );
}
