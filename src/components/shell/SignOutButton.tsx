'use client';

import { IconButton, useToast } from '@/components/ui';
import { useLogout } from '@/features/auth/hooks';

/** Ends the session through the API, then opens the login page. */
export function SignOutButton() {
  const { toast } = useToast();
  const logout = useLogout();
  return (
    <IconButton
      icon="out"
      label="Sign out"
      onBrand
      disabled={logout.isPending}
      onClick={() => logout.mutate(undefined, { onError: (error) => toast(error.message, { tone: 'bad' }) })}
    >
      <span className="text-[13px] max-[720px]:hidden">Sign out</span>
    </IconButton>
  );
}
