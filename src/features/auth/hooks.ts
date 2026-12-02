'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { LoginBody, Me, SetPasswordBody, SignupBody } from '@/contract';
import { callApi, isApiError } from '@/lib/api';
import { LOGIN_PATH, ROLE_HOME } from '@/lib/routes';

/** After the API has set the session cookies: open the role's home with a fresh server render. */
function useEnterApp() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return (me: Me) => {
    queryClient.clear();
    router.replace(ROLE_HOME[me.user.role]);
    router.refresh();
  };
}

/** Sign in with email and password. On success the browser holds the session and moves to the role's home. */
export function useLogin() {
  const enter = useEnterApp();
  return useMutation({
    mutationFn: (body: LoginBody) => callApi('authLogin', { body }),
    onSuccess: enter,
  });
}

/** Buyer sign-up. The API signs the new user in, so success continues straight into the app. */
export function useSignup() {
  const enter = useEnterApp();
  return useMutation({
    mutationFn: (body: SignupBody) => callApi('authSignup', { body }),
    onSuccess: enter,
  });
}

/** Set a password from an invitation link. It does not sign in: the user then logs in. */
export function useSetPassword() {
  return useMutation({
    mutationFn: (body: SetPasswordBody) => callApi('authSetPassword', { body }),
  });
}

/** Ends the session through the API and opens the login page. An already-ended session counts as signed out. */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await callApi('authLogout');
      } catch (error) {
        if (!(isApiError(error) && error.status === 401)) throw error;
      }
    },
    onSuccess: () => {
      queryClient.clear();
      router.replace(LOGIN_PATH);
      router.refresh();
    },
  });
}
