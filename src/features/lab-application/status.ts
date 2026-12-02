import type { LabApplicationStatus } from '@/contract';
import type { ChipTone } from '@/components/ui';

export const APPLICATION_STATUS: Record<LabApplicationStatus, { label: string; tone: ChipTone }> = {
  pending: { label: 'Pending review', tone: 'warn' },
  approved: { label: 'Approved', tone: 'good' },
  rejected: { label: 'Rejected', tone: 'bad' },
};
