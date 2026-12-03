import { cx } from '@/lib/cx';
import { Icon } from './Icon';

export interface StarRatingProps {
  /** Stars given, 0 to 5. */
  value: number;
  /** Makes the stars buttons; called with the star clicked. Without it the stars only show the value. */
  onRate?: (stars: number) => void;
  disabled?: boolean;
  /** Accessible name of the group. */
  label?: string;
  size?: number;
  className?: string;
}

/** Five stars (the prototype's `.stars-in`): gold up to `value`. */
export function StarRating({ value, onRate, disabled, label = 'Rating', size = 20, className }: StarRatingProps) {
  const stars = [1, 2, 3, 4, 5];
  if (!onRate) {
    return (
      <span role="img" aria-label={`${label}: ${value} of 5`} className={cx('inline-flex gap-[2px]', className)}>
        {stars.map((n) => (
          <Icon key={n} name="star" size={size} fill={value >= n ? 'currentColor' : 'none'} className={value >= n ? 'text-gold' : 'text-line'} />
        ))}
      </span>
    );
  }
  return (
    <span role="group" aria-label={label} className={cx('inline-flex gap-1', className)}>
      {stars.map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          aria-pressed={value === n}
          onClick={() => onRate(n)}
          className={cx(
            'rounded p-[2px] disabled:cursor-not-allowed disabled:opacity-60',
            value >= n ? 'text-gold' : 'text-line enabled:hover:text-gold',
          )}
        >
          <Icon name="star" size={size} fill={value >= n ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  );
}
