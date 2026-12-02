import { describe, expect, it } from 'vitest';
import { ROLES } from '@/contract';
import { requiredRole } from '@/lib/routes';
import { NAV, VERIFY_ITEM, activeHref } from './nav';

describe('navigation', () => {
  it('only links each role to pages that role may open', () => {
    for (const role of ROLES) {
      for (const item of NAV[role]) expect(requiredRole(item.href)).toBe(role);
    }
    expect(requiredRole(VERIFY_ITEM.href)).toBeNull();
  });

  it('highlights the longest matching item', () => {
    expect(activeHref('/admin', NAV.admin)).toBe('/admin');
    expect(activeHref('/admin/bookings', NAV.admin)).toBe('/admin/bookings');
    expect(activeHref('/admin/audit-log', NAV.admin)).toBe('/admin/settings');
    expect(activeHref('/labs/abc/book', NAV.buyer)).toBe('/search');
    expect(activeHref('/bookings/abc', NAV.buyer)).toBe('/bookings');
    expect(activeHref('/bookings/abc', NAV.lab)).toBeNull();
    expect(activeHref(null, NAV.buyer)).toBeNull();
  });
});
