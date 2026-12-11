import type { AccreditationStatus } from '@/contract';
import type { ChipTone } from '@/components/ui';
import { daysBetween, formatDate, todayInKolkata } from '@/lib/format';

export interface CertInfo {
  nablCertNo: string;
  validTo: string;
  accreditationStatus: AccreditationStatus;
  /** Approved accreditation extension end date (NABL §2), or null/absent. Keeps the lab accredited past `validTo`. */
  extensionValidTo?: string | null;
}

/** A certificate that ends within this many days is shown as a warning. */
export const CERT_EXPIRY_WARNING_DAYS = 60;

/** Wording and colour of a lab's accreditation chip, as in the prototype. `today` is `YYYY-MM-DD` in Asia/Kolkata. */
export function certChip(lab: CertInfo, today: string = todayInKolkata()): { tone: ChipTone; label: string; seal: boolean; info: boolean } {
  if (lab.accreditationStatus === 'suspended') return { tone: 'bad', label: 'NABL accreditation suspended', seal: false, info: false };
  if (lab.accreditationStatus === 'withdrawn') return { tone: 'bad', label: 'NABL accreditation withdrawn', seal: false, info: false };
  const daysLeft = daysBetween(today, lab.validTo);
  if (daysLeft < 0) {
    // Expired, but an approved extension (NABL §2) keeps the lab accredited until its own date.
    const ext = lab.extensionValidTo ?? null;
    if (ext !== null && daysBetween(today, ext) >= 0) {
      return { tone: 'info', label: `NABL extension till ${formatDate(ext)}`, seal: false, info: true };
    }
    return { tone: 'bad', label: 'NABL certificate expired', seal: false, info: false };
  }
  if (daysLeft < CERT_EXPIRY_WARNING_DAYS) {
    return { tone: 'warn', label: `NABL ${lab.nablCertNo}, expires ${formatDate(lab.validTo)}`, seal: false, info: false };
  }
  return { tone: 'gold', label: `NABL ${lab.nablCertNo}`, seal: true, info: false };
}
