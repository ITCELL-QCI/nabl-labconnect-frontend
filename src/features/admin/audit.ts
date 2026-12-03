/** Wording for audit log entries. Pure, so it is unit tested without a browser. */
import type { AuditLogEntry } from '@/contract';

const ACTION_LABEL: Record<string, string> = {
  'lab_application.approve': 'Approved a lab application',
  'lab_application.reject': 'Rejected a lab application',
  'lab.create': 'Created a lab',
  'lab.suspend': 'Suspended a lab',
  'lab.restore': 'Restored a lab',
  'lab.bank_account.verify': 'Verified a bank account',
  'lab.bank_account.unverify': 'Removed a bank account’s verified mark',
  'settings.update': 'Changed the settings',
  'refund.process': 'Processed a refund',
  'dispute.close': 'Closed a dispute',
};

/** "Suspended a lab"; an action without wording is shown as stored. */
export function auditActionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action;
}

export interface AuditChange {
  field: string;
  before: string;
  after: string;
}

function show(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

/** The fields an action changed, each with its value before and after. Unchanged fields are left out. */
export function auditChanges(entry: Pick<AuditLogEntry, 'before' | 'after'>): AuditChange[] {
  const before = entry.before ?? {};
  const after = entry.after ?? {};
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return fields
    .map((field) => ({ field, before: show(before[field]), after: show(after[field]) }))
    .filter((change) => change.before !== change.after);
}
