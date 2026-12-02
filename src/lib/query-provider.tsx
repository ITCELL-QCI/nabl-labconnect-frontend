'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { isApiError } from './api';
import { LOGIN_PATH, requiredRole } from './routes';

/**
 * The session ended while a signed-in page was open (expired, or signed out in another tab):
 * a full navigation to the login page drops every cached answer of the old session.
 */
function onError(error: unknown) {
  if (!isApiError(error) || error.code !== 'UNAUTHENTICATED') return;
  if (typeof window === 'undefined' || requiredRole(window.location.pathname) === null) return;
  window.location.assign(LOGIN_PATH);
}

function makeQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retrying a 4xx never helps: the request itself is wrong or not allowed.
        retry: (failureCount, error) => {
          if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
