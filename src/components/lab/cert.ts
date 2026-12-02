import type { AccreditationStatus } from '@/contract';
import type { ChipTone } from '@/components/ui';
import { daysBetween, formatDate, todayInKolkata } from '@/lib/format';

export interface CertInfo {
  nablCertNo: string;
  validTo: string;
  accreditationStatus: AccreditationStatus;
}

/** A certificate that ends within this many days is shown as a warning. */
export const CERT_EXPIRY_WARNING_DAYS = 60;

/** Wording and colour of a lab's accreditation chip, as in the prototype. `today` is `YYYY-MM-DD` in Asia/Kolkata. */
export function certChip(lab: CertInfo, today: string = todayInKolkata()): { tone: ChipTone; label: string; seal: boolean } {
  if (lab.accreditationStatus === 'suspended') return { tone: 'bad', label: 'NABL accreditation suspended', seal: false };
  if (lab.accreditationStatus === 'withdrawn') return { tone: 'bad', label: 'NABL accreditation withdrawn', seal: false };
  const daysLeft = daysBetween(today, lab.validTo);
  if (daysLeft < 0) return { tone: 'bad', label: 'NABL certificate expired', seal: false };
  if (daysLeft < CERT_EXPIRY_WARNING_DAYS) {
    return { tone: 'warn', label: `NABL ${lab.nablCertNo}, expires ${formatDate(lab.validTo)}`, seal: false };
  }
  return { tone: 'gold', label: `NABL ${lab.nablCertNo}`, seal: true };
}
