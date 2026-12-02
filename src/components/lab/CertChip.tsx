import { Chip, Icon } from '@/components/ui';
import { certChip, type CertInfo } from './cert';

/** The lab's NABL accreditation as a chip: gold when valid, a warning near expiry, red when expired or not active. */
export function CertChip({ lab }: { lab: CertInfo }) {
  const chip = certChip(lab);
  return (
    <Chip tone={chip.tone}>
      {chip.seal ? <Icon name="shield" size={14} /> : null}
      {chip.label}
    </Chip>
  );
}
