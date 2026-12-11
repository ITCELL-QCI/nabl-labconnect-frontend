import { Chip, Icon } from '@/components/ui';
import { certChip, type CertInfo } from './cert';

/**
 * The lab's NABL accreditation as a chip: gold when valid, a warning near expiry, red when expired or not active.
 * Without `today` (`YYYY-MM-DD`) it reads the clock, so it must then render with request-time data, not in a prerendered page.
 */
export function CertChip({ lab, today }: { lab: CertInfo; today?: string }) {
  const chip = certChip(lab, today);
  return (
    <Chip tone={chip.tone}>
      {chip.seal ? <Icon name="shield" size={14} /> : null}
      {chip.info ? <Icon name="info" size={14} /> : null}
      {chip.label}
    </Chip>
  );
}
