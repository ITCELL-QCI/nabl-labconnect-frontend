import type { ComponentProps, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  icon: IconName;
  /** Accessible name. Always required, even when visible text is passed as children. */
  label: string;
  /** Red counter on the corner (unread notifications). Hidden at 0. */
  count?: number;
  /** Style for the brand-coloured top bar. */
  onBrand?: boolean;
  /** Optional visible text next to the icon. */
  children?: ReactNode;
}

export function IconButton({ icon, label, count, onBrand, children, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={count ? `${label}, ${count} unread` : label}
      title={label}
      className={cx(
        'relative inline-flex h-[38px] items-center gap-1.5 rounded-lg border px-[10px] disabled:opacity-50 disabled:cursor-not-allowed',
        onBrand
          ? 'border-white/[.28] bg-white/[.12] text-white enabled:hover:bg-white/[.22]'
          : 'border-line bg-surface text-ink enabled:hover:bg-surface-2',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} />
      {children}
      {count ? (
        <span className="absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-bad px-1 text-[11px] font-semibold text-white">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </button>
  );
}
