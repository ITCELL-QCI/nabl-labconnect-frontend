'use client';

import { useRouter } from 'next/navigation';
import { IconButton } from '@/components/ui';
import { clearDevRole } from '@/lib/dev-session';
import { LOGIN_PATH } from '@/lib/routes';

/** Phase F0: clears the temporary dev role. Phase F1 calls the API's sign-out instead. */
export function SignOutButton() {
  const router = useRouter();
  return (
    <IconButton
      icon="out"
      label="Sign out"
      onBrand
      onClick={() => {
        clearDevRole();
        router.push(LOGIN_PATH);
        router.refresh();
      }}
    >
      <span className="text-[13px] max-[720px]:hidden">Sign out</span>
    </IconButton>
  );
}
