'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { LoginBody, Me, RequestOtpBody, SignupBody, SignupOtpBody } from '@/contract';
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

/** Email a one-time sign-in code. The API answers the same whether or not the email has an account. */
export function useRequestOtp() {
  return useMutation({
    mutationFn: (body: RequestOtpBody) => callApi('authRequestOtp', { body }),
  });
}

/** Sign in with the email and the code it was sent. On success the browser holds the session and moves to the role's home. */
export function useLogin() {
  const enter = useEnterApp();
  return useMutation({
    mutationFn: (body: LoginBody) => callApi('authLogin', { body }),
    onSuccess: enter,
  });
}

/** Checks the sign-up details and emails a code to verify the address. Creates nothing yet. */
export function useRequestSignupOtp() {
  return useMutation({
    mutationFn: (body: SignupOtpBody) => callApi('authSignupOtp', { body }),
  });
}

/** Buyer sign-up, with the emailed code. The API signs the new user in, so success continues straight into the app. */
export function useSignup() {
  const enter = useEnterApp();
  return useMutation({
    mutationFn: (body: SignupBody) => callApi('authSignup', { body }),
    onSuccess: enter,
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
