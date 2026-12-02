import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'link' | 'onBrand' | 'inverse';
export type ButtonSize = 'md' | 'sm';

const BOX = 'inline-flex items-center justify-center gap-[7px] rounded-lg border font-medium whitespace-nowrap no-underline disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:cursor-not-allowed';

const VARIANT: Record<ButtonVariant, string> = {
  default: `${BOX} border-line bg-surface text-ink enabled:hover:bg-surface-2 [a&]:hover:bg-surface-2`,
  primary: `${BOX} border-accent bg-accent text-accent-ink enabled:hover:brightness-[1.06] [a&]:hover:brightness-[1.06]`,
  danger: `${BOX} border-[color-mix(in_srgb,var(--bad)_40%,var(--line))] bg-surface text-bad enabled:hover:bg-surface-2 [a&]:hover:bg-surface-2`,
  /** Inside the brand-coloured top bar. */
  onBrand: `${BOX} border-white/[.28] bg-white/[.12] text-white enabled:hover:bg-white/[.22] [a&]:hover:bg-white/[.22]`,
  /** On the brand-coloured login panel. */
  inverse: `${BOX} border-white bg-white text-brand enabled:hover:brightness-95 [a&]:hover:brightness-95`,
  link: 'inline-flex items-center justify-center gap-[7px] border-0 bg-transparent p-0 font-medium whitespace-nowrap text-accent no-underline disabled:opacity-50 disabled:cursor-not-allowed',
};

const SIZE: Record<ButtonSize, string> = {
  md: 'h-[38px] px-[15px]',
  sm: 'h-8 px-[11px] text-[13px]',
};

/** Class string for anything that should look like a button. */
export function buttonClasses(variant: ButtonVariant = 'default', size: ButtonSize = 'md', className?: string) {
  const sizing = variant === 'link' ? (size === 'sm' ? 'text-[13px]' : '') : SIZE[size];
  return cx(VARIANT[variant], sizing, className);
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant = 'default', size = 'md', className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...rest} />;
}

export interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** A navigation link that looks like a button. */
export function ButtonLink({ variant = 'default', size = 'md', className, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...rest} />;
}
