'use client';

import { useRouter } from 'next/navigation';
import { ROLES, type Role } from '@/contract';
import { ROLE_LABEL } from '@/components/shell';
import { DEV_USERS, setDevRole } from '@/lib/dev-session';
import { ROLE_HOME } from '@/lib/routes';

/**
 * TEMPORARY, PHASE F0: enters the app as a demo user by setting the dev role cookie (see lib/dev-session.ts).
 * Phase F1 keeps the list for development only and signs the demo account in for real.
 */
export function DevAccounts() {
  const router = useRouter();
  const enter = (role: Role) => {
    setDevRole(role);
    router.push(ROLE_HOME[role]);
    router.refresh();
  };
  return (
    <div className="grid gap-2">
      <h3>Demo accounts</h3>
      <p className="text-[13px] text-muted">
        Temporary: there is no real sign-in until phase F1. Choosing an account opens the app in that role.
      </p>
      {ROLES.map((role) => {
        const user = DEV_USERS[role];
        return (
          <button
            key={role}
            type="button"
            onClick={() => enter(role)}
            className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-line bg-surface px-[14px] py-3 text-left text-ink hover:border-accent"
          >
            <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">
              {user.initials}
            </span>
            <span>
              <b>{ROLE_LABEL[role]}</b> · {user.name}
              <span className="block text-[12.5px] text-muted">{user.blurb}</span>
            </span>
            <span className="text-[13px] text-muted max-[520px]:hidden">{user.email}</span>
          </button>
        );
      })}
    </div>
  );
}
