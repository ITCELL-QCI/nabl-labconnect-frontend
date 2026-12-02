import Link from 'next/link';
import { Icon } from '@/components/ui';
import { cx } from '@/lib/cx';

/** The Lab Connect mark and name, in white for brand-coloured backgrounds. */
export function Brand({ href, className }: { href?: string; className?: string }) {
  const classes = cx('flex items-center gap-[9px] text-[18px] font-bold tracking-[-.02em] text-white no-underline', className);
  const content = (
    <>
      <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white">
        <Icon name="check" size={16} />
      </span>
      Lab Connect
    </>
  );
  if (!href) return <div className={classes}>{content}</div>;
  return (
    <Link href={href} aria-label="Lab Connect home" className={classes}>
      {content}
    </Link>
  );
}
