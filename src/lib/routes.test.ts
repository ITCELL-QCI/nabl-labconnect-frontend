import { describe, expect, it } from 'vitest';
import { isUnder, requiredRole } from './routes';

describe('requiredRole', () => {
  it('maps each area to its role', () => {
    expect(requiredRole('/search')).toBe('buyer');
    expect(requiredRole('/labs/abc/book')).toBe('buyer');
    expect(requiredRole('/bookings')).toBe('buyer');
    expect(requiredRole('/reports')).toBe('buyer');
    expect(requiredRole('/lab/requests')).toBe('lab');
    expect(requiredRole('/admin')).toBe('admin');
    expect(requiredRole('/admin/audit-log')).toBe('admin');
  });

  it('lets any signed-in role open a booking', () => {
    expect(requiredRole('/bookings/123')).toBe('any');
  });

  it('leaves public pages open', () => {
    for (const path of ['/login', '/signup', '/join', '/verify', '/shared/tok', '/dev/components']) {
      expect(requiredRole(path)).toBeNull();
    }
  });

  it('does not confuse /lab with /labs', () => {
    expect(isUnder('/labs/1', '/lab')).toBe(false);
    expect(requiredRole('/labs/1')).toBe('buyer');
  });
});
